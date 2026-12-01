-- ==============================================================================
-- HEALTY AI — CLINICAL SCREENING MODULES & SEED MIGRATION
-- Standar: KMK No. HK.01.07/MENKES/1186/2022, UU PDP No. 27/2022
-- Cakupan: 5 Modul Penyakit Ringan Sehari-hari + 4 Modul Penyakit Prioritas Lanjut
-- ==============================================================================

-- 1. TABEL DEFINISI MODUL SKRINING PENYAKIT
CREATE TABLE IF NOT EXISTS public.screening_modules (
    id VARCHAR(64) PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    icon TEXT NOT NULL,
    version VARCHAR(16) NOT NULL DEFAULT '1.0.0',
    review_status VARCHAR(32) NOT NULL DEFAULT 'draft_unreviewed',
    sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    scoring JSONB NOT NULL DEFAULT '{}'::jsonb,
    disclaimer TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT false,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. TABEL PERTANYAAN WAWANCARA KLINIS TERPANDU
CREATE TABLE IF NOT EXISTS public.screening_questions (
    id VARCHAR(64) NOT NULL,
    module_id VARCHAR(64) NOT NULL REFERENCES public.screening_modules(id) ON DELETE CASCADE,
    step_order INT NOT NULL DEFAULT 0,
    text_doctor_style TEXT NOT NULL,
    text_plain TEXT NOT NULL,
    why_asked TEXT NOT NULL,
    question_type VARCHAR(16) NOT NULL DEFAULT 'single', -- 'single', 'multi', 'number'
    options JSONB NOT NULL DEFAULT '[]'::jsonb,
    show_if JSONB NULL,
    handoff VARCHAR(32) NULL,
    is_critical_red_flag BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (module_id, id)
);

-- 3. TABEL ATURAN EVALUASI RISIKO (DETERMINISTIC CLINICAL RULES)
CREATE TABLE IF NOT EXISTS public.screening_rules (
    id VARCHAR(64) NOT NULL,
    module_id VARCHAR(64) NOT NULL REFERENCES public.screening_modules(id) ON DELETE CASCADE,
    conditions JSONB NOT NULL,
    risk_level VARCHAR(32) NULL, -- NULL means the rule contributes points only
    points INT NOT NULL DEFAULT 0,
    explanation TEXT NOT NULL,
    is_red_flag BOOLEAN NOT NULL DEFAULT false,
    handoff_target VARCHAR(32) NULL,
    handoff_targets JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (module_id, id)
);

-- 4. TABEL HASIL & REKOMENDASI KLINIS (OUTCOMES)
CREATE TABLE IF NOT EXISTS public.screening_outcomes (
    module_id VARCHAR(64) NOT NULL REFERENCES public.screening_modules(id) ON DELETE CASCADE,
    risk_level VARCHAR(32) NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    handoff_targets JSONB NOT NULL DEFAULT '[]'::jsonb,
    PRIMARY KEY (module_id, risk_level)
);

-- INDEX UNTUK PERFORMA QUERY
CREATE INDEX IF NOT EXISTS idx_screening_modules_order ON public.screening_modules(display_order) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_screening_questions_module ON public.screening_questions(module_id, step_order);
CREATE INDEX IF NOT EXISTS idx_screening_rules_module ON public.screening_rules(module_id);
CREATE INDEX IF NOT EXISTS idx_screening_outcomes_module ON public.screening_outcomes(module_id);

-- ROW LEVEL SECURITY (RLS) - Data bersifat referensi publik / dapat dibaca semua pasien
ALTER TABLE public.screening_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screening_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screening_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screening_outcomes ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'screening_modules' AND policyname = 'Public read screening_modules') THEN
        CREATE POLICY "Public read screening_modules" ON public.screening_modules FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'screening_questions' AND policyname = 'Public read screening_questions') THEN
        CREATE POLICY "Public read screening_questions" ON public.screening_questions FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'screening_rules' AND policyname = 'Public read screening_rules') THEN
        CREATE POLICY "Public read screening_rules" ON public.screening_rules FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'screening_outcomes' AND policyname = 'Public read screening_outcomes') THEN
        CREATE POLICY "Public read screening_outcomes" ON public.screening_outcomes FOR SELECT USING (true);
    END IF;
END $$;

