
import { api } from './client'

export const DAY_STATUSES = [
  'Working Day',
  'Off Day',
  'Maintenance Day',
  'Absent',
] as const

export const RENT_RESPONSIBILITIES = [
  'Driver',
  'Company',
] as const

export type DayStatus =
  (typeof DAY_STATUSES)[number]

export type RentResponsibility =
  (typeof RENT_RESPONSIBILITIES)[number]

export interface DailyRecord {
  dailyRecordId: number
  vehicleId: number
  agreementId: number | null
  driverId: number | null

  vehicleName: string
  driverName: string | null

  recordDate: string
  dayStatus: DayStatus

  agreementRate: number | null
  rentDue: number
  amountPaid: number

  rentResponsibility: RentResponsibility
  rentShortfall: number

  notes: string | null
  createdAt: string
}

export interface DailyRecordRequest {
  vehicleId: number
  recordDate: string
  dayStatus: DayStatus
  rentDue: number | null
  amountPaid: number
  rentResponsibility: RentResponsibility
  notes: string | null
}

export interface DailyRecordFilters {
  vehicleId?: number
  driverId?: number
  from?: string
  to?: string
}

export async function getDailyRecords(
  filters: DailyRecordFilters = {},
  signal?: AbortSignal
): Promise<DailyRecord[]> {
  const response = await api.get<DailyRecord[]>(
    '/daily-records',
    {
      params: {
        vehicleId: filters.vehicleId,
        driverId: filters.driverId,
        from: filters.from,
        to: filters.to,
      },
      signal,
    }
  )

  return response.data
}

export async function getDailyRecord(
  id: number,
  signal?: AbortSignal
): Promise<DailyRecord> {
  const response = await api.get<DailyRecord>(
    `/daily-records/${id}`,
    { signal }
  )

  return response.data
}

export async function getVehicleDailyRecords(
  vehicleId: number,
  signal?: AbortSignal
): Promise<DailyRecord[]> {
  const response = await api.get<DailyRecord[]>(
    `/daily-records/vehicle/${vehicleId}`,
    { signal }
  )

  return response.data
}

export async function getDriverDailyRecords(
  driverId: number,
  signal?: AbortSignal
): Promise<DailyRecord[]> {
  const response = await api.get<DailyRecord[]>(
    `/daily-records/driver/${driverId}`,
    { signal }
  )

  return response.data
}

export async function createDailyRecord(
  request: DailyRecordRequest
): Promise<DailyRecord> {
  const response = await api.post<DailyRecord>(
    '/daily-records',
    request
  )

  return response.data
}

export async function updateDailyRecord(
  id: number,
  request: DailyRecordRequest
): Promise<DailyRecord> {
  const response = await api.put<DailyRecord>(
    `/daily-records/${id}`,
    request
  )

  return response.data
}
