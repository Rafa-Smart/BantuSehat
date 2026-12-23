#!/usr/bin/env python3
"""Seed akun demo juri BantuSehat: pasien utama, dokter utama, dan komunitas.

Pemakaian (dari akar repo, memakai venv backend):
    backend/.venv/bin/python scripts/seed_demo_accounts.py seed           # buat/ulang semua data demo
    backend/.venv/bin/python scripts/seed_demo_accounts.py set-password   # atur sandi kedua akun (prompt tersembunyi)
    backend/.venv/bin/python scripts/seed_demo_accounts.py reset          # hapus data demo saja

Prinsip:
- Idempoten: ``seed`` selalu menghapus data milik kedua akun demo (dan ID deterministik
  seed ini) lalu menulis ulang. Data pengguna lain tidak disentuh, kecuali pasien demo
  bawaan seed komunitas (rina, budi, siti) yang dipakai sebagai pasien dokter demo.
- Data terenkripsi (profil medis, SOAP, salinan SOAP dokter, grup SOAP) ditulis lewat
  use case backend dengan kunci DATA_ENCRYPTION_KEY dari .env, sehingga formatnya sama
  persis dengan yang ditulis aplikasi. Skrining dinilai mesin skrining aplikasi.
- Akun baru dibuat dengan sandi acak yang tidak pernah ditampilkan; sandi nyata diatur
  pemilik lewat ``set-password`` (getpass), tidak pernah lewat argumen atau berkas.
"""
from __future__ import annotations

import asyncio
import getpass
import random
import secrets
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))

import httpx  # noqa: E402

import demo_seed_content as C  # noqa: E402

WIB = timezone(timedelta(hours=7))
NOW = datetime.now(timezone.utc)
NS = uuid.uuid5(uuid.NAMESPACE_URL, "https://bantusehat.vercel.app/demo-seed/v1")


def did(key: str) -> str:
    return str(uuid.uuid5(NS, key))


