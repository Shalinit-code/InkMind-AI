from abc import ABC, abstractmethod
from typing import Any, Dict


class BaseOCRProvider(ABC):
    name: str

    @abstractmethod
    def recognize(self, image_bytes: bytes) -> Dict[str, Any]:
        """Run OCR on image bytes and return normalized lines, tokens, fullText, and confidence."""
        raise NotImplementedError
