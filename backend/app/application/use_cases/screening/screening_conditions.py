"""Leaf operators for screening `show_if` / `when` conditions.

The table order is the precedence order: when a condition carries several operator keys, the first
one listed here wins. A condition without any known operator key evaluates to False.
"""

from typing import Any, Callable, Dict

_SEQUENCES = (list, tuple, set)


def _equals(user_val: Any, target: Any) -> bool:
    return user_val == target


def _not_equals(user_val: Any, target: Any) -> bool:
    return user_val is not None and user_val != target


def _in(user_val: Any, target: Any) -> bool:
    return user_val in target


def _contains(user_val: Any, target: Any) -> bool:
    if isinstance(user_val, _SEQUENCES):
        return target in user_val
    elif isinstance(user_val, str):
        return target in user_val
    return False


def _contains_any(user_val: Any, targets: Any) -> bool:
    if isinstance(user_val, _SEQUENCES):
        return any(t in user_val for t in targets)
    elif isinstance(user_val, str):
        return user_val in targets
    return False


def _contains_all(user_val: Any, targets: Any) -> bool:
    if isinstance(user_val, _SEQUENCES):
        return all(t in user_val for t in targets)
    elif isinstance(user_val, str):
        return len(targets) == 1 and user_val == targets[0]
    return False


def _greater_than_or_equal(user_val: Any, target: Any) -> bool:
    if user_val is None:
        return False
    try:
        return float(user_val) >= float(target)
    except (ValueError, TypeError):
        return False


def _less_than_or_equal(user_val: Any, target: Any) -> bool:
    if user_val is None:
        return False
    try:
        return float(user_val) <= float(target)
    except (ValueError, TypeError):
        return False


CONDITION_OPERATORS: Dict[str, Callable[[Any, Any], bool]] = {
    "equals": _equals,
    "not_equals": _not_equals,
    "in": _in,
    "contains": _contains,
    "contains_any": _contains_any,
    "contains_all": _contains_all,
    "greater_than_or_equal": _greater_than_or_equal,
    "less_than_or_equal": _less_than_or_equal,
}


def evaluate_leaf_condition(condition: Dict[str, Any], user_val: Any) -> bool:
    """Apply the first operator present in `condition` to the user's answer."""
    for name, operator in CONDITION_OPERATORS.items():
        if name in condition:
            return operator(user_val, condition[name])
    return False
