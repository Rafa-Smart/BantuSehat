import { proxyToBackend } from '../../_lib/proxy';

export async function DELETE(request: Request): Promise<Response> {
  return proxyToBackend(request, ['auth', 'me']);
}
