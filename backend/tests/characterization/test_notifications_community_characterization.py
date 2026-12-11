"""Characterization of Telegram notifications, consultation dispatch, SOS, reminder sync and community posts (Task 11).

Goldens in golden/notifications_community.json were recorded from the pre-refactor code
(record_task11_expected.py, base commit ebbaac7). Each case pins the whole result (or the error
type, message and status), plus every recorded collaborator call in order with full arguments.
Comparisons use whole-object `==` and also compare the JSON text, so dict key order is pinned too.
The explicit assertions below keep the goldens from being blind on the points the brief names:
reminder time zone / idempotency, the SOS HTML byte-for-byte, and mixed photo + video hydration.
"""

import json
import pathlib

import pytest

import community_posts_harness as ch
import sos_reminder_harness as sh
import telegram_harness as th
from record_task11_expected import SECTIONS, build

GOLDEN = json.loads((pathlib.Path(__file__).parent / "golden" / "notifications_community.json").read_text(encoding="utf-8"))


def _norm(value):
    return json.loads(json.dumps(value, ensure_ascii=False))


def _same(actual, expected):
    actual = _norm(actual)
    assert actual == expected
    assert json.dumps(actual, ensure_ascii=False) == json.dumps(expected, ensure_ascii=False)


def test_golden_sections_are_complete():
    current = _norm(build())
    assert list(current) == list(GOLDEN)
    for section in GOLDEN:
        assert list(current[section]) == list(GOLDEN[section]), section


CASES = [(section, name) for section, cases in SECTIONS.items() for name in cases]


@pytest.mark.parametrize("section,name", CASES, ids=[f"{s}:{n}" for s, n in CASES])
def test_scenario_unchanged(section, name):
    _same(SECTIONS[section][name](), GOLDEN[section][name])


@pytest.mark.parametrize("name", list(th.DUE_AT_CASES))
def test_is_reminder_due_at_unchanged(name):
    _same(th.run_due_at(name), GOLDEN["telegram_due_at"][name])


@pytest.mark.parametrize("name", list(th.DUE_PHASE_CASES))
def test_due_phases_unchanged(name):
    _same(th.run_due_phases(name), GOLDEN["telegram_due_phases"][name])


def _sends(outcome):
    return [call for call in outcome["calls"] if call[:2] == ["bot", "send_message"]]


def test_reminder_midnight_boundary_in_jakarta():
    before = th.DISPATCH_CASES["midnight_before_slot_2358"]()
    at = th.DISPATCH_CASES["midnight_at_slot_2358"]()
    after_midnight = th.DISPATCH_CASES["midnight_at_0000_next_day"]()
    assert before["result"][0]["sent"] == 0 and _sends(before) == []
    assert at["result"][0]["sent"] == 1
    assert "11-12-2026 - 23:58 Asia/Jakarta" in _sends(at)[0][3]["text"]
    texts = [call[3]["text"] for call in _sends(after_midnight)]
    assert any("11-12-2026 - 23:58" in t for t in texts) and any("12-12-2026 - 00:00" in t for t in texts)


def test_reminder_dispatch_is_idempotent():
    outcome = th.DISPATCH_CASES["idempotent_second_run"]()
    first, second = outcome["result"]
    assert (first["sent"], first["skipped_duplicate"]) == (1, 0)
    assert (second["sent"], second["skipped_duplicate"]) == (0, 1)
    assert len(_sends(outcome)) == 1


def test_reminder_empty_profile_list():
    outcome = th.DISPATCH_CASES["empty_profiles"]()
    assert outcome["result"] == [{"status": "ok", "checked_profiles": 0, "sent": 0, "skipped_duplicate": 0,
                                  "failed": 0, "dispatched_at_utc": "2026-12-11T01:00:00+00:00"}]
    assert outcome["calls"] == [["repo", "list_telegram_enabled_profiles", [], {}]]


SOS_CRISIS_HTML = (
    "🚨 <b>PERINGATAN DARURAT BANTUSEHAT</b>\n"
    "━━━━━━━━━━━━━━━━━━━━\n"
    "👤 <b>Dari:</b> Budi &lt;Santoso&gt; &amp; &#x27;Rekan&#x27; &quot;X&quot;\n"
    "⚡ <b>Sumber:</b> Deteksi Krisis Chat AI\n"
    "🕒 <b>Waktu:</b> 11 Dec 2026, 23:58\n"
    "━━━━━━━━━━━━━━━━━━━━\n"
    "💬 <b>Pesan:</b>\n"
    "Saya &lt;takut&gt; &amp; &quot;sendiri&quot; &#x27;sekali&#x27;\n"
    "━━━━━━━━━━━━━━━━━━━━\n"
    "📍 <b>Lokasi Terkini (±12 m):</b>\n"
    '<a href="https://maps.google.com/?q=-6.208763,106.845599">Buka Peta Lokasi (-6.20876, 106.84560)</a>\n'
    "━━━━━━━━━━━━━━━━━━━━\n"
    "<i>Segera hubungi pengirim atau layanan darurat 119 jika tidak merespons.</i>"
)


def test_sos_html_is_byte_identical():
    outcome = sh.TRIGGER_CASES["crisis_custom_message"]()
    sends = _sends(outcome)
    assert [call[3] for call in sends] == [{"chat_id": 5001, "text": SOS_CRISIS_HTML},
                                           {"chat_id": 5004, "text": SOS_CRISIS_HTML}]
    assert SOS_CRISIS_HTML.encode("utf-8") == sends[0][3]["text"].encode("utf-8")


def test_mixed_photo_video_hydration():
    post = ch.GET_CASES["found_mixed_media"]()["result"]
    assert [(m["type"], m["mime"], m["url"].rsplit("/", 1)[-1]) for m in post["media_items"]] == [
        ("video", "video/mp4", "v1.mp4"), ("image", "image/png", "i1.png"), ("image", "image/jpeg", "legacy.jpg"),
        ("video", "video/mp4", "v2.webm"), ("image", "image/jpeg", "odd.gif")]
    assert post["image_url"].endswith("/i1.png")
    video_only = ch.GET_CASES["found_anonymous_no_viewer"]()["result"]
    assert "image_url" not in video_only and video_only["media_items"][0]["type"] == "video"
