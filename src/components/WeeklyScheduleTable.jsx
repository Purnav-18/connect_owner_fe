import {
  WEEK_DAYS,
  formatDuration,
  formatTimeRange,
  getDayTotalMinutes,
  getWeekTotalMinutes,
  hasAnySchedule,
  normalizeWeeklySchedule,
} from '../constants/schedule.js'

function WeeklyScheduleTable({ schedule, compact = false }) {
  if (!hasAnySchedule(schedule)) {
    return null
  }

  const normalized = normalizeWeeklySchedule(schedule)
  const weekMinutes = getWeekTotalMinutes(normalized)

  return (
    <section
      className={`weekly-schedule-card ${compact ? 'compact' : ''}`}
      aria-label="Weekly opening hours"
    >
      <div className="weekly-schedule-header">
        <h4>Weekly schedule</h4>
        <span className="weekly-total-badge">
          {formatDuration(weekMinutes, '0h')} / week
        </span>
      </div>
      <div className="weekly-schedule-wrap">
        <table className="weekly-schedule-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Morning</th>
              <th scope="col">Evening</th>
              <th scope="col">Open</th>
            </tr>
          </thead>
          <tbody>
            {WEEK_DAYS.map((dayInfo, index) => {
              const entry = normalized[index]
              const dayMinutes = getDayTotalMinutes(entry)
              return (
                <tr key={dayInfo.key} className={dayMinutes === 0 ? 'schedule-row-closed' : ''}>
                  <td>{compact ? dayInfo.shortLabel : dayInfo.label}</td>
                  <td>{formatTimeRange(entry.morningOpen, entry.morningClose)}</td>
                  <td>{formatTimeRange(entry.eveningOpen, entry.eveningClose)}</td>
                  <td>
                    <span className={`schedule-duration ${dayMinutes === 0 ? 'closed' : ''}`}>
                      {formatDuration(dayMinutes, 'Closed')}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default WeeklyScheduleTable
