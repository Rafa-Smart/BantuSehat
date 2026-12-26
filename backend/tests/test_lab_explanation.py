from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.services.scan_explanation import build_lab_explanation


def _item(name, value, lo, hi, status, panic=False):
    return LabTestItem(name, "x", value, "g/dL", lo, hi, status, is_panic=panic)


def test_penjelasan_lab_menyebut_nilai_dan_rentang_dari_dokumen():
    items = [
        _item("Hemoglobin", 8.2, 12.0, 15.5, LabValueStatus.LOW),
        _item("Hematokrit", 41.0, 36.0, 48.0, LabValueStatus.NORMAL),
    ]
    exp = build_lab_explanation(items=items, panic_count=0, citation_count=2)
    sections = {s["id"]: s for s in exp["sections"]}
    assert "8.2 g/dL, di bawah rentang rujukan 12-15.5 g/dL" in sections["abnormal"]["items"][0]["text"]
    assert "1 parameter berada dalam rentang" in sections["temuan"]["items"][1]["text"]
    assert "Bawa hasil ini ke dokter" in sections["langkah"]["items"][0]["text"]
    assert "2 rujukan" in sections["rujukan"]["items"][0]["text"]


def test_penjelasan_lab_nilai_kritis_mengarahkan_ke_igd():
    items = [_item("Trombosit", 20.0, 150.0, 450.0, LabValueStatus.PANIC, panic=True)]
    exp = build_lab_explanation(items=items, panic_count=1, citation_count=0)
    sections = {s["id"]: s for s in exp["sections"]}
    assert "kritis" in sections["abnormal"]["items"][0]["text"]
    assert "IGD" in sections["langkah"]["items"][0]["text"]
    assert "rujukan" not in sections
