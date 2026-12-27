import type { SoapRecord } from '@/domain/entities/soap';
import { SoapEditableSections } from './soap-editable-sections';
import { SoapReadOnlyContext } from './soap-section-frame';

/** Keempat bagian SOAP persis seperti yang dilihat pasien, tanpa tombol ubah (untuk dokter lewat QR). */
export function SoapReadOnlySections({ record }: { record: SoapRecord }) {
  return (
    <SoapReadOnlyContext.Provider value>
      <SoapEditableSections record={record} onUpdated={() => undefined} />
    </SoapReadOnlyContext.Provider>
  );
}
