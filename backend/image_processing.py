"""
SatQuery AI - Satellite Image Processing & Spectral Analysis Module

Handles:
- Image validation (format, size, corruption check)
- EXIF-safe preprocessing and resizing for Vision-Language Models
- Real OpenCV / NumPy RGB spectral index segmentation (Vegetation, Water, Built-up/Roads)
- Transparent mask & contour extraction from actual pixel values (no fake boxes)
- Composite annotated PNG generation for download
"""

from __future__ import annotations

import base64
import io
import os
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png"}
MAX_UPLOAD_MB = float(os.getenv("SATQUERY_MAX_UPLOAD_MB", "20"))
MAX_UPLOAD_BYTES = int(MAX_UPLOAD_MB * 1024 * 1024)


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails format, size, or integrity validation."""


def format_file_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def validate_and_load_image(
    raw_bytes: bytes,
    filename: str,
    content_type: str | None = None,
) -> tuple[Image.Image, dict[str, Any]]:
    """Validate uploaded satellite image bytes and return an RGB PIL image + metadata."""
    if not raw_bytes:
        raise ImageValidationError("No image data received. Please select a valid JPG, JPEG, or PNG file.")

    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ImageValidationError(
            f"File size ({format_file_size(len(raw_bytes))}) exceeds the {MAX_UPLOAD_MB:.0f} MB limit."
        )

    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            f"Unsupported file format '{ext or 'unknown'}'. Allowed formats: JPG, JPEG, PNG."
        )

    if content_type and content_type.lower() not in ALLOWED_CONTENT_TYPES:
        # Some browsers send application/octet-stream; rely on PIL verification below.
        if content_type.lower() != "application/octet-stream":
            raise ImageValidationError(
                f"Unsupported MIME type '{content_type}'. Please upload a JPG, JPEG, or PNG image."
            )

    try:
        # First pass verifies structure without loading full decoded bitmap
        verify_img = Image.open(io.BytesIO(raw_bytes))
        detected_format = (verify_img.format or "").upper()
        verify_img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ImageValidationError(
            "The uploaded file appears corrupted or is not a valid image."
        ) from exc

    if detected_format not in {"JPEG", "JPG", "PNG"}:
        raise ImageValidationError(
            f"Image content format '{detected_format or 'unknown'}' is not supported. Use JPG or PNG."
        )

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img = ImageOps.exif_transpose(img)
        original_mode = img.mode
        rgb_img = img.convert("RGB")
        width, height = rgb_img.size
    except Exception as exc:
        raise ImageValidationError("Failed to decode the uploaded image pixels.") from exc

    if width < 32 or height < 32:
        raise ImageValidationError(
            f"Image resolution ({width}x{height}) is too small for satellite analysis (minimum 32x32)."
        )

    metadata = {
        "filename": filename,
        "format": detected_format,
        "mode": original_mode,
        "width": width,
        "height": height,
        "dimensions": f"{width} x {height} px",
        "aspect_ratio": round(width / max(height, 1), 3),
        "file_size_bytes": len(raw_bytes),
        "file_size_formatted": format_file_size(len(raw_bytes)),
    }
    return rgb_img, metadata


def preprocess_for_vlm(image: Image.Image, max_side: int = 768) -> Image.Image:
    """Resize large satellite images proportionally while keeping aspect ratio for VLM inference."""
    rgb = image.convert("RGB")
    w, h = rgb.size
    longest = max(w, h)
    if longest <= max_side:
        return rgb
    scale = max_side / float(longest)
    new_size = (max(32, int(round(w * scale))), max(32, int(round(h * scale))))
    return rgb.resize(new_size, Image.Resampling.LANCZOS)


def _encode_png_base64(arr_rgba_or_bgr: np.ndarray, is_rgba: bool = True) -> str:
    if is_rgba:
        # OpenCV expects BGRA for PNG encoding
        bgra = cv2.cvtColor(arr_rgba_or_bgr, cv2.COLOR_RGBA2BGRA)
        ok, buffer = cv2.imencode(".png", bgra)
    else:
        ok, buffer = cv2.imencode(".png", arr_rgba_or_bgr)
    if not ok:
        raise RuntimeError("Failed to encode PNG overlay image.")
    return "data:image/png;base64," + base64.b64encode(buffer.tobytes()).decode("ascii")


def _extract_region_boxes(
    mask: np.ndarray,
    label: str,
    color_hex: str,
    min_area_fraction: float = 0.025,
    max_regions: int = 6,
) -> list[dict[str, Any]]:
    """Extract real contour bounding boxes from significant connected mask regions."""
    h, w = mask.shape[:2]
    total_area = float(h * w)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    regions: list[dict[str, Any]] = []
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True):
        area = cv2.contourArea(cnt)
        frac = area / total_area
        if frac < min_area_fraction:
            continue
        x, y, bw, bh = cv2.boundingRect(cnt)
        regions.append(
            {
                "label": label,
                "color": color_hex,
                "area_percent": round(frac * 100.0, 1),
                "source": "spectral_rgb_heuristic",
                "is_ml_detection": False,
                "box_normalized": [
                    round(x / w, 4),
                    round(y / h, 4),
                    round((x + bw) / w, 4),
                    round((y + bh) / h, 4),
                ],
                "box_pixels": [int(x), int(y), int(x + bw), int(y + bh)],
            }
        )
        if len(regions) >= max_regions:
            break
    return regions


def compute_spectral_analysis(image: Image.Image) -> dict[str, Any]:
    """
    Compute real RGB-based spectral land-cover masks and statistics using OpenCV + NumPy.

    NOTE: Standard JPG/PNG satellite images lack NIR/SWIR bands, so these masks are
    explicitly marked as RGB spectral-index approximations rather than ML ground truth.
    """
    rgb_full = image.convert("RGB")
    orig_w, orig_h = rgb_full.size

    # Work at manageable resolution for crisp, fast mask generation
    work_img = preprocess_for_vlm(rgb_full, max_side=640)
    rgb = np.array(work_img, dtype=np.uint8)
    h, w = rgb.shape[:2]
    total_pixels = float(h * w)

    # Normalized RGB channels
    r = rgb[:, :, 0].astype(np.float32) / 255.0
    g = rgb[:, :, 1].astype(np.float32) / 255.0
    b = rgb[:, :, 2].astype(np.float32) / 255.0
    rgb_sum = r + g + b + 1e-6

    rn = r / rgb_sum
    gn = g / rgb_sum
    bn = b / rgb_sum

    # Excess Green Index (ExG) and Visible Atmospherically Resistant Index (VARI)
    exg = 2.0 * gn - rn - bn
    vari = (g - r) / (g + r - b + 1e-4)

    # HSV representation
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    hue = hsv[:, :, 0]  # 0..179
    sat = hsv[:, :, 1].astype(np.float32) / 255.0
    val = hsv[:, :, 2].astype(np.float32) / 255.0

    # --- 1. Water body mask (RGB blue-cyan / dark specular proxy) ---
    water_raw = (
        (
            (b > r * 1.12)
            & (b >= g * 0.90)
            & (val < 0.72)
            & (sat > 0.14)
        )
        | (
            (hue >= 88)
            & (hue <= 135)
            & (sat > 0.18)
            & (val < 0.65)
            & (b > r + 0.04)
        )
    )
    water_mask = (water_raw.astype(np.uint8)) * 255
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    water_mask = cv2.morphologyEx(water_mask, cv2.MORPH_OPEN, kernel)
    water_mask = cv2.morphologyEx(water_mask, cv2.MORPH_CLOSE, kernel)

    # --- 2. Vegetation / Trees mask (ExG + VARI + HSV green) ---
    veg_raw = (
        (
            (exg > 0.075)
            | ((vari > 0.05) & (g > r * 1.04) & (g > b * 1.03))
        )
        & (hue >= 28)
        & (hue <= 92)
        & (sat > 0.12)
        & (val > 0.08)
        & (water_mask == 0)
    )
    veg_mask = (veg_raw.astype(np.uint8)) * 255
    veg_mask = cv2.morphologyEx(veg_mask, cv2.MORPH_OPEN, kernel)
    veg_mask = cv2.morphologyEx(veg_mask, cv2.MORPH_CLOSE, kernel)

    # --- 3. Built-up / Roads / Impervious neutral-edge surfaces ---
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 70, 160)
    edge_density = cv2.GaussianBlur((edges > 0).astype(np.float32), (11, 11), 0)
    built_raw = (
        (water_mask == 0)
        & (veg_mask == 0)
        & (
            ((sat < 0.20) & (val > 0.34))
            | ((edge_density > 0.14) & (sat < 0.32) & (val > 0.22))
        )
    )
    built_mask = (built_raw.astype(np.uint8)) * 255
    built_mask = cv2.morphologyEx(built_mask, cv2.MORPH_OPEN, kernel)
    built_mask = cv2.morphologyEx(built_mask, cv2.MORPH_CLOSE, kernel)

    # Remaining unclassified (soil, bare land, fallow fields, shadows, clouds)
    other_mask = ((water_mask == 0) & (veg_mask == 0) & (built_mask == 0)).astype(np.uint8) * 255

    # Exact pixel percentages
    veg_pct = round(float(np.count_nonzero(veg_mask)) / total_pixels * 100.0, 1)
    water_pct = round(float(np.count_nonzero(water_mask)) / total_pixels * 100.0, 1)
    built_pct = round(float(np.count_nonzero(built_mask)) / total_pixels * 100.0, 1)
    other_pct = round(max(0.0, 100.0 - veg_pct - water_pct - built_pct), 1)

    # Build individual RGBA transparent overlay layers
    veg_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    veg_rgba[veg_mask > 0] = [34, 197, 94, 115]  # Emerald green

    water_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    water_rgba[water_mask > 0] = [56, 189, 248, 125]  # Sky/cyan blue

    built_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    built_rgba[built_mask > 0] = [251, 146, 60, 105]  # Amber/orange

    combined_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    combined_rgba[built_mask > 0] = [251, 146, 60, 95]
    combined_rgba[veg_mask > 0] = [34, 197, 94, 110]
    combined_rgba[water_mask > 0] = [56, 189, 248, 125]

    # Add crisp contour outlines onto combined overlay
    for mask_arr, col in [
        (veg_mask, (74, 222, 128, 220)),
        (water_mask, (125, 211, 252, 235)),
        (built_mask, (253, 186, 116, 200)),
    ]:
        contours, _ = cv2.findContours(mask_arr, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        large = [c for c in contours if cv2.contourArea(c) > total_pixels * 0.008]
        if large:
            cv2.drawContours(combined_rgba, large, -1, col, 1)

    # Build downloadable composite image with blended overlay + legend strip
    bgr_base = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    alpha = (combined_rgba[:, :, 3:4].astype(np.float32)) / 255.0
    overlay_bgr = cv2.cvtColor(combined_rgba[:, :, :3], cv2.COLOR_RGB2BGR).astype(np.float32)
    blended = (bgr_base.astype(np.float32) * (1.0 - alpha) + overlay_bgr * alpha).astype(np.uint8)

    legend_h = 44
    canvas = np.full((h + legend_h, w, 3), (30, 18, 10), dtype=np.uint8)  # dark navy BGR
    canvas[:h, :] = blended
    legend_text = (
        f"SatQuery AI Spectral RGB Overlay  |  "
        f"Veg: {veg_pct}%  Water: {water_pct}%  Built/Road: {built_pct}%  Other/Soil: {other_pct}%"
    )
    cv2.putText(
        canvas,
        legend_text,
        (12, h + 27),
        cv2.FONT_HERSHEY_SIMPLEX,
        min(0.48, max(0.32, w / 1280.0)),
        (235, 244, 255),
        1,
        cv2.LINE_AA,
    )

    # Extract significant connected contour regions (clearly marked as spectral heuristic)
    regions: list[dict[str, Any]] = []
    if veg_pct >= 2.5:
        regions.extend(_extract_region_boxes(veg_mask, "Vegetation Region", "#22c55e", 0.03, 4))
    if water_pct >= 2.0:
        regions.extend(_extract_region_boxes(water_mask, "Water Body Region", "#38bdf8", 0.02, 4))
    if built_pct >= 3.0:
        regions.extend(_extract_region_boxes(built_mask, "Built-up / Road Surface", "#fb923c", 0.035, 4))

    # Color & texture statistics
    mean_rgb = [round(float(np.mean(rgb[:, :, i])), 1) for i in range(3)]
    mean_brightness = round(float(np.mean(gray)), 1)
    contrast_std = round(float(np.std(gray)), 1)
    edge_ratio = round(float(np.count_nonzero(edges)) / total_pixels * 100.0, 2)

    return {
        "method": "spectral_rgb_heuristic",
        "disclaimer": (
            "Overlays are computed directly from RGB pixel spectral indices (ExG, VARI, HSV, "
            "Canny edge density). Standard JPG/PNG images lack NIR/SWIR bands, so percentages "
            "and regions are visual approximations rather than certified GIS measurements."
        ),
        "original_dimensions": [orig_w, orig_h],
        "mask_dimensions": [w, h],
        "land_cover_estimates": {
            "vegetation_percent": veg_pct,
            "water_percent": water_pct,
            "built_up_percent": built_pct,
            "bare_other_percent": other_pct,
        },
        "image_stats": {
            "mean_rgb": mean_rgb,
            "mean_brightness": mean_brightness,
            "contrast_std": contrast_std,
            "edge_density_percent": edge_ratio,
        },
        "spectral_regions": regions,
        "overlays": {
            "combined": _encode_png_base64(combined_rgba, is_rgba=True),
            "vegetation": _encode_png_base64(veg_rgba, is_rgba=True),
            "water": _encode_png_base64(water_rgba, is_rgba=True),
            "built_up": _encode_png_base64(built_rgba, is_rgba=True),
        },
        "downloadable_annotated_png": _encode_png_base64(canvas, is_rgba=False),
    }
