"""Byte-for-byte characterization of MedicalDocumentRenderer.render_html_document (Task 7)."""

import hashlib
import json
import pathlib

import pytest

import soap_renderer_harness as rh
from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer

GOLDEN = pathlib.Path(__file__).parent / "golden"
DIGESTS = json.loads((GOLDEN / "soap_render_variants.json").read_text(encoding="utf-8"))


def read_bytes(name):
    return (GOLDEN / name).read_bytes()


def test_full_soap_html_is_byte_identical():
    html = MedicalDocumentRenderer.render_html_document(rh.VARIANTS["full"])
    assert html.encode("utf-8") == read_bytes("soap_render_full.html")


def test_minimal_soap_html_is_byte_identical():
    html = MedicalDocumentRenderer.render_html_document(rh.VARIANTS["minimal"])
    assert html.encode("utf-8") == read_bytes("soap_render_minimal.html")


def test_full_html_escapes_user_text_and_keeps_indonesian_characters():
    html = MedicalDocumentRenderer.render_html_document(rh.VARIANTS["full"])
    assert "Budi &lt;Santoso&gt; &amp; &quot;Putra&quot; O&#x27;Neil" in html
    assert "<Santoso>" not in html
    assert "ñandú" in html and "Ringkasan Klinis Terpadu (v3)" in html


@pytest.mark.parametrize("name", sorted(DIGESTS))
def test_variant_html_is_byte_identical(name):
    html = MedicalDocumentRenderer.render_html_document(rh.VARIANTS[name])
    assert hashlib.sha256(html.encode("utf-8")).hexdigest() == DIGESTS[name]


def test_digests_cover_every_variant():
    assert set(DIGESTS) == set(rh.VARIANTS) - {"full", "minimal"}
