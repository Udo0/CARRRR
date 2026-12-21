import { api } from './client'

// ============================================================
// REPORTING TYPES
// ============================================================

export type ReportingPeriodType = 'weekly' | 'monthly'

export interface ReportingPeriodDto {
  periodType: ReportingPeriodType
  periodStart: string
  periodEnd: string
  scheduledPeriodEnd: string
  isPartialPeriod: boolean
  calendarDays: number
}

export interface PeriodAttendanceDto {
  recordedDays: number
  workedDays: number
  offDays: number
  maintenanceDays: number
  absentDays: number
  notRecordedDays: number
}

export interface PeriodCashFlowDto {
  rentDue: number
  rentalCollections: number
  driverRentShortfall: number
  debtCollections: number
  companyRefunds: number
  maintenancePaid: number
  otherExpensesPaid: number
  totalCompanyExpenses: number
  totalCashInflows: number
  totalCashOutflows: number
  netCashFlow: number
  collectionRate: number | null
}

export interface PeriodDebtSummaryDto {
  openingDriverReceivables: number
  openingCompanyLiabilities: number
  closingDriverReceivables: number
  closingCompanyLiabilities: number
  openingNetBalance: number
  closingNetBalance: number
  netBalanceMovement: number
}

export interface PeriodVehicleReportDto {
  vehicleId: number
  vehicleName: string
  isArchived: boolean
  rentDue: number
  rentalCollections: number
  driverRentShortfall: number
  maintenancePaid: number
  otherExpensesPaid: number
  netVehicleCashFlow: number
  attendance: PeriodAttendanceDto
}

export interface PeriodFleetReportDto {
  period: ReportingPeriodDto
  cashFlow: PeriodCashFlowDto
  attendance: PeriodAttendanceDto
  debt: PeriodDebtSummaryDto
  vehicles: PeriodVehicleReportDto[]
}

export interface DriverPeriodReportingDto {
  driverId: number
  driverName: string
  isArchived: boolean
  period: ReportingPeriodDto
  attendance: PeriodAttendanceDto
  rentDue: number
  rentalCollections: number
  driverRentShortfall: number
  openingDebtBalance: number
  closingDebtBalance: number
  debtCollections: number
  companyRefunds: number
  automaticRentAdjustments: number
  manualAdjustments: number
  netDebtMovement: number
  collectionRate: number | null
}

export interface FleetCashFlowDto {
  monthStart: string
  rentalCollections: number
  debtCollections: number
  companyRefunds: number
  maintenancePaid: number
  otherExpensesPaid: number
  totalCompanyExpenses: number
  totalCashInflows: number
  totalCashOutflows: number
  netCashFlow: number
}

export interface FleetFinancialReportDto {
  year: number
  month: number
  periodStart: string
  periodEnd: string
  balanceAsOfDate: string
  cashFlow: FleetCashFlowDto
  openingDriverReceivables: number
  openingCompanyLiabilities: number
  closingDriverReceivables: number
  closingCompanyLiabilities: number
  openingNetDebtBalance: number
  closingNetDebtBalance: number
}

export interface DriverFinancialReportDto {
  driverId: number
  driverName: string
  year: number
  month: number
  rentDue: number
  rentCollected: number
  rentShortfall: number
  workedDays: number
  offDays: number
  absentDays: number
  maintenanceDays: number
  openingDebtBalance: number
  closingDebtBalance: number
  debtCollections: number
  companyRefunds: number
  automaticRentAdjustments: number
  manualAdjustments: number
  netDebtMovement: number
}

export interface VehicleFinancialReportDto {
  vehicleId: number
  vehicleName: string
  isArchived: boolean
  year: number
  month: number
  periodStart: string
  periodEnd: string
  rentDue: number
  rentalCollections: number
  driverRentShortfall: number
  totalExpensePaid: number
  companyExpensePaid: number
  driverExpensePaid: number
  ownerExpensePaid: number
  otherPartyExpensePaid: number
  companyMaintenancePaid: number
  companyOtherExpensesPaid: number
  recordedDays: number
  workedDays: number
  offDays: number
  maintenanceDays: number
  absentDays: number
  netVehicleCashFlow: number
  collectionRate: number | null
}

