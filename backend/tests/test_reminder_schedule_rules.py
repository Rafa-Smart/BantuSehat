import pytest

from app.domain.services.reminder_schedule_rules import parse_duration_days, parse_start_offset_days


@pytest.mark.parametrize(
    "text,expected",
    [
        ("jadwalkan paracetamol mulai besok", 1),
        ("ingatkan saya minum obat lusa", 2),
        ("mulai hari ini jam 8 pagi", 0),
        ("jadwalkan paracetamol jam 8 pagi", None),
    ],
)
def test_start_offset(text, expected):
    assert parse_start_offset_days(text) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("sampai 3 hari kedepan", 3),
        ("selama tiga hari", 3),
        ("untuk 2 minggu", 14),
        ("selama seminggu", 7),
        ("sebulan", 30),
        ("3 kali sehari", None),
        ("minum obat jam 8 pagi", None),
        ("selama 999 hari", None),
    ],
)
def test_duration_days(text, expected):
    assert parse_duration_days(text) == expected
