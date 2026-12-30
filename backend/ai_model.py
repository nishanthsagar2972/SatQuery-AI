"""
SatQuery AI - Vision-Language Model & Optional Zero-Shot Object Detector

Integrates real pretrained Hugging Face Transformers models using PyTorch:
- Default VLM: HuggingFaceTB/SmolVLM-500M-Instruct (practical & fast on CPU)
- Configurable alternatives via SATQUERY_MODEL_ID env var:
    * Qwen/Qwen2.5-VL-3B-Instruct
    * Qwen/Qwen2-VL-2B-Instruct
    * HuggingFaceTB/SmolVLM-Instruct
    * Salesforce/blip-vqa-base
- Optional Zero-Shot Object Detector via SATQUERY_DETECTOR_MODEL_ID:
    * IDEA-Research/grounding-dino-tiny

All responses and detections come strictly from genuine model inference.
No hardcoded answers, random outputs, or fabricated bounding boxes.
"""

from __future__ import annotations

import base64
import inspect
import io
import json
import logging
import os
import threading
import time
import urllib.error
import urllib.request
from typing import Any

from PIL import Image

from image_processing import preprocess_for_vlm

logger = logging.getLogger("satquery.ai_model")

DEFAULT_VLM_ID = "HuggingFaceTB/SmolVLM-500M-Instruct"
DEFAULT_DETECTOR_ID = "IDEA-Research/grounding-dino-tiny"

# Prevent Windows symlink warning & avoid potential hf-xet download stalls on some networks
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

SYSTEM_PROMPT = (
    "You are SatQuery AI, a careful remote-sensing and satellite image analysis assistant. "
    "Answer the user's question directly and concisely based strictly on what is visibly "
    "present in the provided satellite or aerial image. "
    "Mention relevant land features such as buildings, roads, trees, vegetation, water bodies, "
    "agricultural fields, urban/rural patterns, or bare terrain only when supported by the image. "
    "Do not invent features that are not visible. If a feature is unclear, too small, or absent "
    "at this resolution, explicitly state your uncertainty instead of guessing. "
    "When asked for exact counts of many small objects like buildings, note that exact counts "
    "from overhead imagery are approximate."
)


def _describe_architecture(model_id: str) -> dict[str, str]:
    mid = model_id.lower()
    if "qwen2.5-vl" in mid or "qwen2_5_vl" in mid:
        return {
            "family": "Qwen2.5-VL",
            "vision_encoder": "Dynamic-Resolution Vision Transformer (ViT + Window Attention)",
            "text_encoder": "Qwen2.5 Decoder-Only Transformer",
            "fusion_mechanism": "MLP Vision-Language Merger with Multimodal RoPE (M-RoPE)",
        }
    if "qwen2-vl" in mid:
        return {
            "family": "Qwen2-VL",
            "vision_encoder": "Naive Dynamic Resolution ViT",
            "text_encoder": "Qwen2 Decoder-Only Transformer",
            "fusion_mechanism": "Cross-Modal Adapter with Multimodal RoPE",
        }
    if "smolvlm" in mid:
        return {
            "family": "SmolVLM (Idefics3)",
            "vision_encoder": "SigLIP Vision Transformer Encoder",
            "text_encoder": "SmolLM2 Language Transformer",
            "fusion_mechanism": "Pixel-Shuffle Connector Projection into Multimodal Token Sequence",
        }
    if "blip" in mid:
        return {
            "family": "BLIP-VQA",
            "vision_encoder": "ViT Image Encoder",
            "text_encoder": "BERT-style Question Encoder",
            "fusion_mechanism": "Image-Grounded Cross-Attention Encoder-Decoder",
        }
    if "gemini" in mid:
        return {
            "family": "Gemini Multimodal Vision",
            "vision_encoder": "Native Multimodal Vision Patch Encoder (Cloud API)",
            "text_encoder": "Gemini Transformer Text Encoder (Cloud API)",
            "fusion_mechanism": "Unified Native Multimodal Cross-Attention",
        }
    if "openrouter" in mid:
        return {
            "family": "OpenRouter Vision-Language API",
            "vision_encoder": "Provider Native Vision Encoder (Cloud API)",
            "text_encoder": "Provider Native Language Transformer (Cloud API)",
            "fusion_mechanism": "Multimodal Vision-Language Fusion (Cloud API)",
        }
    return {
        "family": "Multimodal VLM",
        "vision_encoder": "Pretrained Vision Transformer (model native)",
        "text_encoder": "Pretrained Language Transformer (model native)",
        "fusion_mechanism": "Native Pretrained Vision-Language Alignment",
    }


