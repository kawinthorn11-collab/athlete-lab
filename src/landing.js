// The front page. People who already train here get a way straight back in.
import { selling } from "./config.js";
const app = document.querySelector('[data-app]').getAttribute("href");
const stored = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
async function returning() {
  if (stored("athlete-lab-welcome")) return true;
  try {
    return (await indexedDB.databases()).some((d) => d.name === "pete-athlete-lab-v1");
  } catch {
    return false;
  }
}
returning().then((known) => {
  if (!known) return;
  // The app used to live at this address. Old bookmarks and home-screen icons go on to it once, and always when opened as an app.
  if (!stored("athlete-lab-home") || matchMedia("(display-mode: standalone)").matches || navigator.standalone)
    return location.replace(stored("athlete-lab-lang") === "th" ? app.replace("app", "app-th") : app);
  document.querySelector("#open").hidden = false;
  document.querySelector("#start").hidden = true;
});
if (selling) {
  for (const el of document.querySelectorAll("[data-soon]")) el.hidden = true;
  for (const el of document.querySelectorAll("[data-selling]")) el.hidden = false;
}
