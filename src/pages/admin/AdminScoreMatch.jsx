import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useDoc, useInnings, useWhere } from "../../hooks/useFirestore"
import { createInnings, updateInnings, updateMatch } from "../../firebase"
import { deriveInnings, formatOvers, matchResultText, WICKET_TYPES } from "../../lib/cricket"

// Impact Player rule: any registered player can bat/bowl (no restriction).
// Substitute rule: only the first `squadSize` registered players are eligible —
// the extra player is a fielding-only substitute per Law 24, never selectable here.
function eligiblePlayers(teamPlayers, tournament) {
  if (tournament.extraPlayerRule !== "substitute") return teamPlayers
  const limit = tournament.squadSize || 6
  return [...teamPlayers]
    .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
    .slice(0, limit)
}

function buildScoreSummary(match, derivedList) {
  const summary = {}
  for (const inn of derivedList) {
    const key = inn.battingTeamId === match.teamAId ? "teamA" : "teamB"
    summary[key] = {
      runs: inn.derived.totalRuns,
      wickets: inn.derived.wickets,
      overs: formatOvers(inn.derived.legalBalls),
    }
  }
  return summary
}

function PlayerSelect({ value, onChange, options, placeholder, playersById }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="border border-maroon/20 rounded-lg px-3 py-2 text-sm flex-1 min-w-[120px]">
      <option value="">{placeholder}</option>
      {options.map((p) => (
        <option key={p.id} value={p.id}>
          {playersById[p.id]?.name || p.name}
        </option>
      ))}
    </select>
  )
}

function StartInningsForm({ title, battingTeamName, battingTeamPlayers, bowlingTeamPlayers, playersById, onStart, busy }) {
  const [strikerId, setStrikerId] = useState("")
  const [nonStrikerId, setNonStrikerId] = useState("")
  const [bowlerId, setBowlerId] = useState("")

  const ready = strikerId && nonStrikerId && strikerId !== nonStrikerId && bowlerId

  return (
    <div className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
      <p className="font-heading font-bold text-ink">{title}</p>
      <p className="text-sm text-ink/60">{battingTeamName} batting — pick the openers and the first bowler.</p>
      <div className="flex flex-wrap gap-2">
        <PlayerSelect value={strikerId} onChange={setStrikerId} options={battingTeamPlayers} placeholder="Striker" playersById={playersById} />
        <PlayerSelect value={nonStrikerId} onChange={setNonStrikerId} options={battingTeamPlayers} placeholder="Non-striker" playersById={playersById} />
        <PlayerSelect value={bowlerId} onChange={setBowlerId} options={bowlingTeamPlayers} placeholder="Opening bowler" playersById={playersById} />
      </div>
      <button
        disabled={!ready || busy}
        onClick={() => onStart({ strikerId, nonStrikerId, bowlerId })}
        className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
      >
        Start Innings
      </button>
    </div>
  )
}

const RUN_BUTTONS = [0, 1, 2, 3, 4, 6]
const EXTRA_RUN_BUTTONS = [1, 2, 4]

