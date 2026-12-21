import type {
  ExpenseRequest,
  ExpensePaymentRequest,
  ExpenseAllocationRequest,
} from '../api/expenses'

export const EXPENSE_PENDING_KEY =
  'carrr.expenses.pending.v1'

type Identified<T> = T & {
  requestId: string
}

export type PendingExpense =
  | {
      version: 1
      kind: 'create'
      expenseId: null
      request: Identified<ExpenseRequest>
    }
  | {
      version: 1
      kind: 'update'
      expenseId: number
      request: Identified<ExpenseRequest>
    }
  | {
      version: 1
      kind: 'payment'
      expenseId: number
      request: Identified<ExpensePaymentRequest>
    }
  | {
      version: 1
      kind: 'allocation'
      expenseId: number
      request: Identified<ExpenseAllocationRequest>
    }

type PendingStorage = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem'
>

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
}

function isId(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= 2147483647
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= 99999999.99 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.00001
}

function isText(value: unknown, max: number): boolean {
  return value === null ||
    (typeof value === 'string' && value.length <= max)
}

function isParty(
  party: unknown,
  driverId: unknown,
  ownerId: unknown
): boolean {
  return ownerId === null &&
    (
      (party === 'Company' && driverId === null) ||
      (party === 'Driver' && isId(driverId))
    )
}

function invalid(): never {
  throw new Error('Invalid pending expense operation.')
}

export function decodePendingExpense(
  raw: string
): PendingExpense {
  const value: unknown = JSON.parse(raw)

  if (!isObject(value) || value.version !== 1) {
    return invalid()
  }

  const request = value.request

  if (
    !isObject(request) ||
    typeof request.requestId !== 'string' ||
    !uuidPattern.test(request.requestId) ||
    !isText(request.notes, 500)
  ) {
    return invalid()
  }

  if (value.kind === 'create') {
    if (value.expenseId !== null) {
      return invalid()
    }
  } else if (!isId(value.expenseId)) {
    return invalid()
  }

  switch (value.kind) {
    case 'create':
    case 'update':
      if (
        !isId(request.vehicleId) ||
        typeof request.expenseDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(request.expenseDate) ||
        typeof request.expenseCategory !== 'string' ||
        !request.expenseCategory.trim() ||
        request.expenseCategory.length > 50 ||
        !isText(request.description, 500) ||
        !isMoney(request.totalAmount)
      ) {
        return invalid()
      }

      break

    case 'payment':
      if (
        typeof request.paymentDateTime !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(
          request.paymentDateTime
        ) ||
        !isParty(
          request.paidByParty,
          request.paidByDriverId,
          request.paidByOwnerId
        ) ||
        !isMoney(request.amount) ||
        !isText(request.paymentMethod, 40)
      ) {
        return invalid()
      }

      break

    case 'allocation':
      if (
        !isParty(
          request.responsibleParty,
          request.responsibleDriverId,
          request.responsibleOwnerId
        ) ||
        !isMoney(request.amount)
      ) {
        return invalid()
      }

      break

    default:
      return invalid()
  }

  return value as unknown as PendingExpense
}

export function readPendingExpense(
  storage: PendingStorage
): PendingExpense | null {
  const raw = storage.getItem(EXPENSE_PENDING_KEY)

  return raw === null
    ? null
    : decodePendingExpense(raw)
}

export function savePendingExpense(
  storage: PendingStorage,
  operation: PendingExpense
): void {
  const serialized = JSON.stringify(operation)

  decodePendingExpense(serialized)

  const previous = storage.getItem(EXPENSE_PENDING_KEY)

  if (previous !== null) {
    decodePendingExpense(previous)

    if (previous !== serialized) {
      throw new Error(
        'Another expense operation is awaiting confirmation.'
      )
    }

    return
  }

  storage.setItem(
    EXPENSE_PENDING_KEY,
    serialized
  )

  if (
    storage.getItem(EXPENSE_PENDING_KEY) !== serialized
  ) {
    throw new Error(
      'Pending expense storage verification failed.'
    )
  }
}

export function clearPendingExpense(
  storage: PendingStorage,
  requestId: string
): void {
  const previous = readPendingExpense(storage)

  if (!previous) return

  if (previous.request.requestId !== requestId) {
    throw new Error(
      'Cannot clear a different financial operation.'
    )
  }

  storage.removeItem(EXPENSE_PENDING_KEY)

  if (storage.getItem(EXPENSE_PENDING_KEY) !== null) {
    throw new Error(
      'Unable to clear pending expense storage.'
    )
  }
}
