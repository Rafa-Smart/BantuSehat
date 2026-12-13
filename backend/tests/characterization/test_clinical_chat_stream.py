"""Characterization of the clinical chat stream (Task 5 safety net).

Pins, per scenario, the complete list of yielded events (compared as whole dicts),
the order of every side effect (triage, crisis screening, history/persistence calls,
embedding/RAG and AI calls) and the log records emitted.
"""

import asyncio

import pytest

from clinical_chat_expected import EXPECTED
from clinical_chat_harness import SCENARIOS, Scenario, run_stream
from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase


@pytest.mark.parametrize("name", sorted(SCENARIOS))
def test_stream_events_side_effects_and_logs_are_unchanged(name):
    result = run_stream(SCENARIOS[name])
    expected = EXPECTED[name]

    assert result.events == expected.events
    assert result.calls == expected.calls
    assert result.logs == expected.logs


def test_required_scenarios_are_all_characterized():
    prefixes = {name.split("_", 1)[0] for name in SCENARIOS}
    assert prefixes == {"a", "b", "c", "d", "e", "f"}
    assert set(EXPECTED) == set(SCENARIOS)


@pytest.mark.parametrize("name", [n for n in sorted(SCENARIOS) if n[0] in "bc"])
def test_emergency_and_crisis_short_circuit_before_rag_and_ai(name):
    result = run_stream(SCENARIOS[name])

    called = [call[0] for call in result.calls]
    assert not [c for c in called if c.startswith("ai.") or c == "knowledge.match_guidelines"]
    assert result.events[-1]["type"] == "final"
    assert result.events[-1]["output"].is_emergency is True
    assert [e["type"] for e in result.events].count("final") == 1


@pytest.mark.parametrize("name", sorted(SCENARIOS))
def test_execute_returns_the_final_stream_output(name):
    result = run_stream(SCENARIOS[name], entry="execute")
    expected = EXPECTED[name]

    assert result.events == [expected.events[-1]["output"]]
    assert result.calls == expected.calls
    assert result.logs == expected.logs


@pytest.mark.parametrize(
    ("message", "error"),
    [
        ("   ", "Pesan keluhan tidak boleh kosong."),
        ("x" * 4001, "Pesan keluhan maksimal 4.000 karakter."),
    ],
)
def test_invalid_message_raises_value_error(message, error):
    scenario = Scenario(inp=ClinicalChatInput(user_id="patient-1", message=message))

    with pytest.raises(ValueError) as excinfo:
        run_stream(scenario)

    assert str(excinfo.value) == error


def test_execute_raises_when_stream_ends_without_final_output():
    class _NoFinal(ConductClinicalChatUseCase):
        async def execute_stream(self, inp):
            yield {"type": "step", "step": None}

    use_case = _NoFinal(object(), object(), object(), object())

    with pytest.raises(RuntimeError) as excinfo:
        asyncio.run(use_case.execute(ClinicalChatInput(user_id="p", message="Demam")))

    assert str(excinfo.value) == "Alur chat klinis selesai tanpa menghasilkan output."
