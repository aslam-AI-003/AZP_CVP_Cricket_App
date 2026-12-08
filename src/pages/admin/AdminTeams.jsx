import { useState } from "react"
import { useOutletContext } from "react-router-dom"
import { useWhere } from "../../hooks/useFirestore"
import { addTeam, deleteTeam, updateTeam } from "../../firebase"

export default function AdminTeams() {
  const { tournament } = useOutletContext()
  const teams = useWhere("teams", "tournamentId", tournament.id)
  const [name, setName] = useState("")
  const [shortCode, setShortCode] = useState("")
  const [pool, setPool] = useState("")
  const [submitting, setSubmitting] = useState(false)

  async function handleAdd(e) {
    e.preventDefault()
    if (!name.trim()) return
    setSubmitting(true)
    try {
      await addTeam(tournament.id, {
        name: name.trim(),
        shortCode: shortCode.trim().toUpperCase(),
        pool: pool.trim().toUpperCase(),
      })
      setName("")
      setShortCode("")
      setPool("")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-maroon/10 p-4 flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Team name"
          className="flex-1 min-w-[160px] border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
        <input
          value={shortCode}
          onChange={(e) => setShortCode(e.target.value)}
          placeholder="Code (e.g. AZP)"
          maxLength={6}
          className="w-28 border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
        <input
          value={pool}
          onChange={(e) => setPool(e.target.value)}
          placeholder="Pool (e.g. A)"
          maxLength={10}
          className="w-28 border border-maroon/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-maroon"
        />
        <button
          disabled={submitting}
          className="bg-maroon text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-maroon-dark disabled:opacity-50"
        >
          Add Team
        </button>
      </form>
      <p className="text-ink/40 text-xs">
        Pool is optional — leave it blank for a single round-robin. Fill it in (A, B, C...) to split teams into
        groups with separate points tables.
      </p>

      {teams === undefined ? null : teams.length === 0 ? (
        <p className="text-ink/50 text-sm">No teams yet.</p>
      ) : (
        <div className="space-y-2">
          {teams.map((t) => (
            <div key={t.id} className="bg-white rounded-xl border border-maroon/10 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-ink">{t.name}</p>
                {t.shortCode && <p className="text-xs text-ink/50">{t.shortCode}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  defaultValue={t.pool || ""}
                  onBlur={(e) => {
                    const value = e.target.value.trim().toUpperCase()
                    if (value !== (t.pool || "")) updateTeam(t.id, { pool: value })
                  }}
                  placeholder="Pool"
                  className="w-20 border border-maroon/20 rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:border-maroon"
                />
                <button onClick={() => deleteTeam(t.id)} className="text-maroon text-sm font-medium hover:underline">
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
