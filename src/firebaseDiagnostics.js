import { collection, getDocs } from "firebase/firestore"
import { db } from "./firebase"

export async function getInningsForDiagnostic(matchId) {
  if (!db) throw new Error("Firebase is not configured.")

  const snap = await getDocs(collection(db, "matches", matchId, "innings"))
  return snap.docs.map((document) => ({ id: document.id, ...document.data() }))
}