def at(days_ago: float, hour: int = 9, minute: int = 0) -> datetime:
    local = (NOW.astimezone(WIB) - timedelta(days=days_ago)).replace(hour=hour, minute=minute, second=0, microsecond=0)
    return local.astimezone(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat()


def log(msg: str) -> None:
    print(f"  • {msg}", flush=True)


# ─── REST & Auth Admin ────────────────────────────────────────────────────────

class Rest:
    def __init__(self, base: str, headers: dict[str, str]):
        self.base = base.rstrip("/")
        self.h = {k: v for k, v in headers.items() if k.lower() != "prefer"}
        self.c = httpx.AsyncClient(timeout=60.0)

    async def _req(self, method: str, path: str, *, params=None, json=None, prefer="return=representation"):
        r = await self.c.request(method, f"{self.base}{path}", params=params, json=json, headers={**self.h, "Prefer": prefer})
        if r.status_code >= 400:
            raise RuntimeError(f"{method} {path.split('?')[0]} gagal {r.status_code}: {r.text[:400]}")
        return r.json() if r.content else []

    async def get(self, table, params):
        return await self._req("GET", f"/rest/v1/{table}", params=params)

    async def post(self, table, rows):
        if isinstance(rows, list) and not rows:
            return []
        return await self._req("POST", f"/rest/v1/{table}", json=rows)

    async def upsert(self, table, rows, on_conflict: str, ignore: bool = False):
        if isinstance(rows, list) and not rows:
            return []
        res = "ignore-duplicates" if ignore else "merge-duplicates"
        return await self._req("POST", f"/rest/v1/{table}", params={"on_conflict": on_conflict}, json=rows,
                               prefer=f"resolution={res},return=representation")

    async def patch(self, table, params, data):
        return await self._req("PATCH", f"/rest/v1/{table}", params=params, json=data)

    async def delete(self, table, params):
        return await self._req("DELETE", f"/rest/v1/{table}", params=params, prefer="return=minimal")

    async def auth(self, method, path, json=None, params=None):
        return await self._req(method, f"/auth/v1{path}", json=json, params=params)

    async def find_user(self, email: str) -> dict | None:
        page = 1
        while True:
            data = await self.auth("GET", "/admin/users", params={"page": page, "per_page": 200})
            users = data.get("users", []) if isinstance(data, dict) else data
            for u in users:
                if (u.get("email") or "").lower() == email.lower():
                    return u
            if len(users) < 200:
                return None
            page += 1


_REST: "Rest" = None  # diisi build_rest()


def inlist(ids) -> str:
    return "in.(" + ",".join(ids) + ")"


# ─── Konteks seed ─────────────────────────────────────────────────────────────

class Ctx:
    def __init__(self, rest: Rest, P: str, D: str):
        self.r = rest
        self.P = P
        self.D = D
        self.consult: dict[str, str] = {}
        self.screen: dict[str, str] = {}
        self.lab: dict[str, str] = {}
        self.meas: dict[str, str] = {}
        self.bp: dict[int, str] = {}
        self.wound: str | None = None
        self.skin: str | None = None
        self.soap: dict[str, str] = {}
        self.appt: dict[str, str] = {}

    def uid(self, who: str) -> str:
        if who == "P":
            return self.P
        if who == "D":
            return self.D
        return C.OTHER[who]


async def ensure_account(rest: Rest, email: str, full_name: str) -> tuple[str, bool]:
    user = await rest.find_user(email)
    if user:
        return user["id"], False
    # Sandi acak sekali pakai: tidak ditampilkan dan tidak disimpan. Atur dengan `set-password`.
    created = await rest.auth("POST", "/admin/users", json={
        "email": email, "password": secrets.token_urlsafe(32), "email_confirm": True,
        "user_metadata": {"full_name": full_name},
    })
    return created["id"], True


# ─── Reset ────────────────────────────────────────────────────────────────────

async def reset(ctx: Ctx) -> None:
    r, P, D = ctx.r, ctx.P, ctx.D
    other_consults = [did(f"consult:{c['key']}") for c in C.OTHER_CONSULTATIONS]
    posts = [did(f"post:{p['key']}") for p in C.COMMUNITY_POSTS]
    both = [P, D]
    await r.delete("soap_session_shares", {"or": f"(patient_id.eq.{P},doctor_id.eq.{D})"})
    await r.delete("consultation_appointments", {"or": f"(patient_id.eq.{P},doctor_id.eq.{D})"})
    await r.delete("doctor_slots", {"or": f"(doctor_id.eq.{D},id.{inlist([did('slot:' + a['key']) for a in C.APPOINTMENTS])})"})
    await r.delete("doctor_soap_copies", {"doctor_id": f"eq.{D}"})
    await r.delete("soap_shares", {"patient_id": f"eq.{P}"})
    await r.delete("soap_records", {"user_id": f"eq.{P}"})
    await r.delete("soap_records", {"consultation_id": inlist(other_consults)})
    await r.delete("soap_groups", {"patient_id": f"eq.{P}"})
    await r.delete("consultations", {"user_id": f"eq.{P}"})
    await r.delete("consultations", {"id": inlist(other_consults)})
    for table in ("patient_screening_records", "patient_measurement_records", "lab_records", "skin_records", "wound_records"):
        await r.delete(table, {"user_id": f"eq.{P}"})
    await r.delete("patient_reminders", {"patient_id": f"eq.{P}"})
    await r.delete("community_dm_threads", {"or": f"(member_low.in.({P},{D}),member_high.in.({P},{D}))"})
    await r.delete("community_posts", {"id": inlist(posts)})
    await r.delete("community_posts", {"author_id": inlist(both)})
    await r.delete("community_comments", {"author_id": inlist(both)})
    await r.delete("community_comment_likes", {"user_id": inlist(both)})
    await r.delete("community_likes", {"user_id": inlist(both)})
    await r.delete("community_saves", {"user_id": inlist(both)})
    await r.delete("community_follows", {"or": f"(follower_id.in.({P},{D}),followed_id.in.({P},{D}))"})


# ─── Identitas: profil medis, persetujuan, anggota komunitas ─────────────────

async def seed_identity(ctx: Ctx) -> None:
    from app.composition.clinical import get_manage_medical_profile_use_case
    from app.composition.core import get_record_patient_consent_use_case
    from app.domain.entities.patient_consent import PATIENT_PRIVACY_NOTICE_VERSION

    profiles = get_manage_medical_profile_use_case()
    await profiles.update(ctx.P, C.PATIENT["profile"])
    await profiles.update(ctx.D, {"full_name": C.DOCTOR["full_name"], "gender": "female", "birth_date": "1984-09-21",
                                  "address": C.CLINIC_LOCATION})
    for key, data in C.OTHER_PROFILES.items():
        await profiles.update(C.OTHER[key], data)
    consent = get_record_patient_consent_use_case()
    for uid in (ctx.P, ctx.D):
        await consent.execute(uid, PATIENT_PRIVACY_NOTICE_VERSION, True, True, True)
    await ctx.r.patch("profiles", {"id": f"in.({ctx.P},{ctx.D})"}, {"timezone": "Asia/Jakarta"})

    created = iso(at(45))
    await ctx.r.upsert("community_members", [
        {"user_id": ctx.P, "display_name": C.PATIENT["full_name"], "username": C.PATIENT["username"], "bio": C.PATIENT["bio"],
         "role": "patient", "doctor_status": "none", "specialty": "", "license_reference": "", "verification_note": "",
         "created_at": created},
        {"user_id": ctx.D, "display_name": C.DOCTOR["full_name"], "username": C.DOCTOR["username"], "bio": C.DOCTOR["bio"],
         "role": "doctor", "doctor_status": "approved", "specialty": C.DOCTOR["specialty"],
         "license_reference": C.DOCTOR["license_reference"], "verification_note": "Terverifikasi (akun demo juri).",
         "created_at": iso(at(90))},
    ], on_conflict="user_id")
    log("profil medis terenkripsi, persetujuan privasi, dan anggota komunitas")


# ─── Chat AI (konsultasi) ─────────────────────────────────────────────────────

def _soap_note(c: dict) -> dict:
    ai = [t for s, t in c["messages"] if s == "ai"]
    return {"subjective": c["chief_complaint"], "objective": None,
            "assessment": f"Triage urgency: {c['urgency']}", "plan": ai[-1][:600] if ai else ""}


async def seed_consultations(ctx: Ctx, items: list[dict], owner_of) -> None:
    rows, msgs = [], []
    for c in items:
        cid = did(f"consult:{c['key']}")
        ctx.consult[c["key"]] = cid
        start = at(c["days_ago"], c["hour"], 5)
        t = start
        for i, (sender, text) in enumerate(c["messages"]):
            t = t + timedelta(minutes=2 if sender == "ai" else 3)
            msgs.append({"id": did(f"msg:{c['key']}:{i}"), "consultation_id": cid, "sender": sender, "message_text": text,
                         "citation_metadata": [], "interaction_metadata": {}, "created_at": iso(t)})
        rows.append({"id": cid, "user_id": owner_of(c), "chief_complaint": c["chief_complaint"], "urgency": c["urgency"],
                     "is_emergency": False, "duration_days": c.get("duration_days"), "pain_scale": c.get("pain_scale"),
                     "soap_note": _soap_note(c), "cited_sources": [], "created_at": iso(start), "updated_at": iso(t)})
    await ctx.r.post("consultations", rows)
    await ctx.r.post("consultation_messages", msgs)
    log(f"{len(rows)} percakapan Chat AI, {len(msgs)} pesan")


# ─── Skrining, pengukuran, lab, kulit, luka ───────────────────────────────────

def _rid(obj: Any) -> str:
    if isinstance(obj, dict):
        return str(obj["id"])
    return str(getattr(obj, "id"))


async def seed_screenings(ctx: Ctx) -> None:
    from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase
    from app.application.use_cases.screening.save_verified_screening_record import SaveVerifiedScreeningRecordUseCase
    from app.application.use_cases.screening.screening_engine import ScreeningEngine
    from app.composition.screening import get_screening_repository

    uc = SaveVerifiedScreeningRecordUseCase(ScreeningEngine(), SaveScreeningRecordUseCase(repository=get_screening_repository()))
    summary = []
    for s in C.SCREENINGS:
        rec = await uc.execute(ctx.P, s["module"], s["answers"])
        rid = _rid(rec)
        ctx.screen[s["key"]] = rid
        when = iso(at(s["days_ago"], s["hour"], 40))
        rows = await ctx.r.patch("patient_screening_records", {"id": f"eq.{rid}"}, {"created_at": when, "updated_at": when})
        summary.append(f"{s['module']}={rows[0]['risk_level'] if rows else '?'}")
    log("skrining dinilai mesin aplikasi: " + ", ".join(summary))


async def seed_measurements(ctx: Ctx) -> None:
    from app.composition.clinical import get_manage_measurements_use_case

    uc = get_manage_measurements_use_case()

    async def save(key: str, measured: datetime, **kw) -> str:
        rid = did(f"meas:{key}")
        await uc.save(user_id=ctx.P, raw_id=rid, measured_at=measured, **kw)
        await ctx.r.patch("patient_measurement_records", {"id": f"eq.{rid}"}, {"created_at": iso(measured + timedelta(seconds=8))})
        return rid

    for m in C.MEASUREMENTS:
        ctx.meas[m["key"]] = await save(
            m["key"], at(m["days_ago"], m["hour"], 10), instrument_id=m["instrument_id"], source_type=m["source_type"],
            protocol_version=m["protocol_version"], algorithm_version=m["algorithm_version"],
            quality_status=m["quality_status"], result=m["result"], metadata=m["metadata"])
    for days, hour, sys_, dia, pulse in C.BP_LOGS:
        ctx.bp[days] = await save(
            f"bp:{days}:{hour}", at(days, hour, 20), instrument_id="blood_pressure_log", source_type="manual",
            protocol_version="hbpm-1", algorithm_version="perhi-esc-1", quality_status="manual",
            result={"systolic_mmhg": sys_, "diastolic_mmhg": dia, "pulse_bpm": pulse},
            metadata={"platform": "android" if hour < 12 else "web", "arm": "kiri", "position": "duduk"})
    log(f"{len(C.MEASUREMENTS)} tes deteksi dini + {len(C.BP_LOGS)} log tekanan darah")


async def seed_scans(ctx: Ctx) -> None:
    labs = []
    for lab in C.LABS:
        rid = did(f"lab:{lab['key']}")
        ctx.lab[lab["key"]] = rid
        labs.append({"id": rid, "user_id": ctx.P, "consultation_id": None, "test_name": lab["test_name"],
                     "loinc_code": lab["loinc"], "extracted_value": lab["value"], "unit": lab["unit"],
                     "ref_min": lab["min"], "ref_max": lab["max"], "status": lab["status"], "is_user_edited": False,
                     "created_at": iso(at(lab["days_ago"], 10, 15))})
    await ctx.r.post("lab_records", labs)
    w = C.WOUND
    ctx.wound = did("wound:luka_bakar")
    await ctx.r.post("wound_records", [{
        "id": ctx.wound, "user_id": ctx.P, "consultation_id": did("consult:luka_bakar"), "wound_type": w["wound_type"],
        "healing_phase": w["healing_phase"], "estimated_healing_min_days": w["min_days"], "estimated_healing_max_days": w["max_days"],
        "infection_signs": w["infection_signs"], "first_aid_steps": w["first_aid_steps"], "image_path": None,
        "tetanus_risk": w["tetanus_risk"], "emergency_level": w["emergency_level"], "clinical_summary": w["clinical_summary"],
        "created_at": iso(at(w["days_ago"], w["hour"], 30))}])
    s = C.SKIN
    ctx.skin = did("skin:nevus")
    await ctx.r.post("skin_records", [{
        "id": ctx.skin, "user_id": ctx.P, "consultation_id": None, "predicted_class": s["predicted_class"],
        "confidence": s["confidence"], "risk_level": s["risk_level"], "image_path": None, "gradcam_path": None,
        "focus_overlay_path": None, "created_at": iso(at(s["days_ago"], s["hour"]))}])
    log(f"{len(labs)} hasil lab, 1 pindai luka, 1 pindai kulit")


# ─── SOAP (use case aplikasi, waktu dibekukan ke tanggal riwayat) ─────────────

class _FrozenClock(datetime):
    target: datetime = NOW

    @classmethod
    def now(cls, tz=None):  # noqa: D401 - meniru datetime.now
        return cls.target if tz is None else cls.target.astimezone(tz)


async def _save_soap(owner: str, when: datetime, mode: str, sources: dict, target: str | None = None) -> str:
    import app.application.use_cases.save_to_soap as sts
    from app.application.use_cases.collect_soap_evidence import SoapSourcesInput
    from app.composition.soap import get_save_to_soap_use_case

    from app.composition.soap import get_soap_repository

    sts.datetime = _FrozenClock
    _FrozenClock.target = when
    repo = get_soap_repository()
    before = await repo.get_soap_record(target) if target else None
    for attempt in range(4):
        result = await get_save_to_soap_use_case().execute(sts.SaveToSoapInput(
            user_id=owner, mode=mode, target_record_id=target, sources=SoapSourcesInput(user_id=owner, **sources)))
        if result.entry.ai_status == "ai" or attempt == 3:
            if result.entry.ai_status != "ai":
                log("peringatan: narasi AI tetap gagal, entri memakai narasi cadangan")
            return result.record.id
        # Narasi AI gagal (batas laju/guardrail): batalkan hasil cadangan lalu coba lagi.
        if mode == "new":
            await _REST.delete("soap_records", {"id": f"eq.{result.record.id}"})
        else:
            await repo.update_soap_record(before)
        await asyncio.sleep(10 * (attempt + 1))
    return result.record.id


async def seed_soaps(ctx: Ctx) -> None:
    from app.composition.soap import get_manage_soap_groups_use_case

    groups = get_manage_soap_groups_use_case()
    group_ids: dict[str, str] = {}
    for s in C.SOAPS:
        when = at(s["days_ago"], s["hour"])
        sources = {"consultation_id": ctx.consult[s["consultation"]], "manual_note": s["note"]}
        if s.get("screening"):
            sources["screening_record_id"] = ctx.screen[s["screening"]]
        if s.get("labs"):
            sources["lab_record_ids"] = [ctx.lab[k] for k in s["labs"]]
        if s.get("bp_days"):
            sources["measurement_record_ids"] = [ctx.bp[d] for d in s["bp_days"]]
        if s.get("wound"):
            sources["wound_record_ids"] = [ctx.wound]
        rid = await _save_soap(ctx.P, when, "new", sources)
        ctx.soap[s["key"]] = rid
        await ctx.r.patch("soap_records", {"id": f"eq.{rid}"}, {"created_at": iso(when)})
        if s.get("group"):  # judul rekam disimpan per keanggotaan grup, jadi masuk grup dulu
            if s["group"] not in group_ids:
                group_ids[s["group"]] = (await groups.create_group(ctx.P, s["group"]))["id"]
            await groups.assign_record(ctx.P, rid, group_id=group_ids[s["group"]])
            await groups.rename_record(ctx.P, rid, s["title"])
        log(f"SOAP '{s['title']}'")
    for a in C.SOAP_APPENDS:
        sources = {"manual_note": a["note"],
                   "measurement_record_ids": [ctx.bp[d] for d in a.get("bp_days", [])] + [ctx.meas[k] for k in a.get("measurements", [])],
                   "lab_record_ids": [ctx.lab[k] for k in a.get("labs", [])]}
        await _save_soap(ctx.P, at(a["days_ago"], a["hour"]), "append", sources, target=ctx.soap[a["target"]])
        log(f"entri lanjutan SOAP ({a['days_ago']} hari lalu)")
    for s in C.OTHER_SOAPS:
        owner = C.OTHER[s["owner"]]
        when = at(s["days_ago"], s["hour"])
        rid = await _save_soap(owner, when, "new", {"consultation_id": ctx.consult[s["consultation"]], "manual_note": s["note"]})
        ctx.soap[s["key"]] = rid
        await ctx.r.patch("soap_records", {"id": f"eq.{rid}"}, {"created_at": iso(when)})
    log(f"{len(C.OTHER_SOAPS)} SOAP pasien lain untuk portal dokter")


# ─── Pengingat & kepatuhan dosis ──────────────────────────────────────────────

async def seed_reminders(ctx: Ctx) -> None:
    today = NOW.astimezone(WIB).date()
    reminders, occ, logs = [], [], []
    for rem in C.REMINDERS:
        rid = did(f"rem:{rem['key']}")
        start = today - timedelta(days=rem["start_days_ago"])
        end = today + timedelta(days=rem["end_days_ahead"])
        reminders.append({"id": rid, "patient_id": ctx.P, "title": rem["title"], "reminder_type": rem["type"],
                          "dosage_instructions": rem["dosage"], "scheduled_times": rem["times"],
                          "start_date": start.isoformat(), "end_date": end.isoformat(), "is_active": rem["active"],
                          "source": rem["source"], "created_at": iso(at(rem["start_days_ago"], 6, 0)),
                          "updated_at": iso(at(max(rem["start_days_ago"] - 1, 0), 6, 0))})
        day = start
        last = min(end, today)
        while day <= last:
            days_ago = (today - day).days
            for hhmm in rem["times"]:
                hour, minute = map(int, hhmm.split(":"))
                scheduled = datetime(day.year, day.month, day.day, hour, minute, tzinfo=WIB)
                due = scheduled <= NOW
                skipped = days_ago in rem["skipped_days_ago"]
                taken = due and not skipped
                taken_at = scheduled + timedelta(minutes=random.Random(f"{rid}{day}{hhmm}").randint(3, 25))
                occ.append({"id": did(f"occ:{rem['key']}:{day}:{hhmm}"), "patient_id": ctx.P, "reminder_id": rid,
                            "scheduled_date": day.isoformat(), "scheduled_time": hhmm,
                            "status": "taken" if taken else "pending",
                            "taken_at": iso(taken_at) if taken else None,
                            "updated_at": iso(taken_at if taken else scheduled)})
                if due:
                    logs.append({"id": did(f"adh:{rem['key']}:{day}:{hhmm}"), "reminder_id": rid, "patient_id": ctx.P,
                                 "scheduled_time": hhmm, "recorded_at": iso(taken_at),
                                 "action": "skipped" if skipped else "taken", "created_at": iso(taken_at)})
            day += timedelta(days=1)
    await ctx.r.post("patient_reminders", reminders)
    for i in range(0, len(occ), 200):
        await ctx.r.post("patient_dose_occurrences", occ[i:i + 200])
    for i in range(0, len(logs), 200):
        await ctx.r.post("patient_adherence_logs", logs[i:i + 200])
    log(f"{len(reminders)} pengingat, {len(occ)} jadwal dosis, {len(logs)} catatan kepatuhan")


# ─── Jadwal, konsultasi dokter, salinan SOAP ──────────────────────────────────

async def seed_doctor_schedule(ctx: Ctx) -> None:
    from app.application.use_cases.share_soap_record import normalize_share_options
    from app.composition.soap import get_soap_repository, get_soap_share_use_case

    slots, appts, closed = [], [], []
    for a in C.APPOINTMENTS:
        doctor = ctx.uid(a["doctor"])
        minute = 0 if a["doctor"] == "D" else 15
        start = at(-a["offset_days"], a["hour"], minute)
        sid, aid = did(f"slot:{a['key']}"), did(f"appt:{a['key']}")
        ctx.appt[a["key"]] = aid
        slots.append({"id": sid, "doctor_id": doctor, "starts_at": iso(start), "ends_at": iso(start + timedelta(minutes=30)),
                      "is_open": True, "kind": a["kind"], "location": C.CLINIC_LOCATION if a["kind"] == "in_person" else "",
                      "created_at": iso(min(start - timedelta(days=7), NOW - timedelta(days=1)))})
        closed.append(sid)
        booked = min(start - timedelta(days=3), NOW - timedelta(hours=6))
        changed = start + timedelta(minutes=35) if a["status"] == "completed" else booked + timedelta(hours=2)
        appts.append({"id": aid, "slot_id": sid, "patient_id": ctx.uid(a["patient"]), "doctor_id": doctor,
                      "status": a["status"], "note": a["note"], "doctor_note": a["doctor_note"],
                      "created_at": iso(booked), "updated_at": iso(min(changed, NOW))})
    for offset, hour, minute, kind in C.OPEN_SLOTS:
        start = at(-offset, hour, minute)
        slots.append({"id": did(f"open:{offset}:{hour}:{minute}"), "doctor_id": ctx.D, "starts_at": iso(start),
                      "ends_at": iso(start + timedelta(minutes=30)), "is_open": True, "kind": kind,
                      "location": C.CLINIC_LOCATION if kind == "in_person" else "", "created_at": iso(at(5, 21))})
    await ctx.r.upsert("doctor_slots", slots, on_conflict="id")
    await ctx.r.post("consultation_appointments", appts)
    await ctx.r.patch("doctor_slots", {"id": inlist(closed)}, {"is_open": False})
    log(f"{len(slots)} slot jadwal, {len(appts)} janji konsultasi")

    share = get_soap_share_use_case()
    soap_repo = get_soap_repository()
    options = normalize_share_options(None)
    copied = 0
    for a in C.APPOINTMENTS:
        key = a.get("share_soap")
        if not key or a["doctor"] != "D":
            continue
        patient, rid = ctx.uid(a["patient"]), ctx.soap[key]
        await share.shares.send_to_session(ctx.appt[a["key"]], rid, patient, ctx.D)
        if a["status"] == "completed" or a["patient"] == "P":
            record = await soap_repo.get_soap_record(rid)
            profile = await share.latest_profile(patient, options)
            await share.copy_to_doctor(ctx.D, record, profile, options)
            saved = at(-a["offset_days"], a["hour"], 40) if a["offset_days"] < 0 else NOW - timedelta(hours=3)
            await ctx.r.patch("doctor_soap_copies", {"doctor_id": f"eq.{ctx.D}", "source_record_id": f"eq.{rid}"},
                              {"saved_at": iso(saved)})
            copied += 1
    log(f"SOAP dibagikan ke sesi konsultasi; {copied} salinan SOAP tersimpan di portal dokter")


# ─── Pesan langsung ───────────────────────────────────────────────────────────

async def seed_dms(ctx: Ctx) -> None:
    total = 0
    for t in C.DM_THREADS:
        a, b = ctx.uid(t["a"]), ctx.uid(t["b"])
        low, high = sorted([a, b])
        tid = did(f"dm:{t['key']}")
        start = at(t["days_ago"], 19, 30)
        await ctx.r.post("community_dm_threads", [{
            "id": tid, "member_low": low, "member_high": high, "requested_by": ctx.uid(t["requested_by"]),
            "status": t["status"], "created_at": iso(start), "updated_at": iso(start)}])
        unread_user = ctx.uid(t["unread_for"]) if t["unread_for"] else None
        rows = []
        for i, (sender, minutes, body) in enumerate(t["messages"]):
            sent = min(start + timedelta(minutes=minutes), NOW - timedelta(minutes=30 - i))
            rows.append({"id": did(f"dmmsg:{t['key']}:{i}"), "thread_id": tid, "sender_id": ctx.uid(sender),
                         "client_nonce": did(f"nonce:{t['key']}:{i}"), "body": body, "created_at": iso(sent),
                         "read_at": iso(sent + timedelta(minutes=5))})
        unread = 0
        if unread_user:
            for row in reversed(rows):
                if row["sender_id"] == unread_user:
                    break
                row["read_at"] = None
                unread += 1
        await ctx.r.post("community_dm_messages", rows)
        last = rows[-1]
        await ctx.r.patch("community_dm_threads", {"id": f"eq.{tid}"}, {
            "last_message_at": last["created_at"], "last_message_preview": last["body"][:140],
            "last_message_sender_id": last["sender_id"], "updated_at": last["created_at"],
            "unread_low": unread if unread_user == low else 0, "unread_high": unread if unread_user == high else 0})
        total += len(rows)
    log(f"{len(C.DM_THREADS)} percakapan pesan langsung, {total} pesan")


# ─── Komunitas ────────────────────────────────────────────────────────────────

async def seed_community(ctx: Ctx) -> None:
    members = ["P", "D"] + list(C.OTHER.keys())
    posts, comments, likes, clikes = [], [], [], []
    counts: dict[str, tuple[int, int]] = {}
    for p in C.COMMUNITY_POSTS:
        pid = did(f"post:{p['key']}")
        created = at(p["days_ago"], p["hour"], 10)
        posts.append({"id": pid, "author_id": ctx.uid(p["author"]), "caption": p["caption"], "anonymous": p["anonymous"],
                      "media_items": [], "created_at": iso(created), "updated_at": iso(created)})
        depth: dict[str, int] = {}
        for local, parent, author, body, minutes in p["comments"]:
            cid = did(f"cmt:{p['key']}:{local}")
            depth[local] = 0 if parent is None else depth[parent] + 1
            when = min(created + timedelta(minutes=minutes), NOW - timedelta(minutes=5))
            comments.append({"id": cid, "post_id": pid, "author_id": ctx.uid(author),
                             "parent_id": did(f"cmt:{p['key']}:{parent}") if parent else None,
                             "depth": depth[local], "body": body, "created_at": iso(when)})
            if author in C.OTHER and author not in ("rina", "budi") or author == "D":
                fans = random.Random(cid).sample([m for m in members if m != author], k=random.Random(cid).randint(1, 6))
                for f in fans:
                    clikes.append({"comment_id": cid, "user_id": ctx.uid(f), "created_at": iso(when + timedelta(minutes=30))})
        rng = random.Random(pid)
        pool = [m for m in members if m != p["author"]]
        fans = rng.sample(pool, k=rng.randint(5, min(16, len(pool))))
        for f in fans:
            likes.append({"post_id": pid, "user_id": ctx.uid(f),
                          "created_at": iso(min(created + timedelta(minutes=rng.randint(5, 2000)), NOW))})
        counts[pid] = (len(fans), len(p["comments"]))
    await ctx.r.post("community_posts", posts)
    for i in range(0, len(comments), 100):  # urut: induk selalu sebelum balasan
        await ctx.r.post("community_comments", comments[i:i + 100])
    await ctx.r.upsert("community_likes", likes, on_conflict="post_id,user_id", ignore=True)
    await ctx.r.upsert("community_comment_likes", clikes, on_conflict="comment_id,user_id", ignore=True)

    # Interaksi akun demo utama dengan postingan bawaan seed komunitas.
    existing = await ctx.r.get("community_posts", {"select": "id", "author_id": f"neq.{ctx.P}", "hidden_at": "is.null",
                                                    "id": f"not.{inlist(list(counts))}", "order": "created_at.desc", "limit": "12"})
    extra = [{"post_id": row["id"], "user_id": u, "created_at": iso(NOW - timedelta(days=1))}
             for row in existing for u in (ctx.P, ctx.D) if random.Random(row["id"] + u).random() < 0.6]
    await ctx.r.upsert("community_likes", extra, on_conflict="post_id,user_id", ignore=True)

    saves = [{"post_id": did(f"post:{k}"), "user_id": ctx.P, "created_at": iso(NOW - timedelta(days=2))} for k in C.PATIENT_SAVES]
    saves += [{"post_id": did(f"post:{k}"), "user_id": ctx.D, "created_at": iso(NOW - timedelta(days=3))} for k in C.DOCTOR_SAVES]
    await ctx.r.upsert("community_saves", saves, on_conflict="post_id,user_id", ignore=True)
    follows = [{"follower_id": ctx.P, "followed_id": ctx.uid(k), "created_at": iso(at(30))} for k in C.PATIENT_FOLLOWS]
    follows += [{"follower_id": ctx.D, "followed_id": ctx.uid(k), "created_at": iso(at(60))} for k in C.DOCTOR_FOLLOWS]
    follows += [{"follower_id": ctx.uid(k), "followed_id": ctx.D, "created_at": iso(at(20))} for k in C.FOLLOWERS_OF_DOCTOR]
    await ctx.r.upsert("community_follows", follows, on_conflict="follower_id,followed_id", ignore=True)

    # Sinkronkan penghitung (trigger mungkin sudah melakukannya; ini memastikan nilainya benar).
    all_likes = await ctx.r.get("community_likes", {"select": "post_id", "post_id": inlist(list(counts))})
    all_cmts = await ctx.r.get("community_comments", {"select": "post_id", "post_id": inlist(list(counts)), "deleted_at": "is.null"})
    for pid in counts:
        await ctx.r.patch("community_posts", {"id": f"eq.{pid}"}, {
            "like_count": sum(1 for x in all_likes if x["post_id"] == pid),
            "comment_count": sum(1 for x in all_cmts if x["post_id"] == pid)})
    cl = await ctx.r.get("community_comment_likes", {"select": "comment_id", "comment_id": inlist([c["id"] for c in comments])})
    per: dict[str, int] = {}
    for x in cl:
        per[x["comment_id"]] = per.get(x["comment_id"], 0) + 1
    for cid, n in per.items():
        await ctx.r.patch("community_comments", {"id": f"eq.{cid}"}, {"like_count": n})
    log(f"{len(posts)} postingan, {len(comments)} komentar, {len(likes) + len(extra)} suka, "
        f"{len(saves)} simpan, {len(follows)} ikuti")


# ─── Verifikasi ───────────────────────────────────────────────────────────────

async def verify(ctx: Ctx) -> None:
    from app.composition.soap import get_soap_repository

    r, P, D = ctx.r, ctx.P, ctx.D

    async def count(table, params):
        rows = await r.get(table, {"select": "id", **params})
        return len(rows)

    checks = {
        "Chat AI pasien": await count("consultations", {"user_id": f"eq.{P}"}),
        "SOAP pasien": await count("soap_records", {"user_id": f"eq.{P}"}),
        "Skrining": await count("patient_screening_records", {"user_id": f"eq.{P}"}),
        "Pengukuran": await count("patient_measurement_records", {"user_id": f"eq.{P}"}),
        "Hasil lab": await count("lab_records", {"user_id": f"eq.{P}"}),
        "Pengingat": await count("patient_reminders", {"patient_id": f"eq.{P}"}),
        "Janji (dokter demo)": await count("consultation_appointments", {"doctor_id": f"eq.{D}"}),
        "Janji (pasien demo)": await count("consultation_appointments", {"patient_id": f"eq.{P}"}),
        "Salinan SOAP dokter": await count("doctor_soap_copies", {"doctor_id": f"eq.{D}"}),
        "DM": await count("community_dm_threads", {"or": f"(member_low.in.({P},{D}),member_high.in.({P},{D}))"}),
        "Postingan komunitas total": await count("community_posts", {"hidden_at": "is.null"}),
    }
    for k, v in checks.items():
        log(f"{k}: {v}")
    records = await get_soap_repository().list_soap_records(P) if hasattr(get_soap_repository(), "list_soap_records") else None
    if records is not None:
        log(f"SOAP terdekripsi lewat repository aplikasi: {len(records)} (entri: {[len(x.entries) for x in records]})")


# ─── Main ─────────────────────────────────────────────────────────────────────

async def build_rest() -> Rest:
    from app.infrastructure.database.supabase_client import SupabaseClient

    client = SupabaseClient()
    if not client.is_configured:
        raise SystemExit("SUPABASE_URL / SUPABASE_SECRET_KEY belum diatur di .env")
    global _REST
    _REST = Rest(client.base_url, client.headers)
    return _REST


async def cmd_seed(do_seed: bool = True) -> None:
    rest = await build_rest()
    print("Akun demo:")
    P, new_p = await ensure_account(rest, C.PATIENT_EMAIL, C.PATIENT["full_name"])
    D, new_d = await ensure_account(rest, C.DOCTOR_EMAIL, C.DOCTOR["full_name"])
    log(f"{C.PATIENT_EMAIL} ({'baru dibuat' if new_p else 'sudah ada'})")
    log(f"{C.DOCTOR_EMAIL} ({'baru dibuat' if new_d else 'sudah ada'})")
    ctx = Ctx(rest, P, D)
    print("Reset data demo lama:")
    await reset(ctx)
    log("selesai")
    if not do_seed:
        return
    print("Seed:")
    await seed_identity(ctx)
    await seed_consultations(ctx, C.CONSULTATIONS, lambda c: P)
    await seed_consultations(ctx, C.OTHER_CONSULTATIONS, lambda c: C.OTHER[c["owner"]])
    await seed_screenings(ctx)
    await seed_measurements(ctx)
    await seed_scans(ctx)
    await seed_soaps(ctx)
    await seed_reminders(ctx)
    await seed_doctor_schedule(ctx)
    await seed_dms(ctx)
    await seed_community(ctx)
    print("Verifikasi:")
    await verify(ctx)
    if new_p or new_d:
        print("\nAkun baru memakai sandi acak yang tidak diketahui siapa pun.")
        print("Atur sandi untuk juri:  backend/.venv/bin/python scripts/seed_demo_accounts.py set-password")


async def cmd_set_password() -> None:
    rest = await build_rest()
    pw = getpass.getpass("Sandi baru untuk kedua akun demo (min. 8 karakter): ")
    if len(pw) < 8 or pw != getpass.getpass("Ulangi sandi: "):
        raise SystemExit("Sandi tidak cocok atau terlalu pendek.")
    for email in (C.PATIENT_EMAIL, C.DOCTOR_EMAIL):
        user = await rest.find_user(email)
        if not user:
            raise SystemExit(f"{email} belum ada; jalankan 'seed' dulu.")
        await rest.auth("PUT", f"/admin/users/{user['id']}", json={"password": pw})
        print(f"  • sandi {email} diperbarui")


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "seed":
        asyncio.run(cmd_seed())
    elif cmd == "reset":
        asyncio.run(cmd_seed(do_seed=False))
    elif cmd == "set-password":
        asyncio.run(cmd_set_password())
    else:
        print(__doc__)
        sys.exit(2)


if __name__ == "__main__":
    main()
