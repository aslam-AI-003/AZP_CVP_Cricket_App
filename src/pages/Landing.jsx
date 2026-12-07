import { Link } from "react-router-dom"
import logo from "../assets/logo.png"
import { isFirebaseConfigured } from "../firebase"

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-maroon text-cream">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <span className="flex items-center gap-2 font-heading font-bold text-lg">
            <img src={logo} alt="" className="w-9 h-9 rounded-full object-cover" />
            AZP-CVP Live
          </span>
          <div className="flex items-center gap-3 text-sm font-medium">
            <Link to="/login" className="hover:text-gold">
              Organizer Login
            </Link>
            <Link to="/signup" className="bg-gold text-maroon-dark px-4 py-1.5 rounded-full font-semibold">
              Create Tournament
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading font-extrabold text-3xl sm:text-4xl text-ink mb-4">
          Live cricket scores for Ayyampettai tournaments
        </h1>
        <p className="text-ink/60 mb-8">
          Run your local tournament's live scoring, points table, and stats — free, with every player's photo on
          their profile.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/signup"
            className="bg-maroon text-white font-semibold px-6 py-3 rounded-full hover:bg-maroon-dark transition-colors"
          >
            Start your tournament
          </Link>
          <Link
            to="/login"
            className="bg-white border border-maroon/20 text-maroon font-semibold px-6 py-3 rounded-full hover:border-maroon/40 transition-colors"
          >
            Organizer Login
          </Link>
        </div>
        {!isFirebaseConfigured && (
          <p className="mt-10 text-xs text-ink/40">Firebase isn't configured yet — organizer login is disabled.</p>
        )}
      </main>
    </div>
  )
}
