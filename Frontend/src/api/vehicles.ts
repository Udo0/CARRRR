import { api } from './client'

export interface Vehicle {
  vehicleId: number
  brand: string | null
  model: string | null
  vehicleYear: number | null
  licensePlate: string | null
  chassisNumber: string | null
  engineNumber: string | null
  licenseExpiryDate: string | null
  ownershipType: string | null
  isArchived: boolean
  archivedAt: string | null
}

export interface VehicleRequest {
  brand: string
  model: string
  vehicleYear: number
  licensePlate: string
  chassisNumber: string
  engineNumber: string
  licenseExpiryDate: string
}

export async function getVehicles(signal?: AbortSignal) {
  const response = await api.get<Vehicle[]>('/vehicles', { signal })
  return response.data
}

export async function createVehicle(data: VehicleRequest) {
  const response = await api.post<Vehicle>('/vehicles', data)
  return response.data
}

export async function updateVehicle(id: number, data: VehicleRequest) {
  const response = await api.put<Vehicle>(`/vehicles/${id}`, data)
  return response.data
}

export async function deleteVehicle(id: number) {
  await api.delete(`/vehicles/${id}`)
}

export async function archiveVehicle(id: number) {
  await api.patch(`/vehicles/${id}/archive`)
}

export async function restoreVehicle(id: number) {
  await api.patch(`/vehicles/${id}/restore`)
}
