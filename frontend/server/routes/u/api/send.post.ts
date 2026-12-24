// Seuls les en-têtes utiles à Umami sont transmis : ni cookie, ni identifiants.
const forwardedHeaders = [
  "accept-language",
  "origin",
  "user-agent",
  "x-forwarded-for",
  "x-umami-cache",
];

export default defineEventHandler(async (event) => {
  const { umamiUrl } = useRuntimeConfig(event);
  if (!umamiUrl) throw createError({ statusCode: 404 });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  for (const name of forwardedHeaders) {
    const value = getHeader(event, name);
    if (value) headers[name] = value;
  }
  const response = await fetch(`${umamiUrl}/api/send`, {
    method: "POST",
    headers,
    body: await readRawBody(event),
    signal: AbortSignal.timeout(5000),
  });
  setResponseStatus(event, response.status);
  setHeader(
    event,
    "Content-Type",
    response.headers.get("content-type") ?? "text/plain",
  );
  return response.text();
});