-- ==============================================================================
-- 5. SEED DATA: 5 PENYAKIT RINGAN SEHARI-HARI (PRIORITAS AWAL PENGGUNA)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 5.1 MODUL: COMMON COLD (Batuk, Pilek & Flu Biasa)
-- ------------------------------------------------------------------------------
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES (
    'common_cold',
    'Skrining Batuk, Pilek & Flu Biasa (Common Cold)',
    'Penyakit Respiratori Akut Ringan',
    'air',
    '1.0.0',
    'approved_clinical',
    '["KMK No. HK.01.07/MENKES/1186/2022 - Panduan Praktik Klinis Dokter di Faskes Primer", "BPOM RI - Pedoman Swamedikasi Batuk dan Flu", "WHO Guidelines for Acute Respiratory Infections"]'::jsonb,
    'Skrining ini bertujuan menilai keparahan batuk pilek dan membedakan infeksi virus biasa dari komplikasi paru (Pneumonia/Bronkitis). Bukan diagnosis pengganti dokter.',
    1
) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    sources = EXCLUDED.sources,
    disclaimer = EXCLUDED.disclaimer,
    display_order = EXCLUDED.display_order;

INSERT INTO public.screening_questions (module_id, id, step_order, text_doctor_style, text_plain, why_asked, question_type, options, is_critical_red_flag)
VALUES
(
    'common_cold',
    'cold_duration',
    1,
    'Sudah berapa hari gejala flu, batuk, atau pilek ini berlangsung?',
    'Berapa hari Anda sudah batuk atau pilek?',
    'Infeksi virus flu biasa umumnya mereda dalam 3–7 hari. Keluhan lebih dari 10–14 hari mengindikasikan infeksi sekunder bakteri atau sinusitis.',
    'single',
    '[
        {"value": "less_than_3_days", "label": "Kurang dari 3 hari (Baru mulai)", "points": 0},
        {"value": "3_to_7_days", "label": "3 – 7 hari", "points": 1},
        {"value": "more_than_7_days", "label": "Lebih dari 7 hari belum membaik", "points": 3}
    ]'::jsonb,
    false
),
(
    'common_cold',
    'airway_symptoms',
    2,
    'Gejala saluran pernapasan atas apa saja yang Anda rasakan saat ini?',
    'Centang keluhan yang Anda rasakan:',
    'Kombinasi hidung tersumbat, bersin, dan nyeri tenggorokan mengarah ke rhinitis/faringitis viral akut.',
    'multi',
    '[
        {"value": "sneezing_rhinorrhea", "label": "Hidung meler encer atau bersin-bersin sering", "points": 1},
        {"value": "nasal_congestion", "label": "Hidung tersumbat sulit bernapas lewat hidung", "points": 1},
        {"value": "sore_throat", "label": "Tenggorokan gatal atau nyeri saat menelan", "points": 2},
        {"value": "mild_cough", "label": "Batuk kering atau batuk berdahak ringan", "points": 2}
    ]'::jsonb,
    false
),
(
    'common_cold',
    'fever_degree',
    3,
    'Apakah Anda merasakan demam atau badan meriang sumeng-sumeng?',
    'Apakah badan terasa demam atau meriang?',
    'Common cold biasanya hanya memicu subfebris (<38°C), sedangkan demam tinggi mendadak mengarah ke influenza tipe A/B atau demam berdarah.',
    'single',
    '[
        {"value": "no_fever", "label": "Tidak ada demam, hanya pilek/batuk", "points": 0},
        {"value": "mild_fever", "label": "Meriang sumeng-sumeng ringan (<38°C)", "points": 1},
        {"value": "high_fever", "label": "Demam tinggi membara (≥38.5°C) menggigil", "points": 4}
    ]'::jsonb,
    false
),
(
    'common_cold',
    'breathing_difficulty',
    4,
    'Apakah Anda merasakan sesak napas, tarikan dinding dada yang dalam, atau napas berbunyi mengi?',
    'Apakah Anda merasa sesak napas atau dada terasa berat?',
    'Sesak napas adalah tanda bahaya utama keterlibatan saluran napas bawah (pneumonia/asma) yang memerlukan pemeriksaan dokter segera.',
    'single',
    '[
        {"value": "no", "label": "Napas lega biasa, tidak ada sesak", "points": 0},
        {"value": "yes", "label": "Ya, napas terasa sesak / dada berat / bunyi mengi", "points": 8, "red_flag": true}
    ]'::jsonb,
    true
),
(
    'common_cold',
    'cough_sputum_nature',
    5,
    'Bagaimana karakteristik dahak batuk Anda jika ada?',
    'Karakteristik dahak batuk:',
    'Dahak hijau pekat berhari-hari mengindikasikan infeksi bakteri, sedangkan bercak darah memerlukan investigasi lebih lanjut.',
    'single',
    '[
        {"value": "none_or_clear", "label": "Batuk kering atau dahak bening/putih encer", "points": 0},
        {"value": "purulent_thick", "label": "Dahak kental kuning atau kehijauan", "points": 3},
        {"value": "blood_tinged", "label": "Bercampur bercak darah", "points": 6}
    ]'::jsonb,
    false
)
ON CONFLICT (module_id, id) DO UPDATE SET
    text_doctor_style = EXCLUDED.text_doctor_style,
    text_plain = EXCLUDED.text_plain,
    why_asked = EXCLUDED.why_asked,
    options = EXCLUDED.options,
    is_critical_red_flag = EXCLUDED.is_critical_red_flag;

