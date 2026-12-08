import { useState } from "react"
import { useParams } from "react-router-dom"
import { useDoc, useInnings, useWhere } from "../../hooks/useFirestore"
import { ballDescription, ballSymbol, deriveInnings, economy, formatOvers, strikeRate } from "../../lib/cricket"

const TABS = ["Summary", "Scorecard", "Overs"]

function TeamScoreBlock({ name, derived, oversLimit }) {
  return (
    <div className="text-center flex-1">
      <p className="font-semibold text-text/80 truncate">{name}</p>
      <p className="font-heading font-extrabold text-2xl text-gold">
        {derived.totalRuns}/{derived.wickets}
      </p>
      <p className="text-xs text-text-dim">
        ({formatOvers(derived.legalBalls)}/{oversLimit} ov)
      </p>
    </div>
  )
}

export default function MatchDetail() {
  const { matchId } = useParams()
  const [tab, setTab] = useState("Summary")

  const match = useDoc("matches", matchId)
  const innings = useInnings(matchId)
  const teams = useWhere("teams", "tournamentId", match?.tournamentId)
  const players = useWhere("players", "tournamentId", match?.tournamentId)

  if (match === undefined || innings === undefined || !teams || !players) return null
  if (!match) return <p className="max-w-5xl mx-auto px-4 py-6 text-text-dim">Match not found.</p>

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]))
  const nameOf = (id) => playersById[id]?.name || "Unknown"

  const derivedInnings = innings.map((inn) => ({
    ...inn,
    derived: deriveInnings(inn.timeline || [], inn.openingStrikerId, inn.openingNonStrikerId),
  }))

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <p className="text-xs text-text-dim mb-1">
        {match.stage === "knockout" ? match.round || "Knockout" : match.name || "Match"}
      </p>

      {match.status === "completed" && match.result?.desc && (
        <div className="bg-maroon text-cream rounded-xl px-4 py-2 mb-3 text-sm font-semibold text-center">
          🏆 {match.result.desc}
        </div>
      )}
      {match.status === "live" && (
        <div className="bg-pitch text-white rounded-xl px-4 py-2 mb-3 text-sm font-bold text-center">🔴 Live</div>
      )}

      <div className="bg-surface rounded-2xl border border-white/5 p-4 flex items-center gap-2 mb-2">
        {derivedInnings[0] ? (
          <TeamScoreBlock name={teamsById[derivedInnings[0].battingTeamId]?.name} derived={derivedInnings[0].derived} oversLimit={match.oversLimit} />
        ) : (
          <p className="flex-1 text-center text-text-dim text-sm">{teamsById[match.teamAId]?.name} yet to bat</p>
        )}
        <span className="text-text-dim font-bold">vs</span>
        {derivedInnings[1] ? (
          <TeamScoreBlock name={teamsById[derivedInnings[1].battingTeamId]?.name} derived={derivedInnings[1].derived} oversLimit={match.oversLimit} />
        ) : (
          <p className="flex-1 text-center text-text-dim text-sm">{teamsById[match.teamBId]?.name} yet to bat</p>
        )}
      </div>

      {match.playerOfMatchId && (
        <p className="text-center text-xs text-text-dim mb-4">
          Player of the Match: <span className="font-semibold text-gold">{nameOf(match.playerOfMatchId)}</span>
        </p>
      )}

      <div className="flex gap-2 mb-4">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${
              tab === t ? "bg-maroon text-white border-maroon" : "border-white/10 text-text-dim"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Summary" && (
        <div className="space-y-4">
          {derivedInnings.map((inn) => (
            <div key={inn.id} className="bg-surface rounded-2xl border border-white/5 p-4">
              <p className="font-semibold text-text mb-2">{teamsById[inn.battingTeamId]?.name}</p>
              <p className="text-xs text-text-dim mb-1">Top scorers</p>
              <div className="text-sm text-text mb-2">
                {[...inn.derived.battingCard]
                  .sort((a, b) => b.runs - a.runs)
                  .slice(0, 2)
                  .map((b) => (
                    <p key={b.playerId}>
                      {nameOf(b.playerId)} — {b.runs} ({b.balls})
                    </p>
                  ))}
              </div>
              <p className="text-xs text-text-dim mb-1">Top bowlers</p>
              <div className="text-sm text-text">
                {[...inn.derived.bowlingCard]
                  .sort((a, b) => b.wickets - a.wickets)
                  .slice(0, 2)
                  .map((b) => (
                    <p key={b.playerId}>
                      {nameOf(b.playerId)} — {b.wickets}/{b.runs} ({formatOvers(b.legalBalls)})
                    </p>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "Scorecard" && (
        <div className="space-y-6">
          {derivedInnings.map((inn) => {
            const d = inn.derived
            const battedIds = new Set(d.allBattedIds)
            const dnb = players.filter((p) => p.teamId === inn.battingTeamId && !battedIds.has(p.id))
            return (
              <div key={inn.id}>
                <h3 className="font-heading font-bold text-text mb-2">{teamsById[inn.battingTeamId]?.name} innings</h3>
                <div className="bg-surface rounded-xl border border-white/5 overflow-hidden mb-2">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-white/5 text-text-dim text-xs">
                        <th className="text-left px-2 py-1.5">Batter</th>
                        <th className="px-1 py-1.5">R</th>
                        <th className="px-1 py-1.5">B</th>
                        <th className="px-1 py-1.5">4s</th>
                        <th className="px-1 py-1.5">6s</th>
                        <th className="px-1 py-1.5">SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.battingCard.map((b) => (
                        <tr key={b.playerId} className="border-t border-white/5 text-text">
                          <td className="px-2 py-1.5">
                            <p className="font-medium">{nameOf(b.playerId)}</p>
                            <p className="text-[11px] text-text-dim">{b.isOut ? b.howOut : "not out"}</p>
                          </td>
                          <td className="px-1 py-1.5 text-center font-semibold">{b.runs}</td>
                          <td className="px-1 py-1.5 text-center">{b.balls}</td>
                          <td className="px-1 py-1.5 text-center">{b.fours}</td>
                          <td className="px-1 py-1.5 text-center">{b.sixes}</td>
                          <td className="px-1 py-1.5 text-center">{strikeRate(b.runs, b.balls)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-text-dim mb-1">
                  Extras: {d.extras.wd + d.extras.nb + d.extras.b + d.extras.lb} (wd {d.extras.wd}, nb {d.extras.nb}, b{" "}
                  {d.extras.b}, lb {d.extras.lb})
                </p>
                <p className="text-sm font-bold text-text mb-3">
                  Total: {d.totalRuns}/{d.wickets} ({formatOvers(d.legalBalls)} ov)
                </p>

                {dnb.length > 0 && (
                  <p className="text-xs text-text-dim mb-3">Did not bat: {dnb.map((p) => p.name).join(", ")}</p>
                )}

                {d.fallOfWickets.length > 0 && (
                  <p className="text-xs text-text-dim mb-3">
                    Fall of wickets: {d.fallOfWickets.map((f) => `${f.score}-${f.wicketNo} (${nameOf(f.playerId)}, ${f.over} ov)`).join(", ")}
                  </p>
                )}

                <div className="bg-surface rounded-xl border border-white/5 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-white/5 text-text-dim text-xs">
                        <th className="text-left px-2 py-1.5">Bowler</th>
                        <th className="px-1 py-1.5">O</th>
                        <th className="px-1 py-1.5">M</th>
                        <th className="px-1 py-1.5">R</th>
                        <th className="px-1 py-1.5">W</th>
                        <th className="px-1 py-1.5">Econ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.bowlingCard.map((b) => (
                        <tr key={b.playerId} className="border-t border-white/5 text-text">
                          <td className="px-2 py-1.5 font-medium">{nameOf(b.playerId)}</td>
                          <td className="px-1 py-1.5 text-center">{formatOvers(b.legalBalls)}</td>
                          <td className="px-1 py-1.5 text-center">{b.maidens}</td>
                          <td className="px-1 py-1.5 text-center">{b.runs}</td>
                          <td className="px-1 py-1.5 text-center font-semibold">{b.wickets}</td>
                          <td className="px-1 py-1.5 text-center">{economy(b.runs, b.legalBalls)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === "Overs" && (
        <div className="space-y-3">
          {derivedInnings.map((inn) => (
            <div key={inn.id}>
              <h3 className="font-heading font-bold text-text mb-2">{teamsById[inn.battingTeamId]?.name} innings</h3>
              {[...inn.derived.overs].reverse().map((over) => (
                <div key={over.overNo} className="bg-surface rounded-xl border border-white/5 p-2.5 mb-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-text-dim">
                      Over {over.overNo + 1} · {nameOf(over.bowlerId)}
                    </span>
                    <span className="text-xs text-text-dim">
                      {over.overRuns} run{over.overRuns === 1 ? "" : "s"}
                      {over.overWickets > 0 ? `, ${over.overWickets} wkt` : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {over.balls.map((ball, idx) => (
                      <span
                        key={idx}
                        title={ballDescription(ball)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          ball.isWicket
                            ? "bg-maroon text-white"
                            : ball.runs === 4 || ball.runs === 6
                              ? "bg-gold text-white"
                              : "bg-white/10 text-text"
                        }`}
                      >
                        {ballSymbol(ball)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
