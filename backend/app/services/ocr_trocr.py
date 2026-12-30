import io
from typing import Any, Dict, List
import cv2
import numpy as np
from PIL import Image
from transformers import TrOCRProcessor, VisionEncoderDecoderModel
from .ocr_base import BaseOCRProvider


class TrOCRProvider(BaseOCRProvider):
    name = "TrOCR Handwritten (Hugging Face)"

    def __init__(self, model_name: str = "microsoft/trocr-base-handwritten"):
        self._processor = TrOCRProcessor.from_pretrained(model_name)
        self._model = VisionEncoderDecoderModel.from_pretrained(model_name)

    def _segment_lines(self, image_bgr: np.ndarray) -> List[tuple[int, int, int, int, np.ndarray]]:
        h, w = image_bgr.shape[:2]
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)[1]
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(15, w // 12), 4))
        dilated = cv2.dilate(thresh, kernel, iterations=2)
        contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        regions = []
        for cnt in contours:
            x, y, cw, ch = cv2.boundingRect(cnt)
            if ch < 14 or cw < 24:
                continue
            pad = 6
            y1, y2 = max(0, y - pad), min(h, y + ch + pad)
            x1, x2 = max(0, x - pad), min(w, x + cw + pad)
            regions.append((y1, x1, y2, x2, image_bgr[y1:y2, x1:x2]))

        regions.sort(key=lambda r: r[0])
        if not regions:
            regions.append((0, 0, h, w, image_bgr))
        return regions

    def recognize(self, image_bytes: bytes) -> Dict[str, Any]:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Unable to decode image for TrOCR.")

        h, w = img.shape[:2]
        line_regions = self._segment_lines(img)
        lines: List[Dict[str, Any]] = []
        tokens: List[Dict[str, Any]] = []

        for idx, (y1, x1, y2, x2, crop) in enumerate(line_regions):
            rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
            pil_img = Image.fromarray(rgb)
            pixel_values = self._processor(images=pil_img, return_tensors="pt").pixel_values
            generated_ids = self._model.generate(pixel_values)
            line_text = self._processor.batch_decode(generated_ids, skip_special_tokens=True)[0].strip()
            if not line_text:
                continue

            ny1 = int(round(y1 / h * 1000))
            nx1 = int(round(x1 / w * 1000))
            ny2 = int(round(y2 / h * 1000))
            nx2 = int(round(x2 / w * 1000))

            lines.append({
                "text": line_text,
                "lineIndex": idx,
                "box_2d": [ny1, nx1, ny2, nx2],
            })

            total_len = max(1, len(line_text))
            box_w = nx2 - nx1
            cursor = 0
            for word in line_text.split():
                pos = line_text.find(word, cursor)
                sx1 = int(round(nx1 + (pos / total_len) * box_w))
                sx2 = int(round(nx1 + ((pos + len(word)) / total_len) * box_w))
                tokens.append({
                    "text": word,
                    "confidence": None,
                    "lineIndex": idx,
                    "box_2d": [ny1, sx1, ny2, max(sx1 + 1, sx2)],
                })
                cursor = pos + len(word)

        return {
            "fullText": "\n".join(l["text"] for l in lines),
            "lines": lines,
            "tokens": tokens,
            "overallConfidence": None,
            "language": "English",
            "handwritingStyle": "Handwritten (TrOCR)",
            "provider": self.name,
            "imageWidth": w,
            "imageHeight": h,
        }
