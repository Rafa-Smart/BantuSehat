import io
import math
from typing import Tuple
from PIL import Image, ImageDraw, ImageOps
from app.domain.repositories.base_medical_image_processor import BaseMedicalImageProcessor

class HeatmapGenerator(BaseMedicalImageProcessor):
    """
    Adapter Pillow untuk sanitasi citra dan anotasi kotak fokus model.
    Menghapus metadata EXIF, memeriksa kualitas foto, dan menggambar kotak fokus model.
    """

    @staticmethod
    def strip_exif_and_normalize(image_bytes: bytes, target_size: Tuple[int, int] = (224, 224)) -> Tuple[bytes, Image.Image]:
        """
        Menghapus metadata sensitif EXIF (lokasi GPS, model HP, timestamp) demi privasi pasien,
        dan menormalisasi orientasi serta ukuran ke target RGB (default 224x224 px).
        """
        raw_img = Image.open(io.BytesIO(image_bytes))
        try:
            transposed = ImageOps.exif_transpose(raw_img)
        except Exception:
            transposed = raw_img

        # Reject low-resolution input before resizing; otherwise every tiny upload
        # would appear to pass the downstream 224x224 resolution check.
        if transposed.width < 100 or transposed.height < 100:
            raise ValueError("Resolusi foto terlalu rendah. Harap ambil foto dengan resolusi minimal 100x100 piksel.")
        rgb_img = transposed.convert("RGB")
        is_quality_ok, quality_message = HeatmapGenerator.check_image_quality(rgb_img)
        if not is_quality_ok:
            raise ValueError(quality_message)
        resized_img = rgb_img.resize(target_size, Image.Resampling.LANCZOS)

        output_buffer = io.BytesIO()
        resized_img.save(output_buffer, format="JPEG", quality=90)
        sanitized_bytes = output_buffer.getvalue()

        return sanitized_bytes, resized_img

    @staticmethod
    def check_image_quality(img: Image.Image) -> Tuple[bool, str]:
        """
        Memverifikasi bahwa citra memiliki resolusi, pencahayaan, dan kontras yang cukup
        sebelum diteruskan ke mesin analisis klinis.
        """
        width, height = img.size
        if width < 100 or height < 100:
            return False, "Resolusi foto terlalu rendah. Harap ambil foto dengan resolusi minimal 100x100 piksel."

        grayscale = img.convert("L")
        try:
            pixels = list(grayscale.get_flattened_data())
        except AttributeError:
            pixels = list(grayscale.getdata())

        total_pixels = len(pixels)
        if total_pixels == 0:
            return False, "Berkas gambar kosong atau rusak."

        mean_luminance = sum(pixels) / total_pixels

        # Cek foto terlalu gelap (underexposed)
        if mean_luminance < 35.0:
            return False, "Pencahayaan foto terlalu gelap (underexposed). Harap ambil foto ulang di ruangan terang dengan cahaya merata."

        # Cek kontras / deviasi standar
        variance = sum((p - mean_luminance) ** 2 for p in pixels) / total_pixels
        std_dev = math.sqrt(variance)

        if std_dev < 8.0:
            return False, "Foto tampak buram atau polos satu warna tanpa detail lesi kulit yang jelas."

        return True, "Kualitas foto memenuhi standar klinis."

    @staticmethod
    def generate_focus_overlay(
        base_img: Image.Image,
        focal_box: Tuple[int, int, int, int],
        target_size: Tuple[int, int] = (224, 224)
    ) -> bytes:
        """
        Menandai kotak fokus yang diprediksi model. Ini bukan Grad-CAM/saliency map.
        focal_box: (ymin, xmin, ymax, xmax) dalam skala 0 - 224.
        """
        overlay = base_img.convert("RGB").resize(target_size).copy()
        draw = ImageDraw.Draw(overlay)
        ymin, xmin, ymax, xmax = (max(0, min(223, int(v))) for v in focal_box)
        draw.rectangle((xmin, ymin, xmax, ymax), outline=(255, 40, 40), width=3)

        out_buffer = io.BytesIO()
        overlay.save(out_buffer, format="PNG")
        return out_buffer.getvalue()
