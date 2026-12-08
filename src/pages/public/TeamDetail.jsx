import { Link, useOutletContext, useParams } from "react-router-dom"
import { useWhere, useDoc } from "../../hooks/useFirestore"
import PlayerAvatar from "../../components/PlayerAvatar"

const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  allrounder: "All-rounder",
  keeper: "Wicketkeeper",
}

export default function TeamDetail() {
  const { teamId } = useParams()
  const { base } = useOutletContext()
  const team = useDoc("teams", teamId)
  const players = useWhere("players", "teamId", teamId)

  if (team === undefined || players === undefined) return null
  if (!team) return <p className="max-w-5xl mx-auto px-4 py-6 text-ink/50">Team not found.</p>

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-heading font-bold text-xl text-ink mb-1">{team.name}</h1>
      {team.shortCode && <p className="text-ink/50 text-sm mb-4">{team.shortCode}</p>}

      {players.length === 0 ? (
        <p className="text-ink/50 text-sm">No players added yet.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {players.map((p) => (
            <Link
              key={p.id}
              to={`${base}/players/${p.id}`}
              className="bg-white rounded-2xl border border-maroon/10 p-3 flex items-center gap-3 hover:border-maroon/30"
            >
              <PlayerAvatar photo={p.photo} name={p.name} size={52} />
              <div>
                <p className="font-semibold text-ink">{p.name}</p>
                <p className="text-xs text-ink/50">{ROLE_LABEL[p.role] || p.role}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
