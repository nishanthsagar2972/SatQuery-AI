"""
SatQuery AI - Question Answering Orchestration & Session Management

Connects uploaded satellite images, OpenCV spectral analysis, conversation context,
and real Vision-Language Model inference into a clean structured response pipeline.
"""

from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image

from ai_model import detector_manager, vlm_manager
from image_processing import compute_spectral_analysis

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
HISTORY_FILE = BASE_DIR / "history.json"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class SessionManager:
    """Tracks uploaded images, spectral overlays, and multi-turn chat sessions."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._images: dict[str, dict[str, Any]] = {}
        self._sessions: dict[str, dict[str, Any]] = {}
        self._history: list[dict[str, Any]] = self._load_history()

    def _load_history(self) -> list[dict[str, Any]]:
        if not HISTORY_FILE.exists():
            return []
        try:
            data = json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except Exception:
            return []

    def _save_history(self) -> None:
        try:
            # Keep last 100 entries on disk
            HISTORY_FILE.write_text(
                json.dumps(self._history[:100], indent=2),
                encoding="utf-8",
            )
        except Exception:
            pass

    def register_image(
        self,
        image_id: str,
        stored_filename: str,
        file_path: Path,
        metadata: dict[str, Any],
        spectral: dict[str, Any],
    ) -> dict[str, Any]:
        record = {
            "image_id": image_id,
            "stored_filename": stored_filename,
            "file_path": str(file_path),
            "preview_url": f"/uploads/{stored_filename}",
            "metadata": metadata,
            "spectral": spectral,
            "detections": None,
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
        }
        with self._lock:
            self._images[image_id] = record
        return record

    def get_image_record(self, image_id: str) -> dict[str, Any] | None:
        with self._lock:
            rec = self._images.get(image_id)
            if rec and Path(rec["file_path"]).exists():
                return rec
        # Attempt recovery from disk if server restarted
        for candidate in UPLOAD_DIR.glob(f"{image_id}.*"):
            if candidate.is_file():
                try:
                    with Image.open(candidate) as img:
                        rgb = img.convert("RGB")
                        w, h = rgb.size
                        spectral = compute_spectral_analysis(rgb)
                    recovered = {
                        "image_id": image_id,
                        "stored_filename": candidate.name,
                        "file_path": str(candidate),
                        "preview_url": f"/uploads/{candidate.name}",
                        "metadata": {
                            "filename": candidate.name,
                            "width": w,
                            "height": h,
                            "dimensions": f"{w} x {h} px",
                            "file_size_bytes": candidate.stat().st_size,
                        },
                        "spectral": spectral,
                        "detections": None,
                        "uploaded_at": datetime.now(timezone.utc).isoformat(),
                    }
                    with self._lock:
                        self._images[image_id] = recovered
                    return recovered
                except Exception:
                    return None
        return None

    def get_or_create_session(self, image_id: str, session_id: str | None = None) -> tuple[str, list[dict[str, Any]]]:
        with self._lock:
            if session_id and session_id in self._sessions:
                sess = self._sessions[session_id]
                if sess["image_id"] == image_id:
                    return session_id, list(sess["messages"])
            new_sid = session_id or uuid.uuid4().hex[:12]
            self._sessions[new_sid] = {
                "session_id": new_sid,
                "image_id": image_id,
                "messages": [],
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            return new_sid, []

    def append_turn(
        self,
        session_id: str,
        image_id: str,
        question: str,
        answer: str,
        timestamp: str,
        confidence_score: float | None,
        confidence_level: str,
        processing_time_sec: float,
    ) -> list[dict[str, Any]]:
        with self._lock:
            sess = self._sessions.setdefault(
                session_id,
                {
                    "session_id": session_id,
                    "image_id": image_id,
                    "messages": [],
                    "created_at": timestamp,
                },
            )
            sess["messages"].append(
                {
                    "id": uuid.uuid4().hex[:8],
                    "role": "user",
                    "content": question,
                    "timestamp": timestamp,
                }
            )
            sess["messages"].append(
                {
                    "id": uuid.uuid4().hex[:8],
                    "role": "assistant",
                    "content": answer,
                    "timestamp": timestamp,
                    "confidence_score": confidence_score,
                    "confidence_level": confidence_level,
                    "processing_time_sec": processing_time_sec,
                }
            )
            return list(sess["messages"])

    def record_history(self, entry: dict[str, Any]) -> None:
        with self._lock:
            self._history.insert(0, entry)
            self._history = self._history[:100]
            self._save_history()

    def list_history(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._history)

    def delete_history_entry(self, entry_id: str) -> bool:
        with self._lock:
            before = len(self._history)
            self._history = [h for h in self._history if h.get("id") != entry_id]
            changed = len(self._history) != before
            if changed:
                self._save_history()
            return changed

    def clear_history(self) -> None:
        with self._lock:
            self._history = []
            self._save_history()

    def clear_session(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)

    def remove_image(self, image_id: str) -> bool:
        with self._lock:
            rec = self._images.pop(image_id, None)
            self._sessions = {k: v for k, v in self._sessions.items() if v.get("image_id") != image_id}
        removed = False
        if rec:
            p = Path(rec["file_path"])
            if p.exists():
                try:
                    p.unlink()
                    removed = True
                except OSError:
                    pass
        else:
            for candidate in UPLOAD_DIR.glob(f"{image_id}.*"):
                try:
                    candidate.unlink()
                    removed = True
                except OSError:
                    pass
        return removed or rec is not None

    def store_detections(self, image_id: str, detections_payload: dict[str, Any]) -> None:
        with self._lock:
            if image_id in self._images:
                self._images[image_id]["detections"] = detections_payload


sessions = SessionManager()


def _build_uncertainty_note(question: str, answer: str, confidence_level: str) -> str | None:
    q = question.lower()
    a = answer.lower()
    notes: list[str] = []

    if confidence_level == "low":
        notes.append(
            "Model token confidence is low for this query. Treat the interpretation carefully "
            "and verify against the image visually."
        )
    if any(word in q for word in ("how many", "count", "number of")):
        notes.append(
            "Exact object counts from overhead satellite imagery using general VLMs are approximate "
            "due to object density, shadows, and spatial resolution."
        )
    if any(word in q for word in ("percentage", "percent", "how much")):
        notes.append(
            "For quantitative land-cover coverage estimates, compare the AI description with the "
            "OpenCV RGB Spectral Coverage breakdown below."
        )
    if any(phrase in a for phrase in ("cannot tell", "unclear", "not sure", "hard to determine", "unable to")):
        notes.append("The model explicitly expressed uncertainty based on the visible image details.")

    return " ".join(notes) if notes else None


def run_visual_qa(
    image_id: str,
    question: str,
    session_id: str | None = None,
    is_follow_up: bool = False,
) -> dict[str, Any]:
    """Execute end-to-end natural language question answering on an uploaded satellite image."""
    clean_q = (question or "").strip()
    if not clean_q:
        raise ValueError("Please enter a question about the satellite image.")

    record = sessions.get_image_record(image_id)
    if not record:
        raise FileNotFoundError(
            "The uploaded image could not be found on the server. Please upload it again."
        )

    img_path = Path(record["file_path"])
    with Image.open(img_path) as img:
        rgb_img = img.convert("RGB")

    active_session_id, existing_messages = sessions.get_or_create_session(image_id, session_id)
    model_history = (
        [{"role": m["role"], "content": m["content"]} for m in existing_messages]
        if is_follow_up
        else []
    )

    inference = vlm_manager.answer_question(
        image=rgb_img,
        question=clean_q,
        history=model_history,
    )

    timestamp = datetime.now(timezone.utc).isoformat()
    answer = inference["answer"]
    confidence_score = inference["confidence_score"]
    confidence_level = inference["confidence_level"]
    uncertainty_note = _build_uncertainty_note(clean_q, answer, confidence_level)

    updated_messages = sessions.append_turn(
        session_id=active_session_id,
        image_id=image_id,
        question=clean_q,
        answer=answer,
        timestamp=timestamp,
        confidence_score=confidence_score,
        confidence_level=confidence_level,
        processing_time_sec=inference["processing_time_sec"],
    )

    spectral = record["spectral"]
    history_entry = {
        "id": uuid.uuid4().hex[:10],
        "session_id": active_session_id,
        "image_id": image_id,
        "filename": record["metadata"].get("filename", "satellite-image"),
        "preview_url": record["preview_url"],
        "question": clean_q,
        "answer": answer,
        "confidence_score": confidence_score,
        "confidence_level": confidence_level,
        "uncertainty_note": uncertainty_note,
        "is_follow_up": is_follow_up,
        "model_id": vlm_manager.model_id,
        "processing_time_sec": inference["processing_time_sec"],
        "land_cover_estimates": spectral.get("land_cover_estimates"),
        "timestamp": timestamp,
    }
    sessions.record_history(history_entry)

    return {
        "session_id": active_session_id,
        "image_id": image_id,
        "question": clean_q,
        "answer": answer,
        "is_follow_up": is_follow_up,
        "confidence_score": confidence_score,
        "confidence_level": confidence_level,
        "uncertainty_note": uncertainty_note,
        "processing_time_sec": inference["processing_time_sec"],
        "timestamp": timestamp,
        "model_info": vlm_manager.get_info(),
        "pipeline_trace": inference["pipeline_trace"],
        "spectral_summary": {
            "method": spectral.get("method"),
            "disclaimer": spectral.get("disclaimer"),
            "land_cover_estimates": spectral.get("land_cover_estimates"),
            "image_stats": spectral.get("image_stats"),
            "spectral_regions": spectral.get("spectral_regions"),
        },
        "conversation_history": updated_messages,
        "history_entry_id": history_entry["id"],
    }


def run_object_detection(
    image_id: str,
    labels: list[str] | None = None,
    box_threshold: float = 0.28,
) -> dict[str, Any]:
    """Run optional real zero-shot object detection (Grounding DINO) on an uploaded image."""
    record = sessions.get_image_record(image_id)
    if not record:
        raise FileNotFoundError("Uploaded image not found. Please upload it again.")

    with Image.open(record["file_path"]) as img:
        rgb_img = img.convert("RGB")

    result = detector_manager.detect(
        image=rgb_img,
        labels=labels,
        box_threshold=box_threshold,
    )
    sessions.store_detections(image_id, result)
    return {"image_id": image_id, **result}
