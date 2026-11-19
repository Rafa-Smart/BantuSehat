-- Source ownership or publisher type alone does not establish reuse rights.
-- Remove unsupported public-domain labels written by older seed scripts while
-- preserving clinical content and its independent review state.
begin;

alter table public.medical_knowledge
  alter column license set default 'Unverified; confirm source terms before use';

update public.medical_knowledge
set license = 'Unverified; confirm source terms before use'
where license in (
  'Pemerintah RI / Public Domain',
  'Public Domain / Official Government Health Authority',
  'Public Domain / Official Government Health Authority (Kemenkes RI)',
  'Pemerintah RI / Public Domain / PERDOSKI',
  'Pemerintah RI / Public Domain / Kemenkes'
);

commit;
