import { getInnings } from "../firebase"
import { deriveInnings } from "./cricket"

export function computePointsTable(teams, matches) {
  const table = new Map()
  for (const team of teams) {
    table.set(team.id, { team, played: 0, won: 0, lost: 0, tied: 0, points: 0 })
  }

  for (const match of matches) {
    if (match.status !== "completed" || !match.result) continue
    const rowA = table.get(match.teamAId)
    const rowB = table.get(match.teamBId)
    if (!rowA || !rowB) continue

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
  }

  return [...table.values()].sort((a, b) => b.points - a.points || b.won - a.won)
}

// Fetches innings for every completed match (one-time, small-tournament scale)
// and aggregates total runs/wickets per player for the Stats leaderboard.
export async function computeLeaderboard(matches) {
  const completed = matches.filter((m) => m.status === "completed")
  const allInnings = await Promise.all(completed.map((m) => getInnings(m.id)))

  const runsByPlayer = new Map()
  const wicketsByPlayer = new Map()

  for (const inningsList of allInnings) {
    for (const innings of inningsList) {
      const derived = deriveInnings(innings.timeline || [], innings.openingStrikerId, innings.openingNonStrikerId)
      for (const bat of derived.battingCard) {
        if (!bat.playerId) continue
        runsByPlayer.set(bat.playerId, (runsByPlayer.get(bat.playerId) || 0) + bat.runs)
      }
      for (const bowl of derived.bowlingCard) {
        if (!bowl.playerId) continue
        wicketsByPlayer.set(bowl.playerId, (wicketsByPlayer.get(bowl.playerId) || 0) + bowl.wickets)
      }
    }
  }

  const topRuns = [...runsByPlayer.entries()]
    .map(([playerId, runs]) => ({ playerId, runs }))
    .sort((a, b) => b.runs - a.runs)

  const topWickets = [...wicketsByPlayer.entries()]
    .map(([playerId, wickets]) => ({ playerId, wickets }))
    .sort((a, b) => b.wickets - a.wickets)

  return { topRuns, topWickets }
}
