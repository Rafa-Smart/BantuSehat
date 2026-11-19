#!/usr/bin/env python3
"""Audit existing HEALTY lab codes against a downloaded official LOINC release.

This creates an audit report only. It never rewrites runtime mappings or clinical ranges.
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.infrastructure.standards.loinc_kemenkes_dictionary import LOINC_KEMENKES_MASTER
from app.infrastructure.standards.loinc_release_audit import audit_loinc_release, write_audit


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", required=True, type=Path, help="Path to the official LoincTable.csv")
    parser.add_argument("--version", required=True, help="Version stated by the official release package")
    parser.add_argument("--output", required=True, type=Path, help="Path for the local audit JSON")
    args = parser.parse_args()
    report = audit_loinc_release(args.csv, args.version, LOINC_KEMENKES_MASTER)
    write_audit(args.output, report)
    summary = report["summary"]
    print(
        f"Audit written: {args.output} | release={args.version} | "
        f"active={summary['active_code_count']}/{summary['mapping_count']} | "
        f"manual clinical review required for every mapping"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
