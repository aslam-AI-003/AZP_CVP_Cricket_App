import assert from "node:assert/strict"
import test from "node:test"
import { deriveInnings, getNrrBallsFaced } from "./cricket.js"

test("run-outs and retired dismissals remain wickets but are not credited to the bowler", () => {
  const result = deriveInnings(
    [
      { bowlerId: "bowler", batsmanId: "striker", isWicket: true, wicketType: "runout" },
      { bowlerId: "bowler", batsmanId: "striker", isWicket: true, wicketType: "retiredout" },
      { bowlerId: "bowler", batsmanId: "striker", isWicket: true, wicketType: "retired" },
      { bowlerId: "bowler", batsmanId: "striker", isWicket: true, wicketType: "obstructingfield" },
    ],
    "striker",
    "non-striker",
  )

  assert.equal(result.wickets, 4)
  assert.equal(result.bowlingCard[0].wickets, 0)
})

test("bowler receives credit for eligible wicket types", () => {
  for (const wicketType of ["bowled", "caught", "hitwicket", "lbw", "stumped"]) {
    const result = deriveInnings(
      [{ bowlerId: "bowler", batsmanId: "striker", isWicket: true, wicketType }],
      "striker",
      "non-striker",
    )
    assert.equal(result.bowlingCard[0].wickets, 1, wicketType)
  }
})

test("NRR treats an all-out innings as having faced the full allocated overs", () => {
  assert.equal(
    getNrrBallsFaced({ wickets: 5, legalBalls: 19 }, 5, 6),
    36,
  )
})

test("NRR keeps actual legal balls when the innings is not all out", () => {
  assert.equal(
    getNrrBallsFaced({ wickets: 4, legalBalls: 19 }, 5, 6),
    19,
  )
})
