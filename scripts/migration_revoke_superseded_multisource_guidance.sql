-- seed_multisource_medical_knowledge.json was rewritten from verified source
-- documents (PIONAS archive, Kemenkes PNPK PDFs, MTBS 2015, MedlinePlus).
-- The previous versions of these 15 chunks cited dead URLs and contained
-- claims that contradict their sources (for example metformin max 2550 mg,
-- PGK blood-pressure target). Their content_hash no longer exists in any
-- seed file, so re-seeding cannot replace them. Keep the rows for audit but
-- stop retrieval: RLS only exposes clinical_review_status = 'approved'.
update public.medical_knowledge
set clinical_review_status = 'rejected',
    clinical_review_notes = 'Superseded: chunk rewritten from verified source in seed_multisource_medical_knowledge.json'
where clinical_review_status <> 'rejected'
  and content_hash in (
    '17ab01f694603d80b23a3ae6a887851988a05960cdac07445c0f837606f172b3', -- Metformin
    'bf963399032adc256abdbf58bfafa84f8f6f0e667a1603ba2672e04fbf58d657', -- Ibuprofen
    '83fddef962abf6f41eaff627864f89ab729f75551da56516b061043fb23808b4', -- Parasetamol
    '5b2bf248e2bbd95d2ff65bb7a4e4fb2898ba9ff24dae04b47c0575f53af8a8e6', -- Siprofloksasin
    '27c0d99e4dd76c0de0e9674268047d496e8c62a3ffef9f199bba217aa8dc659a', -- Asam mefenamat
    '81fefbafb361eaeb54cd299f039a3519644ec64073642f4cf3a245e65a4f6871', -- Stroke (KMK 394/2019, dicabut)
    'd98156b69db18d4c5b06073c5c1122ef4160d566adf1194087e119b56c60b809', -- Amlodipin
    'ad64f72859b3acc336d01348b31130693eb3432e865aa9ddff842a0ee477ab58', -- Omeprazol
    'b290bafc8cf2732ff16b18e725de83272e4a6beeb3e5451eac2a7586a1ea187d', -- Kaptopril
    'caa833b12def0bae10cfc6ce69905afbb16707c1c3cb3afada10e1e691844e89', -- Tiroid (gabungan)
    'c386da4cd1feaaee388f87e9fb0df08aca6a8ba80cfbab6674377fda3f646a00', -- PGK
    '9e1132bfc414856efa5023ee741924900d70b4658abada0b696bed3ef656e8ef', -- Malaria (URL WHO 404)
    '4808c62a52a4e3a1462321306cf4fe40c1a730802ce0a71ad2be0f96ab213509', -- Pneumonia balita (URL WHO 404)
    '86c6a289822134e260f0a4500214195129f170de92874c9fb7a26bda2b3ca2d0', -- Gagal jantung
    'cc3ba5520acc4a67722c0251270048d7253bb018ba0dc69b889bb97bff04bc1e'  -- NAFLD (URL artikel salah)
  );
