"""Menandai opsi jawaban yang memicu aturan red flag, agar UI bisa memberi peringatan dini."""

from typing import Any

_VALUE_KEYS = ("equals", "contains", "in", "contains_any")


def _leaf_values(leaf: dict[str, Any]) -> set[str]:
    for key in _VALUE_KEYS:
        if key in leaf:
            target = leaf[key]
            items = target if isinstance(target, list) else [target]
            return {item for item in items if isinstance(item, str)}
    return set()


def _is_leaf(node: dict[str, Any]) -> bool:
    return "question_id" in node


def _dependent_leaves(leaves: list[dict[str, Any]], questions: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Daun `all` yang pertanyaannya baru muncul setelah daun lain terpenuhi (show_if)."""
    parents = {(leaf["question_id"], value) for leaf in leaves for value in _leaf_values(leaf)}
    picked = []
    for leaf in leaves:
        show_if = questions.get(leaf["question_id"], {}).get("show_if") or {}
        if _is_leaf(show_if) and any((show_if["question_id"], v) in parents for v in _leaf_values(show_if)):
            picked.append(leaf)
    return picked


def _collect(node: dict[str, Any], questions: dict[str, dict[str, Any]], found: dict[str, set[str]]) -> None:
    if _is_leaf(node):
        found.setdefault(node["question_id"], set()).update(_leaf_values(node))
    elif isinstance(node.get("any"), list):
        for child in node["any"]:
            _collect(child, questions, found)
    elif isinstance(node.get("all"), list):
        children = node["all"]
        leaves = [child for child in children if _is_leaf(child)]
        for leaf in _dependent_leaves(leaves, questions):
            _collect(leaf, questions, found)


def red_flag_values(module: dict[str, Any]) -> dict[str, set[str]]:
    """Peta id pertanyaan -> nilai jawaban yang sudah memicu aturan red flag."""
    questions = {q["id"]: q for q in module.get("questions", [])}
    found: dict[str, set[str]] = {}
    for rule in module.get("rules", []):
        if rule.get("red_flag") and isinstance(rule.get("when"), dict):
            _collect(rule["when"], questions, found)
    return found


def with_red_flag_options(question: dict[str, Any], module: dict[str, Any]) -> dict[str, Any]:
    """Salinan pertanyaan dengan `red_flag: true` pada opsi yang memicu red flag."""
    values = red_flag_values(module).get(question["id"], set())
    if not values:
        return question
    options = [
        {**option, "red_flag": True} if option.get("value") in values else option
        for option in question.get("options", [])
    ]
    return {**question, "options": options}
