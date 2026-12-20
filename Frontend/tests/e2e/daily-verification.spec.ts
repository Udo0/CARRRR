import { test, expect } from '@playwright/test'

import type {
  DailyRecord,
  DailyRecordRequest,
} from '../../src/api/daily-records'

import {
  reconcileDailyRecords,
} from '../../src/lib/daily-record-verification'

const request: DailyRecordRequest = {
  vehicleId: 9901,
  recordDate: '2026-12-15',
  dayStatus: 'Working Day',
  rentDue: 600,
  amountPaid: 400,
  rentResponsibility: 'Driver',
  notes: null,
}

const record: DailyRecord = {
  dailyRecordId: 8801,
  vehicleId: 9901,
  agreementId: 7701,
  driverId: 6601,
  vehicleName: 'Synthetic Vehicle',
  driverName: 'Synthetic Driver',
  recordDate: '2026-12-15',
  dayStatus: 'Working Day',
  agreementRate: 600,
  rentDue: 600,
  amountPaid: 400,
  rentResponsibility: 'Driver',
  rentShortfall: 200,
  notes: null,
  createdAt: '2026-12-15T12:00:00',
}

test.describe('VERIFY-87', () => {

  test('01 - Exact record match', () => {
    const result = reconcileDailyRecords([record], request)

    expect(result.status).toBe('matched')

    if (result.status === 'matched') {
      expect(result.record.dailyRecordId).toBe(8801)
    }
  })

  test('02 - Record not found', () => {
    expect(
      reconcileDailyRecords([], request).status
    ).toBe('not-found')
  })

  test('03 - Different amount paid', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, amountPaid: 500 }],
        request
      ).status
    ).toBe('conflict')
  })

  test('04 - Different rent due', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, rentDue: 750 }],
        request
      ).status
    ).toBe('conflict')
  })

  test('05 - Different day status', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, dayStatus: 'Maintenance Day' }],
        request
      ).status
    ).toBe('conflict')
  })

  test('06 - Different rent responsibility', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, rentResponsibility: 'Company' }],
        request
      ).status
    ).toBe('conflict')
  })

  test('07 - Different notes', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, notes: 'Synthetic adjustment' }],
        request
      ).status
    ).toBe('conflict')
  })

  test('08 - Incorrect record ID during update', () => {
    expect(
      reconcileDailyRecords(
        [record],
        request,
        9999
      ).status
    ).toBe('conflict')
  })

  test('09 - Duplicate records detected', () => {
    const result = reconcileDailyRecords(
      [
        record,
        { ...record, dailyRecordId: 8802 },
      ],
      request
    )

    expect(result.status).toBe('conflict')

    if (result.status === 'conflict') {
      expect(result.records).toHaveLength(2)
    }
  })

  test('10 - Different vehicle excluded', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, vehicleId: 9902 }],
        request
      ).status
    ).toBe('not-found')
  })

  test('11 - Different date excluded', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, recordDate: '2026-12-16' }],
        request
      ).status
    ).toBe('not-found')
  })

  test('12 - Zero payment confirmed', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, amountPaid: 0, rentShortfall: 600 }],
        { ...request, amountPaid: 0 }
      ).status
    ).toBe('matched')
  })

  test('13 - One piastre difference detected', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, amountPaid: 400.01 }],
        request
      ).status
    ).toBe('conflict')
  })

  test('14 - Empty notes normalized', () => {
    expect(
      reconcileDailyRecords(
        [{ ...record, notes: '   ' }],
        request
      ).status
    ).toBe('matched')
  })

})
