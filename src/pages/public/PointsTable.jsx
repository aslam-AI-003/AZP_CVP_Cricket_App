import { useOutletContext } from "react-router-dom"
import { usePointsTable, useWhere } from "../../hooks/useFirestore"

function StandingsTable({ rows }) {
  return (
    <div className="bg-surface rounded-2xl border border-white/5 overflow-hidden overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-maroon text-cream text-xs">
            <th className="text-left px-3 py-2 font-semibold">Team</th>
            <th className="px-2 py-2 font-semibold">P</th>
            <th className="px-2 py-2 font-semibold">W</th>
            <th className="px-2 py-2 font-semibold">L</th>
            <th className="px-2 py-2 font-semibold">T</th>
            <th className="px-2 py-2 font-semibold">Pts</th>
            <th className="px-2 py-2 font-semibold">NRR</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team.id} className={`text-text ${i % 2 ? "bg-white/[0.03]" : ""}`}>
              <td className="px-3 py-2 font-medium truncate max-w-[9rem]">{r.team.name}</td>
              <td className="px-2 py-2 text-center">{r.played}</td>
              <td className="px-2 py-2 text-center">{r.won}</td>
              <td className="px-2 py-2 text-center">{r.lost}</td>
              <td className="px-2 py-2 text-center">{r.tied}</td>
              <td className="px-2 py-2 text-center font-bold text-gold">{r.points}</td>
              <td className="px-2 py-2 text-center text-text-dim">
                {r.nrr > 0 ? "+" : ""}
                {r.nrr.toFixed(3)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PointsTable() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)
  const players = useWhere("players", "tournamentId", tournament.id)
  const groups = usePointsTable(teams, matches, players, tournament)

  if (!teams || !matches || !players || !groups) return null

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading font-bold text-xl text-text mb-4">Points Table</h1>
      {groups.map((group) => (
        <section key={group.name || "all"}>
          {group.name && <h2 className="font-heading font-semibold text-text mb-2">Pool {group.name}</h2>}
          <StandingsTable rows={group.rows} />
        </section>
      ))}
    </div>
  )
}
