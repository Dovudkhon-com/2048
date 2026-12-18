export const dayMs = 86_400_000
export const utcDay = (now = Date.now()) => Math.floor(now / dayMs)
export const dateLabel = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10)

// Each spawn uses two draws (empty-cell index, then value). Jump straight
// to the requested pair so reloading and invalid inputs never shift the stream.
export function dailyRandom(day: number, spawn = 0) {
  let state = (day + Math.imul(2 * spawn, 0x9e3779b9)) | 0
  return () => {
    state = (state + 0x9e3779b9) | 0
    let x = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296
  }
}

export type Daily = {
  day: number
  lastFinished: number | null
  streak: number
  longest: number
}

export function restoreDaily(data: Daily | undefined, today: number): Daily {
  if (
    data &&
    Number.isSafeInteger(data.day) &&
    data.day >= 0 &&
    data.day <= today &&
    Number.isSafeInteger(data.streak) &&
    data.streak >= 0 &&
    Number.isSafeInteger(data.longest) &&
    data.longest >= data.streak &&
    (data.lastFinished === null ||
      (Number.isSafeInteger(data.lastFinished) && data.lastFinished <= data.day))
  ) {
    return data
  }
  return { day: today, lastFinished: null, streak: 0, longest: 0 }
}

export function finishDaily(daily: Daily): Daily {
  if (daily.lastFinished === daily.day) return daily
  const streak = daily.lastFinished === daily.day - 1 ? daily.streak + 1 : 1
  return { ...daily, lastFinished: daily.day, streak, longest: Math.max(daily.longest, streak) }
}
