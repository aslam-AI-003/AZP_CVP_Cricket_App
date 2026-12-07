import { NavLink } from "react-router-dom"
import logo from "../assets/logo.png"

const LINKS = [
  { to: "", label: "Home", end: true },
  { to: "matches", label: "Matches" },
  { to: "table", label: "Points Table" },
  { to: "stats", label: "Stats" },
  { to: "teams", label: "Teams" },
  { to: "rules", label: "Rules" },
]

export default function TournamentHeader({ base, tournament }) {
  return (
    <header className="sticky top-0 z-40 bg-maroon text-cream">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <NavLink to={base} className="flex items-center gap-2 font-heading font-bold text-lg shrink-0 min-w-0">
          <img src={logo} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
          <span className="truncate">{tournament?.name || "Live Scores"}</span>
        </NavLink>
        <nav className="hidden sm:flex items-center gap-5 text-sm font-medium">
          {LINKS.map((l) => (
            <NavLink
              key={l.label}
              to={`${base}/${l.to}`}
              end={l.end}
              className={({ isActive }) => (isActive ? "text-gold" : "text-cream/80 hover:text-cream")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
