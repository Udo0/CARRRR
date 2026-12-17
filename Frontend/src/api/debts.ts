import { api } from './client'

export type DebtStatus =
  | 'DriverOwesCompany'
  | 'CompanyOwesDriver'
  | 'Settled'

export type DebtAlertLevel =
  | 'Red'
  | 'Yellow'
  | 'None'

export type DebtTransactionType =
  | 'DriverOwesCompany'
  | 'CompanyOwesDriver'

export type DebtSettlementType =
  | 'DriverSettlement'
  | 'CompanySettlement'

export type DebtOperationType =
  | 'ManualAdjustment'
  | 'DriverSettlement'
  | 'CompanySettlement'

export const DEBT_PAYMENT_METHODS = [
  'Cash',
  'InstaPay',
  'Wallet',
] as const

export type DebtPaymentMethod =
  typeof DEBT_PAYMENT_METHODS[number]

export interface DriverDebt {
  driverId: number
  fullName: string
  balance: number
  status: DebtStatus
  alertLevel: DebtAlertLevel
}

export interface DebtTransaction {
  transactionId: number
  driverId: number
  transactionDate: string
  transactionType: DebtTransactionType
  amount: number
  reason: string
  notes: string | null
  sourceType: string | null
  sourceDailyRecordId: number | null
  createdAt: string
  requestId: string | null
  operationType: DebtOperationType | null
  paymentMethod: DebtPaymentMethod | null
}

export interface CreateDebtTransactionRequest {
  requestId: string
  driverId: number
  transactionDate: string
  transactionType: DebtTransactionType
  amount: number
  reason: string
  notes: string | null
}

export interface CreateDebtSettlementRequest {
  requestId: string
  driverId: number
  transactionDate: string
  settlementType: DebtSettlementType
  amount: number
  paymentMethod: DebtPaymentMethod
  notes: string | null
}

export interface DebtSettlementResult {
  transaction: DebtTransaction
  currentBalance: number
  isReplay: boolean
}

// Retrieve all driver balances

export async function getDebts(
  signal?: AbortSignal
): Promise<DriverDebt[]> {
  const response = await api.get<DriverDebt[]>(
    '/debts',
    { signal }
  )

  return response.data
}

// Retrieve a single driver's current balance

export async function getDebt(
  driverId: number,
  signal?: AbortSignal
): Promise<DriverDebt> {
  const response = await api.get<DriverDebt>(
    `/debts/${driverId}`,
    { signal }
  )

  return response.data
}

// Retrieve the append-only transaction history

export async function getDebtTransactions(
  driverId: number,
  signal?: AbortSignal
): Promise<DebtTransaction[]> {
  const response = await api.get<DebtTransaction[]>(
    `/debts/${driverId}/transactions`,
    { signal }
  )

  return response.data
}

// Create a manual financial adjustment

export async function createDebtTransaction(
  request: CreateDebtTransactionRequest
): Promise<DebtTransaction> {
  const response = await api.post<DebtTransaction>(
    '/debts/transactions',
    request
  )

  return response.data
}

// Collect a driver payment or issue a company refund

export async function createDebtSettlement(
  request: CreateDebtSettlementRequest
): Promise<DebtSettlementResult> {
  const response = await api.post<DebtSettlementResult>(
    '/debts/settlements',
    request
  )

  return response.data
}