INSERT INTO public.screening_rules (module_id, id, conditions, risk_level, points, explanation, is_red_flag, handoff_target)
VALUES
(
    'common_cold',
    'rule_cold_dyspnea_emergency',
    '{"question_id": "breathing_difficulty", "equals": "yes"}'::jsonb,
    'emergency',
    8,
    'Terdeteksi sesak napas atau kesulitan bernapas aktif. Memerlukan evaluasi dokter IGD/Puskesmas segera.',
    true,
    'sos'
),
(
    'common_cold',
    'rule_cold_prolonged_purulent',
    '{"all": [{"question_id": "cold_duration", "equals": "more_than_7_days"}, {"question_id": "cough_sputum_nature", "equals": "purulent_thick"}]}'::jsonb,
    'high',
    6,
    'Gejala berlangsung lebih dari seminggu dengan dahak purulen kental, mengindikasikan infeksi bakteri sekunder atau sinusitis.',
    false,
    'doctor_handshake'
)
ON CONFLICT (module_id, id) DO UPDATE SET
    conditions = EXCLUDED.conditions,
    risk_level = EXCLUDED.risk_level,
    explanation = EXCLUDED.explanation,
    is_red_flag = EXCLUDED.is_red_flag;

INSERT INTO public.screening_outcomes (module_id, risk_level, title, message, next_steps, handoff_targets)
VALUES
(
    'common_cold',
    'low',
    'Batuk Pilek Ringan (Common Cold Fungsional)',
    'Gejala Anda konsisten dengan salesma / batuk pilek ringan akibat infeksi virus umum yang bersifat swasirna (self-limiting). Belum terdeteksi komplikasi.',
    '["Istirahat cukup minimal 7–8 jam sehari dan hindari paparan asap rokok atau debu.", "Perbanyak konsumsi air putih hangat dan sup kaldu untuk mengencerkan lendir saluran napas.", "Gunakan obat bebas (parasetamol jika meriang) sesuai aturan pakai kemasan.", "Pantau keluhan selama 3 hari. Jika timbul sesak napas, segera periksakan ke dokter."]'::jsonb,
    '["reminder"]'::jsonb
),
(
    'common_cold',
    'medium',
    'Sindrom Influenza / ISPA Sedang',
    'Gejala batuk pilek disertai demam atau mengganggu aktivitas. Memerlukan penanganan suportif yang lebih teratur.',
    '["Istirahat tirah baring dan konsumsi antipiretik parasetamol bila demam.", "Gunakan masker saat berinteraksi agar tidak menularkan ke keluarga.", "Aktifkan Pengingat Obat di HEALTY untuk disiplin hidrasi dan vitamin.", "Bila dalam 48 jam demam tetap tinggi, periksakan ke Puskesmas/Klinik."]'::jsonb,
    '["reminder", "doctor_handshake"]'::jsonb
),
(
    'common_cold',
    'high',
    'Kecurigaan Infeksi Bakteri Sekunder / Sinusitis',
    'Durasi keluhan yang lama disertai karakteristik dahak kental mengarah ke infeksi bakteri sekunder.',
    '["Dianjurkan berkonsultasi langsung dengan dokter untuk evaluasi tenggorokan dan paru.", "Hindari membeli antibiotik sendiri tanpa resep resmi dokter.", "Tautkan hasil skrining ini ke dokter pemeriksa menggunakan fitur Handshake Dokter."]'::jsonb,
    '["doctor_handshake"]'::jsonb
),
(
    'common_cold',
    'emergency',
    'Tanda Bahaya: Gangguan Pernapasan Akut',
    'Terdeteksi keluhan sesak napas yang memerlukan penanganan segera di fasilitas gawat darurat.',
    '["Segera menuju Instalasi Gawat Darurat (IGD) rumah sakit atau Puskesmas terdekat.", "Duduk tegak, jangan berbaring datar untuk memudahkan pernapasan.", "Gunakan tombol Darurat SOS jika membutuhkan ambulans 119."]'::jsonb,
    '["sos"]'::jsonb
)
ON CONFLICT (module_id, risk_level) DO UPDATE SET
    title = EXCLUDED.title,
    message = EXCLUDED.message,
    next_steps = EXCLUDED.next_steps,
    handoff_targets = EXCLUDED.handoff_targets;

