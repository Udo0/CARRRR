
import { api } from './client'

export const EXPENSE_CATEGORIES = [
  'Maintenance',
  'Spare Parts',
  'Oil Change',
  'License Renewal',
  'Fuel',
  'Cleaning',
  'Other',
] as const

export const EXPENSE_PARTIES = [
  'Company',
  'Driver',
] as const

export const PAYMENT_METHODS = [
  'Cash',
  'InstaPay',
  'Wallet',
] as const

export type ExpenseParty =
  typeof EXPENSE_PARTIES[number]

export interface ExpensePayment {
  expensePaymentId: number
  expenseId: number
  paymentDateTime: string
  paidByParty: string
  paidByDriverId: number | null
  paidByOwnerId: number | null
  amount: number
  paymentMethod: string | null
  notes: string | null
}

export interface ExpenseAllocation {
  expenseAllocationId: number
  expenseId: number
  responsibleParty: string
  responsibleDriverId: number | null
  responsibleOwnerId: number | null
  amount: number
  notes: string | null
}

export interface Expense {
  expenseId: number
  vehicleId: number
  vehicleName: string
  expenseDate: string
  expenseCategory: string
  description: string | null

  totalAmount: number
  totalPaid: number
  companyPaid: number
  driverPaid: number
  ownerPaid: number
  remainingAmount: number

  totalAllocated: number
  unallocatedAmount: number

  notes: string | null
  createdAt: string

  payments: ExpensePayment[]
  allocations: ExpenseAllocation[]
}

export interface ExpenseRequest {
  requestId?: string
  vehicleId: number
  expenseDate: string
  expenseCategory: string
  description: string | null
  totalAmount: number
  notes: string | null
}

export interface ExpensePaymentRequest {
  requestId?: string
  paymentDateTime: string
  paidByParty: ExpenseParty
  paidByDriverId: number | null
  paidByOwnerId: null
  amount: number
  paymentMethod: string | null
  notes: string | null
}

export interface ExpenseAllocationRequest {
  requestId?: string
  responsibleParty: ExpenseParty
  responsibleDriverId: number | null
  responsibleOwnerId: null
  amount: number
  notes: string | null
}

export async function getExpenses(
  signal?: AbortSignal
): Promise<Expense[]> {
  const response = await api.get<Expense[]>(
    '/expenses',
    { signal }
  )

  return response.data
}

export async function getExpense(
  expenseId: number,
  signal?: AbortSignal
): Promise<Expense> {
  const response = await api.get<Expense>(
    `/expenses/${expenseId}`,
    { signal }
  )

  return response.data
}

export async function getVehicleExpenses(
  vehicleId: number,
  signal?: AbortSignal
): Promise<Expense[]> {
  const response = await api.get<Expense[]>(
    `/expenses/vehicle/${vehicleId}`,
    { signal }
  )

  return response.data
}

export async function createExpense(
  request: ExpenseRequest
): Promise<Expense> {
  const response = await api.post<Expense>(
    '/expenses',
    request
  )

  return response.data
}

export async function updateExpense(
  expenseId: number,
  request: ExpenseRequest
): Promise<Expense> {
  const response = await api.put<Expense>(
    `/expenses/${expenseId}`,
    request
  )

  return response.data
}

export async function addExpensePayment(
  expenseId: number,
  request: ExpensePaymentRequest
): Promise<Expense> {
  const response = await api.post<Expense>(
    `/expenses/${expenseId}/payments`,
    request
  )

  return response.data
}

export async function addExpenseAllocation(
  expenseId: number,
  request: ExpenseAllocationRequest
): Promise<Expense> {
  const response = await api.post<Expense>(
    `/expenses/${expenseId}/allocations`,
    request
  )

  return response.data
}
