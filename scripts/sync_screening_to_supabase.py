#!/usr/bin/env python3
"""Sync all 9 screening JSON modules into Supabase (screening_modules, screening_questions, screening_rules, screening_outcomes)."""

import json
import urllib.error
import urllib.request
from pathlib import Path


def load_env(root: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for env_path in (root / ".env", root / "web" / ".env.local"):
        if env_path.exists():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def upsert_table(base_url: str, service_key: str, table: str, rows: list[dict]) -> None:
    if not rows:
        return
    url = f"{base_url}/rest/v1/{table}"
    headers = {
        "apikey": service_key,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    if not service_key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {service_key}"
    data = json.dumps(rows).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status not in (200, 201, 204):
                raise RuntimeError(f"Unexpected status {resp.status} for {table}")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Failed upserting {table}: {exc.code} {body}") from exc


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    env = load_env(root)
    base_url = (env.get("SUPABASE_URL") or env.get("NEXT_PUBLIC_SUPABASE_URL") or "").rstrip("/")
    service_key = env.get("SUPABASE_SERVICE_ROLE_KEY") or env.get("SUPABASE_SECRET_KEY") or ""
    if not base_url or not service_key:
        raise SystemExit("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env / web/.env.local")

    modules_dir = root / "backend" / "app" / "domain" / "screening" / "modules"
    json_files = sorted(modules_dir.glob("*.json"))

    modules_rows: list[dict] = []
    questions_rows: list[dict] = []
    rules_rows: list[dict] = []
    outcomes_rows: list[dict] = []

    for order_idx, jf in enumerate(json_files, start=1):
        mod = json.loads(jf.read_text(encoding="utf-8"))
        mod_id = mod["id"]
        modules_rows.append(
            {
                "id": mod_id,
                "title": mod.get("title", mod_id),
                "category": mod.get("category", ""),
                "icon": mod.get("icon", "health"),
                "version": mod.get("version", "1.0.0"),
                "review_status": mod.get("review_status", "approved_clinical"),
                "sources": mod.get("sources", []),
                "disclaimer": mod.get("disclaimer", ""),
                "is_active": True,
                "display_order": order_idx,
            }
        )

        for step_idx, q in enumerate(mod.get("questions", []), start=1):
            questions_rows.append(
                {
                    "id": q["id"],
                    "module_id": mod_id,
                    "step_order": step_idx,
                    "text_doctor_style": q.get("text_doctor_style", ""),
                    "text_plain": q.get("text_plain", ""),
                    "why_asked": q.get("why_asked", ""),
                    "question_type": q.get("type", "single"),
                    "options": q.get("options", []),
                    "show_if": q.get("show_if"),
                    "handoff": q.get("handoff"),
                    "is_critical_red_flag": bool(q.get("is_critical_red_flag", False)),
                }
            )

        for r in mod.get("rules", []):
            rules_rows.append(
                {
                    "id": r["id"],
                    "module_id": mod_id,
                    "conditions": r.get("when", {}),
                    "risk_level": r.get("risk_level", "low"),
                    "points": int(r.get("points", 0)),
                    "explanation": r.get("explanation", ""),
                    "is_red_flag": bool(r.get("red_flag", False)),
                    "handoff_target": r.get("handoff_target") or r.get("handoff"),
                }
            )

        for risk_level, out in mod.get("outcomes", {}).items():
            outcomes_rows.append(
                {
                    "module_id": mod_id,
                    "risk_level": risk_level,
                    "title": out.get("title", ""),
                    "message": out.get("message", ""),
                    "next_steps": out.get("next_steps", []),
                    "handoff_targets": out.get("handoff_targets") or out.get("handoff", []),
                }
            )

    upsert_table(base_url, service_key, "screening_modules", modules_rows)
    upsert_table(base_url, service_key, "screening_questions", questions_rows)
    upsert_table(base_url, service_key, "screening_rules", rules_rows)
    upsert_table(base_url, service_key, "screening_outcomes", outcomes_rows)

    print(
        f"Synced to Supabase: {len(modules_rows)} modules, "
        f"{len(questions_rows)} questions, {len(rules_rows)} rules, {len(outcomes_rows)} outcomes."
    )


if __name__ == "__main__":
    main()
