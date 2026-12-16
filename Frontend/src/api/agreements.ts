
import { api } from './client'
import type { DriverAgreement } from './drivers'

export type Agreement = DriverAgreement

export const WEEKLY_OFF_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
  'Not Fixed',
] as const

export type WeeklyOffDay = typeof WEEKLY_OFF_DAYS[number]

export interface AgreementTermsRequest {
  dailyRent: number
  weeklyOffDay: WeeklyOffDay
  startDate: string
  notes: string | null
}

export interface AgreementRequest extends AgreementTermsRequest {
  assignmentId: number
}

export interface EndAgreementRequest {
  endDate: string
}

export async function getAgreements(signal?: AbortSignal) {
  const response = await api.get<Agreement[]>(
    '/agreements',
    { signal }
  )
  return response.data
}

export async function getActiveAgreements(signal?: AbortSignal) {
  const response = await api.get<Agreement[]>(
    '/agreements/active',
    { signal }
  )
  return response.data
}

export async function getAgreement(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<Agreement>(
    `/agreements/${id}`,
    { signal }
  )
  return response.data
}

export async function getAssignmentAgreements(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<Agreement[]>(
    `/agreements/assignment/${id}`,
    { signal }
  )
  return response.data
}

export async function createAgreement(data: AgreementRequest) {
  const response = await api.post<Agreement>(
    '/agreements',
    data
  )
  return response.data
}

export async function endAgreement(
  id: number,
  data: EndAgreementRequest
) {
  const response = await api.put<Agreement>(
    `/agreements/${id}/end`,
    data
  )
  return response.data
}

export async function renewAgreement(
  id: number,
  data: AgreementTermsRequest
) {
  const response = await api.post<Agreement>(
    `/agreements/${id}/renew`,
    data
  )
  return response.data
}