-- ------------------------------------------------------------------------------
-- 5.2 MODUL: DYSPEPSIA (Sakit Maag & Asam Lambung)
-- ------------------------------------------------------------------------------
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES (
    'dyspepsia',
    'Skrining Sakit Maag & Asam Lambung (Dispepsia)',
    'Penyakit Gastrointestinal Fungsional Ringan',
    'restaurant',
    '1.0.0',
    'approved_clinical',
    '["Konsensus Nasional Penatalaksanaan Dispepsia dan Infeksi H. pylori di Indonesia (PGI)", "KMK No. HK.01.07/MENKES/1186/2022", "BPOM RI - Panduan Penggunaan Antasida Bebas"]'::jsonb,
    'Skrining ini membantu mengidentifikasi dispepsia fungsional ringan dan GERD pemula, serta mendeteksi tanda bahaya pendarahan saluran cerna.',
    2
) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    sources = EXCLUDED.sources,
    disclaimer = EXCLUDED.disclaimer,
    display_order = EXCLUDED.display_order;

INSERT INTO public.screening_questions (module_id, id, step_order, text_doctor_style, text_plain, why_asked, question_type, options, is_critical_red_flag)
VALUES
(
    'dyspepsia',
    'pain_location',
    1,
    'Di area perut mana rasa perih, nyeri, atau tidak nyaman paling terasa?',
    'Bagian perut mana yang paling terasa perih atau sakit?',
    'Nyeri terlokalisasi di epigastrium (ulu hati) merupakan ciri khas dispepsia lambung, sedangkan kuadran kanan bawah mengarah ke apendisitis akut.',
    'single',
    '[
        {"value": "epigastrium_upper", "label": "Area ulu hati / perut tengah atas di bawah tulang dada", "points": 2},
        {"value": "general_cramps", "label": "Kram melilit di seluruh perut sekitar pusar", "points": 1},
        {"value": "right_lower_quadrant", "label": "Nyeri tajam menusuk di perut kanan bawah saat ditekan/jalan", "points": 6, "red_flag": true}
    ]'::jsonb,
    false
),
(
    'dyspepsia',
    'symptom_characteristics',
    2,
    'Karakteristik sensasi apa saja yang Anda rasakan di lambung atau dada?',
    'Pilih sensasi yang Anda rasakan:',
    'Regurgitasi asam dan rasa panas di dada (heartburn) mengarah ke GERD, sedangkan begah khas dispepsia tipe dismotilitas.',
    'multi',
    '[
        {"value": "epigastric_burning", "label": "Rasa perih menyengat atau panas di ulu hati", "points": 2},
        {"value": "bloating_burping", "label": "Perut terasa kembung, begah, dan sering bersendawa", "points": 1},
        {"value": "early_satiety", "label": "Cepat merasa kenyang berlebihan meski makan sedikit", "points": 1},
        {"value": "acid_reflux_mouth", "label": "Cairan asam atau pahit naik ke tenggorokan/mulut (GERD)", "points": 2}
    ]'::jsonb,
    false
),
(
    'dyspepsia',
    'alarm_signs_bleeding',
    3,
    'Apakah Anda mengalami muntah hitam/darah, buang air besar hitam seperti aspal, atau berat badan turun drastis?',
    'Ada muntah hitam/darah atau buang air besar berwarna hitam pekat?',
    'Hematemesis atau melena adalah tanda pendarahan saluran cerna atas yang membutuhkan tindakan endoskopi dan resusitasi segera.',
    'single',
    '[
        {"value": "no", "label": "Tidak ada tanda tersebut, warna feses biasa", "points": 0},
        {"value": "yes", "label": "Ya, ada muntah darah/hitam atau BAB hitam seperti aspal", "points": 10, "red_flag": true}
    ]'::jsonb,
    true
),
(
    'dyspepsia',
    'chest_pain_differentiation',
    4,
    'Apakah rasa panas ulu hati menjalar ke lengan kiri atau leher dengan keringat dingin dan dada seperti ditindih beban berat?',
    'Ada nyeri dada menjalar ke lengan kiri disertai keringat dingin?',
    'Iskemia jantung sering keliru dianggap sebagai sakit maag. Nyeri dada menjalar ke lengan kiri adalah kegawatdaruratan kardiologi.',
    'single',
    '[
        {"value": "no", "label": "Hanya rasa perih lambung biasa, tidak menjalar", "points": 0},
        {"value": "yes", "label": "Ya, dada tertekan berat menjalar ke leher/lengan kiri dengan keringat dingin", "points": 10, "red_flag": true}
    ]'::jsonb,
    true
)
ON CONFLICT (module_id, id) DO UPDATE SET
    text_doctor_style = EXCLUDED.text_doctor_style,
    options = EXCLUDED.options,
    is_critical_red_flag = EXCLUDED.is_critical_red_flag;

