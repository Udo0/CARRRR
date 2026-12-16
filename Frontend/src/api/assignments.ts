
import { api } from './client'
import type { DriverAssignment } from './drivers'

export type Assignment = DriverAssignment

export interface AssignmentRequest {
  vehicleId: number
  driverId: number
  startDateTime: string
}

export interface EndAssignmentRequest {
  endDateTime: string
}

export async function getAssignments(signal?: AbortSignal) {
  const response = await api.get<Assignment[]>(
    '/assignments',
    { signal }
  )
  return response.data
}

export async function getActiveAssignments(signal?: AbortSignal) {
  const response = await api.get<Assignment[]>(
    '/assignments/active',
    { signal }
  )
  return response.data
}

export async function getVehicleAssignments(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<Assignment[]>(
    `/assignments/vehicle/${id}`,
    { signal }
  )
  return response.data
}

export async function getDriverAssignments(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<Assignment[]>(
    `/assignments/driver/${id}`,
    { signal }
  )
  return response.data
}

export async function createAssignment(data: AssignmentRequest) {
  const response = await api.post<Assignment>(
    '/assignments',
    data
  )
  return response.data
}

export async function endAssignment(
  id: number,
  data: EndAssignmentRequest
) {
  const response = await api.put<Assignment>(
    `/assignments/${id}/end`,
    data
  )
  return response.data
}
