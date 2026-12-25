import { useState } from "react"
import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import {
  addMatch,
  getWhere,
  isFirebaseConfigured,
} from "../../firebase"
import { getInningsForDiagnostic } from "../../firebaseDiagnostics"

const SAMPLE_MATCH_TOURNAMENT_ID = "yOeCOqHZTKT5qMSEK0I1"
const SAMPLE_MATCH_TARGETS = [
  { teamAName: "Team illegal 1", teamBName: "Team illegal 2" },
  { teamAName: "Abi elevens", teamBName: "Multi Warriors" },
]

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
  const [diagnosticResults, setDiagnosticResults] = useState(null)
  const [diagnosticError, setDiagnosticError] = useState("")
  const [diagnosticLoading, setDiagnosticLoading] = useState(false)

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

  async function handleInspectSampleMatches() {
    setDiagnosticError("")
    setDiagnosticResults(null)
    if (tournament.id !== SAMPLE_MATCH_TOURNAMENT_ID) {
      setDiagnosticError("Diagnostic is restricted to the configured sample tournament.")
      return
    }
    if (!isFirebaseConfigured) {
      setDiagnosticError("Firebase is not configured in this app build.")
      return
    }

    setDiagnosticLoading(true)
    try {
      const [targetMatches, targetTeams] = await Promise.all([
        getWhere("matches", "tournamentId", SAMPLE_MATCH_TOURNAMENT_ID),
        getWhere("teams", "tournamentId", SAMPLE_MATCH_TOURNAMENT_ID),
      ])
      const teamsById = Object.fromEntries(targetTeams.map((team) => [team.id, team]))
      const results = await Promise.all(
        SAMPLE_MATCH_TARGETS.map(async (target) => {
          const matchesForTarget = targetMatches.filter(
            (match) =>
              match.tournamentId === SAMPLE_MATCH_TOURNAMENT_ID &&
              teamsById[match.teamAId]?.name === target.teamAName &&
              teamsById[match.teamBId]?.name === target.teamBName,
          )
          const documents = await Promise.all(
            matchesForTarget.map(async (match) => {
              const innings = await getInningsForDiagnostic(match.id)
              return {
                id: match.id,
                tournamentId: match.tournamentId,
                teamAId: match.teamAId,
                teamBId: match.teamBId,
                teamAName: teamsById[match.teamAId]?.name || "Unknown team",
                teamBName: teamsById[match.teamBId]?.name || "Unknown team",
                inningsDocumentIds: innings.map((entry) => entry.id),
              }
            }),
          )
          return { target, documents }
        }),
      )
      setDiagnosticResults(results)
    } catch (diagnosticFailure) {
      setDiagnosticError(`Read-only lookup failed: ${diagnosticFailure.message}`)
    } finally {
      setDiagnosticLoading(false)
    }
  }

  if (teams === undefined || matches === undefined) return null

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const sorted = [...matches].sort((a, b) => (a.date || "").localeCompare(b.date || ""))

  return (
    <div className="space-y-4">
      {tournament.id === SAMPLE_MATCH_TOURNAMENT_ID && (
        <section className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
          <h2 className="font-semibold text-ink">Sample match diagnostic</h2>
          <p className="text-xs text-ink/60">
            Read-only lookup for this tournament only. It does not create, update, or delete data.
          </p>
          <button
            type="button"
            disabled={diagnosticLoading}
            onClick={handleInspectSampleMatches}
            className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
          >
            {diagnosticLoading ? "Checking Firestore..." : "Inspect sample matches"}
          </button>
          {diagnosticError && <p role="alert" className="text-maroon text-sm">{diagnosticError}</p>}
          {diagnosticResults && (
            <div className="space-y-3" aria-live="polite">
              {diagnosticResults.map(({ target, documents }) => (
                <div key={target.teamAName} className="border-t border-maroon/10 pt-3">
                  <h3 className="font-semibold text-sm text-ink">
                    {target.teamAName} vs {target.teamBName}
                  </h3>
                  {documents.length === 0 ? (
                    <p className="text-xs text-ink/60">No exact matching documents found.</p>
                  ) : (
                    documents.map((document) => (
                      <div key={document.id} className="mt-2 text-xs text-ink/70 break-all">
                        <p>Match document ID: {document.id}</p>
                        <p>Tournament ID: {document.tournamentId}</p>
                        <p>Team A: {document.teamAName} (teamAId: {document.teamAId})</p>
                        <p>Team B: {document.teamBName} (teamBId: {document.teamBId})</p>
                        <p>
                          Innings documents:{" "}
                          {document.inningsDocumentIds.length > 0
                            ? document.inningsDocumentIds.join(", ")
                            : "none"}
                        </p>
                        {document.inningsDocumentIds.length > 0 && (
                          <p role="alert" className="text-maroon">
                            Deletion remains blocked while innings exist. This diagnostic will not delete match or innings data.
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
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
