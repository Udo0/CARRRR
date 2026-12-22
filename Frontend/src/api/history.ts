import { api } from './client'
import type { Vehicle } from './vehicles'
import type { Assignment } from './assignments'
import type { Agreement } from './agreements'
import type { DailyRecord } from './daily-records'
import type { Expense } from './expenses'

export interface VehicleHistory {
  vehicle: Vehicle
  assignments: Assignment[]
  agreements: Agreement[]
  dailyRecords: DailyRecord[]
  expenses: Expense[]
}

export async function getVehicleHistory(
  id: number,
  signal?: AbortSignal
): Promise<VehicleHistory> {
  const response = await api.get<VehicleHistory>(
    `/history/vehicle/${id}`,
    { signal }
  )

  return response.data
}