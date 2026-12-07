import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { signOutOrganizer, subscribeOrganizerTournaments } from "../../firebase"
import { useAuth } from "../../context/AuthContext"
import logo from "../../assets/logo.png"

export default function Dashboard() {
  const user = useAuth()
  const [tournaments, setTournaments] = useState(undefined)

  useEffect(() => {
    if (!user) return
    return subscribeOrganizerTournaments(user.uid, setTournaments)
  }, [user])

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-maroon text-cream px-4 py-4 flex items-center gap-3">
        <img src={logo} alt="" className="w-9 h-9 rounded-full shrink-0" />
        <div className="flex-1">
          <h1 className="font-heading font-bold">Your Tournaments</h1>
          <p className="text-cream/70 text-xs truncate">{user?.email}</p>
        </div>
        <button onClick={() => signOutOrganizer()} className="text-sm bg-white/15 px-3 py-1.5 rounded-full hover:bg-white/25">
          Logout
        </button>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-6">
        <Link
          to="/signup"
          className="inline-block mb-5 bg-maroon text-white font-semibold px-5 py-2 rounded-full hover:bg-maroon-dark transition-colors"
        >
          + New Tournament
        </Link>

        {tournaments === undefined ? null : tournaments.length === 0 ? (
          <p className="text-ink/50 text-sm">No tournaments yet.</p>
        ) : (
          <div className="space-y-2">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                to={`/admin/t/${t.id}`}
                className="block bg-white rounded-xl border border-maroon/10 p-4 hover:border-maroon/30 transition-colors"
              >
                <p className="font-semibold text-ink">{t.name}</p>
                <p className="text-xs text-ink/50">/t/{t.slug}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
