"""Generate docs/database/ERD.md from SQL DDL files in scripts/.

Parses CREATE TABLE statements in scripts/setup_supabase_db.sql and
scripts/migration_*.sql to produce an accurate Mermaid erDiagram.
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = ROOT / "scripts"
ERD_PATH = ROOT / "docs" / "database" / "ERD.md"

CREATE_TABLE_RE = re.compile(
    r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s*\((.*?)\);",
    re.IGNORECASE | re.DOTALL,
)
FK_RE = re.compile(
    r"REFERENCES\s+(?:auth\.)?(?:public\.)?([a-zA-Z0-9_]+)\s*\(([a-zA-Z0-9_]+)\)",
    re.IGNORECASE,
)


def parse_tables() -> tuple[dict[str, list[tuple[str, str]]], list[tuple[str, str, str]]]:
    sql_files = []
    setup_sql = SCRIPTS_DIR / "setup_supabase_db.sql"
    if setup_sql.exists():
        sql_files.append(setup_sql)
    sql_files.extend(sorted(SCRIPTS_DIR.glob("migration_*.sql")))

    tables: dict[str, list[tuple[str, str]]] = {}
    relations: set[tuple[str, str, str]] = set()

    for path in sql_files:
        text = path.read_text(encoding="utf-8", errors="ignore")
        for table_name, body in CREATE_TABLE_RE.findall(text):
            tname = table_name.lower()
            cols = tables.setdefault(tname, [])
            existing_col_names = {c[0] for c in cols}
            for raw_line in body.splitlines():
                line = raw_line.strip().rstrip(",")
                if not line or line.startswith("--"):
                    continue
                upper = line.upper()
                if upper.startswith(("CONSTRAINT ", "PRIMARY KEY", "UNIQUE ", "CHECK ", "FOREIGN KEY")):
                    fk_match = FK_RE.search(line)
                    if fk_match:
                        relations.add((fk_match.group(1).lower(), tname, fk_match.group(2).lower()))
                    continue
                parts = line.split()
                if len(parts) >= 2:
                    col_name = parts[0].strip('"').lower()
                    col_type = re.sub(r"[^a-zA-Z0-9_]", "_", parts[1].lower()).strip("_") or "text"
                    if col_name not in existing_col_names:
                        cols.append((col_name, col_type))
                        existing_col_names.add(col_name)
                fk_match = FK_RE.search(line)
                if fk_match:
                    relations.add((fk_match.group(1).lower(), tname, fk_match.group(2).lower()))

    return tables, sorted(relations)


def render_erd(tables: dict[str, list[tuple[str, str]]], relations: list[tuple[str, str, str]]) -> str:
    lines = [
        "# Entity Relationship Diagram (ERD) — BantuSehat",
        "",
        "> Dihasilkan otomatis dari `scripts/setup_supabase_db.sql` dan `scripts/migration_*.sql` oleh [`scripts/generate_erd.py`](../../scripts/generate_erd.py).",
        f"> Total tabel terdeteksi: **{len(tables)}** | Relasi foreign key: **{len(relations)}**.",
        "",
        "```mermaid",
        "erDiagram",
    ]
    for parent, child, col in relations:
        if parent in tables or parent == "users":
            lines.append(f'    {parent} ||--o{{ {child} : "{col}"')

    for tname in sorted(tables):
        lines.append(f"    {tname} {{")
        for col_name, col_type in tables[tname][:12]:
            pk = " PK" if col_name == "id" else ""
            lines.append(f"        {col_type} {col_name}{pk}")
        if len(tables[tname]) > 12:
            lines.append(f"        text _more_columns_{len(tables[tname]) - 12}")
        lines.append("    }")

    lines.extend(["```", ""])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Verify ERD.md is up to date.")
    args = parser.parse_args()

    tables, relations = parse_tables()
    content = render_erd(tables, relations)

    if args.check:
        if not ERD_PATH.exists() or ERD_PATH.read_text(encoding="utf-8") != content:
            print("ERD.md is out of date. Run: python scripts/generate_erd.py")
            return 1
        print(f"ERD.md is up to date ({len(tables)} tables, {len(relations)} relations).")
        return 0

    ERD_PATH.parent.mkdir(parents=True, exist_ok=True)
    ERD_PATH.write_text(content, encoding="utf-8")
    print(f"Generated {ERD_PATH.relative_to(ROOT)} ({len(tables)} tables, {len(relations)} relations).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
