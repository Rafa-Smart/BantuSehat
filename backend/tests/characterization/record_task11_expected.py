"""Regenerate the Task 11 golden file from the CURRENT code under test.

WARNING: this OVERWRITES golden/notifications_community.json from the CURRENT code. Only run it
against the base commit (ebbaac7, e.g. in a throwaway git worktree with these harness files copied
in); never on refactored code, or the goldens stop pinning the old behavior.

Run once against the pre-refactor code:
    PYTHONPATH=.:backend:backend/tests/characterization python3 backend/tests/characterization/record_task11_expected.py
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import community_posts_harness as ch  # noqa: E402
import sos_reminder_harness as sh  # noqa: E402
import telegram_harness as th  # noqa: E402

GOLDEN = HERE / "golden"

SECTIONS = {
    "telegram_status": th.STATUS_CASES,
    "telegram_profile": th.PROFILE_CASES,
    "telegram_link": th.LINK_CASES,
    "telegram_send": th.SEND_CASES,
    "telegram_dispatch": th.DISPATCH_CASES,
    "telegram_callback": th.CALLBACK_CASES,
    "consultation_dispatch": th.CONSULT_CASES,
    "sos_trigger": sh.TRIGGER_CASES,
    "sos_upsert": sh.UPSERT_CASES,
    "sos_other": sh.OTHER_SOS_CASES,
    "reminder_sync": sh.SYNC_CASES,
    "community_list": ch.LIST_CASES,
    "community_get": ch.GET_CASES,
    "community_collections": ch.COLLECTION_CASES,
    "community_upload": ch.UPLOAD_CASES,
    "community_upload_url": ch.URL_CASES,
    "community_confirm": ch.CONFIRM_CASES,
    "community_write": ch.WRITE_CASES,
    "community_comments": ch.COMMENT_CASES,
}


def build():
    out = {section: {name: fn() for name, fn in cases.items()} for section, cases in SECTIONS.items()}
    out["telegram_due_at"] = {name: th.run_due_at(name) for name in th.DUE_AT_CASES}
    out["telegram_due_phases"] = {name: th.run_due_phases(name) for name in th.DUE_PHASE_CASES}
    return out


if __name__ == "__main__":
    GOLDEN.mkdir(exist_ok=True)
    (GOLDEN / "notifications_community.json").write_text(
        json.dumps(build(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
