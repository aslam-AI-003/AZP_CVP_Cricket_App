import { Link, useOutletContext, useParams } from "react-router-dom"
import { useWhere, useDoc } from "../../hooks/useFirestore"
import PlayerAvatar from "../../components/PlayerAvatar"
import TeamBadge from "../../components/TeamBadge"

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
  if (!team) return <p className="max-w-5xl mx-auto px-4 py-6 text-text-dim">Team not found.</p>

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-4">
        <TeamBadge team={team} size={48} />
        <div>
          <h1 className="font-heading font-bold text-xl text-text">{team.name}</h1>
          <p className="text-text-dim text-sm">
            {team.shortCode}
            {team.pool ? `${team.shortCode ? " · " : ""}Pool ${team.pool}` : ""}
          </p>
        </div>
      </div>

      {players.length === 0 ? (
        <p className="text-text-dim text-sm">No players added yet.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {players.map((p) => (
            <Link
              key={p.id}
              to={`${base}/players/${p.id}`}
              className="bg-surface rounded-2xl border border-white/5 p-3 flex items-center gap-3 hover:border-maroon/40"
            >
              <PlayerAvatar photo={p.photo} name={p.name} size={52} />
              <div>
                <p className="font-semibold text-text">{p.name}</p>
                <p className="text-xs text-text-dim">{ROLE_LABEL[p.role] || p.role}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
