export function validUserId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

export function upstreamRequest(
  request: Request,
  method: "GET" | "PUT",
  body?: string,
): Request {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method, headers, body });
}
