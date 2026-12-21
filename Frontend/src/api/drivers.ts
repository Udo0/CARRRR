import { api } from './client'

export interface Driver {
  driverId: number
  fullName: string
  mobileNumber: string
  nationalId: string | null
  address: string | null
  emergencyContact: string | null
  licenseNumber: string
  licenseExpiryDate: string | null
  isArchived: boolean
  archivedAt: string | null
}

export interface DriverRequest {
  fullName: string
  mobileNumber: string
  nationalId: string | null
  address: string | null
  emergencyContact: string | null
  licenseNumber: string
  licenseExpiryDate: string | null
}

export interface DriverAssignment {
  assignmentId: number
  vehicleId: number
  driverId: number
  driverName: string
  vehicleName: string
  startDateTime: string
  endDateTime: string | null
}

export interface DriverDebt {
  driverId: number
  fullName: string
  balance: number
  status: 'DriverOwesCompany' | 'CompanyOwesDriver' | 'Settled'
  alertLevel: 'Red' | 'Yellow' | 'None'
}

export interface DriverAgreement {
  agreementId: number
  assignmentId: number
  vehicleId: number
  driverId: number
  driverName: string
  vehicleName: string
  dailyRent: number
  weeklyOffDay: string
  startDate: string
  endDate: string | null
  notes: string | null
}

export interface DriverDebtTransaction {
  transactionId: number
  driverId: number
  transactionDate: string
  transactionType: string
  amount: number
  reason: string
  notes: string | null
  sourceType: string | null
  sourceDailyRecordId: number | null
  createdAt: string
}

export interface DriverDailyRecord {
  dailyRecordId: number
  vehicleId: number
  agreementId: number | null
  driverId: number | null
  vehicleName: string
  driverName: string | null
  recordDate: string
  dayStatus: string
  agreementRate: number | null
  rentDue: number
  amountPaid: number
  rentResponsibility: string
  rentShortfall: number
  notes: string | null
  createdAt: string
}

export interface DriverHistory {
  driver: Driver
  assignments: DriverAssignment[]
  agreements: DriverAgreement[]
  dailyRecords: DriverDailyRecord[]
  debtBalance: DriverDebt | null
  debtTransactions: DriverDebtTransaction[]
}

export async function getDrivers(signal?: AbortSignal) {
  const response = await api.get<Driver[]>('/drivers', { signal })
  return response.data
}

export async function getDriver(id: number, signal?: AbortSignal) {
  const response = await api.get<Driver>(`/drivers/${id}`, { signal })
  return response.data
}

export async function createDriver(data: DriverRequest) {
  const response = await api.post<Driver>('/drivers', data)
  return response.data
}

export async function updateDriver(id: number, data: DriverRequest) {
  const response = await api.put<Driver>(`/drivers/${id}`, data)
  return response.data
}

export async function archiveDriver(id: number) {
  await api.patch(`/drivers/${id}/archive`)
}

export async function restoreDriver(id: number) {
  await api.patch(`/drivers/${id}/restore`)
}

export async function getActiveDriverAssignments(signal?: AbortSignal) {
  const response = await api.get<DriverAssignment[]>(
    '/assignments/active',
    { signal }
  )
  return response.data
}

export async function getDriverDebts(signal?: AbortSignal) {
  const response = await api.get<DriverDebt[]>('/debts', { signal })
  return response.data
}

export async function getDriverHistory(
  id: number,
  signal?: AbortSignal
) {
  const response = await api.get<DriverHistory>(
    `/history/driver/${id}`,
    { signal }
  )
  return response.data
}