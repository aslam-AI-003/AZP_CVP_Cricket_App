import { getInnings } from "../firebase"
import { deriveInnings, economy, getNrrBallsFaced, strikeRate } from "./cricket"

function nrr(runsFor, ballsFor, runsAgainst, ballsAgainst) {
  const oversFor = ballsFor / 6
  const oversAgainst = ballsAgainst / 6
  if (!oversFor || !oversAgainst) return 0
  return runsFor / oversFor - runsAgainst / oversAgainst
}

function bowlingFigures(wickets, runs) {
  return wickets > 0 || runs > 0 ? `${wickets}/${runs}` : "-"
}

// Points table with Net Run Rate, computed from completed group-stage matches
// (knockout matches don't feed the table). Returns one group per pool —
// [{ name: null, rows }] when no team has a pool assigned.
function eligiblePlayerCount(players, teamId, tournament) {
  const teamPlayers = players.filter((player) => player.teamId === teamId)
  if (tournament.extraPlayerRule !== "substitute") return teamPlayers.length
  const squadSize = tournament.squadSize || 6
  return [...teamPlayers]
    .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
    .slice(0, squadSize).length
}

export async function computePointsTable(teams, matches, players, tournament) {
  const table = new Map()
  for (const team of teams) {
    table.set(team.id, {
      team,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      runsFor: 0,
      ballsFor: 0,
      runsAgainst: 0,
      ballsAgainst: 0,
    })
  }

  const completed = matches.filter((m) => m.status === "completed" && m.result && (m.stage || "group") === "group")
  const allInnings = await Promise.all(completed.map((m) => getInnings(m.id)))

  completed.forEach((match, idx) => {
    const rowA = table.get(match.teamAId)
    const rowB = table.get(match.teamBId)
    if (!rowA || !rowB) return

    rowA.played += 1
    rowB.played += 1

    if (!match.result.winnerId) {
      rowA.tied += 1
      rowB.tied += 1
      rowA.points += 1
      rowB.points += 1
    } else if (match.result.winnerId === match.teamAId) {
      rowA.won += 1
      rowA.points += 2
      rowB.lost += 1
    } else {
      rowB.won += 1
      rowB.points += 2
      rowA.lost += 1
    }

    for (const innings of allInnings[idx]) {
      const derived = deriveInnings(innings.timeline || [], innings.openingStrikerId, innings.openingNonStrikerId)
      const battingRow = table.get(innings.battingTeamId)
      const bowlingRow = table.get(innings.bowlingTeamId)
      const battingTeamPlayers = eligiblePlayerCount(players, innings.battingTeamId, tournament)
      const allOutWicketThreshold = Math.max(battingTeamPlayers - 1, 1)
      const ballsFacedForNrr = getNrrBallsFaced(
        derived,
        allOutWicketThreshold,
        match.oversLimit || tournament.oversLimit || 20,
      )
      if (battingRow) {
        battingRow.runsFor += derived.totalRuns
        battingRow.ballsFor += ballsFacedForNrr
      }
      if (bowlingRow) {
        bowlingRow.runsAgainst += derived.totalRuns
        bowlingRow.ballsAgainst += ballsFacedForNrr
      }
    }
  })

  const rows = [...table.values()].map((r) => ({
    ...r,
    nrr: nrr(r.runsFor, r.ballsFor, r.runsAgainst, r.ballsAgainst),
  }))
  const byPoints = (a, b) => b.points - a.points || b.nrr - a.nrr

  const poolNames = [...new Set(teams.map((t) => t.pool).filter(Boolean))].sort()
  if (poolNames.length === 0) {
    return [{ name: null, rows: rows.sort(byPoints) }]
  }

  const groups = poolNames.map((name) => ({
    name,
    rows: rows.filter((r) => r.team.pool === name).sort(byPoints),
  }))
  const unassigned = rows.filter((r) => !r.team.pool)
  if (unassigned.length > 0) groups.push({ name: "Unassigned", rows: unassigned.sort(byPoints) })
  return groups
}

