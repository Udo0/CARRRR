
import { api } from './client'

export interface VehicleDashboard {
  vehicleId: number
  vehicleName: string
  rentDue: number
  amountPaid: number
  driverRentShortfall: number
  companyExpensePaid: number
  maintenancePaid: number
  companyMaintenancePaid: number
  collectionRate: number
}

export interface DashboardData {
  monthStart: string
  rentDue: number
  amountPaid: number
  driverRentShortfall: number
  companyExpensePaid: number
  maintenancePaid: number
  companyMaintenancePaid: number
  collectionRate: number
  outstandingDriverDebt: number
  companyOwesDrivers: number
  driversWithDebt: number
  yellowAlerts: number
  redAlerts: number
  vehicles: VehicleDashboard[]
}

export interface RevenueForecast {
  year: number
  month: number
  asOfDate: string
  expectedMonthlyRevenue: number
  actualCollectedRevenue: number
  outstandingRent: number
  remainingExpectedRevenue: number
  unrecordedExpectedRevenue: number
  pendingDailyRecords: number
}

export async function getDashboard(
  year: number,
  month: number,
  signal?: AbortSignal
) {
  const response = await api.get<DashboardData>(
    '/dashboard',
    { params: { year, month }, signal }
  )

  return response.data
}

export async function getRevenueForecast(
  year: number,
  month: number,
  signal?: AbortSignal
) {
  const response = await api.get<RevenueForecast>(
    '/dashboard/revenue-forecast',
    { params: { year, month }, signal }
  )

  return response.data
}
