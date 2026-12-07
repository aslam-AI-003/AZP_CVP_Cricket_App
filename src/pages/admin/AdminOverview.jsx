import { Link, useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"

export default function AdminOverview() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const players = useWhere("players", "tournamentId", tournament.id)
  const matches = useWhere("matches", "tournamentId", tournament.id)

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <div className="bg-white rounded-xl border border-maroon/10 p-4 flex-1 min-w-[120px] text-center">
          <p className="font-heading font-bold text-2xl text-maroon">{teams?.length ?? "–"}</p>
          <p className="text-xs text-ink/50">Teams</p>
        </div>
        <div className="bg-white rounded-xl border border-maroon/10 p-4 flex-1 min-w-[120px] text-center">
          <p className="font-heading font-bold text-2xl text-maroon">{players?.length ?? "–"}</p>
          <p className="text-xs text-ink/50">Players</p>
        </div>
        <div className="bg-white rounded-xl border border-maroon/10 p-4 flex-1 min-w-[120px] text-center">
          <p className="font-heading font-bold text-2xl text-maroon">{matches?.length ?? "–"}</p>
          <p className="text-xs text-ink/50">Matches</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-maroon/10 p-5">
        <p className="font-semibold text-ink mb-2">Getting started</p>
        <ol className="text-sm text-ink/70 space-y-1.5 list-decimal list-inside">
          <li>
            <Link to="../teams" className="text-maroon font-medium">
              Add your teams
            </Link>
          </li>
          <li>
            <Link to="../players" className="text-maroon font-medium">
              Add players to each team
            </Link>{" "}
            — include a photo for the public Teams & Stats pages
          </li>
          <li>
            <Link to="../matches" className="text-maroon font-medium">
              Schedule a match
            </Link>{" "}
            and start scoring ball-by-ball
          </li>
        </ol>
      </div>
    </div>
  )
}
