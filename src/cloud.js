// Optional Google sign-in and live link. Loaded only after the user asks for it.
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  deleteUser,
} from "firebase/auth";
import {
  initializeFirestore,
  memoryLocalCache,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
} from "firebase/firestore";
import config from "./firebase-config.js";

const app = initializeApp(config);
const auth = initializeAuth(app, {
  persistence: indexedDBLocalPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
// Heart rates are never cached on disk by the library.
const store = initializeFirestore(app, { localCache: memoryLocalCache() });
const parts = ["phone", "mac", "rest"];
let uid = null,
  stops = [];
const place = (part) => doc(store, "users", uid, "live", part);

export function connect({ user, data, fail }) {
  onAuthStateChanged(auth, (who) => {
    stops.forEach((stop) => stop());
    uid = who?.uid ?? null;
    stops = who
      ? ["phone", "rest"].map((part) =>
          onSnapshot(place(part), (s) => data(part, s.data() ?? null), fail),
        )
      : [];
    user(who ? who.email : null);
  });
}
export async function signIn() {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, google);
}
export const send = (part, value) =>
  uid ? setDoc(place(part), value) : Promise.resolve();
export async function leave(wipe) {
  const id = uid;
  if (wipe && id) {
    const gone = Promise.all(parts.map((part) => deleteDoc(place(part))));
    uid = null; // Nothing may be written again behind the delete.
    try {
      // Offline, a delete would wait forever.
      await Promise.race([gone, new Promise((_, no) => setTimeout(no, 10000, Error("offline")))]);
    } catch (e) {
      uid = id;
      throw e;
    }
  }
  if (wipe && auth.currentUser)
    try {
      await deleteUser(auth.currentUser);
      return true;
    } catch {
      // Google asks for a fresh sign-in before an account may be removed.
      await signOut(auth);
      return false;
    }
  await signOut(auth);
}
