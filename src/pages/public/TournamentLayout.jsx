import { Outlet, useParams } from "react-router-dom"
import TournamentHeader from "../../components/TournamentHeader"
import BottomNav from "../../components/BottomNav"
import { useWhere } from "../../hooks/useFirestore"
import { isFirebaseConfigured } from "../../firebase"

export default function TournamentLayout() {
  const { slug } = useParams()
  const results = useWhere("tournaments", "slug", slug)
  const base = `/t/${slug}`

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center px-4 text-center">
        <p className="text-text-dim max-w-sm">
          Firebase isn't configured yet, so tournament data can't load. Set up the Firebase env vars to see this
          tournament.
        </p>
      </div>
    )
  }

  if (results === undefined) return null

  const tournament = results[0]

  if (!tournament) {
    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center px-4 text-center">
        <p className="text-text-dim">No tournament found at "{slug}".</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg text-text pb-24 sm:pb-0">
      <TournamentHeader base={base} tournament={tournament} />
      <Outlet context={{ tournament, base }} />
      <BottomNav base={base} />
    </div>
  )
}
