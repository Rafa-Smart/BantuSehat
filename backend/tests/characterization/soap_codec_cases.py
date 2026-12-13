"""Codec cases: to_jsonable/from_jsonable round-trips and validator verdicts (Task 7)."""

import datetime as dt
import uuid

from soap_repository_harness import (
    FULL, MIN, MUTATIONS, _payload, codec_outcome, mutated_payload, rich_value_payload,
)


def codec_snapshot(repo):
    """name -> repr of everything the codec returns/raises for each case (JSON-able)."""
    out = {}
    for label, record in (("full", FULL), ("minimal", MIN), ("rich_values", rich_value_payload())):
        payload = repo._to_jsonable(record)
        restored = repo._from_jsonable(payload)
        out[f"roundtrip_{label}"] = repr((payload, restored, restored == record, payload is record))
    out["to_jsonable_scalars"] = repr([repo._to_jsonable(v) for v in (
        None, 1, "x", dt.date(2026, 1, 2), uuid.UUID(int=9), (1, (2, 3)), {"a": (1,), "b": [dt.date(2026, 1, 2)]})])
    for name in MUTATIONS:
        payload = mutated_payload(name)
        out[f"from_{name}"] = repr(codec_outcome(repo._from_jsonable, payload))
        out[f"validate_{name}"] = repr(codec_outcome(type(repo)._validate_soap_payload, mutated_payload(name)))
    out["from_missing_everything"] = repr(codec_outcome(repo._from_jsonable, {}))
    out["validate_base_ok"] = repr(codec_outcome(type(repo)._validate_soap_payload, _payload()))
    out["from_not_dict"] = repr(codec_outcome(repo._from_jsonable, None))
    out["integrity_hash_roundtrip"] = repr(
        repo._calculate_integrity_hash(repo._from_jsonable(repo._to_jsonable(FULL))) == FULL.integrity_hash_sha256)
    return out
