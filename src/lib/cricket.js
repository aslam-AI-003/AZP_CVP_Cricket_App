// Pure cricket scoring helpers. The ball-by-ball `timeline` is the single
// source of truth for an innings — everything else (cards, overs, current
// striker/bowler) is derived from it, so "undo" is just slicing the array
// and recomputing, instead of separately-mutated state that can drift.

export const WICKET_TYPES = [
  "bowled",
  "caught",
  "runout",
  "stumped",
  "lbw",
  "hitwicket",
  "retiredout",
  "obstructingfield",
]

const BOWLER_CREDITED_WICKET_TYPES = new Set(["bowled", "caught", "hitwicket", "lbw", "stumped"])

export function getNrrBallsFaced(derived, allOutWicketThreshold, oversLimit) {
  if (
    allOutWicketThreshold > 0 &&
    derived.wickets >= allOutWicketThreshold &&
    Number.isFinite(oversLimit) &&
    oversLimit > 0
  ) {
    return oversLimit * 6
  }
  return derived.legalBalls
}

export function formatOvers(legalBalls) {
  const overs = Math.floor(legalBalls / 6)
  const balls = legalBalls % 6
  return `${overs}.${balls}`
}

export function strikeRate(runs, balls) {
  if (!balls) return "0.0"
  return ((runs / balls) * 100).toFixed(1)
}

export function economy(runsConceded, legalBalls) {
  if (!legalBalls) return "0.00"
  return (runsConceded / (legalBalls / 6)).toFixed(2)
}

export function runRate(runs, legalBalls) {
  if (!legalBalls) return "0.00"
  return (runs / (legalBalls / 6)).toFixed(2)
}

// A single ball event:
// {
//   bowlerId, batsmanId (striker facing),
//   runs: 0-6 (bat runs only),
//   extra: null | 'wd' | 'nb' | 'b' | 'lb',
//   extraRuns: runs awarded from the extra itself (not bat runs),
//   isWicket, wicketType, wicketBatsmanId, newBatsmanId, fielderId,
// }

function isLegalBall(ball) {
  return ball.extra !== "wd" && ball.extra !== "nb"
}

function totalRunsFromBall(ball) {
  return (ball.runs || 0) + (ball.extraRuns || 0)
}