// Career-wide per-player aggregates across every completed match, for the
// Stats leaderboards (most runs / most wickets, with SR, economy, etc).
export async function computeLeaderboard(matches) {
  const completed = matches.filter((m) => m.status === "completed")
  const allInnings = await Promise.all(completed.map((m) => getInnings(m.id)))

  const stats = new Map()
  function ensure(id) {
    if (!stats.has(id)) {
      stats.set(id, {
        playerId: id,
        matchIds: new Set(),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        highScore: 0,
        wickets: 0,
        runsConceded: 0,
        ballsBowled: 0,
        bestWickets: 0,
        bestRunsConceded: 0,
      })
    }
    return stats.get(id)
  }

  allInnings.forEach((inningsList, idx) => {
    const matchId = completed[idx].id
    for (const innings of inningsList) {
      const derived = deriveInnings(innings.timeline || [], innings.openingStrikerId, innings.openingNonStrikerId)
      for (const bat of derived.battingCard) {
        if (!bat.playerId) continue
        const s = ensure(bat.playerId)
        s.matchIds.add(matchId)
        s.runs += bat.runs
        s.balls += bat.balls
        s.fours += bat.fours
        s.sixes += bat.sixes
        if (bat.runs > s.highScore) s.highScore = bat.runs
      }
      for (const bowl of derived.bowlingCard) {
        if (!bowl.playerId) continue
        const s = ensure(bowl.playerId)
        s.matchIds.add(matchId)
        s.wickets += bowl.wickets
        s.runsConceded += bowl.runs
        s.ballsBowled += bowl.legalBalls
        if (bowl.wickets > s.bestWickets || (bowl.wickets === s.bestWickets && bowl.runs < s.bestRunsConceded)) {
          s.bestWickets = bowl.wickets
          s.bestRunsConceded = bowl.runs
        }
      }
    }
  })

  const rows = [...stats.values()].map((s) => ({
    playerId: s.playerId,
    matches: s.matchIds.size,
    runs: s.runs,
    balls: s.balls,
    fours: s.fours,
    sixes: s.sixes,
    highScore: s.highScore,
    strikeRate: strikeRate(s.runs, s.balls),
    wickets: s.wickets,
    runsConceded: s.runsConceded,
    ballsBowled: s.ballsBowled,
    economy: economy(s.runsConceded, s.ballsBowled),
    bestBowling: bowlingFigures(s.bestWickets, s.bestRunsConceded),
  }))

  return {
    topRuns: rows.filter((r) => r.runs > 0).sort((a, b) => b.runs - a.runs),
    topWickets: rows.filter((r) => r.wickets > 0).sort((a, b) => b.wickets - a.wickets),
  }
}

// One player's full career: totals plus a match-by-match log, for the player profile page.
export async function computePlayerCareer(playerId, matches) {
  const completed = matches.filter((m) => m.status === "completed")
  const matchIds = new Set()
  const log = []
  let runs = 0,
    balls = 0,
    fours = 0,
    sixes = 0,
    highScore = 0,
    wickets = 0,
    runsConceded = 0,
    ballsBowled = 0,
    bestWickets = 0,
    bestRunsConceded = 0

  for (const match of completed) {
    const inningsList = await getInnings(match.id)
    for (const innings of inningsList) {
      const derived = deriveInnings(innings.timeline || [], innings.openingStrikerId, innings.openingNonStrikerId)
      const bat = derived.battingCard.find((b) => b.playerId === playerId)
      const bowl = derived.bowlingCard.find((b) => b.playerId === playerId)
      if (!bat && !bowl) continue

      matchIds.add(match.id)
      if (bat) {
        runs += bat.runs
        balls += bat.balls
        fours += bat.fours
        sixes += bat.sixes
        if (bat.runs > highScore) highScore = bat.runs
      }
      if (bowl) {
        wickets += bowl.wickets
        runsConceded += bowl.runs
        ballsBowled += bowl.legalBalls
        if (bowl.wickets > bestWickets || (bowl.wickets === bestWickets && bowl.runs < bestRunsConceded)) {
          bestWickets = bowl.wickets
          bestRunsConceded = bowl.runs
        }
      }
      log.push({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, bat, bowl })
    }
  }

  return {
    matches: matchIds.size,
    runs,
    balls,
    fours,
    sixes,
    highScore,
    strikeRate: strikeRate(runs, balls),
    wickets,
    runsConceded,
    ballsBowled,
    economy: economy(runsConceded, ballsBowled),
    bestBowling: bowlingFigures(bestWickets, bestRunsConceded),
    log: log.reverse(),
  }
}
