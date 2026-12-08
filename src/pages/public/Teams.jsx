import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import TeamBadge from "../../components/TeamBadge"

export default function Teams() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)

  if (!teams) return null

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-heading font-bold text-xl text-text mb-4">Teams</h1>
      <div className="grid sm:grid-cols-2 gap-3">
        {teams.map((team) => (
          <Link
            key={team.id}
            to={`${base}/teams/${team.id}`}
            className="bg-surface rounded-2xl border border-white/5 p-4 flex items-center gap-3 hover:border-maroon/40 transition-colors"
          >
            <TeamBadge team={team} size={40} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-text truncate">{team.name}</p>
              {team.pool && <p className="text-xs text-text-dim">Pool {team.pool}</p>}
            </div>
            <span className="text-gold text-sm shrink-0">View squad →</span>
          </Link>
        ))}
      </div>
      <div className="mt-6">
        <Link to={`${base}/rules`} className="text-gold text-sm font-semibold hover:underline">
          Prizes & Rules →
        </Link>
      </div>
    </div>
  )
}
