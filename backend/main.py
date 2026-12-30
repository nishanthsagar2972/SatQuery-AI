"""
SatQuery AI - FastAPI Backend Server

REST Endpoints:
  GET    /health                       - Backend server & AI model status
  POST   /load-model                   - Trigger VLM preloading
  POST   /upload-image                 - Upload & validate satellite image + spectral analysis
  POST   /analyze-image                - Ask a question (supports image_id or direct multipart file)
  POST   /follow-up                    - Ask a contextual follow-up question on the same image
  POST   /detect-objects               - Optional real Grounding DINO zero-shot bounding boxes
  GET    /spectral-analysis/{image_id} - Retrieve RGB spectral masks & downloadable annotated PNG
  DELETE /session/{session_id}         - Clear chat session context
  DELETE /image/{image_id}             - Remove uploaded image and associated sessions
  GET    /history                      - List saved analysis history
  DELETE /history/{entry_id}           - Delete a single history entry
  DELETE /history                      - Clear all history
"""

from __future__ import annotations

import logging
import os
import threading
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

load_dotenv()

from ai_model import detector_manager, vlm_manager  # noqa: E402
from image_processing import (  # noqa: E402
    MAX_UPLOAD_MB,
    ImageValidationError,
    compute_spectral_analysis,
    validate_and_load_image,
)
from question_answering import (  # noqa: E402
    UPLOAD_DIR,
    run_object_detection,
    run_visual_qa,
    sessions,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("satquery.api")

START_TIME = time.time()


def _preload_models_bg() -> None:
    if os.getenv("SATQUERY_PRELOAD_MODEL", "false").strip().lower() == "true":
        try:
            vlm_manager.load()
        except Exception as exc:
            logger.warning("Background VLM preload failed: %s", exc)
    if os.getenv("SATQUERY_ENABLE_DETECTOR", "false").strip().lower() == "true":
        try:
            detector_manager.load()
        except Exception as exc:
            logger.warning("Background detector preload failed: %s", exc)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    if (
        os.getenv("SATQUERY_PRELOAD_MODEL", "false").strip().lower() == "true"
        or os.getenv("SATQUERY_ENABLE_DETECTOR", "false").strip().lower() == "true"
    ):
        threading.Thread(target=_preload_models_bg, daemon=True).start()
    yield


app = FastAPI(
    title="SatQuery AI API",
    description="AI-Powered Natural Language Question Answering for Satellite Images",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled server exception: %s", exc)
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal Server Error",
            "detail": "An unexpected error occurred while processing your request.",
        },
    )


class FollowUpRequest(BaseModel):
    session_id: str | None = Field(default=None, description="Existing conversation session ID")
    image_id: str = Field(..., min_length=1, description="Uploaded satellite image ID")
    question: str = Field(..., min_length=1, description="Follow-up natural language question")


class DetectObjectsRequest(BaseModel):
    image_id: str = Field(..., min_length=1)
    labels: list[str] | None = Field(
        default=None,
        description="Optional list of remote-sensing object categories to detect",
    )
    box_threshold: float = Field(default=0.28, ge=0.1, le=0.9)


def _save_validated_upload(raw_bytes: bytes, filename: str, content_type: str | None) -> dict[str, Any]:
    rgb_img, metadata = validate_and_load_image(raw_bytes, filename, content_type)
    image_id = uuid.uuid4().hex[:16]
    ext = Path(filename).suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png"}:
        ext = ".png" if metadata["format"] == "PNG" else ".jpg"
    stored_filename = f"{image_id}{ext}"
    file_path = UPLOAD_DIR / stored_filename

    file_path.write_bytes(raw_bytes)
    spectral = compute_spectral_analysis(rgb_img)

    record = sessions.register_image(
        image_id=image_id,
        stored_filename=stored_filename,
        file_path=file_path,
        metadata=metadata,
        spectral=spectral,
    )
    return record


@app.get("/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "SatQuery AI Backend",
        "version": "1.0.0",
        "uptime_sec": round(time.time() - START_TIME, 1),
        "max_upload_mb": MAX_UPLOAD_MB,
        "vlm": vlm_manager.get_info(),
        "detector": detector_manager.get_info(),
    }


@app.post("/load-model")
def trigger_model_load() -> dict[str, Any]:
    if vlm_manager.status == "ready":
        return {"status": "ready", "message": "Vision-language model is already loaded.", "vlm": vlm_manager.get_info()}
    if vlm_manager.status == "loading":
        return {"status": "loading", "message": "Vision-language model is currently loading.", "vlm": vlm_manager.get_info()}

    def _loader() -> None:
        try:
            vlm_manager.load()
        except Exception as exc:
            logger.error("Manual model load failed: %s", exc)

    threading.Thread(target=_loader, daemon=True).start()
    return {
        "status": "loading",
        "message": f"Started loading {vlm_manager.model_id} in the background.",
        "vlm": vlm_manager.get_info(),
    }


