from typing import Any, Dict, List
import cv2
import easyocr
import numpy as np
from .ocr_base import BaseOCRProvider


class EasyOCRProvider(BaseOCRProvider):
    name = "EasyOCR (Open-Source)"

    def __init__(self, languages: List[str] | None = None):
        self._reader = easyocr.Reader(languages or ["en"], gpu=False)

    def recognize(self, image_bytes: bytes) -> Dict[str, Any]:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Unable to decode image for EasyOCR.")

        h, w = img.shape[:2]
        raw_results = self._reader.readtext(img, detail=1, paragraph=False)

        tokens: List[Dict[str, Any]] = []
        lines: List[Dict[str, Any]] = []
        confs: List[float] = []

        # Sort top-to-bottom then left-to-right
        sorted_items = sorted(
            raw_results,
            key=lambda item: (min(pt[1] for pt in item[0]), min(pt[0] for pt in item[0])),
        )

        line_idx = 0
        prev_y_center = None
        current_line_words: List[str] = []
        current_line_boxes: List[List[int]] = []

        for bbox, text, conf in sorted_items:
            cleaned = (text or "").strip()
            if not cleaned:
                continue

            xs = [pt[0] for pt in bbox]
            ys = [pt[1] for pt in bbox]
            xmin = int(max(0, min(1000, round(min(xs) / w * 1000))))
            xmax = int(max(xmin + 1, min(1000, round(max(xs) / w * 1000))))
            ymin = int(max(0, min(1000, round(min(ys) / h * 1000))))
            ymax = int(max(ymin + 1, min(1000, round(max(ys) / h * 1000))))
            y_center = (ymin + ymax) / 2.0

            if prev_y_center is not None and abs(y_center - prev_y_center) > 35:
                lines.append({
                    "text": " ".join(current_line_words),
                    "lineIndex": line_idx,
                    "box_2d": [
                        min(b[0] for b in current_line_boxes),
                        min(b[1] for b in current_line_boxes),
                        max(b[2] for b in current_line_boxes),
                        max(b[3] for b in current_line_boxes),
                    ],
                })
                line_idx += 1
                current_line_words = []
                current_line_boxes = []

            prev_y_center = y_center
            current_line_words.append(cleaned)
            current_line_boxes.append([ymin, xmin, ymax, xmax])

            score = round(float(conf), 4)
            confs.append(score)

            # Split multi-word boxes proportionally so single-word/char search works tightly
            sub_words = cleaned.split()
            total_len = len(cleaned)
            cursor = 0
            for sw in sub_words:
                pos = cleaned.find(sw, cursor)
                box_w = xmax - xmin
                sx1 = int(round(xmin + (pos / max(1, total_len)) * box_w))
                sx2 = int(round(xmin + ((pos + len(sw)) / max(1, total_len)) * box_w))
                tokens.append({
                    "text": sw,
                    "confidence": score,
                    "lineIndex": line_idx,
                    "box_2d": [ymin, sx1, ymax, max(sx1 + 1, sx2)],
                })
                cursor = pos + len(sw)

        if current_line_words:
            lines.append({
                "text": " ".join(current_line_words),
                "lineIndex": line_idx,
                "box_2d": [
                    min(b[0] for b in current_line_boxes),
                    min(b[1] for b in current_line_boxes),
                    max(b[2] for b in current_line_boxes),
                    max(b[3] for b in current_line_boxes),
                ],
            })

        full_text = "\n".join(l["text"] for l in lines)
        avg_conf = round(sum(confs) / len(confs), 4) if confs else None

        return {
            "fullText": full_text,
            "lines": lines,
            "tokens": tokens,
            "overallConfidence": avg_conf,
            "language": "English",
            "handwritingStyle": "Detected via EasyOCR",
            "provider": self.name,
            "imageWidth": w,
            "imageHeight": h,
        }
