import { NavLink } from "react-router-dom"
import logo from "../assets/logo.png"

const LINKS = [
  { to: "", label: "Home", end: true },
  { to: "matches", label: "Matches" },
  { to: "table", label: "Points Table" },
  { to: "knockouts", label: "Knockouts" },
  { to: "stats", label: "Stats" },
  { to: "teams", label: "Teams" },
  { to: "rules", label: "Rules" },
]

export default function TournamentHeader({ base, tournament }) {
  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-white/5">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
        <NavLink to={base} className="flex items-center gap-2 shrink-0 min-w-0">
          <img src={logo} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
        </NavLink>
        <NavLink to={base} className="min-w-0 flex-1">
          <p className="font-heading font-bold text-text text-sm truncate">{tournament?.name || "Live Scores"}</p>
          <p className="text-text-dim text-[11px] truncate">{tournament?.venue || "AZP-CVP Live"}</p>
        </NavLink>
        <nav className="hidden sm:flex items-center gap-5 text-sm font-medium shrink-0">
          {LINKS.map((l) => (
            <NavLink
              key={l.label}
              to={`${base}/${l.to}`}
              end={l.end}
              className={({ isActive }) => (isActive ? "text-gold" : "text-text-dim hover:text-text")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
