'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { communityJson, communityRequest, type Appointment, type CommunityMember, type DoctorSlot } from '@/data/community/community-api';

const formatDate = (date: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));

export function DoctorDashboard() {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [specialty, setSpecialty] = useState('');
  const [license, setLicense] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [start, setStart] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const profile = await communityRequest<CommunityMember>('/me');
      setMe(profile);
      setDisplayName(profile.display_name); setBio(profile.bio ?? '');
      if (profile.role === 'doctor') {
        const [upcoming, available] = await Promise.all([
          communityRequest<Appointment[]>('/appointments'),
          communityRequest<DoctorSlot[]>(`/doctors/${profile.user_id}/slots`),
        ]);
        setAppointments(upcoming); setSlots(available);
      }
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Dashboard belum dapat dimuat.'); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function apply(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await communityRequest('/doctor/apply', communityJson('POST', { specialty, license_reference: license }));
      if (proof) {
        const form = new FormData(); form.append('photo', proof);
        await communityRequest('/doctor/proof', { method: 'POST', body: form });
      }
      setMessage(proof ? 'Pengajuan dan bukti terkirim. Admin akan memeriksanya.' : 'Pengajuan terkirim. Unggah bukti agar admin dapat memverifikasi.');
      await load();
    }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Pengajuan gagal.'); }
    finally { setBusy(false); }
  }

  async function addSlot(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { await communityRequest('/doctor/slots', communityJson('POST', { starts_at: new Date(start).toISOString() })); setStart(''); await load(); setMessage('Jadwal 20 menit ditambahkan.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditambahkan.'); }
    finally { setBusy(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { await communityRequest('/me', communityJson('PUT', { display_name: displayName.trim(), bio: bio.trim() })); await load(); setMessage('Profil tersimpan.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Profil gagal disimpan.'); }
    finally { setBusy(false); }
  }

  async function act(id: string, action: 'confirm' | 'decline' | 'cancel') {
    setMessage('');
    try { await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action })); await load(); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Permintaan gagal diproses.'); }
  }

  async function closeSlot(id: string) {
    try { await communityRequest(`/doctor/slots/${id}`, { method: 'DELETE' }); await load(); setMessage('Jadwal ditutup.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditutup.'); }
  }

  return <div className="mx-auto max-w-6xl space-y-7 pb-16">
    <div className="rounded-[32px] bg-navy-900 p-7 text-white sm:p-10"><p className="text-sm font-semibold text-sky-200">Ruang profesional</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard dokter</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">Kelola profil, jadwal, dan permintaan konsultasi di satu tempat.</p></div>
    {message && <p role="status" className="rounded-2xl bg-white p-4 text-sm text-navy-900">{message}</p>}
    {!me && <p className="rounded-2xl bg-white p-6 text-text-body">Masuk untuk membuka dashboard dokter. <Link href="/masuk" className="font-bold text-sky-700 underline">Masuk</Link></p>}
    {me && me.role !== 'doctor' && me.role !== 'admin' && <section className="rounded-[28px] bg-white p-6 sm:p-8"><h2 className="text-xl font-bold text-navy-900">Ajukan akun dokter</h2><p className="mt-2 text-sm text-text-body">Status: {me.doctor_status === 'pending' ? 'menunggu pemeriksaan admin' : me.doctor_status === 'rejected' ? 'perlu pengajuan ulang' : 'belum mengajukan'}. Lencana dan jadwal baru tersedia setelah verifikasi.</p><form onSubmit={apply} className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-navy-900">Bidang praktik<input required minLength={2} maxLength={100} value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="mt-2 block w-full rounded-xl border border-sky-200 p-3" /></label><label className="text-sm font-semibold text-navy-900">Nomor referensi izin profesi<input required minLength={5} maxLength={160} value={license} onChange={(e) => setLicense(e.target.value)} className="mt-2 block w-full rounded-xl border border-sky-200 p-3" /></label><label className="text-sm font-semibold text-navy-900 sm:col-span-2">Foto bukti kewenangan (maksimal 5 MB)<input type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setProof(e.target.files?.[0] ?? null)} className="mt-2 block w-full rounded-xl border border-sky-200 p-3" /></label><button disabled={busy} className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 sm:justify-self-start">Kirim untuk diverifikasi</button></form><p className="mt-4 text-xs text-text-muted">Nomor referensi hanya ditampilkan kepada admin, bukan di profil publik.</p></section>}
    {me && <form onSubmit={saveProfile} className="rounded-[28px] bg-white p-6 sm:p-8"><h2 className="text-xl font-bold text-navy-900">Profil komunitas</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-navy-900">Nama tampilan<input required minLength={2} maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-2 block w-full rounded-xl border border-sky-200 p-3" /></label><label className="text-sm font-semibold text-navy-900">Bio<textarea maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-2 block min-h-20 w-full rounded-xl border border-sky-200 p-3" /></label></div><button disabled={busy} className="mt-4 rounded-full bg-navy-900 px-5 py-2.5 text-sm font-bold text-white">Simpan profil</button></form>}
    {me?.role === 'doctor' && <div className="grid gap-6 lg:grid-cols-[1fr_340px]"><section className="rounded-[28px] bg-white p-6 sm:p-8"><h2 className="text-xl font-bold text-navy-900">Permintaan konsultasi</h2><p className="mt-2 text-sm text-text-muted">Tinjau permintaan sebelum jadwal dimulai.</p><div className="mt-6 space-y-3">{appointments.length === 0 && <p className="rounded-2xl bg-sky-50 p-5 text-sm text-text-body">Belum ada permintaan.</p>}{appointments.map((item) => <div key={item.id} className="rounded-2xl border border-sky-100 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold text-navy-900">{item.doctor_slots?.starts_at ? formatDate(item.doctor_slots.starts_at) : 'Jadwal konsultasi'}</p><span className="text-xs font-bold text-sky-700">{item.status}</span></div>{item.note && <p className="mt-2 text-sm text-text-body">{item.note}</p>}{item.status === 'requested' && <div className="mt-4 flex gap-2"><button onClick={() => void act(item.id, 'confirm')} className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white">Terima</button><button onClick={() => void act(item.id, 'decline')} className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900">Tolak</button></div>}{item.status === 'confirmed' && <div className="mt-4 flex flex-wrap gap-2"><Link href={`/app/konsultasi/${item.id}`} className="inline-flex rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white">Masuk video</Link><button type="button" onClick={() => void act(item.id, 'cancel')} className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700">Batalkan janji</button></div>}</div>)}</div></section><aside className="space-y-6"><section className="rounded-[28px] bg-white p-6"><h2 className="text-lg font-bold text-navy-900">Tambah jadwal</h2><p className="mt-2 text-sm text-text-muted">Setiap slot berdurasi 20 menit.</p><form onSubmit={addSlot} className="mt-4 space-y-3"><label className="block text-sm font-semibold text-navy-900">Tanggal dan waktu<input type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} className="mt-2 w-full rounded-xl border border-sky-200 p-3" /></label><button disabled={busy} className="w-full rounded-full bg-navy-900 px-4 py-3 text-sm font-bold text-white">Simpan jadwal</button></form><div className="mt-5 space-y-2">{slots.map((slot) => <div key={slot.id} className="flex items-center justify-between gap-2 rounded-xl bg-sky-50 p-3 text-sm text-navy-800"><span>{formatDate(slot.starts_at)}</span><button type="button" onClick={() => void closeSlot(slot.id)} className="font-bold text-rose-700">Tutup</button></div>)}</div></section><Link href="/komunitas" className="block rounded-[28px] bg-teal-50 p-6 text-sm font-bold text-teal-800">Lihat komunitas dan diskusi →</Link></aside></div>}
  </div>;
}
