import { useState } from "react"
import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import { addMatch } from "../../firebase"

export default function AdminMatches() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)

  const [teamAId, setTeamAId] = useState("")
  const [teamBId, setTeamBId] = useState("")
  const [overs, setOvers] = useState(20)
  const [date, setDate] = useState("")
  const [venue, setVenue] = useState("")
  const [stage, setStage] = useState("group")
  const [round, setRound] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  async function handleAdd(e) {
    e.preventDefault()
    setError("")
    if (!teamAId || !teamBId) return setError("Pick both teams.")
    if (teamAId === teamBId) return setError("Teams must be different.")

    setSubmitting(true)
    try {
      await addMatch(tournament.id, {
        teamAId,
        teamBId,
        oversLimit: Number(overs) || 20,
        date,
        venue: venue.trim(),
        stage,
        round: stage === "knockout" ? round.trim() : "",
      })
      setTeamAId("")
      setTeamBId("")
      setDate("")
      setVenue("")
      setRound("")
    } finally {
      setSubmitting(false)
    }
  }

  if (teams === undefined || matches === undefined) return null

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const sorted = [...matches].sort((a, b) => (a.date || "").localeCompare(b.date || ""))

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={teamAId}
            onChange={(e) => setTeamAId(e.target.value)}
            className="flex-1 min-w-[130px] border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">Team A</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <span className="self-center text-ink/40 text-sm font-semibold">vs</span>
          <select
            value={teamBId}
            onChange={(e) => setTeamBId(e.target.value)}
            className="flex-1 min-w-[130px] border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">Team B</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            max={50}
            value={overs}
            onChange={(e) => setOvers(e.target.value)}
            placeholder="Overs"
            className="w-24 border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          />
          <input
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Venue"
            className="flex-1 min-w-[140px] border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          >
            <option value="group">Group stage</option>
            <option value="knockout">Knockout</option>
          </select>
          {stage === "knockout" && (
            <input
              value={round}
              onChange={(e) => setRound(e.target.value)}
              placeholder="Round (e.g. Semi Final 1, Final)"
              className="flex-1 min-w-[160px] border border-maroon/20 rounded-lg px-3 py-2 text-sm"
            />
          )}
        </div>
        {error && <p className="text-maroon text-sm">{error}</p>}
        <button
          disabled={submitting || teams.length < 2}
          className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
        >
          {submitting ? "Scheduling..." : "Schedule Match"}
        </button>
        {teams.length < 2 && <p className="text-ink/40 text-xs">Add at least 2 teams first.</p>}
      </form>

      {sorted.length === 0 ? (
        <p className="text-ink/50 text-sm">No matches scheduled yet.</p>
      ) : (
        <div className="space-y-2">
          {sorted.map((m) => (
            <Link
              key={m.id}
              to={`/admin/t/${tournament.id}/score/${m.id}`}
              className="block bg-white rounded-xl border border-maroon/10 p-4 hover:border-maroon/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-ink">
                  {teamsById[m.teamAId]?.name || "TBD"} vs {teamsById[m.teamBId]?.name || "TBD"}
                </p>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    m.status === "live"
                      ? "bg-green-100 text-green-700"
                      : m.status === "completed"
                        ? "bg-ink/10 text-ink/60"
                        : "bg-gold/20 text-maroon"
                  }`}
                >
                  {m.status}
                </span>
              </div>
              <p className="text-xs text-ink/50 mt-1">
                {m.date || "Date TBD"} · {m.oversLimit} overs{m.venue ? ` · ${m.venue}` : ""}
                {m.stage === "knockout" ? ` · 🏆 ${m.round || "Knockout"}` : ""}
              </p>
              {m.result?.desc && <p className="text-xs text-maroon mt-1">{m.result.desc}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
