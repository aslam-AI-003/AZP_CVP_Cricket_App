import { useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import MatchCard from "../../components/MatchCard"

function roundPriority(round = "") {
  const r = round.toLowerCase()
  if (r.includes("3rd") || r.includes("third")) return 2.5
  if (r.includes("final") && !r.includes("semi") && !r.includes("quarter")) return 3
  if (r.includes("semi")) return 2
  if (r.includes("quarter")) return 1
  return 0
}

export default function Knockouts() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)

  if (!teams || !matches) return null

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const knockouts = matches
    .filter((m) => m.stage === "knockout")
    .sort((a, b) => roundPriority(a.round) - roundPriority(b.round) || (a.date || "").localeCompare(b.date || ""))

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="font-heading font-bold text-xl text-text mb-4">Knockouts</h1>
      {knockouts.length === 0 ? (
        <p className="text-text-dim text-sm">No knockout matches scheduled yet.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {knockouts.map((m) => (
            <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
          ))}
        </div>
      )}
    </div>
  )
}
