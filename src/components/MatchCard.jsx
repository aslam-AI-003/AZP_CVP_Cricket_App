import { Link } from "react-router-dom"

const STATUS_STYLE = {
  upcoming: "bg-ink/10 text-ink/60",
  live: "bg-pitch text-white",
  completed: "bg-maroon/10 text-maroon",
}

function TeamScoreRow({ name, score }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-medium text-ink truncate">{name}</span>
      {score ? (
        <span className="font-heading font-bold text-ink text-sm shrink-0">
          {score.runs}/{score.wickets}
          <span className="text-ink/50 font-normal text-xs"> ({score.overs})</span>
        </span>
      ) : (
        <span className="text-ink/40 text-xs">yet to bat</span>
      )}
    </div>
  )
}

export default function MatchCard({ base, match, teamsById }) {
  const teamA = teamsById[match.teamAId]
  const teamB = teamsById[match.teamBId]
  const summary = match.scoreSummary || {}

  return (
    <Link
      to={`${base}/matches/${match.id}`}
      className="block bg-white rounded-2xl border border-maroon/10 shadow-sm p-4 hover:border-maroon/30 transition-colors"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-ink/50">{match.stage === "knockout" ? `🏆 ${match.round || "Knockout"}` : match.name || "Match"}</span>
        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${STATUS_STYLE[match.status]}`}>
          {match.status === "live" ? "🔴 Live" : match.status}
        </span>
      </div>
      <div className="space-y-1.5">
        <TeamScoreRow name={teamA?.name || "TBD"} score={summary.teamA} />
        <TeamScoreRow name={teamB?.name || "TBD"} score={summary.teamB} />
      </div>
      {match.status === "completed" && match.result?.desc && (
        <p className="text-xs text-maroon font-medium mt-2 pt-2 border-t border-maroon/10">{match.result.desc}</p>
      )}
    </Link>
  )
}
