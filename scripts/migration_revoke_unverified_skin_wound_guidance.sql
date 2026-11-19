-- These embedded skin/wound seed summaries cite pages and claims that have not
-- been verified against exact primary-source documents. Keep for audit, but
-- require fresh review before retrieval.
update public.medical_knowledge
set clinical_review_status = 'unreviewed',
    clinical_reviewed_at = null,
    clinical_reviewed_by = null,
    clinical_review_notes = null
where content_hash in (
    '5f9cce5fa409d6bcfeb94eaceb6c84217e6ac80086326ab138e1577e4029a23f',
    '7e94e3a70a2cdd6ebc5279137f1392388002344d8ee245b7cf7133a5b6975711',
    '3e07fae0ccf719b2eb268068676dedd69db39e8052b651986bfcc24d0f464b13',
    '12f9e02823cd5450bafea61b011f28b7dbc356b390c3acd9d60aa738b2b64c74',
    '6ff4d8afb72cf057774f5c10cf83f05d0691bb0429e6a8798c8591beb3d9652f',
    '222941e961d611d4bf3d69cb132a4c090fc0ea7c19956c7447ad1bf46df46622',
    'fc9053f62c56bd12a9318d965c2744f6c8a7f486024bedfe4c065cb1d749e731',
    '7bb378a84a74f9944d3b8d233937b6b193d290069d520bcf6a28f6fd68d74c01',
    'c20dda317c53b8be56432616fcfea2c9a04c4860b879761b43c9c276cf72b7ef',
    '7131bee874b661a11e968969f90d31f91c2d16edd5ede9a4d22979f8e960fd09'
)
and clinical_review_status = 'approved';
