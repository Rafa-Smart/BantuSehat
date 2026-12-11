from functools import lru_cache

from app.application.ports.image_inspector import ImageInspector
from app.infrastructure.media.pillow_image_inspector import PillowImageInspector


@lru_cache(maxsize=1)
def get_image_inspector() -> ImageInspector:
    return PillowImageInspector()
