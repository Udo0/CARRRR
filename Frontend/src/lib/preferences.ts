import type { ReportingPeriodType } from '../api/reports'

const REPORT_PERIOD_KEY = 'carrr.report.defaultPeriod'

export function getDefaultReportPeriod(): ReportingPeriodType {
  try {
    return localStorage.getItem(REPORT_PERIOD_KEY) === 'monthly'
      ? 'monthly'
      : 'weekly'
  } catch {
    return 'weekly'
  }
}

export function saveDefaultReportPeriod(
  period: ReportingPeriodType
): boolean {
  try {
    localStorage.setItem(REPORT_PERIOD_KEY, period)
    return true
  } catch {
    return false
  }
}