-- DermaScan cannot classify a lesion as low risk when unmeasured/history-based
-- ABCDE criteria are unknown. Add an explicit persisted state for that result.
alter type public.lesion_risk_level add value if not exists 'unknown';
