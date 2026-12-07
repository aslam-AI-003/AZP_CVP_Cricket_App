import { useState } from "react"
import { useOutletContext } from "react-router-dom"
import { updateTournament } from "../../firebase"

export default function AdminSettings() {
  const { tournament } = useOutletContext()
  const [name, setName] = useState(tournament.name || "")
  const [venue, setVenue] = useState(tournament.venue || "")
  const [oversLimit, setOversLimit] = useState(tournament.oversLimit || 6)
  const [rulesText, setRulesText] = useState(tournament.rulesText || "")
  const [prizesText, setPrizesText] = useState(tournament.prizesText || "")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setSaved(false)
    try {
      await updateTournament(tournament.id, {
        name: name.trim(),
        venue: venue.trim(),
        oversLimit: Number(oversLimit) || 6,
        rulesText,
        prizesText,
      })
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="bg-white rounded-xl border border-maroon/10 p-4 space-y-3">
      <div>
        <label className="block text-xs font-medium text-ink/60 mb-1">Tournament name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-ink/60 mb-1">Venue</label>
        <input
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          className="w-full border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-ink/60 mb-1">Default overs per innings</label>
        <input
          type="number"
          min={1}
          value={oversLimit}
          onChange={(e) => setOversLimit(e.target.value)}
          className="w-32 border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-ink/60 mb-1">Prizes</label>
        <textarea
          value={prizesText}
          onChange={(e) => setPrizesText(e.target.value)}
          rows={4}
          className="w-full border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
          placeholder="1st place: ..., 2nd place: ..."
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-ink/60 mb-1">Rules</label>
        <textarea
          value={rulesText}
          onChange={(e) => setRulesText(e.target.value)}
          rows={6}
          className="w-full border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
          placeholder="Tournament rules, overs, tie-breakers, etc."
        />
      </div>
      <div className="flex items-center gap-3">
        <button
          disabled={saving}
          className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
        {saved && <span className="text-sm text-pitch font-medium">Saved</span>}
      </div>
    </form>
  )
}
