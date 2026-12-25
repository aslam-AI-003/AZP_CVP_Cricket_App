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
  writeBatch,
} from "firebase/firestore"

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const SQUAD_IMPORT_TOURNAMENT_ID = "01lswrkitxGdMMeqq6J0"
const SQUAD_IMPORT_PLAYER_ROLES = ["batsman", "bowler", "allrounder"]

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

export async function importTournamentSquad(tournamentId, teams) {
  if (!db) throw new Error("Firebase is not configured.")
  if (tournamentId !== SQUAD_IMPORT_TOURNAMENT_ID) {
    throw new Error("Squad import is restricted to the approved destination tournament.")
  }
  if (!Array.isArray(teams) || teams.length !== 16) {
    throw new Error("The import must contain exactly 16 teams.")
  }

  const teamNames = new Set()
  let sourcePlayerCount = 0
  for (const team of teams) {
    if (
      typeof team.name !== "string" ||
      !team.name.trim() ||
      team.name !== team.name.trim() ||
      teamNames.has(team.name) ||
      !Array.isArray(team.players)
    ) {
      throw new Error("The import contains an invalid or duplicate team name.")
    }
    teamNames.add(team.name)
    for (const player of team.players) {
      if (
        typeof player.playerName !== "string" ||
        !player.playerName.trim() ||
        player.playerName !== player.playerName.trim() ||
        !SQUAD_IMPORT_PLAYER_ROLES.includes(player.role)
      ) {
        throw new Error(`Team "${team.name}" contains an invalid player name or role.`)
      }
      sourcePlayerCount += 1
    }
  }
  if (sourcePlayerCount !== 110) {
    throw new Error("The import must contain exactly 110 players.")
  }

  const teamQuery = query(collection(db, "teams"), where("tournamentId", "==", tournamentId))
  const playerQuery = query(collection(db, "players"), where("tournamentId", "==", tournamentId))
  const [existingTeams, existingPlayers] = await Promise.all([
    getDocs(teamQuery),
    getDocs(playerQuery),
  ])
  if (!existingTeams.empty || !existingPlayers.empty) {
    throw new Error(
      `Import stopped: destination already contains ${existingTeams.size} team(s) and ${existingPlayers.size} player(s). No import writes were made.`,
    )
  }

  const batch = writeBatch(db)
  const teamRefs = new Map()
  const expectedPlayersByTeamId = new Map()
  for (const team of teams) {
    const teamRef = doc(collection(db, "teams"))
    teamRefs.set(team.name, teamRef)
    expectedPlayersByTeamId.set(teamRef.id, team.players)
    batch.set(teamRef, {
      name: team.name,
      tournamentId,
      createdAt: serverTimestamp(),
    })

    for (const player of team.players) {
      const playerRef = doc(collection(db, "players"))
      batch.set(playerRef, {
        name: player.playerName,
        role: player.role,
        tournamentId,
        teamId: teamRef.id,
        createdAt: serverTimestamp(),
      })
    }
  }

  try {
    await batch.commit()
  } catch (writeFailure) {
    throw new Error(`The atomic import batch failed: ${writeFailure.message}`)
  }

  let verifiedTeams
  let verifiedPlayers
  try {
    ;[verifiedTeams, verifiedPlayers] = await Promise.all([
      getDocs(teamQuery),
      getDocs(playerQuery),
    ])
  } catch (verificationFailure) {
    throw new Error(
      `The write batch committed, but post-import verification failed: ${verificationFailure.message}. Do not retry; check the destination records first.`,
    )
  }

  const teamsById = new Map(verifiedTeams.docs.map((team) => [team.id, team.data()]))
  const playersByTeamId = new Map([...expectedPlayersByTeamId.keys()].map((id) => [id, []]))
  for (const playerDoc of verifiedPlayers.docs) {
    const player = playerDoc.data()
    if (playersByTeamId.has(player.teamId)) playersByTeamId.get(player.teamId).push(player)
  }

  const verificationErrors = []
  if (verifiedTeams.size !== 16 || verifiedPlayers.size !== 110) {
    verificationErrors.push(`found ${verifiedTeams.size} teams and ${verifiedPlayers.size} players`)
  }
  for (const [teamName, teamRef] of teamRefs) {
    const verifiedTeam = teamsById.get(teamRef.id)
    const expectedPlayers = expectedPlayersByTeamId.get(teamRef.id)
    const actualPlayers = playersByTeamId.get(teamRef.id)
    if (!verifiedTeam || verifiedTeam.name !== teamName || verifiedTeam.tournamentId !== tournamentId) {
      verificationErrors.push(`team "${teamName}" did not verify`)
      continue
    }
    const expectedRows = expectedPlayers
      .map((player) => `${player.playerName}\u0000${player.role}`)
      .sort()
    const actualRows = actualPlayers
      .map((player) => `${player.name}\u0000${player.role}`)
      .sort()
    if (
      actualPlayers.length !== expectedPlayers.length ||
      actualPlayers.some((player) => player.tournamentId !== tournamentId) ||
      JSON.stringify(actualRows) !== JSON.stringify(expectedRows)
    ) {
      verificationErrors.push(`players for "${teamName}" did not verify`)
    }
  }
  if (verificationErrors.length > 0) {
    throw new Error(
      `The write batch committed, but post-import verification failed (${verificationErrors.join("; ")}). Do not retry; check the destination records first.`,
    )
  }

  return {
    teamCount: verifiedTeams.size,
    playerCount: verifiedPlayers.size,
    teamCounts: [...teamRefs].map(([name, teamRef]) => ({
      name,
      playerCount: playersByTeamId.get(teamRef.id).length,
    })),
  }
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
