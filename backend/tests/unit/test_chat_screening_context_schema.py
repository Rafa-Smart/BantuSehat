from app.presentation.api.v1.schemas.chat_schemas import ChatRequest


def test_chat_request_accepts_structured_screening_context():
    req = ChatRequest(
        message="Langkah aman selanjutnya apa?",
        screening_context={
            "module_id": "dengue",
            "module_title": "Skrining Demam Berdarah (DBD)",
            "risk_level": "medium",
            "score": 4,
            "summary_highlight": "Demam 2 hari tanpa tanda syok",
            "recommended_scan_tab": "lab",
            "known_duration_days": 2,
            "known_pain_scale": 3,
            "red_flags": ["Pantau bintik merah"],
            "triggered_rules": ["Demam < 2 hari"],
            "answered_facts": [
                {
                    "question_id": "fever_duration",
                    "label": "Lama demam",
                    "answer_summary": "1-2 hari",
                }
            ],
        },
    )
    assert req.screening_context is not None
    assert req.screening_context.module_id == "dengue"
    assert req.screening_context.known_duration_days == 2
    assert req.screening_context.known_pain_scale == 3
    assert len(req.screening_context.answered_facts) == 1
    dto = req.screening_context.to_dto()
    assert dto.module_id == "dengue"
    assert dto.answered_facts[0].question_id == "fever_duration"