def _resolve_inference_mode() -> tuple[str, str]:
    """Return (mode, cloud_provider) where mode is 'local' or 'cloud'."""
    requested = os.getenv("SATQUERY_INFERENCE_MODE", "auto").strip().lower()
    explicit_provider = os.getenv("SATQUERY_CLOUD_PROVIDER", "gemini").strip().lower()
    has_gemini = bool(os.getenv("GEMINI_API_KEY", "").strip())
    has_openrouter = bool(os.getenv("OPENROUTER_API_KEY", "").strip())

    if requested == "cloud":
        if explicit_provider == "openrouter" or (not has_gemini and has_openrouter):
            return "cloud", "openrouter"
        return "cloud", "gemini"
    if requested == "local":
        return "local", ""
    # auto: prefer cloud if an API key is explicitly provided
    if has_gemini:
        return "cloud", "gemini"
    if has_openrouter:
        return "cloud", "openrouter"
    return "local", ""


def _select_device_and_dtype() -> tuple[str, Any]:
    import torch

    requested = os.getenv("SATQUERY_DEVICE", "auto").strip().lower()
    if requested == "cuda" and torch.cuda.is_available():
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        return "cuda", dtype
    if requested == "auto" and torch.cuda.is_available():
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        return "cuda", dtype
    return "cpu", torch.float32