export default function AdminScoreMatch() {
  const { tournamentId, matchId } = useParams()
  const tournament = useDoc("tournaments", tournamentId)
  const match = useDoc("matches", matchId)
  const teams = useWhere("teams", "tournamentId", tournamentId)
  const players = useWhere("players", "tournamentId", tournamentId)
  const innings = useInnings(matchId)

  const [busy, setBusy] = useState(false)
  const [bowlerId, setBowlerId] = useState("")
  const [wicketOpen, setWicketOpen] = useState(false)
  const [wicketType, setWicketType] = useState("bowled")
  const [nonStrikerOut, setNonStrikerOut] = useState(false)
  const [newBatsmanId, setNewBatsmanId] = useState("")
  const [nbPanel, setNbPanel] = useState(false)
  const [byePanel, setByePanel] = useState(null) // 'b' | 'lb' | null
  const [pomId, setPomId] = useState("")

  const loading = match === undefined || tournament === undefined || !teams || !players || innings === undefined

  const derivedList = (innings || []).map((inn) => ({
    ...inn,
    derived: deriveInnings(inn.timeline || [], inn.openingStrikerId, inn.openingNonStrikerId),
  }))

  useEffect(() => {
    if (!match || match.status === "completed" || derivedList.length === 0) return
    updateMatch(matchId, { scoreSummary: buildScoreSummary(match, derivedList) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [innings])

  // A chase ends the instant the target is crossed — it doesn't wait for all overs.
  useEffect(() => {
    const chasing = derivedList.find((i) => !i.isComplete && i.target)
    if (chasing && chasing.derived.totalRuns >= chasing.target) {
      updateInnings(matchId, chasing.id, { isComplete: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [innings])

  if (loading) return null
  if (!match) return <p className="max-w-3xl mx-auto px-4 py-6 text-ink/50">Match not found.</p>

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]))
  const teamAPlayers = eligiblePlayers(players.filter((p) => p.teamId === match.teamAId), tournament)
  const teamBPlayers = eligiblePlayers(players.filter((p) => p.teamId === match.teamBId), tournament)

  const currentInnings = derivedList.find((i) => !i.isComplete)
  const completedInnings = derivedList.filter((i) => i.isComplete)

  async function startFirstInnings({ strikerId, nonStrikerId, bowlerId }, battingTeamId) {
    const bowlingTeamId = battingTeamId === match.teamAId ? match.teamBId : match.teamAId
    setBusy(true)
    try {
      await createInnings(matchId, {
        inningsNo: 1,
        battingTeamId,
        bowlingTeamId,
        openingStrikerId: strikerId,
        openingNonStrikerId: nonStrikerId,
        openingBowlerId: bowlerId,
      })
      await updateMatch(matchId, { status: "live" })
    } finally {
      setBusy(false)
    }
  }

  async function startSecondInnings({ strikerId, nonStrikerId, bowlerId }) {
    const first = completedInnings[0]
    const battingTeamId = first.bowlingTeamId
    const bowlingTeamId = first.battingTeamId
    setBusy(true)
    try {
      await createInnings(matchId, {
        inningsNo: 2,
        battingTeamId,
        bowlingTeamId,
        openingStrikerId: strikerId,
        openingNonStrikerId: nonStrikerId,
        openingBowlerId: bowlerId,
        target: first.derived.totalRuns + 1,
      })
    } finally {
      setBusy(false)
    }
  }

  async function finishMatch() {
    const [inn1, inn2] = completedInnings
    const a = { ...inn1.derived, battingTeamId: inn1.battingTeamId }
    const b = { ...inn2.derived, battingTeamId: inn2.battingTeamId }
    const teamNames = { [match.teamAId]: teamsById[match.teamAId]?.name, [match.teamBId]: teamsById[match.teamBId]?.name }
    const secondBattingSquad = eligiblePlayers(players.filter((p) => p.teamId === inn2.battingTeamId), tournament)
    const maxWickets = Math.max(secondBattingSquad.length - 1, 1)
    const result = matchResultText(a, b, match.teamAId, match.teamBId, teamNames, maxWickets)
    await updateMatch(matchId, {
      status: "completed",
      result,
      playerOfMatchId: pomId || null,
      scoreSummary: buildScoreSummary(match, derivedList),
    })
  }

  // ---------- No innings started yet ----------
  if (!currentInnings && completedInnings.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <ScoreHeader match={match} teamsById={teamsById} tournamentId={tournamentId} />
        <BattingTeamChoice
          match={match}
          teamsById={teamsById}
          teamAPlayers={teamAPlayers}
          teamBPlayers={teamBPlayers}
          playersById={playersById}
          onStart={startFirstInnings}
          busy={busy}
        />
      </div>
    )
  }

  // ---------- Innings 1 complete, innings 2 not started ----------
  if (!currentInnings && completedInnings.length === 1) {
    const first = completedInnings[0]
    const battingTeamId = first.bowlingTeamId
    const battingPlayers = eligiblePlayers(players.filter((p) => p.teamId === battingTeamId), tournament)
    const bowlingPlayers = eligiblePlayers(players.filter((p) => p.teamId === first.battingTeamId), tournament)
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <ScoreHeader match={match} teamsById={teamsById} tournamentId={tournamentId} />
        <InningsSummaryCard inn={first} teamsById={teamsById} />
        <p className="text-center text-sm font-semibold text-maroon">
          Target: {first.derived.totalRuns + 1} runs
        </p>
        <StartInningsForm
          title="Innings 2"
          battingTeamName={teamsById[battingTeamId]?.name}
          battingTeamPlayers={battingPlayers}
          bowlingTeamPlayers={bowlingPlayers}
          playersById={playersById}
          onStart={startSecondInnings}
          busy={busy}
        />
      </div>
    )
  }

  // ---------- Both innings complete ----------
  if (!currentInnings && completedInnings.length === 2) {
    const allPlayers = [...teamAPlayers, ...teamBPlayers]
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <ScoreHeader match={match} teamsById={teamsById} tournamentId={tournamentId} />
        {completedInnings.map((inn) => (
          <InningsSummaryCard key={inn.id} inn={inn} teamsById={teamsById} />
        ))}
        {match.status !== "completed" && (
          <div className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
            <div className="flex gap-2 items-center">
              <label className="text-sm text-ink/60 shrink-0">Player of the Match:</label>
              <PlayerSelect value={pomId} onChange={setPomId} options={allPlayers} placeholder="Optional" playersById={playersById} />
            </div>
            <button onClick={finishMatch} className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark">
              Finish Match
            </button>
          </div>
        )}
        {match.status === "completed" && match.result?.desc && (
          <div className="bg-maroon text-cream rounded-xl px-4 py-3 text-center font-semibold">🏆 {match.result.desc}</div>
        )}
      </div>
    )
  }

  // ---------- Live scoring ----------
  const d = currentInnings.derived
  const effectiveBowlerId = bowlerId || d.currentBowlerId || currentInnings.openingBowlerId
  const bowlingTeamPlayers = eligiblePlayers(players.filter((p) => p.teamId === currentInnings.bowlingTeamId), tournament)
  const battingTeamPlayers = eligiblePlayers(players.filter((p) => p.teamId === currentInnings.battingTeamId), tournament)
  const outIds = new Set(d.battingCard.filter((b) => b.isOut).map((b) => b.playerId))
  const availableBatsmen = battingTeamPlayers.filter((p) => !outIds.has(p.id) && p.id !== d.strikerId && p.id !== d.nonStrikerId)
  const nameOf = (id) => playersById[id]?.name || "—"
  // a team can only lose wickets down to one fewer than its registered squad size (always 2 batsmen on the crease)
  const allOutThreshold = Math.max(battingTeamPlayers.length - 1, 1)
  const allOut = d.wickets >= allOutThreshold
  const oversUp = d.legalBalls >= (match.oversLimit || 20) * 6
  const needsNewBatsman = wicketOpen && availableBatsmen.length > 0 && d.wickets + 1 < allOutThreshold
  const strikerStat = d.battingCard.find((b) => b.playerId === d.strikerId) || { runs: 0, balls: 0 }
  const nonStrikerStat = d.battingCard.find((b) => b.playerId === d.nonStrikerId) || { runs: 0, balls: 0 }
  const bowlerStat = d.bowlingCard.find((b) => b.playerId === effectiveBowlerId) || { runs: 0, wickets: 0, legalBalls: 0 }

  async function recordBall(partial) {
    if (busy) return
    setBusy(true)
    try {
      const ball = {
        bowlerId: effectiveBowlerId,
        batsmanId: d.strikerId,
        runs: 0,
        extra: null,
        extraRuns: 0,
        isWicket: false,
        wicketType: null,
        wicketBatsmanId: null,
        newBatsmanId: null,
        ...partial,
      }
      await updateInnings(matchId, currentInnings.id, { timeline: [...(currentInnings.timeline || []), ball] })
      setWicketOpen(false)
      setNbPanel(false)
      setByePanel(null)
      setNewBatsmanId("")
      setNonStrikerOut(false)
    } finally {
      setBusy(false)
    }
  }

  async function undoLast() {
    if (!currentInnings.timeline?.length || busy) return
    setBusy(true)
    try {
      await updateInnings(matchId, currentInnings.id, { timeline: currentInnings.timeline.slice(0, -1) })
    } finally {
      setBusy(false)
    }
  }

  async function endInnings() {
    await updateInnings(matchId, currentInnings.id, { isComplete: true })
  }

  function confirmWicket() {
    recordBall({
      isWicket: true,
      wicketType,
      wicketBatsmanId: nonStrikerOut ? d.nonStrikerId : d.strikerId,
      newBatsmanId: newBatsmanId || null,
    })
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
      <ScoreHeader match={match} teamsById={teamsById} tournamentId={tournamentId} />

      <div className="bg-white rounded-xl border border-maroon/10 p-4 text-center">
        <p className="text-sm text-ink/60">{teamsById[currentInnings.battingTeamId]?.name} batting</p>
        <p className="font-heading font-extrabold text-3xl text-maroon">
          {d.totalRuns}/{d.wickets}
        </p>
        <p className="text-sm text-ink/50">
          ({formatOvers(d.legalBalls)}/{match.oversLimit} ov)
          {currentInnings.target ? ` · need ${currentInnings.target - d.totalRuns} more` : ""}
        </p>
        {(allOut || oversUp) && <p className="text-xs font-semibold text-maroon mt-1">Innings over — tap End Innings</p>}
      </div>

      <div className="bg-white rounded-xl border border-maroon/10 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">{nameOf(d.strikerId)}*</span>
          <span className="font-semibold text-maroon">
            {strikerStat.runs} ({strikerStat.balls})
          </span>
        </div>
        <div className="flex items-center justify-between text-sm text-ink/60">
          <span>{nameOf(d.nonStrikerId)}</span>
          <span>
            {nonStrikerStat.runs} ({nonStrikerStat.balls})
          </span>
        </div>
        <div className="flex items-center gap-2 pt-2 border-t border-maroon/10">
          <select
            value={effectiveBowlerId || ""}
            onChange={(e) => setBowlerId(e.target.value)}
            className="border border-maroon/20 rounded-lg px-3 py-2 text-sm flex-1"
          >
            {bowlingTeamPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="text-sm text-ink/60 shrink-0">
            {bowlerStat.wickets}/{bowlerStat.runs} ({formatOvers(bowlerStat.legalBalls)})
          </span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {RUN_BUTTONS.map((r) => (
            <button
              key={r}
              disabled={busy}
              onClick={() => recordBall({ runs: r })}
              className="bg-cream border border-maroon/15 rounded-lg py-3 font-bold text-ink hover:border-maroon/40 disabled:opacity-50"
            >
              {r}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button disabled={busy} onClick={() => recordBall({ extra: "wd", extraRuns: 1 })} className="bg-gold/15 text-maroon rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            Wide
          </button>
          <button disabled={busy} onClick={() => setNbPanel((v) => !v)} className="bg-gold/15 text-maroon rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            No Ball
          </button>
          <button disabled={busy} onClick={() => setWicketOpen((v) => !v)} className="bg-maroon text-white rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            Wicket
          </button>
          <button disabled={busy} onClick={() => setByePanel(byePanel === "b" ? null : "b")} className="bg-gold/15 text-maroon rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            Bye
          </button>
          <button disabled={busy} onClick={() => setByePanel(byePanel === "lb" ? null : "lb")} className="bg-gold/15 text-maroon rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            Leg Bye
          </button>
          <button disabled={busy || !currentInnings.timeline?.length} onClick={undoLast} className="bg-ink/5 text-ink/60 rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            Undo
          </button>
        </div>

        {nbPanel && (
          <div className="flex items-center gap-2 pt-2 border-t border-maroon/10">
            <span className="text-xs text-ink/50">No ball + runs off bat:</span>
            {[0, 1, 2, 4, 6].map((r) => (
              <button key={r} disabled={busy} onClick={() => recordBall({ extra: "nb", runs: r, extraRuns: 1 })} className="bg-cream border border-maroon/15 rounded px-2.5 py-1 text-sm font-semibold">
                {r}
              </button>
            ))}
          </div>
        )}

        {byePanel && (
          <div className="flex items-center gap-2 pt-2 border-t border-maroon/10">
            <span className="text-xs text-ink/50">{byePanel === "b" ? "Byes" : "Leg byes"}:</span>
            {EXTRA_RUN_BUTTONS.map((r) => (
              <button key={r} disabled={busy} onClick={() => recordBall({ extra: byePanel, extraRuns: r })} className="bg-cream border border-maroon/15 rounded px-2.5 py-1 text-sm font-semibold">
                {r}
              </button>
            ))}
          </div>
        )}

        {wicketOpen && (
          <div className="pt-2 border-t border-maroon/10 space-y-2">
            <div className="flex flex-wrap gap-2">
              <select value={wicketType} onChange={(e) => setWicketType(e.target.value)} className="border border-maroon/20 rounded-lg px-3 py-2 text-sm">
                {WICKET_TYPES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
              {wicketType === "runout" && (
                <label className="flex items-center gap-1.5 text-sm text-ink/60">
                  <input type="checkbox" checked={nonStrikerOut} onChange={(e) => setNonStrikerOut(e.target.checked)} />
                  Non-striker out
                </label>
              )}
            </div>
            {needsNewBatsman && (
              <select value={newBatsmanId} onChange={(e) => setNewBatsmanId(e.target.value)} className="border border-maroon/20 rounded-lg px-3 py-2 text-sm w-full">
                <option value="">New batsman</option>
                {availableBatsmen.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <button
              disabled={busy || (needsNewBatsman && !newBatsmanId)}
              onClick={confirmWicket}
              className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm disabled:opacity-50"
            >
              Confirm Wicket
            </button>
          </div>
        )}
      </div>

      <button onClick={endInnings} disabled={busy} className="w-full bg-ink/5 text-ink/70 font-semibold px-4 py-2 rounded-lg text-sm hover:bg-ink/10 disabled:opacity-50">
        End Innings
      </button>
    </div>
  )
}

function ScoreHeader({ match, teamsById, tournamentId }) {
  return (
    <div className="flex items-center justify-between">
      <Link to={`/admin/t/${tournamentId}/matches`} className="text-maroon text-sm font-medium">
        ← Matches
      </Link>
      <p className="font-semibold text-ink text-sm">
        {teamsById[match.teamAId]?.name} vs {teamsById[match.teamBId]?.name}
      </p>
    </div>
  )
}

function InningsSummaryCard({ inn, teamsById }) {
  return (
    <div className="bg-white rounded-xl border border-maroon/10 p-4 text-center">
      <p className="text-sm text-ink/60">{teamsById[inn.battingTeamId]?.name}</p>
      <p className="font-heading font-extrabold text-2xl text-maroon">
        {inn.derived.totalRuns}/{inn.derived.wickets}
      </p>
      <p className="text-xs text-ink/50">({formatOvers(inn.derived.legalBalls)} ov)</p>
    </div>
  )
}

function BattingTeamChoice({ match, teamsById, teamAPlayers, teamBPlayers, playersById, onStart, busy }) {
  const [choice, setChoice] = useState(null)

  if (!choice) {
    return (
      <div className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3 text-center">
        <p className="font-heading font-bold text-ink">Who bats first?</p>
        <div className="flex gap-2 justify-center">
          <button onClick={() => setChoice(match.teamAId)} className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm">
            {teamsById[match.teamAId]?.name}
          </button>
          <button onClick={() => setChoice(match.teamBId)} className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm">
            {teamsById[match.teamBId]?.name}
          </button>
        </div>
      </div>
    )
  }

  const battingPlayers = choice === match.teamAId ? teamAPlayers : teamBPlayers
  const bowlingPlayers = choice === match.teamAId ? teamBPlayers : teamAPlayers

  return (
    <StartInningsForm
      title="Innings 1"
      battingTeamName={teamsById[choice]?.name}
      battingTeamPlayers={battingPlayers}
      bowlingTeamPlayers={bowlingPlayers}
      playersById={playersById}
      onStart={(opts) => onStart(opts, choice)}
      busy={busy}
    />
  )
}
