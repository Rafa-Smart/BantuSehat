from abc import ABC, abstractmethod
from typing import Any, Tuple


class BaseMedicalImageProcessor(ABC):
    """Port aplikasi untuk validasi, sanitasi, dan anotasi citra medis."""

    @abstractmethod
    def strip_exif_and_normalize(self, image_bytes: bytes) -> Tuple[bytes, Any]:
        raise NotImplementedError

    @abstractmethod
    def check_image_quality(self, image: Any) -> Tuple[bool, str]:
        raise NotImplementedError

    @abstractmethod
    def generate_focus_overlay(
        self, base_img: Any, focal_box: Tuple[int, int, int, int]
    ) -> bytes:
        """Render kotak perkiraan fokus model; bukan heatmap atau penjelasan kausal."""
        raise NotImplementedError
