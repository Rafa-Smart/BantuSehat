import { redirect } from 'next/navigation';

// Detak jantung (PPG) kini hanya ada di halaman Pindai, tab "Detak Jantung".
// URL lama dialihkan agar tautan/bookmark lama tetap berfungsi.
export default function DetakJantungPage() {
  redirect('/app/scan?tab=detak-jantung');
}
