import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

export default function RouteLoading() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <LoadingSkeleton variant="page" label="Memuat halaman" />
    </main>
  );
}
