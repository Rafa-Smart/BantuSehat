"""Scenario table for wound_taxonomy.generate_first_aid_steps (Task 8)."""

import itertools

from app.domain.services.wound_taxonomy import WOUND_TAXONOMY, generate_first_aid_steps

KEYS = sorted(WOUND_TAXONOMY) + ["unknown_key", "", "burn_degree_9", "cut_other", "xburnx"]
FLAGS = list(itertools.product([False, True], [False, True]))
SCENARIOS = {f"{key or 'empty'}|inf={inf}|tet={tet}": (key, inf, tet) for key in KEYS for inf, tet in FLAGS}


def run_first_aid(name):
    key, inf, tet = SCENARIOS[name]
    return repr(generate_first_aid_steps(key, infection_signs=inf, tetanus_risk=tet))
