import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import logo from "../assets/logo.png"
import { isFirebaseConfigured, signInOrganizer } from "../firebase"
import { useAuth } from "../context/AuthContext"

export default function Login() {
  const user = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/admin" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      await signInOrganizer(email.trim(), password)
      navigate("/admin")
    } catch {
      setError("Login failed. Check your email / password.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-maroon flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
        <img src={logo} alt="" className="w-14 h-14 rounded-full mx-auto mb-3" />
        <h1 className="font-heading font-bold text-ink text-xl text-center mb-1">Organizer Login</h1>
        <p className="text-ink/60 text-sm text-center mb-4">AZP-CVP Live</p>

        {!isFirebaseConfigured && (
          <p className="bg-maroon/10 text-maroon text-sm rounded-xl p-3 mb-3">Firebase isn't configured yet.</p>
        )}

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-2 focus:outline-none focus:border-maroon"
          autoFocus
          disabled={!isFirebaseConfigured}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full border border-maroon/20 rounded-xl px-3 py-2 mb-2 focus:outline-none focus:border-maroon"
          disabled={!isFirebaseConfigured}
        />
        {error && <p className="text-maroon text-sm mb-2">{error}</p>}
        <button
          disabled={!isFirebaseConfigured || loading}
          className="w-full bg-maroon text-white font-semibold py-2.5 rounded-full hover:bg-maroon-dark transition-colors disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
        <p className="text-center text-sm text-ink/50 mt-3">
          New organizer?{" "}
          <Link to="/signup" className="text-maroon font-semibold">
            Create a tournament
          </Link>
        </p>
        <Link to="/" className="block text-center text-ink/40 text-sm mt-2 hover:text-ink">
          ← Back to home
        </Link>
      </form>
    </div>
  )
}
