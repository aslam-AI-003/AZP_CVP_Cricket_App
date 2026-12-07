import { NavLink } from "react-router-dom"

const TABS = [
  { to: "", label: "Home", icon: "🏠", end: true },
  { to: "matches", label: "Matches", icon: "🏏" },
  { to: "table", label: "Table", icon: "📊" },
  { to: "stats", label: "Stats", icon: "⭐" },
  { to: "teams", label: "More", icon: "☰" },
]

export default function BottomNav({ base }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-maroon/10 flex justify-around py-1.5 sm:hidden">
      {TABS.map((t) => (
        <NavLink
          key={t.label}
          to={`${base}/${t.to}`}
          end={t.end}
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium ${
              isActive ? "text-maroon" : "text-ink/50"
            }`
          }
        >
          <span className="text-lg leading-none">{t.icon}</span>
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
