import base64
from dataclasses import dataclass
from typing import List, Tuple
import cv2
import numpy as np


@dataclass
class EnhancementOptions:
    grayscale: bool = False
    denoise: bool = False
    sharpen: bool = False
    contrast: bool = False
    adaptive_threshold: bool = False
    auto_deskew: bool = False
    rotation_deg: float = 0.0
    threshold_block_size: int = 17
    contrast_gain: float = 1.35
    sharpen_amount: float = 0.7


def assess_blur(image_bgr: np.ndarray) -> Tuple[float, str, str]:
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY) if image_bgr.ndim == 3 else image_bgr
    variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    score = round(variance, 1)
    if score >= 180:
        return score, "Sharp", "Stroke edges are crisp. Minimal enhancement required."
    if score >= 70:
        return score, "Moderate", "Mild softness detected. Try contrast boost and sharpening."
    return score, "Blurry", "Low edge sharpness detected. Enable sharpening, contrast, and adaptive threshold."


def detect_skew_angle(image_bgr: np.ndarray) -> float:
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY) if image_bgr.ndim == 3 else image_bgr
    gray = cv2.bitwise_not(gray)
    thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)[1]
    coords = np.column_stack(np.where(thresh > 0))
    if coords.size == 0:
        return 0.0
    angle = cv2.minAreaRect(coords)[-1]
    if angle < -45:
        angle = -(90 + angle)
    else:
        angle = -angle
    return round(float(angle), 2) if 0.5 <= abs(angle) <= 25 else 0.0


def rotate_image(image: np.ndarray, angle_deg: float) -> np.ndarray:
    h, w = image.shape[:2]
    center = (w // 2, h // 2)
    matrix = cv2.getRotationMatrix2D(center, angle_deg, 1.0)
    return cv2.warpAffine(
        image,
        matrix,
        (w, h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )


def enhance_image(image_bytes: bytes, opts: EnhancementOptions):
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Unable to decode uploaded image bytes.")

    blur_before_score, blur_before_label, blur_rec = assess_blur(img)
    applied: List[str] = []
    skew_deg = 0.0

    work = img.copy()

    if opts.auto_deskew:
        skew_deg = detect_skew_angle(work)
        if abs(skew_deg) >= 0.5:
            work = rotate_image(work, skew_deg)
            applied.append(f"Auto skew correction ({skew_deg:+.1f} deg)")

    if abs(opts.rotation_deg) >= 0.1:
        work = rotate_image(work, opts.rotation_deg)
        applied.append(f"Manual rotation ({opts.rotation_deg:.1f} deg)")

    if opts.grayscale or opts.adaptive_threshold:
        work = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
        if opts.grayscale:
            applied.append("Grayscale conversion")

    if opts.denoise:
        if work.ndim == 2:
            work = cv2.fastNlMeansDenoising(work, h=10)
        else:
            work = cv2.fastNlMeansDenoisingColored(work, h=8, hColor=8)
        applied.append("Noise removal (fastNlMeansDenoising)")

    if opts.contrast:
        if work.ndim == 2:
            clahe = cv2.createCLAHE(clipLimit=max(1.0, opts.contrast_gain * 1.6), tileGridSize=(8, 8))
            work = clahe.apply(work)
        else:
            lab = cv2.cvtColor(work, cv2.COLOR_BGR2LAB)
            l_chan, a_chan, b_chan = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=max(1.0, opts.contrast_gain * 1.6), tileGridSize=(8, 8))
            l_chan = clahe.apply(l_chan)
            work = cv2.cvtColor(cv2.merge((l_chan, a_chan, b_chan)), cv2.COLOR_LAB2BGR)
        applied.append("Contrast enhancement (CLAHE)")

    if opts.sharpen:
        amount = max(0.1, min(1.5, opts.sharpen_amount))
        kernel = np.array(
            [
                [0, -amount, 0],
                [-amount, 1 + 4 * amount, -amount],
                [0, -amount, 0],
            ],
            dtype=np.float32,
        )
        work = cv2.filter2D(work, -1, kernel)
        applied.append("Unsharp-mask sharpening")

    if opts.adaptive_threshold:
        if work.ndim == 3:
            work = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
        block = max(3, int(opts.threshold_block_size))
        if block % 2 == 0:
            block += 1
        work = cv2.adaptiveThreshold(
            work,
            255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY,
            block,
            11,
        )
        applied.append(f"Adaptive thresholding (block={block})")

    blur_after_score, blur_after_label, _ = assess_blur(work)
    ok, png_buf = cv2.imencode(".png", work)
    if not ok:
        raise ValueError("Failed to encode enhanced image.")

    enhanced_bytes = png_buf.tobytes()
    data_url = f"data:image/png;base64,{base64.b64encode(enhanced_bytes).decode('ascii')}"
    h, w = work.shape[:2]

    return {
        "enhanced_bytes": enhanced_bytes,
        "data_url": data_url,
        "width": int(w),
        "height": int(h),
        "blur_before": {"score": blur_before_score, "label": blur_before_label, "recommendation": blur_rec},
        "blur_after": {"score": blur_after_score, "label": blur_after_label},
        "detected_skew_deg": skew_deg,
        "applied_steps": applied,
    }
