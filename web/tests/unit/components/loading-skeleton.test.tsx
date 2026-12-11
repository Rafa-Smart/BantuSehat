import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

describe('LoadingSkeleton', () => {
  it('renders accessible placeholders without a spinning indicator', () => {
    const html = renderToString(<LoadingSkeleton variant="page" count={2} label="Memuat catatan" />);
    expect(html).toContain('aria-label="Memuat catatan"');
    expect(html).toContain('healty-skeleton__hero');
    expect(html.match(/healty-skeleton__card/g)).toHaveLength(2);
    expect(html).not.toContain('animate-spin');
  });
});
