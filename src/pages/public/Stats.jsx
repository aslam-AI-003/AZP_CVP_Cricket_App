import { Link, useOutletContext } from "react-router-dom"
import { useLeaderboard, useWhere } from "../../hooks/useFirestore"
import PlayerAvatar from "../../components/PlayerAvatar"

function BattingLeaderList({ rows, playersById, teamsById, base }) {
  if (rows.length === 0) return <p className="text-text-dim text-sm">No data yet.</p>
  return (
    <div className="space-y-2">
      {rows.map((row, i) => {
        const player = playersById[row.playerId]
        if (!player) return null
        const team = teamsById[player.teamId]
        return (
          <Link
            key={row.playerId}
            to={`${base}/players/${row.playerId}`}
            className="flex items-center gap-3 bg-surface rounded-xl border border-white/5 p-2.5 hover:border-maroon/40"
          >
            <span className="text-text-dim text-xs w-5 text-center">{i + 1}</span>
            <PlayerAvatar photo={player.photo} name={player.name} size={38} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-text truncate">{player.name}</p>
              <p className="text-xs text-text-dim truncate">
                {team?.name} · {row.matches} M · SR {row.strikeRate} · HS {row.highScore} · {row.fours}x4 {row.sixes}x6
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-heading font-bold text-gold">{row.runs}</p>
              <p className="text-[10px] text-text-dim">runs</p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

function BowlingLeaderList({ rows, playersById, teamsById, base }) {
  if (rows.length === 0) return <p className="text-text-dim text-sm">No data yet.</p>
  return (
    <div className="space-y-2">
      {rows.map((row, i) => {
        const player = playersById[row.playerId]
        if (!player) return null
        const team = teamsById[player.teamId]
        return (
          <Link
            key={row.playerId}
            to={`${base}/players/${row.playerId}`}
            className="flex items-center gap-3 bg-surface rounded-xl border border-white/5 p-2.5 hover:border-maroon/40"
          >
            <span className="text-text-dim text-xs w-5 text-center">{i + 1}</span>
            <PlayerAvatar photo={player.photo} name={player.name} size={38} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-text truncate">{player.name}</p>
              <p className="text-xs text-text-dim truncate">
                {team?.name} · {row.matches} M · Econ {row.economy} · Best {row.bestBowling}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-heading font-bold text-gold">{row.wickets}</p>
              <p className="text-[10px] text-text-dim">wkts</p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function Stats() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const players = useWhere("players", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)
  const leaderboard = useLeaderboard(matches)

  if (!teams || !players || !matches || !leaderboard) return null

  const playersById = Object.fromEntries(players.map((p) => [p.id, p]))
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading font-bold text-xl text-text">Stats</h1>
      <section>
        <h2 className="font-heading font-semibold text-text mb-2">Most Runs</h2>
        <BattingLeaderList rows={leaderboard.topRuns} playersById={playersById} teamsById={teamsById} base={base} />
      </section>
      <section>
        <h2 className="font-heading font-semibold text-text mb-2">Most Wickets</h2>
        <BowlingLeaderList rows={leaderboard.topWickets} playersById={playersById} teamsById={teamsById} base={base} />
      </section>
    </div>
  )
}
