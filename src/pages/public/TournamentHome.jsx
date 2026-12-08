import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import MatchCard from "../../components/MatchCard"
import PlayerAvatar from "../../components/PlayerAvatar"
import { useLeaderboard } from "../../hooks/useFirestore"

const QUICK_LINKS = [
  { to: "table", label: "Points table", icon: "📊" },
  { to: "knockouts", label: "Knockouts", icon: "🏆" },
  { to: "teams", label: "Teams", icon: "👥" },
  { to: "rules", label: "Prizes & rules", icon: "🏅" },
]

function HeroStat({ label, value }) {
  return (
    <div className="bg-black/20 rounded-xl p-2.5 text-center flex-1">
      <p className="font-heading font-bold text-lg text-white">{value}</p>
      <p className="text-cream/60 text-[10px] uppercase tracking-wide">{label}</p>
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
  const upcoming = matches.filter((m) => m.status === "upcoming").slice(0, 4)
  const recent = matches
    .filter((m) => m.status === "completed")
    .slice(-6)
    .reverse()

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-maroon-dark to-maroon p-5">
        <p className="text-gold text-[11px] font-bold tracking-wider uppercase mb-2">AZP-CVP Live</p>
        <h1 className="font-heading font-extrabold text-2xl text-white mb-1">{tournament.name}</h1>
        <p className="text-cream/70 text-xs mb-4">
          {tournament.venue ? `${tournament.venue} · ` : ""}
          {tournament.oversLimit} overs a side
        </p>
        <div className="flex gap-2">
          <HeroStat label="Teams" value={teams.length} />
          <HeroStat label="Played" value={`${matches.filter((m) => m.status === "completed").length}/${matches.length}`} />
          <HeroStat label="Live" value={liveMatches.length} />
        </div>
      </div>

      {liveMatches.length > 0 && (
        <section>
          <h2 className="font-heading font-bold text-lg text-text mb-3">🔴 Live</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {liveMatches.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading font-bold text-lg text-text">Upcoming</h2>
          <Link to={`${base}/matches`} className="text-gold text-sm font-medium">
            Full schedule →
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-text-dim text-sm">No upcoming matches scheduled.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {upcoming.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading font-bold text-lg text-text">Recent Results</h2>
          <Link to={`${base}/matches`} className="text-gold text-sm font-medium">
            All results →
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-text-dim text-sm">No results yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {recent.map((m) => (
              <MatchCard key={m.id} base={base} match={m} teamsById={teamsById} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-heading font-bold text-lg text-text mb-3">Top Performers</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-surface rounded-2xl border border-white/5 p-4">
            <p className="text-xs font-semibold text-gold mb-2">MOST RUNS</p>
            {!leaderboard || leaderboard.topRuns.length === 0 ? (
              <p className="text-text-dim text-sm">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.topRuns.slice(0, 5).map((row, i) => {
                  const player = playersById[row.playerId]
                  if (!player) return null
                  return (
                    <Link key={row.playerId} to={`${base}/players/${row.playerId}`} className="flex items-center gap-2">
                      <span className="text-text-dim text-xs w-4">{i + 1}</span>
                      <PlayerAvatar photo={player.photo} name={player.name} size={32} />
                      <span className="flex-1 text-sm font-medium text-text truncate">{player.name}</span>
                      <span className="text-sm font-bold text-gold">{row.runs}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
          <div className="bg-surface rounded-2xl border border-white/5 p-4">
            <p className="text-xs font-semibold text-gold mb-2">MOST WICKETS</p>
            {!leaderboard || leaderboard.topWickets.length === 0 ? (
              <p className="text-text-dim text-sm">No data yet.</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.topWickets.slice(0, 5).map((row, i) => {
                  const player = playersById[row.playerId]
                  if (!player) return null
                  return (
                    <Link key={row.playerId} to={`${base}/players/${row.playerId}`} className="flex items-center gap-2">
                      <span className="text-text-dim text-xs w-4">{i + 1}</span>
                      <PlayerAvatar photo={player.photo} name={player.name} size={32} />
                      <span className="flex-1 text-sm font-medium text-text truncate">{player.name}</span>
                      <span className="text-sm font-bold text-gold">{row.wickets}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 pb-4">
        {QUICK_LINKS.map((q) => (
          <Link
            key={q.to}
            to={`${base}/${q.to}`}
            className="bg-surface rounded-xl border border-white/5 p-4 flex items-center gap-2 font-semibold text-sm text-text hover:border-maroon/40 transition-colors"
          >
            <span className="text-lg">{q.icon}</span>
            {q.label}
          </Link>
        ))}
      </section>
    </div>
  )
}
