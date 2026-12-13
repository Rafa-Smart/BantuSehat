from io import BytesIO
import warnings

from PIL import Image, UnidentifiedImageError

from app.application.ports.image_inspector import InvalidImageError
from app.application.services.community.constants import CommunityError

MAX_IMAGE_PIXELS = 40_000_000


class PillowImageInspector:
    def verify_signature(self, data: bytes, extension: str) -> None:
        """Verify the actual image container and reject oversized/decompression-bomb inputs."""
        expected_formats = {
            ".jpg": "JPEG",
            ".jpeg": "JPEG",
            ".png": "PNG",
            ".webp": "WEBP",
        }
        expected = expected_formats.get(extension)
        if expected is None:
            raise InvalidImageError(415, "Format gambar tidak didukung.")
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(BytesIO(data)) as image:
                    if image.format != expected:
                        raise InvalidImageError(415, f"Isi berkas bukan {expected} yang valid.")
                    width, height = image.size
                    if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
                        raise InvalidImageError(413, "Resolusi gambar terlalu besar untuk diproses dengan aman.")
                    image.verify()
        except InvalidImageError:
            raise
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError,
                Image.DecompressionBombWarning) as exc:
            raise InvalidImageError(415, "Isi berkas gambar rusak atau tidak didukung.") from exc

    def sanitize_community_photo(self, raw: bytes) -> bytes:
        try:
            image = Image.open(BytesIO(raw))
            image.verify()
            image = Image.open(BytesIO(raw))
            if image.format not in ("JPEG", "PNG", "WEBP"):
                raise CommunityError("Gunakan foto JPEG, PNG, atau WebP.", 415)
            if image.width * image.height > 20_000_000:
                raise CommunityError("Resolusi foto terlalu besar.", 413)
            image.thumbnail((1600, 1600))
            clean = Image.new("RGB", image.size, "white")
            if image.mode in ("RGBA", "LA"):
                clean.paste(image, mask=image.getchannel("A"))
            else:
                clean.paste(image.convert("RGB"))
            output = BytesIO()
            clean.save(output, format="JPEG", quality=85, optimize=True)
            return output.getvalue()
        except (UnidentifiedImageError, OSError) as exc:
            raise CommunityError("Foto tidak dapat dibaca.", 415) from exc