-- ------------------------------------------------------------------------------
-- 5.3 MODUL: DIARRHEA (Diare Akut Ringan)
-- ------------------------------------------------------------------------------
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES (
    'diarrhea',
    'Skrining Diare Akut Ringan (Gastroenteritis)',
    'Penyakit Gastrointestinal Akut Ringan',
    'water',
    '1.0.0',
    'approved_clinical',
    '["KMK No. HK.01.07/MENKES/1186/2022 - Panduan Praktik Klinis Diare Akut", "Buku Saku Petugas Kesehatan: Lintas Diare Kemenkes RI", "WHO Diarrhoea Guidelines"]'::jsonb,
    'Skrining ini ditujukan untuk evaluasi diare akut tanpa komplikasi, mendeteksi derajat dehidrasi, dan memisahkan diare berdarah (disentri).',
    3
) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    sources = EXCLUDED.sources,
    disclaimer = EXCLUDED.disclaimer,
    display_order = EXCLUDED.display_order;

INSERT INTO public.screening_questions (module_id, id, step_order, text_doctor_style, text_plain, why_asked, question_type, options, is_critical_red_flag)
VALUES
(
    'diarrhea',
    'stool_frequency',
    1,
    'Berapa kali Anda buang air besar cair dalam 24 jam terakhir?',
    'Berapa kali Anda buang air besar cair hari ini?',
    'Frekuensi BAB cair >3 kali sehari adalah kriteria diare. Frekuensi >10 kali meningkatkan risiko dehidrasi berat.',
    'single',
    '[
        {"value": "3_to_5_times", "label": "3 – 5 kali (Diare ringan)", "points": 1},
        {"value": "6_to_10_times", "label": "6 – 10 kali (Diare sedang)", "points": 3},
        {"value": "more_than_10_times", "label": "Lebih dari 10 kali buang air besar cair terus-menerus", "points": 6}
    ]'::jsonb,
    false
),
(
    'diarrhea',
    'stool_nature',
    2,
    'Bagaimana penampakan tinja atau feses yang keluar?',
    'Bagaimana bentuk dan warna tinja Anda?',
    'Lendir dan darah (disentri) menandakan invasi bakteri ke mukosa usus, bukan diare biasa.',
    'single',
    '[
        {"value": "watery_no_blood", "label": "Cair / lembek tanpa lendir dan tanpa darah", "points": 1},
        {"value": "mucus_only", "label": "Bercampur sedikit lendir bening", "points": 2},
        {"value": "bloody_dysentery", "label": "Bercampur lendir kental dan darah merah segar (Disentri)", "points": 8, "red_flag": true}
    ]'::jsonb,
    true
),
(
    'diarrhea',
    'dehydration_signs',
    3,
    'Apakah Anda merasakan haus yang luar biasa, mata cekung, atau kencing berwarna sangat pekat dan jarang?',
    'Apakah Anda merasa sangat haus, lemas, atau air kencing jarang keluar?',
    'Rasa haus berlebihan dan mata cekung adalah tanda dehidrasi WHO yang memerlukan rehidrasi cepat.',
    'single',
    '[
        {"value": "no_normal_thirst", "label": "Tidak, masih bisa minum biasa dan buang air kecil lancar", "points": 0},
        {"value": "moderate_thirst", "label": "Merasa sangat haus, bibir agak kering, masih bisa minum", "points": 3},
        {"value": "severe_lethargy_no_urine", "label": "Lemas lunglai tidak bertenaga, mata cekung, tidak BAK >6 jam", "points": 8, "red_flag": true}
    ]'::jsonb,
    true
),
(
    'diarrhea',
    'vomiting_intolerance',
    4,
    'Apakah diare ini disertai mual atau muntah-muntah berulang yang membuat cairan oralit tidak bisa masuk?',
    'Apakah ada muntah yang membuat tidak bisa minum?',
    'Muntah persisten menggagalkan rehidrasi oral dan merupakan indikasi rawat untuk rehidrasi intravena.',
    'single',
    '[
        {"value": "no_vomit", "label": "Tidak ada muntah / hanya sedikit mual", "points": 0},
        {"value": "can_still_drink", "label": "Muntah 1–2 kali tapi masih bisa minum cairan", "points": 2},
        {"value": "cannot_drink_anything", "label": "Muntah terus-menerus setiap kali minum air/oralit", "points": 7, "red_flag": true}
    ]'::jsonb,
    true
)
ON CONFLICT (module_id, id) DO UPDATE SET
    text_doctor_style = EXCLUDED.text_doctor_style,
    options = EXCLUDED.options,
    is_critical_red_flag = EXCLUDED.is_critical_red_flag;

