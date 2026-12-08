import { useState } from "react"
import { useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import MatchCard from "../../components/MatchCard"

export default function MatchesList() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id, "date")
  const [tab, setTab] = useState("upcoming")

  if (!teams || !matches) return null
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))

  const shown =
    tab === "upcoming"
      ? matches.filter((m) => m.status === "upcoming" || m.status === "live")
      : [...matches.filter((m) => m.status === "completed")].reverse()

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-heading font-bold text-xl text-text mb-4">Matches</h1>
      <div className="flex gap-2 mb-4">
        {[
          ["upcoming", "Upcoming"],
          ["results", "Results"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${
              tab === key ? "bg-maroon text-white border-maroon" : "border-white/10 text-text-dim"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-text-dim text-sm">Nothing here yet.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {shown.map((m) => (
            <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
          ))}
        </div>
      )}
    </div>
  )
}
