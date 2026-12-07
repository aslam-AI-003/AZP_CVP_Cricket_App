import { initializeApp } from "firebase/app"
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth"
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore"

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

let db = null
let auth = null
if (isFirebaseConfigured) {
  const app = initializeApp(firebaseConfig)
  db = getFirestore(app)
  auth = getAuth(app)
}

export { db }

// ---------- Organizer auth ----------

export function signUpOrganizer(email, password) {
  return createUserWithEmailAndPassword(auth, email, password)
}

export function signInOrganizer(email, password) {
  return signInWithEmailAndPassword(auth, email, password)
}

export function signOutOrganizer() {
  return signOut(auth)
}

export function onOrganizerAuthChanged(callback) {
  if (!auth) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(auth, callback)
}

// ---------- Generic realtime helpers ----------

export function subscribeDoc(path, id, callback) {
  if (!db) return () => {}
  return onSnapshot(doc(db, path, id), (snap) => callback(snap.exists() ? { id: snap.id, ...snap.data() } : null))
}

export function subscribeWhere(path, field, value, callback, orderField) {
  if (!db) return () => {}
  const clauses = [where(field, "==", value)]
  const q = orderField ? query(collection(db, path), ...clauses, orderBy(orderField)) : query(collection(db, path), ...clauses)
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
}

export async function getWhere(path, field, value) {
  if (!db) return []
  const q = query(collection(db, path), where(field, "==", value))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export async function getOne(path, id) {
  if (!db) return null
  const snap = await getDoc(doc(db, path, id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

// ---------- Tournaments ----------

export async function createTournament(ownerUid, data) {
  const ref = await addDoc(collection(db, "tournaments"), {
    ...data,
    ownerUid,
    createdAt: serverTimestamp(),
  })
  return ref.id
}

export function updateTournament(id, data) {
  return updateDoc(doc(db, "tournaments", id), data)
}

export async function getTournamentBySlug(slug) {
  const results = await getWhere("tournaments", "slug", slug)
  return results[0] || null
}

export function subscribeOrganizerTournaments(ownerUid, callback) {
  return subscribeWhere("tournaments", "ownerUid", ownerUid, callback)
}

// ---------- Teams ----------

export function addTeam(tournamentId, data) {
  return addDoc(collection(db, "teams"), { ...data, tournamentId, createdAt: serverTimestamp() })
}

export function updateTeam(id, data) {
  return updateDoc(doc(db, "teams", id), data)
}

export function deleteTeam(id) {
  return deleteDoc(doc(db, "teams", id))
}

// ---------- Players ----------

export function addPlayer(tournamentId, teamId, data) {
  return addDoc(collection(db, "players"), { ...data, tournamentId, teamId, createdAt: serverTimestamp() })
}

export function updatePlayer(id, data) {
  return updateDoc(doc(db, "players", id), data)
}

export function deletePlayer(id) {
  return deleteDoc(doc(db, "players", id))
}

// ---------- Matches ----------

export function addMatch(tournamentId, data) {
  return addDoc(collection(db, "matches"), {
    ...data,
    tournamentId,
    status: "upcoming",
    result: null,
    playerOfMatchId: null,
    createdAt: serverTimestamp(),
  })
}

export function updateMatch(id, data) {
  return updateDoc(doc(db, "matches", id), data)
}

// ---------- Innings (subcollection of matches) ----------

export function inningsCollection(matchId) {
  return collection(db, "matches", matchId, "innings")
}

export async function createInnings(matchId, data) {
  const ref = await addDoc(inningsCollection(matchId), { ...data, timeline: [], isComplete: false })
  return ref.id
}

export function updateInnings(matchId, inningsId, data) {
  return updateDoc(doc(db, "matches", matchId, "innings", inningsId), data)
}

export function subscribeInnings(matchId, callback) {
  if (!db) return () => {}
  const q = query(inningsCollection(matchId), orderBy("inningsNo"))
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
}

export async function getInnings(matchId) {
  return (await getDocs(query(inningsCollection(matchId), orderBy("inningsNo")))).docs.map((d) => ({
    id: d.id,
    ...d.data(),
  }))
}
