// Deletes the signed-in person's account. Every row they own goes with it (ON DELETE CASCADE).
export async function handle(request, { allowed, whoIs, remove }) {
  const origin = request.headers.get("Origin"), cors = { "Access-Control-Allow-Origin": allowed, Vary: "Origin", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST" };
  const reply = (status, text) => new Response(text, { status, headers: cors });
  if (origin && origin !== allowed) return new Response("another site", { status: 403 });
  if (request.method === "OPTIONS") return reply(200, "ok");
  if (request.method !== "POST") return reply(405, "POST only");
  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/)?.[1];
  const id = token && (await whoIs(token));
  // The account comes from the checked token, never from anything the page sends.
  if (!id) return reply(401, "sign in first");
  return (await remove(id)) ? reply(200, "deleted") : reply(500, "try again");
}
