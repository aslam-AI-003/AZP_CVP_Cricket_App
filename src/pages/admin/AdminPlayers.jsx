import { useEffect, useState } from "react"
import { useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import {
  addPlayer,
  deletePlayer,
  getWhere,
  importTournamentSquad,
  isFirebaseConfigured,
} from "../../firebase"
import { compressImageToDataUrl } from "../../lib/image"
import PlayerAvatar from "../../components/PlayerAvatar"

const SQUAD_EXPORT_TOURNAMENT_ID = "yOeCOqHZTKT5qMSEK0I1"
const SQUAD_IMPORT_TOURNAMENT_ID = "01lswrkitxGdMMeqq6J0"
const IMPORTABLE_PLAYER_ROLES = ["batsman", "bowler", "allrounder"]

const ROLES = [
  ["batsman", "Batsman"],
  ["bowler", "Bowler"],
  ["allrounder", "All-rounder"],
  ["keeper", "Wicketkeeper"],
]

function parseCsvRows(text) {
  const rows = []
  let row = []
  let field = ""
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += character
      }
      continue
    }

    if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === ",") {
      row.push(field)
      field = ""
    } else if (character === "\r" || character === "\n") {
      row.push(field)
      if (row.some((cell) => cell !== "")) rows.push(row)
      row = []
      field = ""
      if (character === "\r" && text[index + 1] === "\n") index += 1
    } else {
      field += character
    }
  }

  if (quoted) throw new Error("The CSV has an unclosed quoted field.")
  if (field !== "" || row.length > 0) {
    row.push(field)
    if (row.some((cell) => cell !== "")) rows.push(row)
  }
  return rows
}

function parseSquadCsv(text) {
  const [headerRow, ...dataRows] = parseCsvRows(text)
  if (!headerRow) throw new Error("The CSV is empty.")

  const headers = headerRow.map((header) => header.replace(/^\uFEFF/, "").trim().toLowerCase())
  const teamNameIndex = headers.indexOf("team name")
  const playerNameIndex = headers.indexOf("player name")
  const roleIndex = headers.indexOf("role")
  if (teamNameIndex < 0 || playerNameIndex < 0 || roleIndex < 0) {
    throw new Error("CSV must include Team Name, Player Name, and Role columns.")
  }

  const players = dataRows.map((cells, index) => {
    const teamName = cells[teamNameIndex] ?? ""
    const playerName = cells[playerNameIndex] ?? ""
    const role = cells[roleIndex] ?? ""
    if (!teamName.trim() || !playerName.trim()) {
      throw new Error(`CSV row ${index + 2} is missing a team name or player name.`)
    }
    if (!IMPORTABLE_PLAYER_ROLES.includes(role)) {
      throw new Error(`CSV row ${index + 2} has an unsupported role: "${role}".`)
    }
    return { teamName, playerName, role }
  })

  const teamsByName = new Map()
  for (const player of players) {
    if (!teamsByName.has(player.teamName)) {
      teamsByName.set(player.teamName, { name: player.teamName, players: [] })
    }
    teamsByName.get(player.teamName).players.push(player)
  }

  return { teams: [...teamsByName.values()], playerCount: players.length }
}

function normalizeVerificationName(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : ""
}

