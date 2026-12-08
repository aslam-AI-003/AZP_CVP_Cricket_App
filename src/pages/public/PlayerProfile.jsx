import { Link, useOutletContext, useParams } from "react-router-dom"
import { useDoc, usePlayerCareer, useWhere } from "../../hooks/useFirestore"
import { formatOvers } from "../../lib/cricket"
import PlayerAvatar from "../../components/PlayerAvatar"

const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  allrounder: "All-rounder",
  keeper: "Wicketkeeper",
}

function StatBox({ label, value }) {
  return (
    <div className="bg-white rounded-xl border border-maroon/10 p-3 text-center">
      <p className="font-heading font-bold text-lg text-maroon">{value}</p>
      <p className="text-[10px] text-ink/50">{label}</p>
    </div>
  )
}

export default function PlayerProfile() {
  const { playerId } = useParams()
  const { tournament, base } = useOutletContext()
  const player = useDoc("players", playerId)
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)
  const career = usePlayerCareer(playerId, matches)

  if (player === undefined || !teams || !matches || !career) return null
  if (!player) return <p className="max-w-3xl mx-auto px-4 py-6 text-ink/50">Player not found.</p>

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const team = teamsById[player.teamId]

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center gap-4">
        <PlayerAvatar photo={player.photo} name={player.name} size={64} />
        <div>
          <h1 className="font-heading font-bold text-xl text-ink">{player.name}</h1>
          <p className="text-ink/50 text-sm">
            {ROLE_LABEL[player.role] || player.role}
            {team ? ` · ${team.name}` : ""}
          </p>
        </div>
      </div>

      <section>
        <h2 className="font-heading font-semibold text-ink mb-2 text-sm">Batting</h2>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          <StatBox label="Matches" value={career.matches} />
          <StatBox label="Runs" value={career.runs} />
          <StatBox label="High Score" value={career.highScore} />
          <StatBox label="Strike Rate" value={career.strikeRate} />
          <StatBox label="4s / 6s" value={`${career.fours}/${career.sixes}`} />
        </div>
      </section>

      <section>
        <h2 className="font-heading font-semibold text-ink mb-2 text-sm">Bowling</h2>
        <div className="grid grid-cols-3 gap-2">
          <StatBox label="Wickets" value={career.wickets} />
          <StatBox label="Economy" value={career.economy} />
          <StatBox label="Best Bowling" value={career.bestBowling} />
        </div>
      </section>

      <section>
        <h2 className="font-heading font-semibold text-ink mb-2 text-sm">Match Log</h2>
        {career.log.length === 0 ? (
          <p className="text-ink/40 text-sm">No matches played yet.</p>
        ) : (
          <div className="space-y-2">
            {career.log.map((entry, i) => {
              const opponentId = entry.teamAId === player.teamId ? entry.teamBId : entry.teamAId
              return (
                <Link
                  key={i}
                  to={`${base}/matches/${entry.matchId}`}
                  className="block bg-white rounded-xl border border-maroon/10 p-3 hover:border-maroon/30"
                >
                  <p className="text-xs text-ink/50 mb-1">vs {teamsById[opponentId]?.name || "Opponent"}</p>
                  <div className="flex gap-4 text-sm">
                    {entry.bat && (
                      <span className="font-semibold text-ink">
                        {entry.bat.runs} ({entry.bat.balls})
                      </span>
                    )}
                    {entry.bowl && (
                      <span className="font-semibold text-ink">
                        {entry.bowl.wickets}/{entry.bowl.runs} ({formatOvers(entry.bowl.legalBalls)})
                      </span>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
