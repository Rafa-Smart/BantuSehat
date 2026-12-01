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

export interface ServerReadiness {
  ready: boolean;
  checks: Record<string, boolean>;
}

export async function checkServerReadiness(): Promise<ServerReadiness> {
  const response = await fetch('/api/healty/ready', {
    method: 'GET',
    headers: { accept: 'application/json' },
    cache: 'no-store',
  });
  const payload = await response.json() as { status?: unknown; checks?: unknown };
  const checks: Record<string, boolean> = {};
  if (payload.checks && typeof payload.checks === 'object' && !Array.isArray(payload.checks)) {
    for (const [name, value] of Object.entries(payload.checks)) {
      if (typeof value === 'boolean') checks[name] = value;
    }
  }
  return { ready: response.ok && payload.status === 'ready', checks };
}
