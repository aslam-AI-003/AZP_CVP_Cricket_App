import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import logo from "../assets/logo.png"
import { createTournament, getTournamentBySlug, isFirebaseConfigured, signUpOrganizer } from "../firebase"
import { useAuth } from "../context/AuthContext"

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
}

export default function Signup() {
  const user = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [tournamentName, setTournamentName] = useState("")
  const [slug, setSlug] = useState("")
  const [venue, setVenue] = useState("")
  const [overs, setOvers] = useState(6)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/admin" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError("")

    const finalSlug = slug.trim() || slugify(tournamentName)
    if (!finalSlug) return setError("Enter a tournament name.")
    if (password.length < 6) return setError("Password must be at least 6 characters.")

    setLoading(true)
    try {
      const existing = await getTournamentBySlug(finalSlug)
      if (existing) {
        setError(`"${finalSlug}" is already taken — try a different tournament name/URL.`)
        setLoading(false)
        return
      }
      const cred = await signUpOrganizer(email.trim(), password)
      const tournamentId = await createTournament(cred.user.uid, {
        name: tournamentName.trim(),
        slug: finalSlug,
        venue: venue.trim(),
        oversLimit: Number(overs) || 6,
        squadSize: 6,
        extraPlayerRule: "impact",
        rulesText: "",
        prizesText: "",
      })
      navigate(`/admin/t/${tournamentId}`)
    } catch (err) {
      setError(err.code === "auth/email-already-in-use" ? "That email is already registered — log in instead." : "Something went wrong. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-maroon flex items-center justify-center px-4 py-8">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
        <img src={logo} alt="" className="w-14 h-14 rounded-full mx-auto mb-3" />
        <h1 className="font-heading font-bold text-ink text-xl text-center mb-1">Create Your Tournament</h1>
        <p className="text-ink/60 text-sm text-center mb-4">Free to run on AZP-CVP Live</p>

        {!isFirebaseConfigured && (
          <p className="bg-maroon/10 text-maroon text-sm rounded-xl p-3 mb-3">Firebase isn't configured yet.</p>
        )}

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-2 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 6 characters)"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-3 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />

        <input
          value={tournamentName}
          onChange={(e) => setTournamentName(e.target.value)}
          placeholder="Tournament name"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-2 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />
        <input
          value={slug || slugify(tournamentName)}
          onChange={(e) => setSlug(slugify(e.target.value))}
          placeholder="tournament-url"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-1 text-sm focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />
        <p className="text-[11px] text-ink/40 mb-3">Your site: /t/{slug || slugify(tournamentName) || "your-tournament"}</p>

        <input
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Venue (optional)"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-2 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />
        <label className="block text-xs font-medium text-ink/60 mb-1">Overs per innings</label>
        <input
          type="number"
          min="1"
          value={overs}
          onChange={(e) => setOvers(e.target.value)}
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-3 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />

        {error && <p className="text-maroon text-sm mb-3">{error}</p>}
        <button
          disabled={!isFirebaseConfigured || loading}
          className="w-full bg-maroon text-white font-semibold py-2.5 rounded-full hover:bg-maroon-dark transition-colors disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Tournament"}
        </button>
        <p className="text-center text-sm text-ink/50 mt-3">
          Already have an account?{" "}
          <Link to="/login" className="text-maroon font-semibold">
            Login
          </Link>
        </p>
      </form>
    </div>
  )
}
