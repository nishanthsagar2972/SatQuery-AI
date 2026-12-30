# SatQuery AI — AI-Powered Natural Language Question Answering for Satellite Images

> **"Ask Questions. Explore Earth. Discover Insights."**

SatQuery AI is a full-stack B.Tech engineering project that enables users to upload satellite or remote-sensing images and ask natural language questions about them without requiring advanced GIS software or remote-sensing expertise.

It combines:
- **Modern React + Vite + Tailwind CSS** space-inspired glassmorphic UI
- **FastAPI + Python REST backend** with full validation and CORS
- **Real Pretrained Vision-Language Model inference** via PyTorch & Hugging Face Transformers (`HuggingFaceTB/SmolVLM-500M-Instruct` by default, or `Qwen/Qwen2.5-VL-3B-Instruct` via environment variable)
- **Real OpenCV / NumPy RGB spectral land-cover masks** (Vegetation, Water Bodies, Built-up/Roads) with downloadable annotated PNG export
- **Optional Zero-Shot Object Detection** via `IDEA-Research/grounding-dino-tiny` for genuine bounding boxes with confidence scores

---

## Project Folder Structure

```text
SatQuery-AI/
├── frontend/
│   ├── public/
│   │   └── samples/                  # Built-in satellite sample images (Explore page)
│   ├── src/
│   │   ├── assets/
│   │   │   └── earth-hero.jpg        # Landing page orbital satellite backdrop
│   │   ├── components/
│   │   │   ├── Navbar.jsx            # Navigation bar + live backend/model status
│   │   │   ├── ImageUpload.jsx       # Drag-and-drop uploader & validation
│   │   │   ├── ImageViewer.jsx       # Zoomable viewer, masks, optional ML boxes
│   │   │   ├── ChatInterface.jsx     # Multi-turn Q&A chat + suggested questions
│   │   │   └── Results.jsx           # Results summary, pipeline trace & spectral bars
│   │   ├── pages/
│   │   │   ├── Home.jsx              # Landing page
│   │   │   ├── Dashboard.jsx         # Main interactive analysis workspace
│   │   │   ├── Explore.jsx           # Ready-to-analyze satellite sample gallery
│   │   │   ├── History.jsx           # Persistent backend Q&A history
│   │   │   └── About.jsx             # Architecture, models, and API documentation
│   │   ├── services/
│   │   │   └── api.js                # Centralized FastAPI REST client
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── main.py                       # FastAPI server & REST API endpoints
│   ├── ai_model.py                   # Hugging Face VLM & optional Grounding DINO detector
│   ├── image_processing.py           # Validation, preprocessing & OpenCV spectral indices
│   ├── question_answering.py         # Session context, Q&A orchestration & history store
│   ├── requirements.txt
│   ├── .env.example
│   └── uploads/                      # Temporary uploaded image storage
│
└── README.md
```

---

## Features

1. **Satellite Image Upload** — Drag-and-drop or browse JPG/JPEG/PNG images (up to 20 MB), real format & corruption validation, metadata display (filename, dimensions, file size), replace/remove controls.
2. **Real Vision-Language Q&A** — Actual PyTorch + Hugging Face Transformers inference with multi-turn follow-up conversation context tied to the uploaded image.
3. **Token Confidence & Uncertainty Reporting** — Computes real mean top-token probability from model logits and warns users when counts are approximate or visual cues are ambiguous.
4. **Vision-Language Pipeline Inspector** — Displays the exact Image Encoder, Text Encoder, and Vision-Language Matching mechanism used by the active pretrained model.
5. **Interactive Image Visualization** — Zoom in/out/reset, toggleable OpenCV RGB spectral masks (`All Masks`, `Vegetation`, `Water`, `Built-up`), contour regions, optional on-demand **Grounding DINO** zero-shot bounding boxes, and downloadable annotated PNG export.
6. **Follow-Up Chat & Persistent History** — Ask multiple questions on the same image, copy AI answers, clear chat, start a new analysis, or browse/search saved analyses on the **History** page.