function buildSquadVerificationReport(teams, players) {
  const teamsById = new Map(teams.map((team) => [team.id, team]))
  const playersByTeamId = new Map(teams.map((team) => [team.id, []]))
  const unmatchedPlayers = []
  const duplicateTeamGroups = new Map()
  const duplicatePlayerGroups = new Map()

  for (const team of teams) {
    const key = normalizeVerificationName(team.name)
    if (!key) continue
    if (!duplicateTeamGroups.has(key)) duplicateTeamGroups.set(key, [])
    duplicateTeamGroups.get(key).push(team)
  }

  for (const player of players) {
    const team = teamsById.get(player.teamId)
    if (team) {
      playersByTeamId.get(team.id).push(player)
    } else {
      unmatchedPlayers.push(player)
    }

    const playerName = normalizeVerificationName(player.name)
    if (!playerName) continue
    const teamName = normalizeVerificationName(team?.name)
    const teamScope = teamName || `unmatched:${player.teamId || ""}`
    const key = `${teamScope}\u0000${playerName}`
    if (!duplicatePlayerGroups.has(key)) duplicatePlayerGroups.set(key, [])
    duplicatePlayerGroups.get(key).push({ ...player, teamName: team?.name || "" })
  }

  return {
    teamCount: teams.length,
    playerCount: players.length,
    teams: teams
      .map((team) => ({
        ...team,
        players: playersByTeamId.get(team.id).sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || "")),
        ),
      }))
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
    unmatchedPlayers,
    duplicateTeams: [...duplicateTeamGroups.values()].filter((group) => group.length > 1),
    duplicatePlayers: [...duplicatePlayerGroups.values()].filter((group) => group.length > 1),
  }
}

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
  const [importFile, setImportFile] = useState(null)
  const [importPreview, setImportPreview] = useState(null)
  const [importError, setImportError] = useState("")
  const [previewingImport, setPreviewingImport] = useState(false)
  const [importingSquad, setImportingSquad] = useState(false)
  const [importAttempted, setImportAttempted] = useState(false)
  const [importResult, setImportResult] = useState(null)
  const [verificationReport, setVerificationReport] = useState(null)
  const [verificationError, setVerificationError] = useState("")
  const [verifyingSquad, setVerifyingSquad] = useState(false)
  const [verificationDownloadUrl, setVerificationDownloadUrl] = useState("")

  const effectiveTeamId = teamId || teams?.[0]?.id || ""

  useEffect(() => {
    if (!downloadUrl) return undefined
    return () => URL.revokeObjectURL(downloadUrl)
  }, [downloadUrl])

  useEffect(() => {
    if (!verificationDownloadUrl) return undefined
    return () => URL.revokeObjectURL(verificationDownloadUrl)
  }, [verificationDownloadUrl])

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

  async function handlePreviewImport() {
    setImportError("")
    setImportPreview(null)
    setImportResult(null)
    setImportAttempted(false)
    if (tournament.id !== SQUAD_IMPORT_TOURNAMENT_ID) {
      setImportError("Preview is restricted to the configured destination tournament.")
      return
    }
    if (!importFile) {
      setImportError("Choose the CSV export of the Squad List worksheet.")
      return
    }
    if (!importFile.name.toLowerCase().endsWith(".csv")) {
      setImportError("Upload the CSV export of the Squad List worksheet; XLSX is not supported in this preview.")
      return
    }
    if (!isFirebaseConfigured) {
      setImportError("Firebase is not configured in this app build.")
      return
    }

    setPreviewingImport(true)
    try {
      const source = parseSquadCsv(await importFile.text())
      const [existingTeams, existingPlayers] = await Promise.all([
        getWhere("teams", "tournamentId", SQUAD_IMPORT_TOURNAMENT_ID),
        getWhere("players", "tournamentId", SQUAD_IMPORT_TOURNAMENT_ID),
      ])
      setImportPreview({
        ...source,
        existingTeamCount: existingTeams.length,
        existingPlayerCount: existingPlayers.length,
      })
    } catch (previewFailure) {
      setImportError(`Could not prepare the preview: ${previewFailure.message}`)
    } finally {
      setPreviewingImport(false)
    }
  }

  async function handleImportSquad() {
    setImportError("")
    setImportResult(null)
    if (
      tournament.id !== SQUAD_IMPORT_TOURNAMENT_ID ||
      !importPreview ||
      importPreview.teams.length !== 16 ||
      importPreview.playerCount !== 110 ||
      importPreview.existingTeamCount !== 0 ||
      importPreview.existingPlayerCount !== 0
    ) {
      setImportError("Import is blocked unless the verified 16-team, 110-player preview is complete and the destination is empty.")
      return
    }

    const confirmed = window.confirm(
      `Create 16 teams and 110 players in tournament ${SQUAD_IMPORT_TOURNAMENT_ID}? The destination will be rechecked immediately before writing.`,
    )
    if (!confirmed) return

    setImportingSquad(true)
    setImportAttempted(true)
    try {
      const result = await importTournamentSquad(SQUAD_IMPORT_TOURNAMENT_ID, importPreview.teams)
      setImportResult(result)
      setImportPreview((current) => ({
        ...current,
        existingTeamCount: result.teamCount,
        existingPlayerCount: result.playerCount,
      }))
    } catch (importFailure) {
      setImportError(importFailure.message)
    } finally {
      setImportingSquad(false)
    }
  }

  async function handleVerifySquad() {
    setVerificationError("")
    setVerificationReport(null)
    setVerificationDownloadUrl("")
    if (tournament.id !== SQUAD_IMPORT_TOURNAMENT_ID) {
      setVerificationError("Verification is restricted to the configured destination tournament.")
      return
    }
    if (!isFirebaseConfigured) {
      setVerificationError("Firebase is not configured in this app build.")
      return
    }

    setVerifyingSquad(true)
    try {
      const [verifiedTeams, verifiedPlayers] = await Promise.all([
        getWhere("teams", "tournamentId", SQUAD_IMPORT_TOURNAMENT_ID),
        getWhere("players", "tournamentId", SQUAD_IMPORT_TOURNAMENT_ID),
      ])
      setVerificationReport({
        ...buildSquadVerificationReport(verifiedTeams, verifiedPlayers),
        verifiedAt: new Date().toISOString(),
      })
    } catch (verificationFailure) {
      setVerificationError(`Could not read the destination records: ${verificationFailure.message}`)
    } finally {
      setVerifyingSquad(false)
    }
  }

  function handleDownloadVerification() {
    if (!verificationReport) return

    const duplicateTeamIds = new Set(
      verificationReport.duplicateTeams.flatMap((group) => group.map((team) => team.id)),
    )
    const duplicatePlayerIds = new Set(
      verificationReport.duplicatePlayers.flatMap((group) => group.map((player) => player.id)),
    )
    const rows = [[
      "Team Name",
      "Team ID",
      "Team Player Count",
      "Player Name",
      "Role",
      "Player ID",
      "Team Link Status",
      "Duplicate Team Name",
      "Duplicate Player Name Within Team",
    ]]

    for (const team of verificationReport.teams) {
      if (team.players.length === 0) {
        rows.push([
          team.name || "",
          team.id,
          0,
          "",
          "",
          "",
          "No linked players",
          duplicateTeamIds.has(team.id) ? "yes" : "no",
          "no",
        ])
        continue
      }
      for (const player of team.players) {
        rows.push([
          team.name || "",
          team.id,
          team.players.length,
          player.name || "",
          player.role || "",
          player.id,
          "linked",
          duplicateTeamIds.has(team.id) ? "yes" : "no",
          duplicatePlayerIds.has(player.id) ? "yes" : "no",
        ])
      }
    }

    for (const player of verificationReport.unmatchedPlayers) {
      rows.push([
        "",
        player.teamId || "",
        "",
        player.name || "",
        player.role || "",
        player.id,
        "unmatched teamId",
        "no",
        duplicatePlayerIds.has(player.id) ? "yes" : "no",
      ])
    }

    const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n")
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
    setVerificationDownloadUrl(URL.createObjectURL(blob))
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
      {tournament.id === SQUAD_IMPORT_TOURNAMENT_ID && (
        <>
        <section className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
          <h2 className="font-semibold text-ink">Read-only Firestore verification</h2>
          <p className="text-xs text-ink/60">
            Reads only this tournament&apos;s teams and players. Duplicate player names are checked within the same team name; names repeated across different teams are not treated as duplicates.
          </p>
          <button
            type="button"
            disabled={verifyingSquad}
            onClick={handleVerifySquad}
            className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
          >
            {verifyingSquad ? "Reading Firestore..." : "Run read-only verification"}
          </button>
          {verificationError && <p role="alert" className="text-maroon text-sm">{verificationError}</p>}
          {verificationReport && (
            <div className="space-y-3">
              <p role="status" className="text-sm text-ink">
                Read at {new Date(verificationReport.verifiedAt).toLocaleString()}: {verificationReport.teamCount} teams
                {" and "}{verificationReport.playerCount} players (expected 16 and 110).
              </p>
              <p className="text-sm text-ink">
                Unmatched players: {verificationReport.unmatchedPlayers.length}; duplicate team-name groups:{" "}
                {verificationReport.duplicateTeams.length}; duplicate player-name groups:{" "}
                {verificationReport.duplicatePlayers.length}.
              </p>
              <button
                type="button"
                onClick={handleDownloadVerification}
                className="bg-gold/20 text-maroon font-semibold px-4 py-2 rounded-lg text-sm hover:bg-gold/30"
              >
                Prepare verification CSV
              </button>
              {verificationDownloadUrl && (
                <a
                  href={verificationDownloadUrl}
                  download={`azp-cvp-verification-${SQUAD_IMPORT_TOURNAMENT_ID}.csv`}
                  className="ml-2 inline-block bg-gold/20 text-maroon font-semibold px-4 py-2 rounded-lg text-sm hover:bg-gold/30"
                >
                  Download verification CSV
                </a>
              )}
              <div className="max-h-[36rem] overflow-auto rounded-lg border border-maroon/10 p-3 space-y-3">
                {verificationReport.teams.map((team) => (
                  <section key={team.id}>
                    <h3 className="font-semibold text-sm text-ink">
                      {team.name || "(missing team name)"}{" "}
                      <span className="text-xs text-ink/50">({team.players.length})</span>
                    </h3>
                    {team.players.length > 0 ? (
                      <ul className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                        {team.players.map((player) => (
                          <li key={player.id} className="text-xs text-ink/70">
                            {player.name || "(missing player name)"} · {player.role || "(missing role)"}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-ink/50">No linked players.</p>
                    )}
                  </section>
                ))}
                {verificationReport.unmatchedPlayers.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-sm text-maroon">Players without a matching team</h3>
                    <ul className="mt-1 space-y-1">
                      {verificationReport.unmatchedPlayers.map((player) => (
                        <li key={player.id} className="text-xs text-ink/70">
                          {player.name || "(missing player name)"} · {player.role || "(missing role)"} · teamId:{" "}
                          {player.teamId || "(missing)"}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {verificationReport.duplicateTeams.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-sm text-maroon">Duplicate team names</h3>
                    {verificationReport.duplicateTeams.map((group) => (
                      <p key={normalizeVerificationName(group[0].name)} className="text-xs text-ink/70">
                        {group.map((team) => `${team.name} (${team.id})`).join("; ")}
                      </p>
                    ))}
                  </section>
                )}
                {verificationReport.duplicatePlayers.length > 0 && (
                  <section>
                    <h3 className="font-semibold text-sm text-maroon">Duplicate player names within a team</h3>
                    {verificationReport.duplicatePlayers.map((group) => (
                      <p key={`${group[0].teamName}-${normalizeVerificationName(group[0].name)}`} className="text-xs text-ink/70">
                        {group[0].teamName || `Unmatched teamId ${group[0].teamId || "(missing)"}`}:{" "}
                        {group.map((player) => `${player.name} (${player.id})`).join("; ")}
                      </p>
                    ))}
                  </section>
                )}
              </div>
            </div>
          )}
        </section>
        <section className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
          <h2 className="font-semibold text-ink">New tournament squad import preview</h2>
          <p className="text-xs text-ink/60">
            Select the CSV export of the Squad List worksheet. Preview reads only this tournament&apos;s teams and players; source Player IDs are ignored. Import requires confirmation and performs a fresh duplicate check.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              setImportFile(event.target.files?.[0] || null)
              setImportPreview(null)
              setImportError("")
            }}
            className="block w-full text-sm"
          />
          <button
            type="button"
            disabled={previewingImport || !importFile}
            onClick={handlePreviewImport}
            className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
          >
            {previewingImport ? "Checking destination..." : "Prepare import preview"}
          </button>
          {importError && <p role="alert" className="text-maroon text-sm">{importError}</p>}
          {importPreview && (
            <div className="space-y-3">
              <p role="status" className="text-sm text-ink">
                Source preview: {importPreview.teams.length} teams and {importPreview.playerCount} players
                {" "}(expected 16 teams and 110 players).
              </p>
              {(importPreview.teams.length !== 16 || importPreview.playerCount !== 110) && (
                <p role="alert" className="text-maroon text-sm">
                  Source counts differ from expected. No records will be created during this preview.
                </p>
              )}
              {(importPreview.existingTeamCount > 0 || importPreview.existingPlayerCount > 0) && (
                !importResult && (
                  <p role="alert" className="text-maroon text-sm">
                    Preview blocked: destination already contains {importPreview.existingTeamCount} team(s) and {importPreview.existingPlayerCount} player(s). Stop to avoid duplicates.
                  </p>
                )
              )}
              {!importResult && importPreview.existingTeamCount === 0 && importPreview.existingPlayerCount === 0 && (
                <p className="text-green-700 text-sm">
                  Destination currently has no teams or players. This is only a preview; nothing has been imported.
                </p>
              )}
              <div className="max-h-[28rem] overflow-auto rounded-lg border border-maroon/10 p-3 space-y-3">
                {importPreview.teams.map((team) => (
                  <section key={team.name}>
                    <h3 className="font-semibold text-sm text-ink">
                      {team.name} <span className="text-xs text-ink/50">({team.players.length})</span>
                    </h3>
                    <ul className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      {team.players.map((player, index) => (
                        <li key={`${player.playerName}-${index}`} className="text-xs text-ink/70">
                          {player.playerName} · {player.role}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              <p className="text-xs text-ink/60">
                Review the full list before importing. No writes occur until you choose Import and confirm.
              </p>
              <button
                type="button"
                disabled={
                  importingSquad ||
                  importAttempted ||
                  importPreview.teams.length !== 16 ||
                  importPreview.playerCount !== 110 ||
                  importPreview.existingTeamCount !== 0 ||
                  importPreview.existingPlayerCount !== 0
                }
                onClick={handleImportSquad}
                className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
              >
                {importingSquad ? "Importing..." : "Import approved 16-team squad"}
              </button>
              {importResult && (
                <div role="status" className="text-sm text-green-700 space-y-1">
                  <p>
                    Verified {importResult.teamCount} teams and {importResult.playerCount} players in Firestore.
                  </p>
                  {importResult.teamCounts.map((team) => (
                    <p key={team.name}>{team.name}: {team.playerCount} players</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
        </>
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
