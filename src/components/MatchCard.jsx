import { Link } from "react-router-dom"
import TeamBadge from "./TeamBadge"

const STATUS_BADGE = {
  upcoming: { label: "UPCOMING", cls: "bg-white/10 text-text-dim" },
  live: { label: "🔴 LIVE", cls: "bg-emerald-500/20 text-emerald-400" },
  completed: { label: "RESULT", cls: "bg-emerald-500/20 text-emerald-400" },
}

function TeamScoreRow({ team, score }) {
  return (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-2 min-w-0">
        <TeamBadge team={team} size={26} />
        <span className="text-sm font-medium text-text truncate">{team?.name || "TBD"}</span>
      </div>
      {score ? (
        <span className="font-heading font-bold text-text text-sm shrink-0">
          {score.runs}/{score.wickets}
          <span className="text-text-dim font-normal text-xs"> ({score.overs})</span>
        </span>
      ) : (
        <span className="text-text-dim text-xs shrink-0">yet to bat</span>
      )}
    </div>
  )
}

export default function MatchCard({ base, match, teamsById }) {
  const teamA = teamsById[match.teamAId]
  const teamB = teamsById[match.teamBId]
  const summary = match.scoreSummary || {}
  const badge = STATUS_BADGE[match.status] || STATUS_BADGE.upcoming
  const roundType = match.round ? match.round.replace(/\s*\d+$/, "") : null

  return (
    <Link
      to={`${base}/matches/${match.id}`}
      className="block bg-surface rounded-2xl border border-white/5 shadow-sm p-4 hover:border-maroon/40 transition-colors"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-text-dim truncate">
          {match.stage === "knockout" ? match.round || "Knockout" : match.date || "Match"}
          {roundType && roundType !== match.round ? ` · ${roundType}` : ""}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${badge.cls}`}>
          {badge.label}
        </span>
      </div>
      <TeamScoreRow team={teamA} score={summary.teamA} />
      <TeamScoreRow team={teamB} score={summary.teamB} />
      {match.status === "completed" && match.result?.desc && (
        <p className="text-xs text-gold font-medium mt-2 pt-2 border-t border-white/5">{match.result.desc}</p>
      )}
    </Link>
  )
}
