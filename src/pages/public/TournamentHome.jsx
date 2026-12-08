import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import MatchCard from "../../components/MatchCard"
import PlayerAvatar from "../../components/PlayerAvatar"
import { useLeaderboard } from "../../hooks/useFirestore"

function StatTile({ label, value }) {
  return (
    <div className="bg-white rounded-2xl border border-maroon/10 p-3 text-center flex-1">
      <p className="font-heading font-bold text-xl text-maroon">{value}</p>
      <p className="text-ink/50 text-xs">{label}</p>
    </div>
  )
}

export default function TournamentHome() {
  const { tournament, base } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id, "date")
  const players = useWhere("players", "tournamentId", tournament.id)
  const leaderboard = useLeaderboard(matches)

  if (!teams || !matches || !players) return null

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]))
  const liveMatches = matches.filter((m) => m.status === "live")
  const upcoming = matches.filter((m) => m.status === "upcoming").slice(0, 3)
  const recent = matches
    .filter((m) => m.status === "completed")
    .slice(-3)
    .reverse()

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="flex gap-3">
        <StatTile label="Teams" value={teams.length} />
        <StatTile label="Matches Played" value={`${matches.filter((m) => m.status === "completed").length}/${matches.length}`} />
        <StatTile label="Live Now" value={liveMatches.length} />
      </div>

      {liveMatches.length > 0 && (
        <section>
          <h2 className="font-heading font-bold text-lg text-ink mb-3">🔴 Live</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {liveMatches.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-heading font-bold text-lg text-ink mb-3">Upcoming Matches</h2>
        {upcoming.length === 0 ? (
          <p className="text-ink/50 text-sm">No upcoming matches scheduled.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {upcoming.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-heading font-bold text-lg text-ink mb-3">Recent Results</h2>
        {recent.length === 0 ? (
          <p className="text-ink/50 text-sm">No results yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {recent.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-heading font-bold text-lg text-ink mb-3">Top Performers</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-maroon/10 p-4">
            <p className="text-xs font-semibold text-maroon mb-2">MOST RUNS</p>
            {!leaderboard || leaderboard.topRuns.length === 0 ? (
              <p className="text-ink/40 text-sm">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.topRuns.slice(0, 5).map((row, i) => {
                  const player = playersById[row.playerId]
                  if (!player) return null
                  return (
                    <Link key={row.playerId} to={`${base}/players/${row.playerId}`} className="flex items-center gap-2">
                      <span className="text-ink/40 text-xs w-4">{i + 1}</span>
                      <PlayerAvatar photo={player.photo} name={player.name} size={32} />
                      <span className="flex-1 text-sm font-medium truncate">{player.name}</span>
                      <span className="text-sm font-bold text-maroon">{row.runs}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
          <div className="bg-white rounded-2xl border border-maroon/10 p-4">
            <p className="text-xs font-semibold text-maroon mb-2">MOST WICKETS</p>
            {!leaderboard || leaderboard.topWickets.length === 0 ? (
              <p className="text-ink/40 text-sm">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.topWickets.slice(0, 5).map((row, i) => {
                  const player = playersById[row.playerId]
                  if (!player) return null
                  return (
                    <Link key={row.playerId} to={`${base}/players/${row.playerId}`} className="flex items-center gap-2">
                      <span className="text-ink/40 text-xs w-4">{i + 1}</span>
                      <PlayerAvatar photo={player.photo} name={player.name} size={32} />
                      <span className="flex-1 text-sm font-medium truncate">{player.name}</span>
                      <span className="text-sm font-bold text-maroon">{row.wickets}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
