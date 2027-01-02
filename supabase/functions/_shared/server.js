// The project's own address and secret key, which Supabase gives to every function. Newer projects name the key differently.
export const url = () => Deno.env.get("SUPABASE_URL");
export function secretKey() {
  const named = Deno.env.get("SUPABASE_SECRET_KEYS");
  return (named && JSON.parse(named).default) || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
}
export function asServer(path, init = {}) {
  const key = secretKey();
  // Older keys are tokens and also go in Authorization. New sb_secret_ keys are not and must not.
  return fetch(url() + path, { ...init, headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: "Bearer " + key }), "Content-Type": "application/json", ...init.headers } });
}
