import { useOutletContext } from "react-router-dom"

export default function Rules() {
  const { tournament } = useOutletContext()

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <section>
        <h1 className="font-heading font-bold text-xl text-text mb-2">Prizes</h1>
        <p className="text-text-dim text-sm whitespace-pre-line">
          {tournament.prizesText || "Prize details will be added soon."}
        </p>
      </section>
      <section>
        <h2 className="font-heading font-bold text-xl text-text mb-2">Rules</h2>
        <p className="text-text-dim text-sm whitespace-pre-line">
          {tournament.rulesText || "Tournament rules will be added soon."}
        </p>
      </section>
    </div>
  )
}
