// Public addresses only, filled in by build.mjs from .env. Empty means that part is switched off and nothing is sent.
// Secret keys never belong here: everything in this file reaches every visitor.
/* global __SUPABASE_URL__, __SUPABASE_KEY__, __CHECKOUT__, __PORTAL__ */
const value = (v) => (v === undefined ? "" : v);
export const supabaseUrl = value(typeof __SUPABASE_URL__ === "undefined" ? undefined : __SUPABASE_URL__);
export const supabaseKey = value(typeof __SUPABASE_KEY__ === "undefined" ? undefined : __SUPABASE_KEY__);
export const checkout = typeof __CHECKOUT__ === "undefined" ? { monthly: "", yearly: "", lifetime: "" } : __CHECKOUT__;
export const portal = value(typeof __PORTAL__ === "undefined" ? undefined : __PORTAL__);
export const hasCloud = !!(supabaseUrl && supabaseKey);
// Pro can only be sold when a purchase can be tied to an account.
export const selling = hasCloud && !!(checkout.monthly && checkout.yearly && checkout.lifetime);
