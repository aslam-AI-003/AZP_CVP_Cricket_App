const PALETTE = [
  "bg-rose-500",
  "bg-blue-500",
  "bg-orange-500",
  "bg-emerald-500",
  "bg-purple-500",
  "bg-cyan-500",
  "bg-pink-500",
  "bg-lime-600",
  "bg-indigo-500",
  "bg-amber-500",
]

function hashCode(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

export default function TeamBadge({ team, size = 32 }) {
  const style = { width: size, height: size, fontSize: size * 0.34 }

  if (!team) {
    return <span style={style} className="rounded-lg bg-white/10 shrink-0" />
  }

  const code = (team.shortCode || team.name || "?").replace(/\s+/g, "").slice(0, 3).toUpperCase()
  const color = PALETTE[hashCode(team.id) % PALETTE.length]

  return (
    <span style={style} className={`rounded-lg ${color} text-white font-bold flex items-center justify-center shrink-0`}>
      {code}
    </span>
  )
}