export interface MaintenanceExpenseReportDto {
  expenseId: number
  vehicleId: number
  vehicleName: string
  expenseDate: string
  expenseCategory: string
  description: string | null
  totalAmount: number
  paidBeforePeriod: number
  paidDuringPeriod: number
  companyPaidDuringPeriod: number
  driverPaidDuringPeriod: number
  ownerPaidDuringPeriod: number
  otherPartyPaidDuringPeriod: number
  totalPaidAsOfPeriodEnd: number
  outstandingAsOfPeriodEnd: number
}

export interface MaintenanceReportDto {
  year: number
  month: number
  periodStart: string
  periodEnd: string
  vehicleId: number | null
  newMaintenanceCosts: number
  totalMaintenancePaid: number
  companyMaintenancePaid: number
  driverMaintenancePaid: number
  ownerMaintenancePaid: number
  otherPartyMaintenancePaid: number
  outstandingMaintenanceAsOfPeriodEnd: number
  expenses: MaintenanceExpenseReportDto[]
}

export interface ShareableReportDto {
  title: string
  scope: string
  period: ReportingPeriodDto
  text: string
}

// ============================================================
// QUERY PARAMETERS
// ============================================================

export interface MonthlyReportParams {
  year?: number
  month?: number
  signal?: AbortSignal
}

export interface PeriodReportParams {
  periodType?: ReportingPeriodType
  referenceDate?: string
  signal?: AbortSignal
}

export interface MaintenanceReportParams extends MonthlyReportParams {
  vehicleId?: number
}

// ============================================================
// REPORTING API
// ============================================================

export const reportsApi = {
  getFleet(params: MonthlyReportParams = {}) {
    const { signal, ...query } = params

    return api.get<FleetFinancialReportDto>(
      '/reports/fleet',
      { params: query, signal }
    )
  },

  getDrivers(params: MonthlyReportParams = {}) {
    const { signal, ...query } = params

    return api.get<DriverFinancialReportDto[]>(
      '/reports/drivers',
      { params: query, signal }
    )
  },

  getVehicles(params: MonthlyReportParams = {}) {
    const { signal, ...query } = params

    return api.get<VehicleFinancialReportDto[]>(
      '/reports/vehicles',
      { params: query, signal }
    )
  },

  getMaintenance(params: MaintenanceReportParams = {}) {
    const { signal, ...query } = params

    return api.get<MaintenanceReportDto>(
      '/reports/maintenance',
      { params: query, signal }
    )
  },

  getPeriod(params: PeriodReportParams = {}) {
    const { signal, ...query } = params

    return api.get<PeriodFleetReportDto>(
      '/reports/period',
      { params: query, signal }
    )
  },

  getDriverPeriod(
    driverId: number,
    params: PeriodReportParams = {}
  ) {
    const { signal, ...query } = params

    return api.get<DriverPeriodReportingDto>(
      `/reports/period/driver/${driverId}`,
      { params: query, signal }
    )
  },

  getShareableFleet(params: PeriodReportParams = {}) {
    const { signal, ...query } = params

    return api.get<ShareableReportDto>(
      '/reports/share/fleet',
      { params: query, signal }
    )
  },

  getShareableVehicle(
    vehicleId: number,
    params: PeriodReportParams = {}
  ) {
    const { signal, ...query } = params

    return api.get<ShareableReportDto>(
      `/reports/share/vehicle/${vehicleId}`,
      { params: query, signal }
    )
  },

  getShareableDriver(
    driverId: number,
    params: PeriodReportParams = {}
  ) {
    const { signal, ...query } = params

    return api.get<ShareableReportDto>(
      `/reports/share/driver/${driverId}`,
      { params: query, signal }
    )
  },
}
