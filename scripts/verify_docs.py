"""Verify that file links and key repository metrics in docs actually exist and match."""

from __future__ import annotations

import glob
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC_FILES = [
    ROOT / "README.md",
    ROOT / "ARCHITECTURE.md",
    ROOT / "docs" / "README.md",
    ROOT / "docs" / "REVIEWER_GUIDE.md",
    *sorted((ROOT / "docs" / "rubric").glob("*.md")),
]
LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")


def check_links() -> list[str]:
    errors: list[str] = []
    for doc in DOC_FILES:
        if not doc.exists():
            errors.append(f"Missing required doc: {doc.relative_to(ROOT)}")
            continue
        text = doc.read_text(encoding="utf-8")
        for target in LINK_RE.findall(text):
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            clean = target.split("#", 1)[0]
            resolved = (doc.parent / clean).resolve()
            if not resolved.exists():
                errors.append(f"Broken link in {doc.relative_to(ROOT)}: {target}")
    return errors


def check_metrics() -> list[str]:
    errors: list[str] = []
    module_files = sorted(glob.glob(str(ROOT / "backend/app/domain/screening/modules/*.json")))
    total_q = sum(len(json.loads(Path(p).read_text(encoding="utf-8")).get("questions", [])) for p in module_files)
    if len(module_files) != 35:
        errors.append(f"Expected 35 screening modules, found {len(module_files)}")
    if total_q != 293:
        errors.append(f"Expected 293 screening questions, found {total_q}")

    sql_texts = [p.read_text(encoding="utf-8", errors="ignore") for p in (ROOT / "scripts").glob("*.sql")]
    policy_count = sum(len(re.findall(r"CREATE\s+POLICY", t, re.IGNORECASE)) for t in sql_texts)
    index_count = sum(len(re.findall(r"CREATE\s+INDEX", t, re.IGNORECASE)) for t in sql_texts)
    if policy_count != 61:
        errors.append(f"Expected 61 RLS policies, found {policy_count}")
    # 60 index statis + 1 generator di migration_rls_initplan_and_fk_indexes.sql yang membuat index
    # untuk setiap foreign key satu kolom yang belum ter-index (27 di proyek cloud, 2026-12-23).
    if index_count != 61:
        errors.append(f"Expected 61 CREATE INDEX statements (60 static + 1 FK generator), found {index_count}")
    return errors


def check_readme_images() -> list[str]:
    """Setiap gambar yang dirujuk README harus ada, dan semua gambar docs/screenshots harus dipakai."""
    errors: list[str] = []
    text = (ROOT / "README.md").read_text(encoding="utf-8")
    used = set(re.findall(r'src="(docs/screenshots/[^"]+)"', text))
    for rel in sorted(used):
        if not (ROOT / rel).exists():
            errors.append(f"README memuat gambar yang tidak ada: {rel}")
    on_disk = {p.relative_to(ROOT).as_posix() for p in (ROOT / "docs" / "screenshots").glob("*.jpg")}
    for rel in sorted(on_disk - used):
        errors.append(f"Gambar tidak dipakai README: {rel}")
    return errors


def main() -> int:
    errors = check_links() + check_metrics() + check_readme_images()
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print(f"OK: verified {len(DOC_FILES)} documentation files, 35 screening modules (293 questions), 61 RLS policies, 61 CREATE INDEX statements (60 static + FK generator).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
