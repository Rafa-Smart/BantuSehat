'use client';

import Link from 'next/link';
import { DoctorSoapHistory } from './doctor-soap-history';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  formatAppointmentStatus,
  getAppointmentTimeState,
  type Appointment,
  type CommunityMember,
  type DoctorSlot,
} from '@/data/community/community-api';

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));

function minSlotDateTimeLocal(): string {
  const minDate = new Date(Date.now() + 35 * 60 * 1000);
  const offsetMs = minDate.getTimezoneOffset() * 60 * 1000;
  return new Date(minDate.getTime() - offsetMs).toISOString().slice(0, 16);
}

type AppointmentTab = 'requested' | 'confirmed' | 'history';

export function DoctorDashboard() {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [apptTab, setApptTab] = useState<AppointmentTab>('requested');
  const [reapplying, setReapplying] = useState(false);

  const [specialty, setSpecialty] = useState('');
  const [license, setLicense] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [followUpProof, setFollowUpProof] = useState<File | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [start, setStart] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [doctorNotes, setDoctorNotes] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const profile = await communityRequest<CommunityMember>('/me');
      setMe(profile);
      setDisplayName(profile.display_name);
      setBio(profile.bio ?? '');
      if (profile.specialty) setSpecialty((prev) => prev || profile.specialty || '');
      if (profile.role === 'doctor') {
        const [upcoming, available] = await Promise.all([
          communityRequest<Appointment[]>('/appointments'),
          communityRequest<DoctorSlot[]>(`/doctors/${profile.user_id}/slots`),
        ]);
        setAppointments(upcoming);
        setDoctorNotes((prev) => {
          const next = { ...prev };
          for (const appt of upcoming) {
            if (next[appt.id] === undefined) next[appt.id] = appt.doctor_note ?? '';
          }
          return next;
        });
        setSlots(available);
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Dashboard belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  async function saveDoctorNote(appointmentId: string) {
    setSavingNoteId(appointmentId);
    setMessage('');
    try {
      await communityRequest(
        `/appointments/${appointmentId}/note`,
        communityJson('PATCH', { doctor_note: doctorNotes[appointmentId] ?? '' }),
      );
      setMessage('Catatan klinis konsultasi tersimpan.');
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Catatan klinis gagal disimpan.');
    } finally {
      setSavingNoteId(null);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function apply(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/doctor/apply',
        communityJson('POST', { specialty: specialty.trim(), license_reference: license.trim() }),
      );
      if (proof) {
        const form = new FormData();
        form.append('photo', proof);
        try {
          await communityRequest('/doctor/proof', { method: 'POST', body: form });
        } catch (uploadCause) {
          setProof(null);
          setReapplying(false);
          await load();
          setMessage(
            `Pengajuan profil tersimpan, tetapi foto bukti gagal diunggah: ${
              uploadCause instanceof Error ? uploadCause.message : 'coba unggah ulang di bawah.'
            }`,
          );
          return;
        }
      }
      setProof(null);
      setReapplying(false);
      setMessage(
        proof
          ? 'Pengajuan dan bukti terkirim. Admin akan memeriksanya.'
          : 'Pengajuan terkirim. Unggah bukti agar admin dapat memverifikasi.',
      );
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Pengajuan gagal.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadFollowUpProof(event: FormEvent) {
    event.preventDefault();
    if (!followUpProof || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const form = new FormData();
      form.append('photo', followUpProof);
      await communityRequest('/doctor/proof', { method: 'POST', body: form });
      setFollowUpProof(null);
      setMessage('Foto bukti berhasil diunggah. Menunggu tinjauan admin.');
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Unggah bukti gagal.');
    } finally {
      setBusy(false);
    }
  }

  async function addSlot(event: FormEvent) {
    event.preventDefault();
    if (!start) return;
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/doctor/slots',
        communityJson('POST', { starts_at: new Date(start).toISOString() }),
      );
      setStart('');
      await load();
      setMessage('Jadwal 20 menit ditambahkan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditambahkan.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/me',
        communityJson('PUT', { display_name: displayName.trim(), bio: bio.trim() }),
      );
      await load();
      setMessage('Profil tersimpan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Profil gagal disimpan.');
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, action: 'confirm' | 'decline' | 'cancel' | 'complete') {
    setMessage('');
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action }));
      await load();
      if (action === 'complete') setMessage('Konsultasi ditandai selesai.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Permintaan gagal diproses.');
    }
  }

  async function closeSlot(id: string) {
    try {
      await communityRequest(`/doctor/slots/${id}`, { method: 'DELETE' });
      await load();
      setMessage('Jadwal ditutup.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditutup.');
    }
  }

  const counts = useMemo(
    () => ({
      requested: appointments.filter((a) => a.status === 'requested').length,
      confirmed: appointments.filter((a) => a.status === 'confirmed').length,
      history: appointments.filter((a) => ['completed', 'declined', 'cancelled'].includes(a.status)).length,
    }),
    [appointments],
  );

  const visibleAppointments = useMemo(() => {
    if (apptTab === 'history') {
      return appointments.filter((a) => ['completed', 'declined', 'cancelled'].includes(a.status));
    }
    return appointments.filter((a) => a.status === apptTab);
  }, [appointments, apptTab]);

  const showApplyForm =
    me &&
    me.role !== 'doctor' &&
    me.role !== 'admin' &&
    (me.doctor_status === 'none' || !me.doctor_status || reapplying);

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-16">
      <div className="rounded-[32px] bg-navy-900 p-7 text-white sm:p-10">
        <p className="text-sm font-semibold text-sky-200">Ruang profesional</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard dokter</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">
          Kelola verifikasi, jadwal 20 menit, permintaan konsultasi, dan panggilan video di satu tempat.
        </p>
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-text-muted">
          Memuat dashboard dokter…
        </div>
      ) : !me ? (
        <p className="rounded-2xl bg-white p-6 text-text-body">
          Masuk untuk membuka dashboard dokter.{' '}
          <Link href="/masuk?redirect=%2Fapp%2Fdokter" className="font-bold text-sky-700 underline">
            Masuk
          </Link>
        </p>
      ) : (
        <>
          {(me.role === 'doctor' || (me.role === 'doctor_applicant' && me.doctor_status === 'pending')) && <DoctorSoapHistory role={me.role} />}
          {me.role === 'doctor_applicant' && me.doctor_status === 'pending' && !reapplying && (
            <section className="rounded-[28px] border border-sky-200 bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                    Menunggu Pemeriksaan Admin
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-navy-900">
                    Pengajuan dokter sedang ditinjau
                  </h2>
                  <p className="mt-1 text-sm text-text-body">
                    Bidang: <strong>{me.specialty || '-'}</strong> · Status bukti:{' '}
                    <strong>{me.has_proof ? 'Sudah diunggah' : 'Belum ada foto bukti'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReapplying(true)}
                  className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900 hover:bg-sky-50"
                >
                  Perbarui Pengajuan
                </button>
              </div>
              {!me.has_proof && (
                <form onSubmit={uploadFollowUpProof} className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-4">
                  <input
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setFollowUpProof(e.target.files?.[0] ?? null)}
                    className="text-xs text-navy-900"
                  />
                  <button
                    disabled={busy || !followUpProof}
                    className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    Unggah Bukti Susulan
                  </button>
                </form>
              )}
            </section>
          )}

          {me.role === 'doctor_applicant' && me.doctor_status === 'rejected' && !reapplying && (
            <section className="rounded-[28px] border border-rose-200 bg-rose-50/70 p-6 sm:p-8">
              <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
                Pengajuan Perlu Perbaikan
              </span>
              <h2 className="mt-2 text-xl font-bold text-navy-900">Pengajuan dokter ditolak</h2>
              <p className="mt-2 rounded-xl bg-white p-3.5 text-sm text-navy-900">
                <strong>Catatan admin:</strong> {me.verification_note || 'Periksa kembali dokumen STR/SIP Anda.'}
              </p>
              <button
                type="button"
                onClick={() => setReapplying(true)}
                className="mt-4 rounded-full bg-navy-900 px-5 py-2.5 text-xs font-bold text-white"
              >
                Ajukan Ulang Verifikasi
              </button>
            </section>
          )}

          {me.role === 'doctor_applicant' && me.doctor_status === 'suspended' && (
            <section className="rounded-[28px] border border-rose-200 bg-rose-50/70 p-6 sm:p-8">
              <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
                Akun Ditangguhkan
              </span>
              <h2 className="mt-2 text-xl font-bold text-navy-900">
                Akses konsultasi dokter sedang ditangguhkan
              </h2>
              <p className="mt-2 text-sm text-navy-900">
                {me.verification_note || 'Hubungi admin BantuSehat untuk informasi lebih lanjut.'}
              </p>
            </section>
          )}

          {showApplyForm && (
            <section className="rounded-[28px] bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-navy-900">Ajukan akun dokter</h2>
                {reapplying && (
                  <button
                    type="button"
                    onClick={() => setReapplying(false)}
                    className="text-xs font-bold text-sky-700"
                  >
                    Batal
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm text-text-body">
                Lengkapi bidang praktik, nomor STR/SIP, dan foto bukti kewenangan. Lencana dan jadwal
                baru aktif setelah diverifikasi admin.
              </p>
              <form onSubmit={apply} className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold text-navy-900">
                  Bidang praktik
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Contoh: Dokter Umum / Penyakit Dalam"
                    className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
                  />
                </label>
                <label className="text-sm font-semibold text-navy-900">
                  Nomor referensi izin profesi (STR/SIP)
                  <input
                    required
                    minLength={5}
                    maxLength={160}
                    value={license}
                    onChange={(e) => setLicense(e.target.value)}
                    placeholder="Contoh: STR-3111100..."
                    className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
                  />
                </label>
                <label className="text-sm font-semibold text-navy-900 sm:col-span-2">
                  Foto bukti kewenangan (JPEG/PNG/WebP, maksimal 5 MB)
                  <input
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setProof(e.target.files?.[0] ?? null)}
                    className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
                  />
                </label>
                <button
                  disabled={busy}
                  className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 sm:justify-self-start"
                >
                  {busy ? 'Mengirim…' : 'Kirim untuk diverifikasi'}
                </button>
              </form>
              <p className="mt-4 text-xs text-text-muted">
                Nomor referensi dan foto bukti hanya ditampilkan kepada admin, bukan di profil publik.
              </p>
            </section>
          )}

          {me.role === 'doctor' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-sky-100 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
                    Permintaan Menunggu
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-navy-900">{counts.requested}</p>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                    Terkonfirmasi
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-teal-800">{counts.confirmed}</p>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Slot Terbuka
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-navy-900">{slots.length}</p>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Konsultasi Selesai
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-emerald-700">
                    {appointments.filter((a) => a.status === 'completed').length}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <section className="rounded-[28px] bg-white p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-navy-900">Permintaan konsultasi</h2>
                      <p className="mt-1 text-sm text-text-muted">
                        Tinjau permintaan pasien sebelum jadwal dimulai.
                      </p>
                    </div>
                    <div className="flex gap-1 rounded-full bg-sky-50 p-1 text-xs font-bold">
                      {(
                        [
                          ['requested', `Menunggu (${counts.requested})`],
                          ['confirmed', `Terkonfirmasi (${counts.confirmed})`],
                          ['history', `Riwayat (${counts.history})`],
                        ] as const
                      ).map(([tab, label]) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setApptTab(tab)}
                          className={`rounded-full px-3 py-1.5 ${
                            apptTab === tab ? 'bg-navy-900 text-white' : 'text-text-muted'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 space-y-3">
                    {visibleAppointments.length === 0 && (
                      <p className="rounded-2xl bg-sky-50 p-5 text-sm text-text-body">
                        Tidak ada janji pada kategori ini.
                      </p>
                    )}
                    {visibleAppointments.map((item) => {
                      const timing = getAppointmentTimeState(
                        item.doctor_slots?.starts_at,
                        item.doctor_slots?.ends_at,
                      );
                      const canComplete =
                        timing.state === 'ready' || timing.state === 'live' || timing.state === 'ended';
                      return (
                      <div key={item.id} className="rounded-2xl border border-sky-100 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-navy-900">
                              {item.patient_name || 'Pasien BantuSehat'}
                            </p>
                            <p className="text-xs text-text-muted">
                              {item.doctor_slots?.starts_at
                                ? formatDate(item.doctor_slots.starts_at)
                                : 'Jadwal konsultasi'}
                            </p>
                          </div>
                          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">
                            {formatAppointmentStatus(item.status)}
                          </span>
                        </div>
                        {item.note && (
                          <p className="mt-2 rounded-xl bg-sky-50/70 px-3 py-2 text-sm text-text-body">
                            <span className="font-semibold text-navy-900">Keluhan pasien:</span> {item.note}
                          </p>
                        )}
                        {item.status === 'requested' && (
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={timing.state !== 'upcoming'}
                              onClick={() => void act(item.id, 'confirm')}
                              className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                            >
                              Terima
                            </button>
                            <button
                              type="button"
                              onClick={() => void act(item.id, 'decline')}
                              className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900"
                            >
                              Tolak
                            </button>
                            {timing.state !== 'upcoming' && (
                              <span className="text-xs text-rose-700">
                                Batas konfirmasi (5 menit sebelum mulai) sudah lewat.
                              </span>
                            )}
                          </div>
                        )}
                        {item.status === 'confirmed' && (
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <Link
                              href={`/app/konsultasi/${item.id}`}
                              className="inline-flex rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white"
                            >
                              {timing.state === 'upcoming' ? 'Buka ruang tunggu' : 'Masuk video'}
                            </Link>
                            <button
                              type="button"
                              disabled={!canComplete}
                              onClick={() => {
                                if (window.confirm('Tandai konsultasi ini selesai?')) {
                                  void act(item.id, 'complete');
                                }
                              }}
                              className="rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-900 disabled:opacity-40"
                            >
                              Tandai Selesai
                            </button>
                            {timing.state === 'upcoming' && (
                              <button
                                type="button"
                                onClick={() => void act(item.id, 'cancel')}
                                className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                              >
                                Batalkan janji
                              </button>
                            )}
                          </div>
                        )}
                        {(item.status === 'confirmed' || item.status === 'completed') && (
                          <div className="mt-4 border-t border-sky-100 pt-3">
                            <label className="block text-xs font-bold text-navy-900">
                              Catatan klinis / ringkasan konsultasi
                              <textarea
                                rows={2}
                                maxLength={5000}
                                value={doctorNotes[item.id] ?? ''}
                                onChange={(e) =>
                                  setDoctorNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                                placeholder="Catat ringkasan anamnesis, edukasi, atau saran tindak lanjut…"
                                className="mt-1.5 block w-full rounded-xl border border-sky-200 bg-sky-50/30 p-2.5 text-xs font-normal text-navy-900 outline-none focus:border-sky-500"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={savingNoteId === item.id}
                              onClick={() => void saveDoctorNote(item.id)}
                              className="mt-2 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                            >
                              {savingNoteId === item.id ? 'Menyimpan…' : 'Simpan Catatan Klinis'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                    })}
                  </div>
                </section>

                <aside className="space-y-6">
                  <section className="rounded-[28px] bg-white p-6">
                    <h2 className="text-lg font-bold text-navy-900">Tambah jadwal</h2>
                    <p className="mt-2 text-sm text-text-muted">
                      Setiap slot berdurasi 20 menit (minimal 30 menit dari sekarang).
                    </p>
                    <form onSubmit={addSlot} className="mt-4 space-y-3">
                      <label className="block text-sm font-semibold text-navy-900">
                        Tanggal dan waktu
                        <input
                          type="datetime-local"
                          required
                          min={minSlotDateTimeLocal()}
                          value={start}
                          onChange={(e) => setStart(e.target.value)}
                          className="mt-2 w-full rounded-xl border border-sky-200 p-3"
                        />
                      </label>
                      <button
                        disabled={busy}
                        className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                      >
                        Simpan jadwal
                      </button>
                    </form>
                    <div className="mt-5 space-y-2">
                      {slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-sky-50 p-3 text-sm text-navy-800"
                        >
                          <span>{formatDate(slot.starts_at)}</span>
                          <button
                            type="button"
                            onClick={() => void closeSlot(slot.id)}
                            className="font-bold text-rose-700"
                          >
                            Tutup
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  <Link
                    href="/komunitas"
                    className="block rounded-[28px] bg-teal-50 p-6 text-sm font-bold text-teal-800"
                  >
                    Lihat komunitas dan diskusi →
                  </Link>
                </aside>
              </div>
            </>
          )}

          <form onSubmit={saveProfile} className="rounded-[28px] bg-white p-6 sm:p-8">
            <h2 className="text-xl font-bold text-navy-900">Profil komunitas</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-navy-900">
                Nama tampilan
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
                />
              </label>
              <label className="text-sm font-semibold text-navy-900">
                Bio
                <textarea
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-2 block min-h-20 w-full rounded-xl border border-sky-200 p-3"
                />
              </label>
            </div>
            <button
              disabled={busy}
              className="mt-4 rounded-full bg-navy-900 px-5 py-2.5 text-sm font-bold text-white"
            >
              Simpan profil
            </button>
          </form>
        </>
      )}
    </div>
  );
}
