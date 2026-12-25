import { getCategoryLabel } from '../constants/categories.js'
import {
  WEEK_DAYS,
  formatTimeRange,
  getDayTotalMinutes,
  hasAnySchedule,
  normalizeWeeklySchedule,
} from '../constants/schedule.js'
import { formatRegionLocation } from './sanitize.js'

export function buildScheduleLines(weeklySchedule) {
  if (!hasAnySchedule(weeklySchedule)) {
    return []
  }

  const normalized = normalizeWeeklySchedule(weeklySchedule)
  return WEEK_DAYS.map((dayInfo, index) => {
    const entry = normalized[index]
    const totalMinutes = getDayTotalMinutes(entry)
    if (totalMinutes === 0) {
      return `  - ${dayInfo.shortLabel}: Closed`
    }
    const morning = formatTimeRange(entry.morningOpen, entry.morningClose)
    const evening = formatTimeRange(entry.eveningOpen, entry.eveningClose)
    const slots = [morning, evening].filter((slot) => slot && slot !== '—')
    return `  - ${dayInfo.shortLabel}: ${slots.join(' | ')}`
  })
}

export function buildStructuredShareText(account, shareUrl, locationHref) {
  if (!account) {
    return ''
  }

  const isVehicle = ['vehicle', 'car', 'bike'].includes(account?.category)
  const lines = [
    `*Connect Owner Card (CO ID ${account.serialNumber})*`,
    `Category: ${getCategoryLabel(account.category)}`,
    `Name: ${account.ownerName}`,
    `Contact: ${account.contactNumber}`,
    ...(account.emergencyNumber
      ? [`Emergency (Call only in emergency): ${account.emergencyNumber}`]
      : []),
  ]

  if (isVehicle) {
    if (account.vehicleNumber) {
      lines.push(`Vehicle No: ${account.vehicleNumber}`)
    }
  } else {
    if (account.propertyNumber) {
      lines.push(`Property No: ${account.propertyNumber}`)
    }
    if (account.propertyAddress) {
      lines.push(`Address: ${account.propertyAddress}`)
    }
    if (locationHref) {
      lines.push(`Location: ${locationHref}`)
    }
    const scheduleLines = buildScheduleLines(account.weeklySchedule)
    if (scheduleLines.length > 0) {
      lines.push('Opening Hours:', ...scheduleLines)
    }
  }

  if (account.category === 'doctor' && account.websiteUrl) {
    lines.push(`Official Website: ${account.websiteUrl}`)
  }

  if (account.addressLine) {
    lines.push(`Address Line: ${account.addressLine}`)
  }
  const regionLine = formatRegionLocation(account)
  if (regionLine) {
    lines.push(`Area / PIN: ${regionLine}`)
  }

  lines.push(
    '',
    'For more details, scan the QR code on the sticker or visit:',
    shareUrl,
  )
  return lines.join('\n')
}
