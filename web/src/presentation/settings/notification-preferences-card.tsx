'use client';

import { BusySkeleton, LoadingSkeleton } from '../components/loading-skeleton';
import { useNotificationPreferences } from './use-notification-preferences';

export { TELEGRAM_STATUS_CHANGED_EVENT } from './use-notification-preferences';

function Toggle({ id, checked, disabled, onChange, label }: {
  id: string; checked: boolean; disabled: boolean; onChange: (next: boolean) => void; label: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-[#0d6873]' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

export function NotificationPreferencesCard() {
  const {
    web, telegram, loadingWeb, loadingTelegram, webOn, webBlockedReason, telegramLinked,
    telegramOn, telegramBlockedReason, toggleWeb, toggleTelegram, sendTest, feedback, busy,
  } = useNotificationPreferences();

  return (
    <section id="notification-preferences" aria-labelledby="notification-preferences-heading" className="settings-card w-full p-6 sm:p-7 flex flex-col gap-5">
      <div className="border-b border-[#edf3f5] pb-4">
        <span className="inline-flex items-center rounded-full bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0c5260]">
          Pengingat obat
        </span>
        <h3 id="notification-preferences-heading" className="mt-1.5 text-base font-extrabold text-[#0b2d3d] tracking-tight">
          Kirim pengingat lewat
        </h3>
        <p className="mt-1 text-xs text-[#526e7b] leading-relaxed">
          Pilih kanal. Pengingat obat selalu mengikuti kanal yang aktif. Tidak ada kategori tambahan.
        </p>
      </div>

      <div className="space-y-3">
        {loadingWeb ? (
          <LoadingSkeleton variant="list" count={1} label="Memuat status Web Push" />
        ) : (
          <div className="settings-tile flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <strong className="block text-sm font-bold text-[#0b2d3d]" id="web-push-label">Web Push (browser ini)</strong>
              <small className="block text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                {webBlockedReason ?? (webOn
                  ? 'Aktif. Pengingat tetap masuk walau tab BantuSehat tertutup.'
                  : 'Belum aktif. Menyalakan akan meminta izin notifikasi browser.')}
              </small>
            </div>
            <Toggle
              id="web-push-toggle"
              label="Web Push untuk browser ini"
              checked={webOn}
              disabled={busy !== null || !web || Boolean(webBlockedReason)}
              onChange={(next) => void toggleWeb(next)}
            />
          </div>
        )}

        {loadingTelegram ? (
          <LoadingSkeleton variant="list" count={1} label="Memuat status notifikasi Telegram" />
        ) : (
          <div className="settings-tile flex items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <strong className="block text-sm font-bold text-[#0b2d3d]">Telegram</strong>
              <small className="block text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                {telegramBlockedReason ?? (telegramOn
                  ? 'Aktif. Pengingat dikirim ke chat Telegram Anda.'
                  : 'Dijeda. Pengingat tidak dikirim ke Telegram.')}
              </small>
              {!telegramLinked && telegram && (
                <a href="#telegram" className="mt-1 inline-block text-xs font-bold text-[#0c5260] underline">Ke kartu Telegram</a>
              )}
            </div>
            <Toggle
              id="telegram-toggle"
              label="Pengingat lewat Telegram"
              checked={telegramOn}
              disabled={busy !== null || !telegram || !telegramLinked || Boolean(telegramBlockedReason)}
              onChange={(next) => void toggleTelegram(next)}
            />
          </div>
        )}
      </div>

      <ol className="space-y-2 rounded-xl bg-[#f6fbfc] border border-[#e2eff2] p-4 text-xs text-[#2d4a57] leading-relaxed list-decimal list-inside">
        <li><strong>Tambah jadwal</strong> di menu Pengingat. Pilih jam minum; tanpa jam, pengingat tidak disimpan.</li>
        <li><strong>Saat jam tiba</strong>, pengingat dikirim ke kanal yang aktif. Jika gagal, sistem mencoba lagi sampai 30 menit.</li>
        <li><strong>Tekan &quot;Sudah diminum&quot;</strong> di Telegram atau di aplikasi. Pengingat lanjutan untuk dosis itu berhenti.</li>
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f5] pt-4">
        <button
          type="button"
          disabled={!webOn || busy !== null}
          onClick={() => void sendTest()}
          className="rounded-xl border border-[#cce6ea] bg-[#eaf6f7] hover:bg-[#d7ecee] px-4 py-2 text-xs font-bold text-[#0c5260] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {busy === 'test' ? <><BusySkeleton /> Mengirim…</> : 'Kirim tes Web Push'}
        </button>
        {feedback && (
          <p role="status" className={`text-xs font-semibold ${feedback.tone === 'error' ? 'text-red-700' : 'text-[#0b2d3d]'}`}>
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
}