export function deriveInnings(timeline, openingStrikerId, openingNonStrikerId) {
  let strikerId = openingStrikerId
  let nonStrikerId = openingNonStrikerId
  let legalBallsInOver = 0
  let currentOverNo = 0
  let currentBowlerId = timeline.length ? timeline[0].bowlerId : null

  let totalRuns = 0
  let wickets = 0
  let legalBalls = 0
  const extras = { wd: 0, nb: 0, b: 0, lb: 0 }

  const battingOrder = [openingStrikerId, openingNonStrikerId].filter(Boolean)
  const batting = new Map() // playerId -> { runs, balls, fours, sixes, isOut, howOut, outOrder }
  const bowling = new Map() // playerId -> { legalBalls, runs, maidensOvers: set tracked via per-over runs, wickets, wides, noballs }
  const fallOfWickets = []
  const overs = [] // [{overNo, bowlerId, balls: [ball,...], overRuns, overWickets}]

  function ensureBatsman(id) {
    if (!id) return
    if (!batting.has(id)) {
      batting.set(id, { runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, howOut: null, order: batting.size + 1 })
    }
  }
  function ensureBowler(id) {
    if (!id) return
    if (!bowling.has(id)) {
      bowling.set(id, { legalBalls: 0, runs: 0, wickets: 0, wides: 0, noballs: 0, overRuns: [] })
    }
  }

  ensureBatsman(openingStrikerId)
  ensureBatsman(openingNonStrikerId)

  let overBuffer = null

  for (const ball of timeline) {
    ensureBatsman(ball.batsmanId)
    ensureBowler(ball.bowlerId)

    if (!overBuffer || overBuffer.overNo !== currentOverNo) {
      overBuffer = { overNo: currentOverNo, bowlerId: ball.bowlerId, balls: [], overRuns: 0, overWickets: 0 }
      overs.push(overBuffer)
    }

    const ballTotal = totalRunsFromBall(ball)
    totalRuns += ballTotal
    overBuffer.overRuns += ballTotal
    overBuffer.balls.push(ball)

    const batStat = batting.get(ball.batsmanId)
    const bowlStat = bowling.get(ball.bowlerId)

    if (ball.extra === "wd") {
      extras.wd += ball.extraRuns || 1
      bowlStat.wides += ball.extraRuns || 1
      bowlStat.runs += ballTotal
    } else if (ball.extra === "nb") {
      extras.nb += 1
      bowlStat.noballs += 1
      bowlStat.runs += ballTotal
      batStat.runs += ball.runs || 0
      batStat.balls += 1
      if (ball.runs === 4) batStat.fours += 1
      if (ball.runs === 6) batStat.sixes += 1
    } else if (ball.extra === "b") {
      extras.b += ball.extraRuns || 0
      bowlStat.runs += 0
      batStat.balls += 1
    } else if (ball.extra === "lb") {
      extras.lb += ball.extraRuns || 0
      bowlStat.runs += 0
      batStat.balls += 1
    } else {
      batStat.runs += ball.runs || 0
      batStat.balls += 1
      bowlStat.runs += ball.runs || 0
      if (ball.runs === 4) batStat.fours += 1
      if (ball.runs === 6) batStat.sixes += 1
    }

    if (isLegalBall(ball)) {
      legalBalls += 1
      legalBallsInOver += 1
      bowlStat.legalBalls += 1
    }

    if (ball.isWicket) {
      wickets += 1
      overBuffer.overWickets += 1
      if (BOWLER_CREDITED_WICKET_TYPES.has(ball.wicketType)) bowlStat.wickets += 1
      const outId = ball.wicketBatsmanId || ball.batsmanId
      const outStat = batting.get(outId)
      if (outStat) {
        outStat.isOut = true
        outStat.howOut = ball.wicketType
      }
      fallOfWickets.push({
        score: totalRuns,
        wicketNo: wickets,
        over: formatOvers(legalBalls),
        playerId: outId,
      })
      if (ball.newBatsmanId) {
        ensureBatsman(ball.newBatsmanId)
        battingOrder.push(ball.newBatsmanId)
        if (outId === strikerId) strikerId = ball.newBatsmanId
        else if (outId === nonStrikerId) nonStrikerId = ball.newBatsmanId
      }
    }

    // strike rotation on odd runs (bat runs on normal/no-ball deliveries, or bye/leg-bye runs)
    const rotatingRuns = ball.extra === "wd" ? 0 : ball.extra === "nb" ? ball.runs || 0 : ballTotal
    if (!ball.isWicket && rotatingRuns % 2 === 1) {
      ;[strikerId, nonStrikerId] = [nonStrikerId, strikerId]
    }

    currentBowlerId = ball.bowlerId
    currentOverNo = overBuffer.overNo

    if (isLegalBall(ball) && legalBallsInOver === 6) {
      legalBallsInOver = 0
      currentOverNo += 1
      ;[strikerId, nonStrikerId] = [nonStrikerId, strikerId]
    }
  }

  // Maidens + dot balls per bowler, derived from the completed `overs` groups.
  const maidensByBowler = new Map()
  const dotsByBowler = new Map()
  for (const over of overs) {
    const legalInOver = over.balls.filter(isLegalBall)
    if (legalInOver.length === 6 && over.overRuns === 0) {
      maidensByBowler.set(over.bowlerId, (maidensByBowler.get(over.bowlerId) || 0) + 1)
    }
    for (const ball of over.balls) {
      if (isLegalBall(ball) && (ball.runs || 0) === 0 && !["b", "lb"].includes(ball.extra || "")) {
        dotsByBowler.set(ball.bowlerId, (dotsByBowler.get(ball.bowlerId) || 0) + 1)
      }
    }
  }

  const battingCard = battingOrder.map((id) => ({ playerId: id, ...batting.get(id) }))
  const bowlingCard = [...bowling.entries()].map(([id, stat]) => ({
    playerId: id,
    ...stat,
    maidens: maidensByBowler.get(id) || 0,
    dots: dotsByBowler.get(id) || 0,
  }))

  return {
    totalRuns,
    wickets,
    legalBalls,
    extras,
    battingCard,
    bowlingCard,
    fallOfWickets,
    overs,
    strikerId,
    nonStrikerId,
    currentBowlerId,
    legalBallsInOver,
    allBattedIds: [...batting.keys()],
  }
}

export function ballSymbol(ball) {
  if (ball.isWicket) return "W"
  if (ball.extra === "wd") return "wd"
  if (ball.extra === "nb") return `nb${ball.runs ? "+" + ball.runs : ""}`
  if (ball.extra === "b") return `${ball.extraRuns || 0}b`
  if (ball.extra === "lb") return `${ball.extraRuns || 0}lb`
  return String(ball.runs || 0)
}

export function ballDescription(ball) {
  if (ball.isWicket) return `WICKET (${ball.wicketType})`
  if (ball.extra === "wd") return "Wide"
  if (ball.extra === "nb") return `No ball${ball.runs ? `, ${ball.runs} run${ball.runs === 1 ? "" : "s"}` : ""}`
  if (ball.extra === "b") return `${ball.extraRuns || 0} bye${ball.extraRuns === 1 ? "" : "s"}`
  if (ball.extra === "lb") return `${ball.extraRuns || 0} leg bye${ball.extraRuns === 1 ? "" : "s"}`
  if (!ball.runs) return "Dot ball"
  return `${ball.runs} run${ball.runs === 1 ? "" : "s"}`
}

export function matchResultText(firstInnings, secondInnings, teamAId, teamBId, teamNames, maxWickets = 10) {
  const firstScore = firstInnings.totalRuns
  const secondScore = secondInnings.totalRuns
  const battingSecondId = secondInnings.battingTeamId
  if (secondScore > firstScore) {
    const wicketsLeft = maxWickets - secondInnings.wickets
    return {
      winnerId: battingSecondId,
      desc: `${teamNames[battingSecondId]} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`,
    }
  }
  if (firstScore > secondScore) {
    const runsMargin = firstScore - secondScore
    return {
      winnerId: firstInnings.battingTeamId,
      desc: `${teamNames[firstInnings.battingTeamId]} won by ${runsMargin} run${runsMargin === 1 ? "" : "s"}`,
    }
  }
  return { winnerId: null, desc: "Match tied" }
}