@app.post("/upload-image")
async def upload_image(file: UploadFile = File(...)) -> dict[str, Any]:
    try:
        raw_bytes = await file.read()
        record = _save_validated_upload(raw_bytes, file.filename or "image.png", file.content_type)
        session_id, _ = sessions.get_or_create_session(record["image_id"])
        return {
            "status": "success",
            "message": "Satellite image uploaded and preprocessed successfully.",
            "image_id": record["image_id"],
            "session_id": session_id,
            "preview_url": record["preview_url"],
            "metadata": record["metadata"],
            "spectral": record["spectral"],
            "uploaded_at": record["uploaded_at"],
        }
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Image upload failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Failed to process uploaded image: {exc}") from exc


@app.post("/analyze-image")
async def analyze_image(
    question: str = Form(...),
    image_id: str | None = Form(default=None),
    session_id: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
) -> dict[str, Any]:
    """
    Analyze a satellite image with a natural language question.
    Accepts either an existing `image_id` (from /upload-image) or a direct multipart `file`.
    """
    clean_question = (question or "").strip()
    if not clean_question:
        raise HTTPException(status_code=400, detail="Please enter a natural language question.")

    active_image_id = (image_id or "").strip() or None

    if file is not None and (file.filename or ""):
        try:
            raw_bytes = await file.read()
            record = _save_validated_upload(raw_bytes, file.filename, file.content_type)
            active_image_id = record["image_id"]
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not active_image_id:
        raise HTTPException(status_code=400, detail="No satellite image uploaded. Please upload an image first.")

    try:
        result = run_visual_qa(
            image_id=active_image_id,
            question=clean_question,
            session_id=session_id,
            is_follow_up=False,
        )
        return {"status": "success", **result}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("AI inference failed: %s", exc)
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {exc}",
        ) from exc


@app.post("/follow-up")
def follow_up_question(payload: FollowUpRequest) -> dict[str, Any]:
    """Answer a follow-up question while maintaining context on the same satellite image."""
    clean_question = payload.question.strip()
    if not clean_question:
        raise HTTPException(status_code=400, detail="Follow-up question cannot be empty.")

    try:
        result = run_visual_qa(
            image_id=payload.image_id.strip(),
            question=clean_question,
            session_id=payload.session_id,
            is_follow_up=True,
        )
        return {"status": "success", **result}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Follow-up inference failed: %s", exc)
        raise HTTPException(
            status_code=500,
            detail=f"Follow-up AI analysis failed: {exc}",
        ) from exc


@app.post("/detect-objects")
def detect_objects(payload: DetectObjectsRequest) -> dict[str, Any]:
    """Run genuine open-vocabulary zero-shot object detection using Grounding DINO."""
    try:
        result = run_object_detection(
            image_id=payload.image_id.strip(),
            labels=payload.labels,
            box_threshold=payload.box_threshold,
        )
        return {"status": "success", **result}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Object detection failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Object detection failed: {exc}") from exc


@app.get("/spectral-analysis/{image_id}")
def get_spectral_analysis(image_id: str) -> dict[str, Any]:
    record = sessions.get_image_record(image_id)
    if not record:
        raise HTTPException(status_code=404, detail="Uploaded image not found.")
    return {
        "status": "success",
        "image_id": image_id,
        "spectral": record["spectral"],
        "detections": record.get("detections"),
    }


@app.delete("/session/{session_id}")
def clear_session(session_id: str) -> dict[str, Any]:
    sessions.clear_session(session_id)
    return {"status": "success", "message": "Conversation history cleared."}


@app.delete("/image/{image_id}")
def delete_image(image_id: str) -> dict[str, Any]:
    removed = sessions.remove_image(image_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Image not found.")
    return {"status": "success", "message": "Uploaded image removed."}


@app.get("/history")
def get_history() -> dict[str, Any]:
    return {"status": "success", "entries": sessions.list_history()}


@app.delete("/history/{entry_id}")
def delete_history_item(entry_id: str) -> dict[str, Any]:
    if not sessions.delete_history_entry(entry_id):
        raise HTTPException(status_code=404, detail="History entry not found.")
    return {"status": "success", "message": "History entry deleted."}


@app.delete("/history")
def clear_all_history() -> dict[str, Any]:
    sessions.clear_history()
    return {"status": "success", "message": "All analysis history cleared."}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=os.getenv("SATQUERY_HOST", "127.0.0.1"),
        port=int(os.getenv("SATQUERY_PORT", "8000")),
        reload=True,
    )
