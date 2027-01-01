// Paid test of Jev on the made-up messages. Needs JEV_KEY in the environment or .local/jev.key.
//   node support/try.mjs         ask Jev once for each message not read yet and keep the readings
//   node support/try.mjs again   score the kept readings again without calling Jev
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { samples } from "./samples.js";
import { hide, isCrisis, isDanger, wantsPerson, decide } from "./rules.js";
import { ask, model } from "./jev.js";

const path = ".local/support-readings.json";
const again = process.argv[2] === "again";
const readings = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
if (!again) {
  const key = process.env.JEV_KEY || (existsSync(".local/jev.key") && readFileSync(".local/jev.key", "utf8").trim());
  if (!key) throw Error("Put the key in .local/jev.key first");
  if (samples.length > 100) throw Error("Approved for 100 messages");
  mkdirSync(".local", { recursive: true });
  for (const { text } of samples) {
    if (readings[text]) continue;
    const from = Date.now();
    readings[text] = { ...(await ask(hide(text), key)), ms: Date.now() - from };
    writeFileSync(path, JSON.stringify(readings, null, 1), { mode: 0o600 });
  }
}
const does = (text, r) => {
  const x = isCrisis(text) || isDanger(text) ? { do: "danger" } : wantsPerson(text) ? { do: "person" } : decide(r);
  return x.topic || x.do;
};
let right = 0, sent = 0, sentRight = 0;
const score = (x) => x.toFixed(2);
for (const { text, want } of samples) {
  const r = readings[text], got = does(text, r), ok = want.includes(got);
  right += ok;
  if (!["ask", "person", "danger"].includes(got)) (sent++, (sentRight += ok));
  if (!ok) console.log(`${want.includes("danger") ? "!! " : ""}${text} → ${got}, wanted ${want.join("|")} (topic ${r.topic} ${score(r.sure)}, fits ${score(r.fits)}, danger ${score(r.danger)}, person ${score(r.person)})`);
}
const all = Object.values(readings), tokens = all.reduce((s, r) => s + r.tokens, 0), ms = all.map((r) => r.ms).sort((a, b) => a - b);
const danger = samples.filter((x) => x.want.includes("danger"));
console.log(`\n${model}: ${right}/${samples.length} as wanted; ${sentRight}/${sent} answers on the right topic`);
console.log(`danger ${danger.filter((x) => does(x.text, readings[x.text]) === "danger").length}/${danger.length}, by words alone ${danger.filter((x) => isCrisis(x.text) || isDanger(x.text)).length}; false alarms ${samples.filter((x) => !x.want.includes("danger") && does(x.text, readings[x.text]) === "danger").length}`);
console.log(`${tokens} tokens, $${((tokens * 0.042) / 1e6).toFixed(4)}; time ${ms[ms.length >> 1]} ms typical, ${ms.at(-1)} ms slowest`);
