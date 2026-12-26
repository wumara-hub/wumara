// Keeps every entry (tasks, goals, journal...) and saves it.
// Signed out: in this browser only. Signed in: in a private spot in Firestore, synced across devices.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, setDoc, deleteDoc,
  deleteField, FieldPath, waitForPendingWrites, terminate, clearIndexedDbPersistence,
} from 'firebase/firestore';

const KEY = 'wumara-2027';
const firebaseConfig = {
  apiKey: 'AIzaSyBbrSJGdpxVX10GB3C-D4VLGuTc9_UDNTw',
  authDomain: 'my-portfolio-8a3b0.firebaseapp.com',
  projectId: 'my-portfolio-8a3b0',
  appId: '1:699379805284:web:8d07df74db82689f798371',
};

let items = {};
let photos = {};
const listeners = [];
const emit = () => listeners.forEach(f => f());
export const onChange = f => listeners.push(f);
export const status = { mode: 'local', name: '', message: '' };
const say = (mode, message = '', name = status.name) => { Object.assign(status, { mode, message, name }); emit(); };

// ---- THIS BROWSER ----
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
function writeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { status.message = "This browser is blocking saving, so changes will be lost when you close the page."; }
}
// Photos are too big for localStorage, so they go in IndexedDB
const idb = () => new Promise((ok, no) => {
  const r = indexedDB.open(KEY, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function photoDb(how, run) {
  const db = await idb();
  return new Promise((ok, no) => {
    const t = db.transaction('photos', how), r = run(t.objectStore('photos'));
    t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = () => no(t.error);
  });
}

// ---- FIRESTORE ----
let auth, db, user = null, stops = [];
const home = () => doc(db, 'vision2027', user.uid);
const photoDoc = id => doc(db, 'vision2027', user.uid, 'photos', id);
const synced = () => status.mode === 'synced';
const failed = e => {
  console.error(e);
  status.message = e.code === 'permission-denied' ? "Your last change didn't save: the database rules aren't letting it in." : "Your last change didn't save. Check your connection.";
  emit();
};
const pushItem = (id, value) => setDoc(home(), { items: { [id]: value } }, { mergeFields: [new FieldPath('items', id)] });

function connect() {
  say('opening');
  let first = true;
  const oops = e => {
    console.error(e);
    stops.forEach(f => f()); stops = [];
    items = readLocal();
    say('blocked', e.code === 'permission-denied' ? "You're signed in, but the database rules aren't set up yet, so entries are only saving in this browser." : "You're signed in, but syncing isn't working right now, so entries are only saving in this browser.");
  };
  stops.push(onSnapshot(home(), async snap => {
    if (first && snap.metadata.fromCache && !snap.exists()) return; // wait for the real answer
    const cloud = snap.data()?.items || {};
    if (first) {
      first = false;
      // Bring along anything written before signing in
      const mine = readLocal(), extra = Object.keys(mine).filter(id => !(id in cloud));
      items = { ...mine, ...cloud };
      say('synced');
      try {
        await Promise.all(extra.map(id => pushItem(id, mine[id])));
        localStorage.removeItem(KEY);
        for (const p of await photoDb('readonly', s => s.getAll())) { await setDoc(photoDoc(p.id), p); await photoDb('readwrite', s => s.delete(p.id)); }
      } catch (e) { failed(e); }
      return;
    }
    if (!synced()) return;
    items = cloud;
    emit();
  }, oops));
  stops.push(onSnapshot(collection(db, 'vision2027', user.uid, 'photos'), snap => {
    const next = {};
    snap.forEach(d => { next[d.id] = d.data(); });
    photos = { ...Object.fromEntries(Object.entries(photos).filter(([, p]) => p.local)), ...next };
    emit();
  }, e => console.error(e)));
}

export async function start() {
  items = readLocal();
  try { for (const p of await photoDb('readonly', s => s.getAll())) photos[p.id] = { ...p, local: true }; } catch { /* no photos here */ }
  emit();
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  onAuthStateChanged(auth, u => {
    if (!u || user) return;
    user = u; status.name = u.displayName || u.email || '';
    connect();
  });
}
export async function signIn() {
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) {
    if (/popup-closed|cancelled-popup/.test(e.code)) return;
    console.error(e);
    status.message = /operation-not-allowed|configuration-not-found/.test(e.code) ? "Google sign-in isn't switched on in Firebase yet."
      : e.code === 'auth/unauthorized-domain' ? `Firebase doesn't have ${location.hostname} on its approved list yet.`
      : e.code === 'auth/popup-blocked' ? 'Your browser blocked the sign-in window. Allow pop-ups for this page and try again.' : "Sign-in didn't work. Try again in a minute.";
    emit();
  }
}
export async function leave() {
  // Finish saving first, then clear this device's copy
  try { await Promise.race([waitForPendingWrites(db), new Promise((_, no) => setTimeout(no, 6000))]); }
  catch { status.message = "Some changes haven't synced yet. Sign out once you're back online."; emit(); return; }
  stops.forEach(f => f());
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch (e) { console.error(e); }
  location.reload();
}

// ---- READING AND WRITING ----
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const get = id => items[id];
export const all = kind => Object.values(items).filter(x => x.kind === kind);
export function put(item) {
  items = { ...items, [item.id]: item };
  if (synced()) pushItem(item.id, item).then(() => { if (status.message) { status.message = ''; emit(); } }, failed); else writeLocal();
  emit();
}
export function drop(id) {
  const { [id]: _, ...rest } = items;
  items = rest;
  if (synced()) pushItem(id, deleteField()).catch(failed); else writeLocal();
  emit();
}
export const allPhotos = () => Object.values(photos).sort((a, b) => b.at - a.at);
export async function putPhoto(p) {
  const { local, ...clean } = p;
  if (synced()) await setDoc(photoDoc(p.id), clean); else await photoDb('readwrite', s => s.put(clean));
  photos = { ...photos, [p.id]: synced() ? clean : { ...clean, local: true } };
  emit();
}
export async function dropPhoto(id) {
  if (synced()) await deleteDoc(photoDoc(id)); else await photoDb('readwrite', s => s.delete(id));
  const { [id]: _, ...rest } = photos;
  photos = rest;
  emit();
}
