"""Media composition: the image inspector adapter (Pillow) behind the ImageInspector port."""

from functools import lru_cache

from app.application.ports.image_inspector import ImageInspector
from app.infrastructure.media.pillow_image_inspector import PillowImageInspector


# maxsize=1 is equivalent to lru_cache() here: the provider takes no arguments.
@lru_cache(maxsize=1)
def get_image_inspector() -> ImageInspector:
    return PillowImageInspector()
