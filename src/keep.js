// What this device remembers beside the log: the last backup file, a postponed reminder, the safety notice and the welcome page.
const savedKey = "athlete-lab-backup",
  laterKey = "athlete-lab-backup-later",
  safetyKey = "athlete-lab-safety",
  welcomeKey = "athlete-lab-welcome";
const day = 86400000;
const read = (key) => Number(localStorage.getItem(key)) || 0;
export const lastBackup = () => read(savedKey);
export function backedUp(now = Date.now()) {
  localStorage.setItem(savedKey, now);
  localStorage.removeItem(laterKey);
}
export const remindLater = (now = Date.now()) => localStorage.setItem(laterKey, now + 7 * day);
export const agreed = () => read(safetyKey) > 0;
export const agree = () => agreed() || localStorage.setItem(safetyKey, Date.now());
export const greeted = () => read(welcomeKey) > 0;
export const greet = () => localStorage.setItem(welcomeKey, Date.now());
export const forget = () => [savedKey, laterKey, safetyKey, welcomeKey].forEach((key) => localStorage.removeItem(key));
// Sessions no backup file holds yet. Speaks up at three, then stays quiet for a week when postponed.
export function unsaved(sessions, last, later, now) {
  const n = sessions.filter((x) => x.end > last).length;
  return n >= 3 && now >= later ? n : 0;
}
export const reminder = (db) => unsaved([...db.log, ...db.cardio], read(savedKey), read(laterKey), Date.now());
// Asks the browser not to clear the log when space runs low. The browser decides, and may say no.
export const keepData = () => void navigator.storage?.persist?.().catch(() => {});
export const isKept = async () => !!(await navigator.storage?.persisted?.().catch(() => false));
