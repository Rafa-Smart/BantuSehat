"""Pure scoring steps of ScreeningEngine._evaluate_answered_subset, in their original order."""

from typing import Any, Callable, Dict, List, Optional, Tuple

SEVERITY_RANK = {"low": 1, "medium": 2, "high": 3, "emergency": 4}

ConditionMatcher = Callable[[Dict[str, Any], Dict[str, Any]], bool]


def _add_option(opt: Optional[Dict[str, Any]], total_score: Any, handoff_triggers: set) -> Any:
    if opt:
        total_score += opt.get("points", 0)
        if opt.get("handoff"):
            handoff_triggers.add(opt["handoff"])
    return total_score


def score_direct_answers(
    questions: List[Dict[str, Any]], active_answers: Dict[str, Any], handoff_triggers: set,
) -> Any:
    """1. Hitung poin dari jawaban langsung (option points, option and question handoffs)."""
    total_score = 0
    for q in questions:
        q_id = q.get("id")
        if q_id not in active_answers or active_answers[q_id] is None:
            continue

        val = active_answers[q_id]
        q_type = q.get("type", "single")
        options = q.get("options", [])
        opt_map = {opt.get("value"): opt for opt in options if "value" in opt}

        if q_type == "single":
            total_score = _add_option(opt_map.get(val), total_score, handoff_triggers)
        elif q_type == "multi" and isinstance(val, list):
            for item in val:
                total_score = _add_option(opt_map.get(item), total_score, handoff_triggers)

        # Cek handoff di level question bila relevan
        if q.get("handoff"):
            if val == "yes" or (isinstance(val, str) and val not in ("no", "none", "")) or (isinstance(val, list) and len(val) > 0):
                handoff_triggers.add(q["handoff"])
    return total_score


def apply_rules(
    rules: List[Dict[str, Any]],
    active_answers: Dict[str, Any],
    matches: ConditionMatcher,
    total_score: Any,
    handoff_triggers: set,
) -> Tuple[Any, List[Dict[str, Any]], List[str], Optional[str]]:
    """2. Evaluasi aturan kombinasi (rules); returns score, triggered rules, red flags, explicit risk."""
    triggered_rules: List[Dict[str, Any]] = []
    red_flags: List[str] = []
    explicit_risk_level: Optional[str] = None
    for rule in rules:
        when_cond = rule.get("when", {})
        if not matches(when_cond, active_answers):
            continue
        rule_pts = rule.get("points", 0)
        total_score += rule_pts
        rule_risk = rule.get("risk_level")
        is_red_flag = rule.get("red_flag", False)

        triggered_rules.append({
            "id": rule.get("id"),
            "explanation": rule.get("explanation", ""),
            "points": rule_pts,
            "risk_level": rule_risk,
            "red_flag": is_red_flag,
        })

        if is_red_flag:
            red_flags.append(rule.get("explanation", ""))
            explicit_risk_level = "emergency"
        elif rule_risk:
            if explicit_risk_level is None or SEVERITY_RANK.get(rule_risk, 0) > SEVERITY_RANK.get(explicit_risk_level, 0):
                explicit_risk_level = rule_risk

        if rule.get("handoff"):
            r_h = rule["handoff"]
            if isinstance(r_h, list):
                handoff_triggers.update(r_h)
            else:
                handoff_triggers.add(r_h)
    return total_score, triggered_rules, red_flags, explicit_risk_level


def final_risk_level(
    total_score: Any, thresholds: Dict[str, Any], red_flags: List[str], explicit_risk_level: Optional[str],
) -> str:
    """3. Tentukan risk_level final secara monotonik (aturan eksplisit tidak boleh menurunkan skor ambang)."""
    threshold_risk = "high" if total_score > thresholds["high"][1] else "low"
    for r_level in ["emergency", "high", "medium", "low"]:
        if r_level in thresholds:
            min_val, max_val = thresholds[r_level]
            if min_val <= total_score <= max_val:
                threshold_risk = r_level
                break

    if red_flags or explicit_risk_level == "emergency":
        return "emergency"
    if explicit_risk_level and SEVERITY_RANK.get(explicit_risk_level, 0) > SEVERITY_RANK.get(threshold_risk, 0):
        return explicit_risk_level
    return threshold_risk


def select_outcome(outcomes: Dict[str, Any], final_risk: str, handoff_triggers: set) -> Dict[str, Any]:
    """4. Ambil muatan outcome dan gabungkan handoff-nya."""
    outcome = outcomes.get(final_risk, outcomes.get("low", {}))
    outcome_handoffs = outcome.get("handoff", [])
    if isinstance(outcome_handoffs, list):
        handoff_triggers.update(outcome_handoffs)
    elif isinstance(outcome_handoffs, str):
        handoff_triggers.add(outcome_handoffs)
    return outcome