-- ------------------------------------------------------------------------------
-- 5.4 MODUL: TENSION HEADACHE (Sakit Kepala Tegang & Kelelahan)
-- ------------------------------------------------------------------------------
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES (
    'tension_headache',
    'Skrining Sakit Kepala Tegang & Kelelahan (Tension Headache)',
    'Penyakit Neurologis Fungsional Ringan',
    'psychology',
    '1.0.0',
    'approved_clinical',
    '["The International Classification of Headache Disorders (ICHD-3)", "KMK No. HK.01.07/MENKES/1186/2022", "BPOM RI - Pedoman Analgesik Bebas"]'::jsonb,
    'Skrining ini ditujukan untuk mengenali sakit kepala tegang akibat stres atau kelelahan, dan membedakannya dari tanda bahaya stroke atau meningitis.',
    4
) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    sources = EXCLUDED.sources,
    disclaimer = EXCLUDED.disclaimer,
    display_order = EXCLUDED.display_order;

INSERT INTO public.screening_questions (module_id, id, step_order, text_doctor_style, text_plain, why_asked, question_type, options, is_critical_red_flag)
VALUES
(
    'tension_headache',
    'headache_pattern',
    1,
    'Bagaimana sensasi atau karakteristik nyeri kepala yang Anda rasakan?',
    'Bagaimana rasa sakit kepala Anda?',
    'Sensasi terikat/ditekan tumpul di kedua sisi khas sakit kepala tegang. Nyeri berdenyut separuh kepala mengarah ke migrain.',
    'single',
    '[
        {"value": "pressing_tight_band", "label": "Kepala terasa diikat kencang / ditekan tumpul di kedua sisi dahi atau tengkuk", "points": 1},
        {"value": "throbbing_unilateral", "label": "Nyeri berdenyut hebat di salah satu sisi kepala (Migrain)", "points": 3},
        {"value": "thunderclap_sudden_severe", "label": "Nyeri kepala terhebat seumur hidup muncul mendadak seperti disambar petir", "points": 10, "red_flag": true}
    ]'::jsonb,
    false
),
(
    'tension_headache',
    'fatigue_triggers',
    2,
    'Apakah sakit kepala ini dipicu atau diperberat oleh kelelahan, kurang tidur, stres kerja, atau menatap layar HP/komputer berjam-jam?',
    'Apakah muncul sehabis kurang tidur, stres, atau menatap layar lama?',
    'Ketegangan otot perikranial akibat postur dan stres merupakan faktor pencetus utama tension-type headache.',
    'single',
    '[
        {"value": "yes_fatigue_screen", "label": "Ya, sangat berkaitan dengan kelelahan/kurang tidur/menatap layar", "points": 1},
        {"value": "no_trigger", "label": "Tidak ada pemicu kelelahan yang jelas", "points": 0}
    ]'::jsonb,
    false
),
(
    'tension_headache',
    'red_flag_neuro_signs',
    3,
    'Apakah Anda mengalami salah satu tanda berikut: wajah miring sebelah, kelemahan tangan/kaki, bicara pelo, pandangan ganda, atau leher kaku tidak bisa menyentuh dagu ke dada disertai demam tinggi?',
    'Ada kelumpuhan wajah/tangan, bicara pelo, atau demam dengan leher sangat kaku?',
    'Tanda fokal neurologis atau kaku kuduk adalah kegawatdaruratan stroke atau meningitis yang mengancam jiwa.',
    'single',
    '[
        {"value": "no", "label": "Tidak ada sama sekali, penglihatan dan anggota gerak normal", "points": 0},
        {"value": "yes", "label": "Ya, ada kelemahan saraf / bicara pelo / leher kaku demam tinggi", "points": 10, "red_flag": true}
    ]'::jsonb,
    true
)
ON CONFLICT (module_id, id) DO UPDATE SET
    text_doctor_style = EXCLUDED.text_doctor_style,
    options = EXCLUDED.options,
    is_critical_red_flag = EXCLUDED.is_critical_red_flag;

