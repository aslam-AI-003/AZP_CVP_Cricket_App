import { useOutletContext } from "react-router-dom"
import { useLeaderboard, useWhere } from "../../hooks/useFirestore"
import PlayerAvatar from "../../components/PlayerAvatar"

function LeaderList({ rows, playersById, teamsById, valueKey, valueLabel }) {
  if (rows.length === 0) return <p className="text-ink/40 text-sm">No data yet.</p>
  return (
    <div className="space-y-2">
      {rows.map((row, i) => {
        const player = playersById[row.playerId]
        if (!player) return null
        const team = teamsById[player.teamId]
        return (
          <div key={row.playerId} className="flex items-center gap-3 bg-white rounded-xl border border-maroon/10 p-2.5">
            <span className="text-ink/40 text-xs w-5 text-center">{i + 1}</span>
            <PlayerAvatar photo={player.photo} name={player.name} size={38} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{player.name}</p>
              <p className="text-xs text-ink/50 truncate">{team?.name}</p>
            </div>
            <div className="text-right">
              <p className="font-heading font-bold text-maroon">{row[valueKey]}</p>
              <p className="text-[10px] text-ink/40">{valueLabel}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Stats() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const players = useWhere("players", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)
  const leaderboard = useLeaderboard(matches)

  if (!teams || !players || !matches || !leaderboard) return null

  const playersById = Object.fromEntries(players.map((p) => [p.id, p]))
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading font-bold text-xl text-ink">Stats</h1>
      <section>
        <h2 className="font-heading font-semibold text-ink mb-2">Most Runs</h2>
        <LeaderList rows={leaderboard.topRuns} playersById={playersById} teamsById={teamsById} valueKey="runs" valueLabel="runs" />
      </section>
      <section>
        <h2 className="font-heading font-semibold text-ink mb-2">Most Wickets</h2>
        <LeaderList rows={leaderboard.topWickets} playersById={playersById} teamsById={teamsById} valueKey="wickets" valueLabel="wkts" />
      </section>
    </div>
  )
}
