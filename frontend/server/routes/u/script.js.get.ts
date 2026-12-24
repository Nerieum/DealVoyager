export default defineEventHandler(async (event) => {
  const { umamiUrl } = useRuntimeConfig(event);
  if (!umamiUrl) throw createError({ statusCode: 404 });
  const response = await fetch(`${umamiUrl}/script.js`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw createError({ statusCode: 502 });
  setHeader(event, "Content-Type", "text/javascript; charset=utf-8");
  setHeader(event, "Cache-Control", "public, max-age=86400");
  return response.text();
});