class SatQueryVLMManager:
    """Thread-safe VLM engine supporting local PyTorch models and lightweight cloud Vision APIs."""

    def __init__(self, model_id: str | None = None) -> None:
        self.mode, self.cloud_provider = _resolve_inference_mode()
        if self.mode == "cloud":
            default_cloud_model = (
                "gemini-2.5-flash"
                if self.cloud_provider == "gemini"
                else "google/gemma-3-12b-it:free"
            )
            self.model_id = (
                model_id or os.getenv("SATQUERY_CLOUD_MODEL") or default_cloud_model
            ).strip()
            self.device = f"cloud:{self.cloud_provider}"
            self.dtype_name = "api"
            api_key = self._get_cloud_api_key()
            self.status = "ready" if api_key else "error"
            self.error = (
                None
                if api_key
                else (
                    f"Missing {'GEMINI_API_KEY' if self.cloud_provider == 'gemini' else 'OPENROUTER_API_KEY'}. "
                    "Add it in your Render Environment Variables to enable real AI answers."
                )
            )
        else:
            self.model_id = (model_id or os.getenv("SATQUERY_MODEL_ID") or DEFAULT_VLM_ID).strip()
            self.status = "not_loaded"  # not_loaded | loading | ready | error
            self.error = None
            self.device = "cpu"
            self.dtype_name = "float32"

        self.architecture = _describe_architecture(
            f"{self.cloud_provider}:{self.model_id}" if self.mode == "cloud" else self.model_id
        )
        self.load_time_sec: float | None = 0.0 if self.mode == "cloud" else None

        self._model = None
        self._processor = None
        self._is_blip_vqa: bool = (
            self.mode == "local"
            and "blip" in self.model_id.lower()
            and "vqa" in self.model_id.lower()
        )
        self._lock = threading.Lock()
        self._infer_lock = threading.Lock()

    def _get_cloud_api_key(self) -> str:
        if self.cloud_provider == "openrouter":
            return os.getenv("OPENROUTER_API_KEY", "").strip()
        return os.getenv("GEMINI_API_KEY", "").strip()

    def get_info(self) -> dict[str, Any]:
        return {
            "model_id": self.model_id,
            "mode": self.mode,
            "cloud_provider": self.cloud_provider or None,
            "status": self.status,
            "ready": self.status == "ready",
            "device": self.device,
            "dtype": self.dtype_name,
            "load_time_sec": self.load_time_sec,
            "error": self.error,
            "architecture": self.architecture,
            "supports_multi_turn": not self._is_blip_vqa,
        }

    def load(self) -> None:
        if self.mode == "cloud":
            api_key = self._get_cloud_api_key()
            if not api_key:
                key_name = (
                    "OPENROUTER_API_KEY"
                    if self.cloud_provider == "openrouter"
                    else "GEMINI_API_KEY"
                )
                self.status = "error"
                self.error = (
                    f"Missing {key_name} environment variable. "
                    "Set it in Render Dashboard -> Environment and redeploy."
                )
                raise RuntimeError(self.error)
            self.status = "ready"
            self.error = None
            return
        if self.status == "ready" and self._model is not None:
            return
        with self._lock:
            if self.status == "ready" and self._model is not None:
                return
            self.status = "loading"
            self.error = None
            t0 = time.perf_counter()
            try:
                import torch
                from transformers import AutoProcessor

                device, dtype = _select_device_and_dtype()
                self.device = device
                self.dtype_name = str(dtype).replace("torch.", "")

                logger.info("Loading VLM '%s' on %s (%s)...", self.model_id, device, self.dtype_name)

                if self._is_blip_vqa:
                    from transformers import BlipForQuestionAnswering, BlipProcessor

                    self._processor = BlipProcessor.from_pretrained(self.model_id)
                    self._model = BlipForQuestionAnswering.from_pretrained(
                        self.model_id,
                        torch_dtype=dtype,
                    ).to(device)
                elif "qwen2.5-vl" in self.model_id.lower() or "qwen2_5_vl" in self.model_id.lower():
                    self._processor = AutoProcessor.from_pretrained(self.model_id)
                    try:
                        from transformers import Qwen2_5_VLForConditionalGeneration

                        self._model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
                            self.model_id,
                            torch_dtype=dtype,
                            low_cpu_mem_usage=True,
                        ).to(device)
                    except ImportError:
                        from transformers import AutoModelForImageTextToText

                        self._model = AutoModelForImageTextToText.from_pretrained(
                            self.model_id,
                            torch_dtype=dtype,
                            low_cpu_mem_usage=True,
                        ).to(device)
                else:
                    from transformers import AutoModelForImageTextToText

                    self._processor = AutoProcessor.from_pretrained(self.model_id)
                    load_kwargs: dict[str, Any] = {
                        "low_cpu_mem_usage": True,
                    }
                    # Prefer modern `dtype` kwarg if supported, fallback to `torch_dtype`
                    sig = inspect.signature(AutoModelForImageTextToText.from_pretrained)
                    if "dtype" in sig.parameters:
                        load_kwargs["dtype"] = dtype
                    else:
                        load_kwargs["torch_dtype"] = dtype

                    self._model = AutoModelForImageTextToText.from_pretrained(
                        self.model_id,
                        **load_kwargs,
                    ).to(device)

                self._model.eval()
                self.load_time_sec = round(time.perf_counter() - t0, 2)
                self.status = "ready"
                logger.info("VLM '%s' loaded successfully in %.2fs", self.model_id, self.load_time_sec)
            except Exception as exc:
                self.status = "error"
                self.error = f"Failed to load AI model '{self.model_id}': {exc}"
                logger.exception(self.error)
                raise RuntimeError(self.error) from exc

    def _compute_confidence(self, scores: tuple[Any, ...] | None) -> tuple[float | None, str]:
        """Compute genuine mean top-token probability across generated answer tokens."""
        if not scores:
            return None, "unknown"
        import torch

        probs: list[float] = []
        for step_logits in scores:
            if step_logits is None:
                continue
            step_probs = torch.softmax(step_logits[0].float(), dim=-1)
            max_prob = float(torch.max(step_probs).item())
            if max_prob > 0.0:
                probs.append(max_prob)
        if not probs:
            return None, "unknown"
        mean_prob = sum(probs) / len(probs)
        score = round(mean_prob, 3)
        if score >= 0.72:
            level = "high"
        elif score >= 0.48:
            level = "moderate"
        else:
            level = "low"
        return score, level

    def _encode_image_jpeg_b64(self, image: Image.Image) -> str:
        buf = io.BytesIO()
        image.convert("RGB").save(buf, format="JPEG", quality=88)
        return base64.b64encode(buf.getvalue()).decode("ascii")

    def _answer_gemini(
        self,
        prepared_img: Image.Image,
        question: str,
        history: list[dict[str, str]],
        max_new_tokens: int,
    ) -> str:
        api_key = self._get_cloud_api_key()
        if not api_key:
            raise RuntimeError(
                "Missing GEMINI_API_KEY. Add it in Render Dashboard -> Environment and redeploy."
            )

        img_b64 = self._encode_image_jpeg_b64(prepared_img)
        contents: list[dict[str, Any]] = []
        recent = history[-8:]
        image_attached = False

        for msg in recent:
            role = "model" if msg.get("role") == "assistant" else "user"
            text = (msg.get("content") or "").strip()
            if not text:
                continue
            parts: list[dict[str, Any]] = []
            if role == "user" and not image_attached:
                parts.append({"inline_data": {"mime_type": "image/jpeg", "data": img_b64}})
                image_attached = True
            parts.append({"text": text})
            contents.append({"role": role, "parts": parts})

        final_parts: list[dict[str, Any]] = []
        if not image_attached:
            final_parts.append({"inline_data": {"mime_type": "image/jpeg", "data": img_b64}})
        final_parts.append({"text": question})
        contents.append({"role": "user", "parts": final_parts})

        payload = {
            "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": contents,
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": max_new_tokens,
            },
        }
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_id}:generateContent?key={api_key}"
        )
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="ignore")
            raise RuntimeError(f"Gemini Vision API error ({exc.code}): {body[:280]}") from exc
        except Exception as exc:
            raise RuntimeError(f"Failed to contact Gemini Vision API: {exc}") from exc

        candidates = data.get("candidates") or []
        if not candidates:
            raise RuntimeError("Gemini Vision API returned no answer candidates.")
        parts = candidates[0].get("content", {}).get("parts") or []
        return " ".join(p.get("text", "") for p in parts if p.get("text")).strip()

    def _answer_openrouter(
        self,
        prepared_img: Image.Image,
        question: str,
        history: list[dict[str, str]],
        max_new_tokens: int,
    ) -> str:
        api_key = self._get_cloud_api_key()
        if not api_key:
            raise RuntimeError(
                "Missing OPENROUTER_API_KEY. Add it in Render Dashboard -> Environment and redeploy."
            )

        img_b64 = self._encode_image_jpeg_b64(prepared_img)
        data_url = f"data:image/jpeg;base64,{img_b64}"
        messages: list[dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}]
        recent = history[-8:]
        image_attached = False

        for msg in recent:
            role = msg.get("role", "user")
            text = (msg.get("content") or "").strip()
            if not text:
                continue
            if role == "user" and not image_attached:
                messages.append(
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": text},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    }
                )
                image_attached = True
            else:
                messages.append({"role": role, "content": text})

        if not image_attached:
            messages.append(
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": question},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            )
        else:
            messages.append({"role": "user", "content": question})

        payload = {
            "model": self.model_id,
            "messages": messages,
            "max_tokens": max_new_tokens,
            "temperature": 0.2,
        }
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="ignore")
            raise RuntimeError(f"OpenRouter Vision API error ({exc.code}): {body[:280]}") from exc
        except Exception as exc:
            raise RuntimeError(f"Failed to contact OpenRouter Vision API: {exc}") from exc

        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("OpenRouter Vision API returned no answer choices.")
        return str(choices[0].get("message", {}).get("content", "")).strip()

    def _answer_cloud(
        self,
        image: Image.Image,
        question: str,
        history: list[dict[str, str]] | None = None,
        max_new_tokens: int = 256,
    ) -> dict[str, Any]:
        prepared_img = preprocess_for_vlm(image, max_side=1024)
        t0 = time.perf_counter()
        if self.cloud_provider == "openrouter":
            raw_text = self._answer_openrouter(prepared_img, question, history or [], max_new_tokens)
        else:
            raw_text = self._answer_gemini(prepared_img, question, history or [], max_new_tokens)
        elapsed = round(time.perf_counter() - t0, 2)
        cleaned = self._clean_answer(raw_text)
        if not cleaned:
            cleaned = (
                "The Vision-Language model did not return a clear answer for this query. "
                "Try rephrasing your question or uploading a clearer satellite image."
            )
        return {
            "answer": cleaned,
            # Cloud REST APIs do not expose raw generation logits; never fabricate a percentage
            "confidence_score": None,
            "confidence_level": "unknown",
            "processing_time_sec": elapsed,
            "preprocessed_size": list(prepared_img.size),
            "pipeline_trace": {
                "image_encoder": self.architecture["vision_encoder"],
                "text_encoder": self.architecture["text_encoder"],
                "vision_language_matching": self.architecture["fusion_mechanism"],
                "details": (
                    f"Cloud multimodal inference via {self.cloud_provider} ({self.model_id}) "
                    f"on {prepared_img.size[0]}x{prepared_img.size[1]}px satellite image"
                ),
                "turns_used": len(history or []) + 1,
            },
        }

    def answer_question(
        self,
        image: Image.Image,
        question: str,
        history: list[dict[str, str]] | None = None,
        max_new_tokens: int = 192,
    ) -> dict[str, Any]:
        """Run genuine multimodal inference using either the cloud VLM API or local PyTorch VLM."""
        if self.mode == "cloud":
            return self._answer_cloud(
                image=image,
                question=question,
                history=history,
                max_new_tokens=max(max_new_tokens, 256),
            )

        if self.status != "ready":
            self.load()

        import torch

        max_side = 512 if ("smolvlm" in self.model_id.lower() and self.device == "cpu") else 768
        prepared_img = preprocess_for_vlm(image, max_side=max_side)

        t0 = time.perf_counter()
        with self._infer_lock, torch.inference_mode():
            if self._is_blip_vqa:
                inputs = self._processor(
                    images=prepared_img,
                    text=question,
                    return_tensors="pt",
                ).to(self.device)
                gen_out = self._model.generate(
                    **inputs,
                    max_new_tokens=64,
                    return_dict_in_generate=True,
                    output_scores=True,
                )
                raw_text = self._processor.decode(gen_out.sequences[0], skip_special_tokens=True).strip()
                confidence, confidence_level = self._compute_confidence(gen_out.scores)
                image_tokens_info = "ViT patch embeddings (image encoder) + BERT question tokens (text encoder)"
            else:
                messages = self._build_chat_messages(question, history or [])
                prompt_text = self._processor.apply_chat_template(
                    messages,
                    tokenize=False,
                    add_generation_prompt=True,
                )
                inputs = self._processor(
                    text=[prompt_text],
                    images=[prepared_img],
                    return_tensors="pt",
                )
                inputs = {
                    k: v.to(self.device) if hasattr(v, "to") else v
                    for k, v in inputs.items()
                }
                input_len = inputs["input_ids"].shape[1]

                gen_out = self._model.generate(
                    **inputs,
                    max_new_tokens=max_new_tokens,
                    do_sample=False,
                    return_dict_in_generate=True,
                    output_scores=True,
                )
                new_token_ids = gen_out.sequences[0, input_len:]
                raw_text = self._processor.decode(new_token_ids, skip_special_tokens=True).strip()
                confidence, confidence_level = self._compute_confidence(gen_out.scores)
                image_tokens_info = (
                    f"{self.architecture['vision_encoder']} processed {prepared_img.size[0]}x{prepared_img.size[1]}px image; "
                    f"prompt length {input_len} multimodal tokens"
                )

        elapsed = round(time.perf_counter() - t0, 2)
        cleaned = self._clean_answer(raw_text)
        if not cleaned:
            cleaned = (
                "The model could not generate a confident description for this question. "
                "Try rephrasing your question or uploading a clearer satellite image."
            )
            confidence = 0.0
            confidence_level = "low"

        return {
            "answer": cleaned,
            "confidence_score": confidence,
            "confidence_level": confidence_level,
            "processing_time_sec": elapsed,
            "preprocessed_size": list(prepared_img.size),
            "pipeline_trace": {
                "image_encoder": self.architecture["vision_encoder"],
                "text_encoder": self.architecture["text_encoder"],
                "vision_language_matching": self.architecture["fusion_mechanism"],
                "details": image_tokens_info,
                "turns_used": len(history or []) + 1,
            },
        }

    def _build_chat_messages(
        self,
        question: str,
        history: list[dict[str, str]],
    ) -> list[dict[str, Any]]:
        """Attach the satellite image to the first user turn and preserve recent conversation context."""
        messages: list[dict[str, Any]] = [
            {
                "role": "system",
                "content": [{"type": "text", "text": SYSTEM_PROMPT}],
            }
        ]
        # Keep the last 4 Q&A pairs so CPU context stays responsive and focused
        recent_history = history[-8:]
        if recent_history:
            image_attached = False
            for msg in recent_history:
                role = msg.get("role", "user")
                text = (msg.get("content") or "").strip()
                if not text:
                    continue
                if role == "user" and not image_attached:
                    messages.append(
                        {
                            "role": "user",
                            "content": [
                                {"type": "image"},
                                {"type": "text", "text": text},
                            ],
                        }
                    )
                    image_attached = True
                else:
                    messages.append(
                        {
                            "role": role,
                            "content": [{"type": "text", "text": text}],
                        }
                    )
            if not image_attached:
                messages.append(
                    {
                        "role": "user",
                        "content": [
                            {"type": "image"},
                            {"type": "text", "text": question},
                        ],
                    }
                )
            else:
                messages.append(
                    {
                        "role": "user",
                        "content": [{"type": "text", "text": question}],
                    }
                )
        else:
            messages.append(
                {
                    "role": "user",
                    "content": [
                        {"type": "image"},
                        {"type": "text", "text": question},
                    ],
                }
            )
        return messages

    @staticmethod
    def _clean_answer(text: str) -> str:
        t = text.strip()
        for prefix in ("Assistant:", "AI:", "Answer:"):
            if t.startswith(prefix):
                t = t[len(prefix):].strip()
        return t


