// What Free includes, and who has Pro. The server decides for real (supabase/migrations); this keeps the app usable offline.
export { selling } from "./config.js";
import { series, sessionList, alternatives } from "./training.js";
const day = 86400000;
export const grace = 7 * day;
export const freeCamera = 3, freeScans = 3;
/** The same rule as public.is_pro(). */
export const entitled = (rows, now = Date.now()) =>
  rows.some(({ plan, status, ends_at }) => ["active", "on_trial", "past_due"].includes(status) || (status === "cancelled" && Date.parse(ends_at) > now) || (plan === "lifetime" && status === "paid"));
/** A saved answer counts for seven days without a connection. A clock set back does not stretch it. */
export const stillPro = (kept, now = Date.now()) => !!kept && now - kept.at < grace && now >= kept.at - day && entitled(kept.rows, now);

// Every move Week 1 can ask for with any equipment, and the nearest stand-in for each.
const everyKit = [[], ["db"], ["pull"], ["bar"], ["db", "pull"], ["db", "bar"], ["pull", "bar"], ["db", "bar", "pull"]];
export const coreMoves = new Set(
  Object.keys(series).flatMap((kind) => ["gym", "home"].flatMap((place) => everyKit.flatMap((gear) => sessionList(kind, place, gear).flatMap((id) => [id, alternatives(id, place, gear)[0]])))),
);
