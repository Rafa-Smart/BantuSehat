from app.infrastructure.ai.gemini_clinical_service import (
    CLINICAL_SYSTEM_PROMPT,
    format_screening_context_block,
)


def test_clinical_system_prompt_forbids_repeating_screening_questions():
    lower = CLINICAL_SYSTEM_PROMPT.lower()
    assert "konteks skrining" in lower
    assert "jangan" in lower or "dilarang" in lower


def test_format_screening_context_block_formats_non_empty_json():
    block = format_screening_context_block(
        {
            "module_id": "dengue",
            "module_title": "Skrining Demam Berdarah (DBD)",
            "risk_level": "medium",
            "known_duration_days": 1,
            "answered_facts": [
                {
                    "question_id": "fever_duration",
                    "label": "Sudah berapa hari demam?",
                    "answer_summary": "Kurang dari 2 hari",
                }
            ],
        }
    )
    assert "KONTEKS SKRINING PASIEN" in block
    assert "Skrining Demam Berdarah (DBD)" in block
    assert "Kurang dari 2 hari" in block


def test_format_screening_context_block_empty_when_none():
    assert format_screening_context_block(None) == ""