class ZeroShotObjectDetector:
    """Optional real zero-shot object detector using Grounding DINO via Hugging Face."""

    def __init__(self, model_id: str | None = None) -> None:
        self.model_id = (model_id or os.getenv("SATQUERY_DETECTOR_MODEL_ID") or DEFAULT_DETECTOR_ID).strip()
        self.status: str = "not_loaded"
        self.error: str | None = None
        self.device: str = "cpu"
        self._model = None
        self._processor = None
        self._lock = threading.Lock()

    def get_info(self) -> dict[str, Any]:
        return {
            "model_id": self.model_id,
            "status": self.status,
            "ready": self.status == "ready",
            "device": self.device,
            "error": self.error,
        }

    def load(self) -> None:
        if self.status == "ready" and self._model is not None:
            return
        with self._lock:
            if self.status == "ready" and self._model is not None:
                return
            self.status = "loading"
            self.error = None
            try:
                import torch
                from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor

                self.device = "cuda" if torch.cuda.is_available() else "cpu"
                logger.info("Loading zero-shot detector '%s' on %s...", self.model_id, self.device)
                self._processor = AutoProcessor.from_pretrained(self.model_id)
                self._model = AutoModelForZeroShotObjectDetection.from_pretrained(
                    self.model_id
                ).to(self.device)
                self._model.eval()
                self.status = "ready"
            except ImportError as exc:
                self.status = "error"
                self.error = (
                    "Optional Grounding DINO object detection requires local PyTorch/Transformers "
                    "(not included in lightweight Render Free mode). Use OpenCV Spectral Masks here "
                    "or run the full backend locally for ML bounding boxes."
                )
                logger.warning(self.error)
                raise RuntimeError(self.error) from exc
            except Exception as exc:
                self.status = "error"
                self.error = f"Failed to load object detector '{self.model_id}': {exc}"
                logger.exception(self.error)
                raise RuntimeError(self.error) from exc

    def detect(
        self,
        image: Image.Image,
        labels: list[str] | None = None,
        box_threshold: float = 0.28,
        text_threshold: float = 0.24,
    ) -> dict[str, Any]:
        """Run genuine open-vocabulary bounding-box detection. Returns [] if nothing matches."""
        if self.status != "ready":
            self.load()

        import torch

        query_labels = labels or [
            "building",
            "road",
            "tree",
            "vegetation",
            "water body",
            "agricultural field",
        ]
        # Grounding DINO expects dot-separated lowercase phrases ending with a period
        text_prompt = ". ".join(lbl.strip().lower() for lbl in query_labels if lbl.strip()) + "."

        prepared_img = preprocess_for_vlm(image, max_side=800)
        w, h = prepared_img.size

        t0 = time.perf_counter()
        with self._lock, torch.inference_mode():
            inputs = self._processor(
                images=prepared_img,
                text=text_prompt,
                return_tensors="pt",
            ).to(self.device)
            outputs = self._model(**inputs)

            post_fn = self._processor.post_process_grounded_object_detection
            sig = inspect.signature(post_fn)
            post_kwargs: dict[str, Any] = {
                "outputs": outputs,
                "input_ids": inputs.input_ids,
                "target_sizes": [(h, w)],
            }
            if "threshold" in sig.parameters:
                post_kwargs["threshold"] = box_threshold
            elif "box_threshold" in sig.parameters:
                post_kwargs["box_threshold"] = box_threshold
            if "text_threshold" in sig.parameters:
                post_kwargs["text_threshold"] = text_threshold

            results = post_fn(**post_kwargs)[0]

        elapsed = round(time.perf_counter() - t0, 2)
        color_palette = {
            "building": "#fb923c",
            "road": "#facc15",
            "tree": "#22c55e",
            "vegetation": "#4ade80",
            "water": "#38bdf8",
            "agricultural": "#a3e635",
            "field": "#a3e635",
        }

        detections: list[dict[str, Any]] = []
        boxes = results.get("boxes", [])
        scores = results.get("scores", [])
        raw_labels = results.get("text_labels", results.get("labels", []))

        for box, score, label in zip(boxes, scores, raw_labels):
            x1, y1, x2, y2 = [float(v) for v in box.tolist()]
            # Clamp strictly inside image bounds
            x1, y1 = max(0.0, x1), max(0.0, y1)
            x2, y2 = min(float(w), x2), min(float(h), y2)
            if x2 <= x1 or y2 <= y1:
                continue
            label_str = str(label).strip() or "object"
            color = "#60a5fa"
            for key, col in color_palette.items():
                if key in label_str.lower():
                    color = col
                    break
            detections.append(
                {
                    "label": label_str,
                    "confidence": round(float(score.item()), 3),
                    "color": color,
                    "source": self.model_id,
                    "is_ml_detection": True,
                    "box_normalized": [
                        round(x1 / w, 4),
                        round(y1 / h, 4),
                        round(x2 / w, 4),
                        round(y2 / h, 4),
                    ],
                }
            )

        detections.sort(key=lambda d: d["confidence"], reverse=True)
        detections = detections[:30]

        return {
            "model_id": self.model_id,
            "query_labels": query_labels,
            "box_threshold": box_threshold,
            "processing_time_sec": elapsed,
            "detections": detections,
            "count": len(detections),
            "note": (
                f"Detected {len(detections)} region(s) using {self.model_id}."
                if detections
                else "No objects exceeded the confidence threshold for the requested labels."
            ),
        }


vlm_manager = SatQueryVLMManager()
detector_manager = ZeroShotObjectDetector()
