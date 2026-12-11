"""Characterization of image validation/sanitizing behavior (status + detail)."""
import asyncio
import io
import os
import sys
import unittest

from fastapi import HTTPException
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
from app.application.services.community_service import CommunityError
from app.presentation.api.v1.routers.community.shared import clean_image
from app.presentation.api.v1.upload_validation import validate_image_signature


def encode(image: Image.Image, fmt: str) -> bytes:
    out = io.BytesIO()
    image.save(out, format=fmt)
    return out.getvalue()


class FakeUpload:
    def __init__(self, data: bytes):
        self._data = data

    async def read(self, size: int = -1) -> bytes:
        return self._data if size < 0 else self._data[:size]


def run_clean(data: bytes) -> bytes:
    return asyncio.run(clean_image(FakeUpload(data)))


class ValidateImageSignatureTests(unittest.TestCase):
    def assert_rejected(self, data, ext, status, detail):
        with self.assertRaises(HTTPException) as ctx:
            validate_image_signature(data, ext)
        self.assertEqual(ctx.exception.status_code, status)
        self.assertEqual(ctx.exception.detail, detail)

    def test_valid_image_passes(self):
        validate_image_signature(encode(Image.new("RGB", (10, 10)), "PNG"), ".png")

    def test_not_an_image(self):
        self.assert_rejected(b"not an image", ".png", 415, "Isi berkas gambar rusak atau tidak didukung.")

    def test_extension_mismatch(self):
        self.assert_rejected(encode(Image.new("RGB", (10, 10)), "PNG"), ".jpg", 415, "Isi berkas bukan JPEG yang valid.")

    def test_unsupported_extension(self):
        self.assert_rejected(b"x", ".gif", 415, "Format gambar tidak didukung.")

    def test_too_many_pixels(self):
        data = encode(Image.new("L", (7000, 6000)), "PNG")
        self.assert_rejected(data, ".png", 413, "Resolusi gambar terlalu besar untuk diproses dengan aman.")

    def test_decompression_bomb(self):
        data = encode(Image.new("1", (10000, 10000)), "PNG")
        self.assert_rejected(data, ".png", 415, "Isi berkas gambar rusak atau tidak didukung.")


class CleanImageTests(unittest.TestCase):
    def assert_community_error(self, data, status, message):
        with self.assertRaises(CommunityError) as ctx:
            run_clean(data)
        self.assertEqual(ctx.exception.status_code, status)
        self.assertEqual(str(ctx.exception), message)

    def test_too_large(self):
        self.assert_community_error(b"x" * (5 * 1024 * 1024 + 1), 413, "Foto harus berukuran paling besar 5 MB.")

    def test_empty(self):
        self.assert_community_error(b"", 413, "Foto harus berukuran paling besar 5 MB.")

    def test_gif_unsupported(self):
        self.assert_community_error(encode(Image.new("P", (10, 10)), "GIF"), 415, "Gunakan foto JPEG, PNG, atau WebP.")

    def test_unreadable(self):
        self.assert_community_error(b"garbage", 415, "Foto tidak dapat dibaca.")

    def test_too_many_pixels(self):
        self.assert_community_error(encode(Image.new("L", (5001, 4001)), "PNG"), 413, "Resolusi foto terlalu besar.")

    def test_transparent_png_becomes_bounded_rgb_jpeg(self):
        out = run_clean(encode(Image.new("RGBA", (3200, 1600), (255, 0, 0, 0)), "PNG"))
        image = Image.open(io.BytesIO(out))
        self.assertEqual(image.format, "JPEG")
        self.assertEqual(image.mode, "RGB")
        self.assertEqual(image.size, (1600, 800))
        self.assertTrue(all(c > 240 for c in image.getpixel((5, 5))))


if __name__ == "__main__":
    unittest.main()
