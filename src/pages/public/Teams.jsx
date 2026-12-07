import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"

export default function Teams() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)

  if (!teams) return null

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-heading font-bold text-xl text-ink mb-4">Teams</h1>
      <div className="grid sm:grid-cols-2 gap-3">
        {teams.map((team) => (
          <Link
            key={team.id}
            to={`${base}/teams/${team.id}`}
            className="bg-white rounded-2xl border border-maroon/10 p-4 flex items-center justify-between hover:border-maroon/30 transition-colors"
          >
            <div>
              <p className="font-semibold text-ink">{team.name}</p>
              {team.shortCode && <p className="text-xs text-ink/50">{team.shortCode}</p>}
            </div>
            <span className="text-maroon text-sm">View squad →</span>
          </Link>
        ))}
      </div>
      <div className="mt-6">
        <Link to={`${base}/rules`} className="text-maroon text-sm font-semibold hover:underline">
          Prizes & Rules →
        </Link>
      </div>
    </div>
  )
}
