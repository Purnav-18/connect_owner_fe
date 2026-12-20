export const WEEK_DAYS = [
  { key: 'monday', label: 'Monday', shortLabel: 'Mon' },
  { key: 'tuesday', label: 'Tuesday', shortLabel: 'Tue' },
  { key: 'wednesday', label: 'Wednesday', shortLabel: 'Wed' },
  { key: 'thursday', label: 'Thursday', shortLabel: 'Thu' },
  { key: 'friday', label: 'Friday', shortLabel: 'Fri' },
  { key: 'saturday', label: 'Saturday', shortLabel: 'Sat' },
  { key: 'sunday', label: 'Sunday', shortLabel: 'Sun' },
]

export function createEmptyDay(day) {
  return {
    day,
    morningOpen: '',
    morningClose: '',
    eveningOpen: '',
    eveningClose: '',
  }
}

export function createEmptyWeeklySchedule() {
  return WEEK_DAYS.map(({ key }) => createEmptyDay(key))
}

export function normalizeWeeklySchedule(rawSchedule) {
  if (!Array.isArray(rawSchedule)) {
    return createEmptyWeeklySchedule()
  }

  const byDay = new Map(
    rawSchedule
      .filter((item) => item && typeof item === 'object' && item.day)
      .map((item) => [item.day, item]),
  )

  return WEEK_DAYS.map(({ key }) => {
    const existing = byDay.get(key)
    return {
      day: key,
      morningOpen: existing?.morningOpen || '',
      morningClose: existing?.morningClose || '',
      eveningOpen: existing?.eveningOpen || '',
      eveningClose: existing?.eveningClose || '',
    }
  })
}

export function hasAnySchedule(schedule) {
  return (
    Array.isArray(schedule) &&
    schedule.some(
      (entry) =>
        entry?.morningOpen || entry?.morningClose || entry?.eveningOpen || entry?.eveningClose,
    )
  )
}

function parseMinutes(value) {
  const match = typeof value === 'string' ? value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/) : null
  if (!match) {
    return null
  }
  return Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10)
}

export function getSlotMinutes(openTime, closeTime) {
  const start = parseMinutes(openTime)
  const end = parseMinutes(closeTime)
  if (start === null || end === null || end <= start) {
    return 0
  }
  return end - start
}

export function getDayTotalMinutes(entry) {
  if (!entry) {
    return 0
  }
  return (
    getSlotMinutes(entry.morningOpen, entry.morningClose) +
    getSlotMinutes(entry.eveningOpen, entry.eveningClose)
  )
}

export function getWeekTotalMinutes(schedule) {
  if (!Array.isArray(schedule)) {
    return 0
  }
  return schedule.reduce((total, entry) => total + getDayTotalMinutes(entry), 0)
}

export function formatDuration(totalMinutes, emptyLabel = 'Closed') {
  if (!totalMinutes || totalMinutes <= 0) {
    return emptyLabel
  }
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`
  }
  if (hours > 0) {
    return `${hours}h`
  }
  return `${minutes}m`
}

export function formatTime12h(time24) {
  const totalMinutes = parseMinutes(time24)
  if (totalMinutes === null) {
    return ''
  }
  const hours24 = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const suffix = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 || 12
  return `${hours12}:${String(minutes).padStart(2, '0')} ${suffix}`
}

export function formatTimeRange(openTime, closeTime) {
  const start = formatTime12h(openTime)
  const end = formatTime12h(closeTime)
  if (!start || !end) {
    return '—'
  }
  return `${start} – ${end}`
}
