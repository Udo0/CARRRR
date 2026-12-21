import { getDailyRecords } from '../api/daily-records'

import type {
  DailyRecord,
  DailyRecordRequest,
} from '../api/daily-records'

export type DailyRecordVerificationResult =
  | { status: 'matched'; record: DailyRecord }
  | { status: 'not-found' }
  | { status: 'conflict'; records: DailyRecord[] }
  | { status: 'unavailable' }

function normalizeNotes(
  value: string | null,
): string {
  return (value ?? '').trim()
}

function sameMoney(
  actual: number,
  expected: number | null,
): boolean {
  if (
    expected === null ||
    !Number.isFinite(actual) ||
    !Number.isFinite(expected) ||
    actual < 0 ||
    expected < 0
  ) {
    return false
  }

  return Math.round(actual * 100) ===
    Math.round(expected * 100)
}

export function compareDailyRecord(
  record: DailyRecord,
  request: DailyRecordRequest,
  expectedRecordId?: number,
): boolean {
  if (
    expectedRecordId !== undefined &&
    record.dailyRecordId !== expectedRecordId
  ) {
    return false
  }

  return (
    record.vehicleId === request.vehicleId &&
    record.recordDate === request.recordDate &&
    record.dayStatus === request.dayStatus &&
    record.rentResponsibility === request.rentResponsibility &&
    sameMoney(record.rentDue, request.rentDue) &&
    sameMoney(record.amountPaid, request.amountPaid) &&
    normalizeNotes(record.notes) ===
      normalizeNotes(request.notes)
  )
}

export function reconcileDailyRecords(
  records: DailyRecord[],
  request: DailyRecordRequest,
  expectedRecordId?: number,
): DailyRecordVerificationResult {
  const candidates = records.filter(record =>
    record.vehicleId === request.vehicleId &&
    record.recordDate === request.recordDate
  )

  if (candidates.length === 0) {
    return { status: 'not-found' }
  }

  if (candidates.length !== 1) {
    return {
      status: 'conflict',
      records: candidates,
    }
  }

  const record = candidates[0]

  if (!record) {
    return { status: 'unavailable' }
  }

  if (
    compareDailyRecord(
      record,
      request,
      expectedRecordId,
    )
  ) {
    return {
      status: 'matched',
      record,
    }
  }

  return {
    status: 'conflict',
    records: candidates,
  }
}

export async function verifyDailyRecord(
  request: DailyRecordRequest,
  expectedRecordId?: number,
  signal?: AbortSignal,
): Promise<DailyRecordVerificationResult> {
  if (!navigator.onLine || signal?.aborted) {
    return { status: 'unavailable' }
  }

  try {
    const records = await getDailyRecords(
      {
        vehicleId: request.vehicleId,
        from: request.recordDate,
        to: request.recordDate,
      },
      signal,
    )

    if (
      signal?.aborted ||
      !Array.isArray(records) ||
      records.some(record =>
        !record ||
        !Number.isInteger(record.dailyRecordId) ||
        record.dailyRecordId <= 0 ||
        record.vehicleId !== request.vehicleId ||
        record.recordDate !== request.recordDate ||
        !Number.isFinite(record.rentDue) ||
        !Number.isFinite(record.amountPaid) ||
        typeof record.dayStatus !== 'string' ||
        typeof record.rentResponsibility !== 'string' ||
        (
          record.notes !== null &&
          typeof record.notes !== 'string'
        )
      )
    ) {
      return { status: 'unavailable' }
    }

    return reconcileDailyRecords(
      records,
      request,
      expectedRecordId,
    )
  } catch {
    return { status: 'unavailable' }
  }
}
