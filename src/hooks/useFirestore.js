import { useEffect, useState } from "react"
import { subscribeDoc, subscribeInnings, subscribeWhere } from "../firebase"
import { computeLeaderboard, computePlayerCareer, computePointsTable } from "../lib/aggregate"

export function useDoc(path, id) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!id) {
      setData(null)
      return
    }
    setData(undefined)
    return subscribeDoc(path, id, setData)
  }, [path, id])
  return data
}

export function useWhere(path, field, value, orderField) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!value) {
      setData([])
      return
    }
    setData(undefined)
    return subscribeWhere(path, field, value, setData, orderField)
  }, [path, field, value, orderField])
  return data
}

export function useLeaderboard(matches) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!matches) return
    setData(undefined)
    let cancelled = false
    computeLeaderboard(matches).then((result) => {
      if (!cancelled) setData(result)
    })
    return () => {
      cancelled = true
    }
  }, [matches])
  return data
}

export function usePointsTable(teams, matches, players, tournament) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!teams || !matches || !players || !tournament) return
    setData(undefined)
    let cancelled = false
    computePointsTable(teams, matches, players, tournament).then((result) => {
      if (!cancelled) setData(result)
    })
    return () => {
      cancelled = true
    }
  }, [teams, matches, players, tournament])
  return data
}

export function usePlayerCareer(playerId, matches) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!playerId || !matches) return
    setData(undefined)
    let cancelled = false
    computePlayerCareer(playerId, matches).then((result) => {
      if (!cancelled) setData(result)
    })
    return () => {
      cancelled = true
    }
  }, [playerId, matches])
  return data
}

export function useInnings(matchId) {
  const [data, setData] = useState(undefined)
  useEffect(() => {
    if (!matchId) {
      setData([])
      return
    }
    setData(undefined)
    return subscribeInnings(matchId, setData)
  }, [matchId])
  return data
}
