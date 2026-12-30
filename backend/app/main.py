from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .routes.recognition import router as recognition_router

app = FastAPI(
    title="InkMind AI OCR Backend",
    description="Modular Python FastAPI backend with OpenCV image enhancement and EasyOCR/TrOCR handwriting recognition.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(recognition_router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "InkMind AI FastAPI Backend",
        "provider": settings.ocr_provider,
    }
