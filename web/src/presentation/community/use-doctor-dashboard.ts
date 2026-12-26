'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { resolveDoctorApplicationView } from '@/domain/community/doctor-application-view';
import {
  countDoctorAppointments,
  filterDoctorAppointments,
  type DoctorAppointmentTab,
} from '@/domain/community/doctor-appointments';
import {
  communityJson,
  communityRequest,
  type Appointment,
  type CommunityMember,
  type DoctorSlot,
} from '@/composition/community';
import {
  useDoctorAppointmentActions,
  useDoctorApplication,
  useDoctorSlotActions,
} from './use-doctor-actions';

export function useDoctorDashboard() {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [apptTab, setApptTab] = useState<DoctorAppointmentTab>('requested');
  const [specialty, setSpecialty] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [doctorNotes, setDoctorNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      // Tiga permintaan berjalan paralel; janji dan slot dibuang bila ternyata bukan dokter.
      const [profile, upcoming, available] = await Promise.all([
        communityRequest<CommunityMember>('/me'),
        communityRequest<Appointment[]>('/appointments').catch(() => null),
        communityRequest<DoctorSlot[]>('/doctor/slots').catch(() => null),
      ]);
      setMe(profile);
      setDisplayName(profile.display_name);
      setBio(profile.bio ?? '');
      if (profile.specialty) setSpecialty((prev) => prev || profile.specialty || '');
      if (profile.role === 'doctor') {
        if (!upcoming || !available) throw new Error('Jadwal dan janji belum dapat dimuat.');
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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const context = { load, setMessage, busy, setBusy };
  const application = useDoctorApplication(context, specialty);
  const slotActions = useDoctorSlotActions(context);
  const appointmentActions = useDoctorAppointmentActions(context, doctorNotes, setApptTab);

  async function reload() {
    if (loading || refreshing) return;
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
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

  const counts = useMemo(() => countDoctorAppointments(appointments), [appointments]);
  const visibleAppointments = useMemo(
    () => filterDoctorAppointments(appointments, apptTab),
    [appointments, apptTab],
  );

  const applicationState = me
    ? resolveDoctorApplicationView({
        role: me.role,
        doctorStatus: me.doctor_status,
        reapplying: application.reapplying,
        note: me.verification_note,
      })
    : null;
  const showApplyForm = applicationState?.view === 'form';

  return {
    me, loading, refreshing, appointments, slots, apptTab, setApptTab,
    specialty, setSpecialty, displayName, setDisplayName, bio, setBio,
    message, busy, doctorNotes, setDoctorNotes,
    ...application, ...slotActions, ...appointmentActions,
    saveProfile, reload, counts, visibleAppointments, applicationState, showApplyForm,
  };
}

export type DoctorDashboardState = ReturnType<typeof useDoctorDashboard>;
