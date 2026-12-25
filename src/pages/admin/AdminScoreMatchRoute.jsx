import { useParams } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { useDoc } from "../../hooks/useFirestore"
import AdminScoreMatch from "./AdminScoreMatch"

export default function AdminScoreMatchRoute() {
  const { tournamentId } = useParams()
  const user = useAuth()
  const tournament = useDoc("tournaments", tournamentId)

  if (user === undefined || tournament === undefined) return null
  if (!user || !tournament || tournament.ownerUid !== user.uid) {
    return <p className="max-w-3xl mx-auto px-4 py-6 text-ink/50">You don't have access to this tournament.</p>
  }

  return <MatchOwnershipCheck tournamentId={tournamentId} />
}

function MatchOwnershipCheck({ tournamentId }) {
  const { matchId } = useParams()
  const match = useDoc("matches", matchId)

  if (match === undefined) return null
  if (!match || match.tournamentId !== tournamentId) {
    return <p className="max-w-3xl mx-auto px-4 py-6 text-ink/50">Match not found in this tournament.</p>
  }

  return <AdminScoreMatch />
}
