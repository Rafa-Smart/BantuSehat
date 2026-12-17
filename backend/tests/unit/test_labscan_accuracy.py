import os
import tempfile
from PIL import Image, ImageDraw
import pytest

from app.domain.entities.lab_record import LabValueStatus
from app.infrastructure.ocr.document_extractor import DocumentExtractor
from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    evaluate_lab_value,
    find_loinc_entry,
)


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

    assert "MCHC" not in by_name

    assert "Kolesterol Total" in by_name
    assert by_name["Kolesterol Total"].extracted_value == 265.0

    assert "Asam Urat" in by_name
    assert by_name["Asam Urat"].extracted_value == 8.8


def test_cell_counts_in_thousands_and_microliters_are_not_false_panic_values():
    extractor = DocumentExtractor()
    items = extractor.parse_lab_text(
        "Leukosit 8.0 ribu/uL\nTrombosit 250 ribu/µL",
        gender="male",
    )
    by_name = {item.test_name: item for item in items}
    assert by_name["Leukosit"].extracted_value == 8000.0
    assert by_name["Leukosit"].status == LabValueStatus.NORMAL
    assert by_name["Trombosit"].extracted_value == 250000.0
    assert by_name["Trombosit"].status == LabValueStatus.NORMAL


def test_ocr_superscript_caret_loss_and_missing_reference_dash_do_not_drop_results():
    extractor = DocumentExtractor()
    items = extractor.parse_lab_text(
        "Eritrosit 3.5 1076/uL 4.1 5.1\n"
        "Asam Urat 8.8 mg/dL 3.5 7.2\n"
        "MCHC 31.0 g/dL 32.0 36.0",
        gender="female",
    )
    by_name = {item.test_name: item for item in items}
    assert by_name["Eritrosit"].extracted_value == 3.5
    assert by_name["Asam Urat"].extracted_value == 8.8
    assert by_name["MCHC"].extracted_value == 31.0


def test_report_specific_reference_range_overrides_generic_sex_range():
    extractor = DocumentExtractor()
    items = extractor.parse_lab_text(
        "Hematokrit: 50 % (35 - 52)",
        gender="female",
    )
    assert len(items) == 1
    assert items[0].ref_min == 35.0
    assert items[0].ref_max == 52.0
    assert items[0].status == LabValueStatus.NORMAL
    assert items[0].reference_source == "report"


def test_cbc_reads_printed_reference_before_the_unit_and_keeps_bare_percentages_unclassified():
    extractor = DocumentExtractor()
    raw_text = (
        "Test Name In Range Out Of Range Reference Range Lab\n"
        "WHITE BLOOD CELL COUNT 6.9 3.8-10.8 x10E3/uL\n"
        "ABSOLUTE EOSINOPHILS 90 15-500 cells/ulL\n"
        "EOSINOPHILS 1.3 %\n"
        "HEMOGLOBIN 13.0 g/dL"
    )
    results = extractor.parse_lab_text(raw_text, gender="female", patient_age_years=42)
    assert [
        (item.test_name, item.extracted_value, item.unit, item.ref_min, item.ref_max)
        for item in results
    ] == [
        ("Leukosit", 6900, "/uL", 3800, 10800),
        ("Eosinofil absolut", 90, "/uL", 15, 500),
    ]
    assert all(item.reference_source == "report" and item.description for item in results)
    percentages = extractor.parse_reported_percentages(raw_text)
    assert [(item.test_name, item.value) for item in percentages] == [("Eosinofil", 1.3)]


@pytest.mark.parametrize(
    ("raw_text", "error"),
    [
        ("Specimen ID: A-12\nSpecimen ID: B-23\nHemoglobin 13.0 g/dL", "beberapa spesimen"),
        ("Nomor Spesimen: A-12\nNo. Spesimen: B-23\nHemoglobin 13.0 g/dL", "beberapa spesimen"),
        ("Hemoglobin 13.0 g/dL\nHemoglobin 8.5 g/dL", "hasil berbeda"),
    ],
)
def test_parser_rejects_conflicting_specimens_or_duplicate_results(raw_text, error):
    with pytest.raises(ValueError, match=error):
        DocumentExtractor().parse_lab_text(raw_text, gender="female")


def test_reference_range_column_is_used_and_not_mistaken_for_result():
    extractor = DocumentExtractor()
    items = extractor.parse_lab_text(
        "Test | Result | Unit | Reference Range\n"
        "Hematokrit | 50 | % | 35 - 52",
        gender="female",
    )
    assert len(items) == 1
    assert items[0].extracted_value == 50.0
    assert (items[0].ref_min, items[0].ref_max) == (35.0, 52.0)
    assert items[0].status == LabValueStatus.NORMAL


def test_common_local_reference_column_headers_are_recognized():
    extractor = DocumentExtractor()
    for header in ("Nilai Normal", "Normal Range", "Ref. Range", "Rentang Normal"):
        items = extractor.parse_lab_text(
            f"Test | Result | Unit | {header}\nHematokrit | 50 | % | 35 - 52",
            gender="female",
        )
        assert len(items) == 1, header
        assert (items[0].ref_min, items[0].ref_max) == (35.0, 52.0), header
        assert items[0].status == LabValueStatus.NORMAL, header


def test_adult_critical_thresholds_match_source_and_comparator_boundaries():
    hb = find_loinc_entry("Hemoglobin")
    wbc = find_loinc_entry("Leukosit")
    glucose = find_loinc_entry("Gula darah sewaktu")

    assert evaluate_lab_value(hb, 5.0, "male", patient_age_years=18)[0] == LabValueStatus.PANIC
    assert evaluate_lab_value(hb, 5.1, "male", patient_age_years=18)[0] == LabValueStatus.LOW
    assert evaluate_lab_value(hb, 7.0, "male", patient_age_years=18)[0] == LabValueStatus.LOW
    assert evaluate_lab_value(wbc, 40000.0, "male", patient_age_years=18)[0] == LabValueStatus.PANIC
    assert evaluate_lab_value(glucose, 40.0, "male", patient_age_years=18)[0] == LabValueStatus.LOW
    assert evaluate_lab_value(glucose, 39.9, "male", patient_age_years=18)[0] == LabValueStatus.PANIC
    assert evaluate_lab_value(glucose, 450.0, "male", patient_age_years=18)[0] == LabValueStatus.HIGH
    assert evaluate_lab_value(glucose, 450.1, "male", patient_age_years=18)[0] == LabValueStatus.PANIC


def test_adult_critical_values_are_not_assumed_for_unknown_or_child_age():
    hb = find_loinc_entry("Hemoglobin")
    assert evaluate_lab_value(hb, 4.0, "male")[0] == LabValueStatus.LOW
    assert evaluate_lab_value(hb, 4.0, "male", patient_age_years=17)[0] == LabValueStatus.LOW


def test_unverified_panic_thresholds_are_disabled():
    for name in ("Eritrosit", "Ureum", "Kreatinin", "SGOT", "SGPT"):
        entry = find_loinc_entry(name)
        assert entry["panic_min"] is None
        assert entry["panic_max"] is None


def test_child_requires_lab_printed_reference_range_and_never_uses_adult_critical_cutoff():
    extractor = DocumentExtractor()
    with pytest.raises(ValueError, match="khusus usia anak"):
        extractor.parse_lab_text("Hemoglobin: 5 g/dL", gender="male", patient_age_years=12)

    result = extractor.parse_lab_text(
        "Hemoglobin: 5 g/dL (4 - 8)", gender="male", patient_age_years=12
    )
    assert len(result) == 1
    assert result[0].status == LabValueStatus.NORMAL
    assert result[0].is_panic is False
