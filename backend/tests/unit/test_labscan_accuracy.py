import os
import tempfile
from PIL import Image, ImageDraw

from app.domain.entities.lab_record import LabValueStatus
from app.infrastructure.ocr.document_extractor import DocumentExtractor


def test_preprocess_lab_image_upscales_and_converts_to_grayscale():
    extractor = DocumentExtractor()
    with tempfile.TemporaryDirectory() as tmp:
        src_path = os.path.join(tmp, "small_lab.jpg")
        img = Image.new("RGB", (600, 400), color=(240, 240, 240))
        draw = ImageDraw.Draw(img)
        draw.text((20, 20), "Hemoglobin 8.2 g/dL", fill=(20, 20, 20))
        img.save(src_path, format="JPEG")

        processed_path = extractor._preprocess_lab_image_for_ocr(src_path, tmp)
        assert os.path.exists(processed_path)
        with Image.open(processed_path) as out:
            assert out.mode == "L"
            assert out.width >= 1600


def test_parse_lab_text_handles_multiline_split_rows_and_local_aliases():
    extractor = DocumentExtractor()
    ocr_text = """
    LABORATORIUM KLINIK NUSANTARA
    Hemoglobin
    8,2 g/dL (12.0 - 16.0)
    AL
    3100 /uL
    AT
    38000 /uL
    Hct : 49.0 %
    Chol Total : 265 mg/dL
    AU : 8.8 mg/dL
    """
    items = extractor.parse_lab_text(ocr_text, gender="female")
    by_name = {item.test_name: item for item in items}

    assert "Hemoglobin" in by_name
    assert by_name["Hemoglobin"].extracted_value == 8.2
    assert by_name["Hemoglobin"].status == LabValueStatus.LOW

    assert "Leukosit" in by_name
    assert by_name["Leukosit"].extracted_value == 3100.0

    assert "Trombosit" in by_name
    assert by_name["Trombosit"].extracted_value == 38000.0
    assert by_name["Trombosit"].status == LabValueStatus.LOW
    assert by_name["Trombosit"].is_panic is False

    assert "Hematokrit" in by_name
    assert by_name["Hematokrit"].extracted_value == 49.0

    assert "Kolesterol Total" in by_name
    assert by_name["Kolesterol Total"].extracted_value == 265.0

    assert "Asam Urat" in by_name
    assert by_name["Asam Urat"].extracted_value == 8.8
