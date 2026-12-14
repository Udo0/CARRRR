import { api } from './client'
import type { Vehicle } from './vehicles'

export interface VehicleHistory {
  vehicle: Vehicle
  assignments: Record<string, unknown>[]
  agreements: Record<string, unknown>[]
  dailyRecords: Record<string, unknown>[]
  expenses: Record<string, unknown>[]
}

export async function getVehicleHistory(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<VehicleHistory>(
    `/history/vehicle/${id}`,
    { signal }
  )

  return response.data
}