-- ------------------------------------------------------------------------------
-- 5.5 MODUL: SKIN ALLERGY (Gatal & Alergi Kulit / Biduran)
-- ------------------------------------------------------------------------------
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES (
    'skin_allergy',
    'Skrining Gatal & Alergi Kulit (Biduran / Urtikaria)',
    'Penyakit Dermatologi & Alergi Ringan',
    'spa',
    '1.0.0',
    'approved_clinical',
    '["KMK No. HK.01.07/MENKES/1186/2022 (Urtikaria & Dermatitis)", "Panduan Praktis PERDOSKI", "World Allergy Organization Guidelines"]'::jsonb,
    'Skrining ini ditujukan untuk mengenali gatal kulit biasa atau biduran akibat kontak alergen, terintegrasi dengan DermaScan, serta menyingkirkan tanda darurat syok anafilaksis.',
    5
) ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    sources = EXCLUDED.sources,
    disclaimer = EXCLUDED.disclaimer,
    display_order = EXCLUDED.display_order;

INSERT INTO public.screening_questions (module_id, id, step_order, text_doctor_style, text_plain, why_asked, question_type, options, handoff, is_critical_red_flag)
VALUES
(
    'skin_allergy',
    'rash_appearance',
    1,
    'Bagaimana penampakan dan wujud ruam atau bentol gatal di kulit Anda saat ini?',
    'Bagaimana bentuk gatal atau bentol di kulit Anda?',
    'Bentol eritematosa batas tegas yang dapat berpindah tempat dalam hitungan jam khas urtikaria (biduran).',
    'single',
    '[
        {"value": "wheals_hives_moving", "label": "Bentol-bentol merah tebal seperti digigit nyamuk/ulat yang berpindah-pindah (Biduran)", "points": 2},
        {"value": "red_papules_eczema", "label": "Bercak merah bersisik/kering atau bruntusan halus di area tertentu", "points": 2},
        {"value": "blisters_pus_sores", "label": "Luka lepuh berisi nanah atau cairan keruh yang berkerak", "points": 4}
    ]'::jsonb,
    NULL,
    false
),
(
    'skin_allergy',
    'anaphylaxis_alarm',
    2,
    'Apakah gatal ini disertai pembengkakan pada bibir/lidah/kelopak mata, rasa tercekik di tenggorokan, suara serak, atau sesak napas?',
    'Apakah bibir/kelopak mata membengkak atau ada sesak napas dan suara serak?',
    'Angioedema mukosa dan obstruksi saluran napas merupakan tanda reaksi anafilaksis yang mengancam nyawa dalam hitungan menit.',
    'single',
    '[
        {"value": "no", "label": "Tidak ada sama sekali, wajah normal dan napas lega", "points": 0},
        {"value": "yes", "label": "Ya, bibir bengkak tebal / suara serak / napas terasa sesak tercekik", "points": 10, "red_flag": true}
    ]'::jsonb,
    NULL,
    true
),
(
    'skin_allergy',
    'has_skin_photo_ready',
    3,
    'Apakah Anda ingin mengambil foto kulit Anda menggunakan kamera DermaScan untuk memeriksa pola lesinya?',
    'Ingin memotret area kulit gatal dengan kamera?',
    'Fitur DermaScan AI membantu mendeteksi visual pola inflamasi atau batas tepi ruam kulit.',
    'single',
    '[
        {"value": "no", "label": "Tidak, cukup skrining tanya jawab saja", "points": 0},
        {"value": "yes", "label": "Ya, buka kamera DermaScan setelah ini", "points": 0}
    ]'::jsonb,
    'derma',
    false
)
ON CONFLICT (module_id, id) DO UPDATE SET
    text_doctor_style = EXCLUDED.text_doctor_style,
    options = EXCLUDED.options,
    handoff = EXCLUDED.handoff,
    is_critical_red_flag = EXCLUDED.is_critical_red_flag;

