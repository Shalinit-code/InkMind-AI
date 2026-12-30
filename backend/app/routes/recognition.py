import base64
import re
import time
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ..config import settings
from ..services.enhancer import EnhancementOptions, enhance_image
from ..services.ocr_base import BaseOCRProvider
from ..services.search import find_matches

router = APIRouter(prefix="/api/recognition", tags=["recognition"])

_provider_instance: Optional[BaseOCRProvider] = None


def get_ocr_provider() -> BaseOCRProvider:
    global _provider_instance
    if _provider_instance is not None:
        return _provider_instance

    if settings.ocr_provider.lower() == "trocr":
        from ..services.ocr_trocr import TrOCRProvider
        _provider_instance = TrOCRProvider(settings.trocr_model)
    else:
        from ..services.ocr_easyocr import EasyOCRProvider
        _provider_instance = EasyOCRProvider(["en"])
    return _provider_instance


def decode_data_url(data_url: str) -> tuple[bytes, str]:
    match = re.match(r"^data:(image/(?:jpeg|jpg|png|webp));base64,(.+)$", data_url, re.IGNORECASE | re.DOTALL)
    if not match:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload.")
    mime = match.group(1).lower()
    raw = base64.b64decode(match.group(2))
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"Image exceeds {settings.max_upload_mb} MB limit.")
    return raw, mime


def compute_stats(text: str) -> Dict[str, Any]:
    upper = sum(1 for c in text if "A" <= c <= "Z")
    lower = sum(1 for c in text if "a" <= c <= "z")
    digits = sum(1 for c in text if "0" <= c <= "9")
    spaces = sum(1 for c in text if c.isspace())
    symbols = [c for c in text if not c.isalnum() and not c.isspace()]
    numbers = re.findall(r"\d+(?:[.,]\d+)?", text)
    lines = [l for l in text.splitlines() if l.strip()]
    words = [w for w in text.split() if w]
    return {
        "totalChars": len(text),
        "nonSpaceChars": len(text) - spaces,
        "letters": upper + lower,
        "uppercaseLetters": upper,
        "lowercaseLetters": lower,
        "digits": digits,
        "words": len(words),
        "lines": len(lines),
        "spaces": spaces,
        "punctuationAndSymbols": len(symbols),
        "numbersFound": numbers,
        "symbolsFound": list(dict.fromkeys(symbols)),
        "uniqueChars": len(set(c for c in text if not c.isspace())),
    }


class ProcessRequest(BaseModel):
    imageData: str
    enhancedImageData: Optional[str] = None
    useEnhancedForOcr: bool = False
    filename: str = "handwriting.png"
    title: str = "Handwriting Scan"
    enhancementOptions: Optional[Dict[str, Any]] = None


class EnhanceRequest(BaseModel):
    imageData: str
    options: Dict[str, Any] = {}


class SearchRequest(BaseModel):
    query: str
    caseSensitive: bool = False
    tokens: List[Dict[str, Any]] = []


@router.post("/enhance")
def enhance_endpoint(req: EnhanceRequest):
    raw_bytes, _ = decode_data_url(req.imageData)
    o = req.options or {}
    opts = EnhancementOptions(
        grayscale=bool(o.get("grayscale")),
        denoise=bool(o.get("denoise")),
        sharpen=bool(o.get("sharpen")),
        contrast=bool(o.get("contrast")),
        adaptive_threshold=bool(o.get("adaptiveThreshold")),
        auto_deskew=bool(o.get("autoDeskew")),
        rotation_deg=float(o.get("rotationDeg", 0.0)),
        threshold_block_size=int(o.get("thresholdBlockSize", 17)),
        contrast_gain=float(o.get("contrastGain", 1.35)),
        sharpen_amount=float(o.get("sharpenAmount", 0.7)),
    )
    result = enhance_image(raw_bytes, opts)
    result.pop("enhanced_bytes", None)
    return result


@router.post("/process")
def process_endpoint(req: ProcessRequest):
    start = time.time()
    orig_bytes, orig_mime = decode_data_url(req.imageData)

    ocr_bytes = orig_bytes
    if req.useEnhancedForOcr and req.enhancedImageData:
        ocr_bytes, _ = decode_data_url(req.enhancedImageData)

    provider = get_ocr_provider()
    ocr = provider.recognize(ocr_bytes)
    elapsed_ms = int((time.time() - start) * 1000)
    full_text = ocr.get("fullText", "")

    return {
        "title": req.title,
        "originalFilename": req.filename,
        "originalMime": orig_mime,
        "originalImageData": req.imageData,
        "enhancedImageData": req.enhancedImageData,
        "extractedText": full_text,
        "editedText": full_text,
        "confidence": ocr.get("overallConfidence"),
        "processingTimeMs": elapsed_ms,
        "blurScore": None,
        "blurLabel": None,
        "provider": ocr.get("provider", provider.name),
        "handwritingStyle": ocr.get("handwritingStyle", ""),
        "language": ocr.get("language", "English"),
        "imageWidth": ocr.get("imageWidth", 0),
        "imageHeight": ocr.get("imageHeight", 0),
        "tokens": ocr.get("tokens", []),
        "lines": ocr.get("lines", []),
        "stats": compute_stats(full_text),
        "savedToCloud": False,
        "createdAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


@router.post("/search")
def search_endpoint(req: SearchRequest):
    matches = find_matches(req.tokens, req.query, req.caseSensitive)
    return {
        "query": req.query,
        "caseSensitive": req.caseSensitive,
        "count": len(matches),
        "matches": matches,
    }
