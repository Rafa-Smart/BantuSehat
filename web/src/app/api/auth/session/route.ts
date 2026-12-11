import { errorResponse, jsonResponse } from '../../_lib/http';
import { resolveRequestSession } from '@/composition/auth';
import { readAuthUserClaims } from '@/domain/auth/jwt-claims';

export async function GET() {
  try {
    const resolution = await resolveRequestSession();
    return jsonResponse({
      signedIn: resolution.status === 'active',
      account: resolution.status === 'active'
        ? readAuthUserClaims(resolution.accessToken)
        : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