-- ==============================================================================
-- 6. SEED DATA: 4 PENYAKIT PRIORITAS LANJUT (PENYAKIT KRONIS & INFEKSI TROPIS)
-- ==============================================================================
INSERT INTO public.screening_modules (id, title, category, icon, version, review_status, sources, disclaimer, display_order)
VALUES
(
    'diabetes',
    'Skrining Risiko Diabetes Melitus',
    'Penyakit Tidak Menular (PTM)',
    'water_drop_outlined',
    '1.0.0',
    'draft_unreviewed',
    '["FINDRISC (Finnish Diabetes Risk Score)", "Kemenkes RI Posbindu PTM 2022", "KMK 1186/2022"]'::jsonb,
    'Hasil skrining ini menilai faktor risiko klinis dan tanda awal diabetes, bukan diagnosis medis final. Konsultasikan dengan dokter untuk tes gula darah.',
    10
),
(
    'dengue',
    'Skrining Demam Berdarah Dengue (DBD)',
    'Penyakit Tular Vektor & Infeksi Akut',
    'thermostat_rounded',
    '1.0.0',
    'draft_unreviewed',
    '["Pedoman Tatalaksana Demam Dengue Kemenkes RI 2021", "WHO Dengue Guidelines", "KMK 1186/2022"]'::jsonb,
    'Hasil skrining ini menilai risiko klinis DBD dan tanda fase kritis, bukan diagnosis medis final. Segera ke faskes bila terdapat tanda bahaya.',
    11
),
(
    'tbc',
    'Skrining Gejala Tuberkulosis (TBC)',
    'Penyakit Menular Respiratori',
    'air_rounded',
    '1.0.0',
    'draft_unreviewed',
    '["PNPK Tata Laksana Tuberkulosis Kemenkes RI 2021", "WHO Guidelines on Tuberculosis", "KMK 1186/2022"]'::jsonb,
    'Skrining ini membantu mendeteksi gejala terduga TBC untuk konfirmasi dahak gratis di Puskesmas, bukan vonis diagnosis final.',
    12
),
(
    'malaria',
    'Skrining Risiko Malaria',
    'Penyakit Tular Vektor Parasiter',
    'bug_report_outlined',
    '1.0.0',
    'draft_unreviewed',
    '["Buku Saku Tatalaksana Malaria Kemenkes RI 2020", "WHO Guidelines for Malaria", "KMK 1186/2022"]'::jsonb,
    'Hasil skrining ini menilai kemungkinan infeksi parasit Plasmodium berdasarkan riwayat endemisitas dan trias demam, bukan konfirmasi mikroskopis.',
    13
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    icon = EXCLUDED.icon,
    display_order = EXCLUDED.display_order;

-- End of migration
