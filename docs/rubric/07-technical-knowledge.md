# 07 — Pengetahuan Dasar Code & Trade-off Arsitektur (Bobot 10%)

Dokumen ini menjelaskan dasar algoritma yang digunakan pada BantuSehat serta alasan pemilihan teknologi dan *trade-off* arsitekturnya.

---

## 1. Penjelasan Algoritma Kunci

1. **Pencarian Vektor untuk RAG, dan Reciprocal Rank Fusion (RRF):**
   Chat klinis saat ini memakai pencarian vektor semantik saja (`pgvector` cosine distance). Fungsi hybrid search berbasis RRF sudah tersedia di SQL tetapi belum dipanggil backend. RRF menggabungkan peringkat dari pencarian vektor semantik (`pgvector` cosine distance) dan pencarian leksikal (*Full-Text Search* `tsvector` GIN) dengan rumus $\text{score} = \sum \frac{1}{k + \text{rank}_i}$. Pendekatan ini menjaga istilah medis spesifik (seperti nama obat atau kode LOINC) tetap ditemukan sekaligus memahami sinonim gejala.
2. **Adaptive Staircase (1-up 2-down) pada Ketajaman Penglihatan:**
   Menurunkan ukuran optotip setelah 2 jawaban benar berturut-turut dan menaikkannya setelah 1 jawaban salah ([`visual-acuity-staircase.ts`](../../web/src/domain/services/visual-acuity-staircase.ts)), sehingga ambang logMAR ditemukan lebih cepat dengan jumlah percobaan minimal.
3. **Prosedur Hughson-Westlake pada Pendengaran Nada Murni:**
   Metode naik-turun standar untuk mengestimasi ambang dengar per frekuensi (250–8000 Hz) dengan *catch trials* untuk menyaring respons tebakan ([`hearing-screening.ts`](../../web/src/domain/services/hearing-screening.ts)).
4. **FFT & Hann-Windowed PSD pada Tremor & Motorik:**
   Mentransformasikan data jejak spiral dan akselerometer/giroskop IMU ke domain frekuensi (1–15 Hz / 3–12 Hz) untuk mengidentifikasi puncak frekuensi tremor dominan ([`motor-assessment.ts`](../../web/src/domain/services/motor-assessment.ts)).
5. **Evaluator Kondisi Deterministik (`show_if` & `risk_rules`):**
   Evaluasi pohon keputusan logis berbasis AST kamus JSON (`all`, `any`, `not`, `in`, `greater_than_or_equal`, dll.) di [`screening_engine.py`](../../backend/app/application/use_cases/screening/screening_engine.py) sehingga hasil risiko 100% dapat diaudit dan bebas halusinasi AI.

---

## 2. Pilihan Teknologi & Trade-Off

| Keputusan | Pilihan | Alternatif yang Dipertimbangkan | Trade-Off |
|---|---|---|---|
| **Backend API** | FastAPI (Python) | Django / Express | *Type hint* Pydantic + async native unggul untuk integrasi AI/RAG; ekosistem ORM tidak seketat Django sehingga repository ditulis eksplisit |
| **Database & Vector** | Supabase (PostgreSQL + `pgvector`) | Postgres self-hosted + Qdrant terpisah | Satu infrastruktur menyatukan RLS, Auth, Storage, FTS, dan vector; *trade-off*-nya adalah ketergantungan pada kontrak RLS & migrasi Supabase |
| **Mobile App** | Flutter | React Native / Kotlin Native | Satu basis kode Android/iOS dengan kontrol kanvas kustom (spiral/kognitif) & akses sensor IMU; ukuran APK lebih besar dibanding native murni |
| **Video Konsultasi** | Daily.co | WebRTC P2P + TURN server sendiri | Mengurangi kompleksitas operasional STUN/TURN & *recording*; bergantung pada kuota API Daily |
| **Arsitektur** | Clean Architecture + *Ponytail* | MVC / *flat scripts* | Mengurangi duplikasi dan menjaga domain bebas framework, dengan biaya awal pemisahan file *port* & *composition root* |
