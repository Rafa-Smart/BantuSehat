/**
 * Service to ping backend health via internal BFF proxy.
 * Complies with Clean Architecture rule forbidding fetch in presentation.
 */

export async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/healty/health', {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}
