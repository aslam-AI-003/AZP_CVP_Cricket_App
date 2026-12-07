export default function PlayerAvatar({ photo, name, size = 44 }) {
  const initials = (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  const style = { width: size, height: size, fontSize: size * 0.38 }

  if (photo) {
    return (
      <img
        src={photo}
        alt={name}
        style={style}
        className="rounded-full object-cover border border-maroon/15 shrink-0"
      />
    )
  }

  return (
    <div
      style={style}
      className="rounded-full bg-maroon/10 text-maroon font-bold flex items-center justify-center shrink-0"
    >
      {initials}
    </div>
  )
}