> **Transparency Note:** RGB JPG/PNG satellite images lack Near-Infrared (NIR) and Short-Wave Infrared (SWIR) bands. Therefore, the OpenCV spectral overlays are explicitly labeled as **RGB pixel-index approximations** (ExG, VARI, HSV, Canny edges), not certified GIS measurements. Bounding-box object detection only displays real detections above confidence threshold from Grounding DINO — no fake coordinates or hardcoded answers are ever used.

---

## Prerequisites

- **Python** 3.10+ (tested on Python 3.14)
- **Node.js** 18+ and **npm**
- **RAM**: 8 GB minimum (16 GB recommended for CPU VLM inference)
- **Internet connection** on first run to download pretrained Hugging Face model weights

---

## Installation & Setup

### 1. Backend Setup (FastAPI + PyTorch + Hugging Face)

Open a terminal inside `SatQuery-AI/backend`:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

Install dependencies:
```bash
pip install -r requirements.txt
```

*(Optional)* Configure environment variables by copying `.env.example` to `.env`:
```bash
cp .env.example .env
```

Start the FastAPI backend server:
```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Verify the server is live at [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) or interactive Swagger docs at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Frontend Setup (React + Vite + Tailwind CSS)

Open a second terminal inside `SatQuery-AI/frontend`:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser. Vite automatically proxies `/api/*` and `/uploads/*` requests to `http://127.0.0.1:8000`.

---

## AI Model Configuration

Set `SATQUERY_MODEL_ID` in `backend/.env` (or as a shell environment variable) to switch between pretrained Hugging Face Vision-Language Models:

| Model ID | Size | Hardware Recommendation | Notes |
|---|---|---|---|
| `HuggingFaceTB/SmolVLM-500M-Instruct` | ~1 GB | CPU / GPU (**Default**) | Fast local CPU inference, full multi-turn chat |
| `HuggingFaceTB/SmolVLM-Instruct` | ~4 GB | GPU or 16 GB+ RAM | Stronger visual detail than 500M |
| `Qwen/Qwen2.5-VL-3B-Instruct` | ~6 GB | GPU recommended | High-accuracy multimodal satellite reasoning |
| `Salesforce/blip-vqa-base` | ~1.5 GB | CPU / GPU | Classic concise VQA (single-turn) |

Optional zero-shot object detector:
- `SATQUERY_DETECTOR_MODEL_ID=IDEA-Research/grounding-dino-tiny` (loaded on demand when clicking **AI Object Detection** in the Image Viewer, or preloaded if `SATQUERY_ENABLE_DETECTOR=true`).

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Backend server health, uptime, VLM and detector status |
| `POST` | `/load-model` | Manually trigger background VLM loading |
| `POST` | `/upload-image` | Upload & validate satellite image, compute OpenCV spectral masks |
| `POST` | `/analyze-image` | Run real VLM inference (`image_id` or multipart `file` + `question`) |
| `POST` | `/follow-up` | Multi-turn follow-up question retaining session context |
| `POST` | `/detect-objects` | Optional real Grounding DINO zero-shot object detection |
| `GET` | `/spectral-analysis/{image_id}` | Fetch spectral overlays and downloadable annotated PNG |
| `DELETE` | `/session/{session_id}` | Clear conversation context |
| `DELETE` | `/image/{image_id}` | Remove uploaded image and associated sessions |
| `GET` | `/history` | Retrieve persisted analysis history |
| `DELETE` | `/history/{entry_id}` | Delete a single history record |
| `DELETE` | `/history` | Clear all analysis history |

---

## Quick Troubleshooting

- **Backend Offline banner in UI:** Ensure `uvicorn main:app --reload` is running on port `8000`.
- **First query takes longer:** The backend lazily downloads and caches the Hugging Face VLM weights on the first request (subsequent queries reuse cached weights in memory). Click **Preload Model** on the Dashboard to load weights before querying.
- **Large images:** Upload limit defaults to 20 MB (`SATQUERY_MAX_UPLOAD_MB`). Images are automatically resized before VLM inference while preserving full display resolution.
- **Changing backend URL:** Set `VITE_API_URL=http://your-host:8000` in `frontend/.env` for production builds.
