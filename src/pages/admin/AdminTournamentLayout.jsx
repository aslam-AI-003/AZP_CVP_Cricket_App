import { NavLink, Outlet, useParams } from "react-router-dom"
import { useDoc } from "../../hooks/useFirestore"
import { useAuth } from "../../context/AuthContext"
import { signOutOrganizer } from "../../firebase"
import logo from "../../assets/logo.png"

const TABS = [
  { to: "", label: "Overview", end: true },
  { to: "teams", label: "Teams" },
  { to: "players", label: "Players" },
  { to: "matches", label: "Matches" },
  { to: "settings", label: "Settings" },
]

export default function AdminTournamentLayout() {
  const { tournamentId } = useParams()
  const user = useAuth()
  const tournament = useDoc("tournaments", tournamentId)

  if (tournament === undefined) return null
  if (!tournament) return <p className="p-6 text-ink/50">Tournament not found.</p>
  if (tournament.ownerUid !== user?.uid) {
    return <p className="p-6 text-ink/50">You don't have access to this tournament.</p>
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-maroon text-cream px-4 py-4 flex items-center gap-3">
        <img src={logo} alt="" className="w-9 h-9 rounded-full shrink-0" />
        <div className="flex-1 min-w-0">
          <h1 className="font-heading font-bold truncate">{tournament.name}</h1>
          <p className="text-cream/70 text-xs truncate">/t/{tournament.slug}</p>
        </div>
        <a
          href={`/t/${tournament.slug}`}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-sm bg-white/15 px-3 py-1.5 rounded-full hover:bg-white/25 whitespace-nowrap"
        >
          View Live Site
        </a>
        <button
          onClick={() => signOutOrganizer()}
          className="shrink-0 text-sm bg-white/15 px-3 py-1.5 rounded-full hover:bg-white/25"
        >
          Logout
        </button>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-4">
        <nav className="flex gap-2 mb-5 overflow-x-auto">
          {TABS.map((t) => (
            <NavLink
              key={t.label}
              to={`/admin/t/${tournamentId}/${t.to}`}
              end={t.end}
              className={({ isActive }) =>
                `shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold border ${
                  isActive ? "bg-maroon text-white border-maroon" : "border-maroon/20 text-ink/60"
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <Outlet context={{ tournament }} />
      </div>
    </div>
  )
}
