# Scope and release gate for automated triage

## Current behavior

- Recognized emergency phrases are checked before any LLM call and return the emergency pathway.
- The deterministic phrase screen includes explicit anaphylaxis and airway-swelling terms, while
  ordinary allergy and explicitly negated airway symptoms remain outside the red-flag match.
- Patient-wording coverage also includes common Indonesian variants for severe bleeding,
  breathing difficulty, chest pain, and facial droop. A sudden unusually severe headache is
  included among stroke warning signs described by [Kemenkes](https://keslan.kemkes.go.id/read/4475/kenali-risiko-stroke-di-usia-muda).
- A phrase match is a limited screen; absence of a match does not establish that a patient is safe.
- Non-emergency results therefore use `unknown`. Pain and symptom duration alone do not assign
  a green/yellow acuity or a time-to-care recommendation.
- The chatbot can still provide general information grounded in retrieved sources, but it must
  preserve the unknown triage state and the safety wording.

## Why green/yellow is disabled

The previous rule labeled patients green unless pain was at least 8/10 or symptoms lasted at
least four days, and recommended at least two liters of water. No validated clinical source or
patient-group-specific protocol was attached to those thresholds. This could falsely reassure
patients or give unsuitable fluid advice. The rule has been removed.

The WHO Interagency Integrated Triage Tool is specified for facility-based emergency-unit triage
and separates tools for adults and children. Kementerian Kesehatan's national crisis-health
guidance describes facility triage by trained health workers using vital signs, general condition,
medical needs, and ABCDE priorities. The app's current chat input does not collect that complete
assessment and cannot claim to implement those tools.

## Requirements before enabling automated non-emergency acuity

1. A qualified Indonesian clinical team must select and approve the intended population, setting,
   protocol, exclusions, questions, decision thresholds, and referral instructions.
2. The mobile/backend contract must collect the required age group, danger signs, relevant
   history, and any required vital signs without silently treating missing values as normal.
3. Each decision rule must link to the exact current guideline version and source section.
4. Test cases must be independently reviewed and include sensitivity/recall for emergency cases,
   subgroup performance, explicit negatives, ambiguous language, and out-of-scope inputs.
5. A staging clinical review and monitored rollout must be completed before changing non-emergency
   `unknown` results to `green` or `yellow`.

Until those gates are satisfied, do not reintroduce pain/duration thresholds or generic self-care
orders as triage categories.

## Sources

- [WHO Interagency Integrated Triage Tool](https://www.who.int/tools/triage)
- [WHO adult emergency-unit triage and treatment algorithm](https://cdn.who.int/media/docs/default-source/integrated-health-services-%28ihs%29/csy/iitt/triage-and-treatment_adult.pdf)
- [Kementerian Kesehatan RI, Pedoman Nasional Penanggulangan Krisis Kesehatan, SOP penyaringan dan triase](https://pusatkrisis.kemkes.go.id/__pub/files49279Final_Pedoman_Nasional_Penanggulangan_Krisis_Kesehatan.pdf#page=121)
- [Kementerian Kesehatan RI, gejala anafilaksis dapat berkembang cepat dan memerlukan perhatian darurat](https://keslan.kemkes.go.id/view_artikel/4439/alergi-obat-kenali-gejala-penanganan-dan-cara-mencegahnya)

This document scopes product behavior. It is not clinical or legal advice.
