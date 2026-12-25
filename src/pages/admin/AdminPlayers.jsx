import { useEffect, useState } from "react"
import { useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import { addPlayer, deletePlayer, getWhere, isFirebaseConfigured } from "../../firebase"
import { compressImageToDataUrl } from "../../lib/image"
import PlayerAvatar from "../../components/PlayerAvatar"

const SQUAD_EXPORT_TOURNAMENT_ID = "yOeCOqHZTKT5qMSEK0I1"

const ROLES = [
  ["batsman", "Batsman"],
  ["bowler", "Bowler"],
  ["allrounder", "All-rounder"],
  ["keeper", "Wicketkeeper"],
]

export default function AdminPlayers() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const players = useWhere("players", "tournamentId", tournament.id)

  const [teamId, setTeamId] = useState("")
  const [name, setName] = useState("")
  const [role, setRole] = useState("batsman")
  const [photoFile, setPhotoFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState("")
  const [exportSummary, setExportSummary] = useState(null)
  const [downloadUrl, setDownloadUrl] = useState("")

  const effectiveTeamId = teamId || teams?.[0]?.id || ""

  useEffect(() => {
    if (!downloadUrl) return undefined
    return () => URL.revokeObjectURL(downloadUrl)
  }, [downloadUrl])

  async function handleAdd(e) {
    e.preventDefault()
    setError("")
    if (!effectiveTeamId) return setError("Add a team first.")
    if (!name.trim()) return setError("Enter the player's name.")

    setSubmitting(true)
    try {
      const photo = photoFile ? await compressImageToDataUrl(photoFile) : null
      await addPlayer(tournament.id, effectiveTeamId, { name: name.trim(), role, photo })
      setName("")
      setPhotoFile(null)
      e.target.reset()
    } catch {
      setError("Couldn't add player. Try a smaller photo.")
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSquadExport() {
    setExportError("")
    setExportSummary(null)
    setDownloadUrl("")

    if (tournament.id !== SQUAD_EXPORT_TOURNAMENT_ID) {
      setExportError("Export is restricted to the configured tournament.")
      return
    }
    if (!isFirebaseConfigured) {
      setExportError("Firebase is not configured in this app build.")
      return
    }

    setExporting(true)
    try {
      const [exportTeams, tournamentPlayers] = await Promise.all([
        getWhere("teams", "tournamentId", SQUAD_EXPORT_TOURNAMENT_ID),
        getWhere("players", "tournamentId", SQUAD_EXPORT_TOURNAMENT_ID),
      ])
      const teamById = Object.fromEntries(exportTeams.map((team) => [team.id, team]))
      const teamPlayers = tournamentPlayers.filter((player) => teamById[player.teamId])
      const uniquePlayerIds = new Set(teamPlayers.map((player) => player.id))
      if (uniquePlayerIds.size !== teamPlayers.length) {
        throw new Error("Duplicate player documents were returned; export stopped to avoid duplicate rows.")
      }

      const playersByTeamId = new Map(exportTeams.map((team) => [team.id, []]))
      for (const player of teamPlayers) {
        playersByTeamId.get(player.teamId).push(player)
      }

      const rows = [["Team Name", "Player Name", "Player ID", "Role"]]
      for (const team of exportTeams) {
        const squad = playersByTeamId.get(team.id)
        if (squad.length === 0) {
          rows.push([team.name, "", "", ""])
          continue
        }
        for (const player of squad) {
          rows.push([team.name, player.name, player.id, player.role || ""])
        }
      }

      const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`
      const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n")
      const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
      setDownloadUrl(URL.createObjectURL(blob))
      setExportSummary({
        teamCount: exportTeams.length,
        playerCount: teamPlayers.length,
        unassignedPlayerCount: tournamentPlayers.length - teamPlayers.length,
      })
    } catch (exportFailure) {
      setExportError(`Could not export the squad: ${exportFailure.message}`)
    } finally {
      setExporting(false)
    }
  }

  if (teams === undefined || players === undefined) return null

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const squadSize = tournament.squadSize || 6
  const extraPlayerRule = tournament.extraPlayerRule || "impact"
  const extraIds = new Set()
  for (const team of teams) {
    const teamPlayers = players
      .filter((p) => p.teamId === team.id)
      .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
    for (const p of teamPlayers.slice(squadSize)) extraIds.add(p.id)
  }

  return (
    <div className="space-y-4">
      {tournament.id === SQUAD_EXPORT_TOURNAMENT_ID && (
        <section className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
          <h2 className="font-semibold text-ink">Tournament squad CSV export</h2>
          <p className="text-xs text-ink/60">
            Read-only export of this tournament&apos;s teams and assigned players. No match or tournament settings are included.
          </p>
          <button
            type="button"
            disabled={exporting}
            onClick={handleSquadExport}
            className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
          >
            {exporting ? "Preparing CSV..." : "Prepare squad CSV"}
          </button>
          {exportError && <p role="alert" className="text-maroon text-sm">{exportError}</p>}
          {exportSummary && (
            <div role="status" className="space-y-2 text-sm text-ink">
              <p>
                Export contains {exportSummary.teamCount} teams and {exportSummary.playerCount} players
                {" "}(expected 16 teams and 110 players).
              </p>
              {(exportSummary.teamCount !== 16 || exportSummary.playerCount !== 110) && (
                <p className="text-maroon">
                  Counts differ from expected; the CSV contains only records actually found.
                </p>
              )}
              {exportSummary.unassignedPlayerCount > 0 && (
                <p className="text-maroon">
                  {exportSummary.unassignedPlayerCount} tournament player record(s) reference a team not found in this tournament and were excluded.
                </p>
              )}
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download={`azp-cvp-squad-${SQUAD_EXPORT_TOURNAMENT_ID}.csv`}
                  className="inline-block bg-gold/20 text-maroon font-semibold px-4 py-2 rounded-lg text-sm hover:bg-gold/30"
                >
                  Download CSV
                </a>
              )}
            </div>
          )}
        </section>
      )}
      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={effectiveTeamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="border border-maroon/20 rounded-lg px-3 py-2 text-sm flex-1 min-w-[140px]"
          >
            {teams.length === 0 && <option value="">Add a team first</option>}
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Player name"
            className="flex-1 min-w-[140px] border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="border border-maroon/20 rounded-lg px-3 py-2 text-sm"
          >
            {ROLES.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-ink/60">Photo:</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
            className="text-sm flex-1"
          />
        </div>
        {error && <p className="text-maroon text-sm">{error}</p>}
        <button
          disabled={submitting || teams.length === 0}
          className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
        >
          {submitting ? "Adding..." : "Add Player"}
        </button>
      </form>

      {players.length === 0 ? (
        <p className="text-ink/50 text-sm">No players yet.</p>
      ) : (
        <div className="space-y-2">
          {players.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-maroon/10 p-3 flex items-center gap-3">
              <PlayerAvatar photo={p.photo} name={p.name} size={44} />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-ink truncate flex items-center gap-2">
                  {p.name}
                  {extraIds.has(p.id) && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-gold/20 text-maroon shrink-0">
                      {extraPlayerRule === "substitute" ? "Substitute" : "Impact Player"}
                    </span>
                  )}
                </p>
                <p className="text-xs text-ink/50">
                  {teamsById[p.teamId]?.name} · {ROLES.find(([k]) => k === p.role)?.[1] || p.role}
                </p>
              </div>
              <button onClick={() => deletePlayer(p.id)} className="text-maroon text-sm font-medium hover:underline shrink-0">
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
