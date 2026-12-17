import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { InterviewEvidenceButton } from '@/presentation/screening/evidence/interview-evidence-button';
import { ScreeningScreen } from '@/presentation/screening/screening-screen';

export const metadata: Metadata = {
  title: 'Wawancara AI — BantuSehat',
  description:
    'Katalog wawancara kesehatan terpandu, termasuk dasar pertanyaan, rujukan, dan batas penggunaan.',
};

export default async function SkriningPage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string; record?: string; journey?: string }>;
}) {
  const {
    module: initialModuleId,
    record: initialRecordId,
    journey: initialJourneyId,
  } = await searchParams;

  return (
    <AppShell
      currentPath="/app/skrining"
      title="Wawancara AI"
      description="Jawab pertanyaan singkat untuk mengenali tanda bahaya dan memahami kapan perlu mencari bantuan medis."
      headerAction={<InterviewEvidenceButton appearance="dark" />}
    >
      <ScreeningScreen
        initialModuleId={initialModuleId}
        initialRecordId={initialRecordId}
        initialJourneyId={initialJourneyId}
      />
    </AppShell>
  );
}
