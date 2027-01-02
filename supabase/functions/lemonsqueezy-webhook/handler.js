// Turns a signed Lemon Squeezy event into one row of public.subscriptions. Kept free of Deno so Node can test it.
// Another payment company needs only its own `verify` and `read`.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (status, text) => new Response(text, { status });

export async function verify(secret, body, signature) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature || "")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  // subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", key, Uint8Array.from(signature.match(/../g), (x) => parseInt(x, 16)), body);
}

const handled = ["subscription_created", "subscription_updated", "subscription_cancelled", "subscription_expired", "subscription_resumed", "subscription_paused", "subscription_unpaused", "order_created", "order_refunded"];

/** The row to save, or a string saying why the event is set aside. */
export function read(event, env) {
  const name = event?.meta?.event_name, a = event?.data?.attributes, id = event?.data?.id;
  if (!handled.includes(name)) return "event not used";
  if (!a || !id) return "no data";
  if (a.test_mode && env.LEMONSQUEEZY_ALLOW_TEST !== "true") return "test purchase";
  if (String(a.store_id) !== env.LEMONSQUEEZY_STORE_ID) return "another store";
  const order = name.startsWith("order_"), variant = String(order ? a.first_order_item?.variant_id : a.variant_id);
  const plan = { [env.LEMONSQUEEZY_VARIANT_MONTHLY]: "monthly", [env.LEMONSQUEEZY_VARIANT_YEARLY]: "yearly", [env.LEMONSQUEEZY_VARIANT_LIFETIME]: "lifetime" }[variant];
  if (!plan) return "another product";
  // Buying a subscription also makes an order. The subscription's own events carry it.
  if (order !== (plan === "lifetime")) return "covered by the subscription";
  const user = event.meta.custom_data?.user_id;
  if (!uuid.test(user || "")) return "no account";
  const at = a.updated_at || a.created_at;
  if (Number.isNaN(Date.parse(at))) return "no date";
  return {
    p_provider: "lemonsqueezy",
    p_provider_id: (order ? "order-" : "sub-") + id,
    p_user_id: user,
    p_plan: plan,
    p_status: String(a.status),
    p_renews_at: a.renews_at || null,
    p_ends_at: a.ends_at || null,
    p_event_at: at,
  };
}

export async function handle(request, env, save) {
  if (request.method !== "POST") return reply(405, "POST only");
  const body = new Uint8Array(await request.arrayBuffer());
  if (!(await verify(env.LEMONSQUEEZY_WEBHOOK_SECRET, body, request.headers.get("X-Signature")))) return reply(401, "bad signature");
  let event;
  try {
    event = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return reply(400, "bad JSON");
  }
  const row = read(event, env);
  // 200 stops the sender from retrying something that will never apply.
  if (typeof row === "string") return reply(200, row);
  try {
    return reply(200, (await save(row)) ? "saved" : "already up to date");
  } catch (e) {
    console.error("subscription not saved", e?.message); // No personal details in the log.
    return reply(500, "try again");
  }
}
