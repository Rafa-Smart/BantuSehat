import { errorResponse, jsonResponse } from '../../_lib/http';
import { resolveRequestSession } from '../../_lib/session';

export async function GET() {
  try {
    const resolution = await resolveRequestSession();
    return jsonResponse({ signedIn: resolution.status === 'active' });
  } catch (error) {
    return errorResponse(error);
  }
}
