import { useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getVehicles } from '../api/vehicles'
import type { Vehicle } from '../api/vehicles'
import { getDrivers, getDriverHistory } from '../api/drivers'
import type { Driver, DriverHistory } from '../api/drivers'
import { getVehicleHistory } from '../api/history'
import type { VehicleHistory } from '../api/history'
import { useFleetText } from '../i18n/fleetText'

type Mode = 'vehicle' | 'driver'

type Category =
  | 'assignment'
  | 'agreement'
  | 'daily'
  | 'expense'
  | 'payment'
  | 'debt'

type Entry = {
  key: string
  category: Category
  date: string
  endDate?: string | null
  title: string
  facts: [string, string][]
  note?: string | null
}

type HistoryResult =
  | { key: string; kind: 'vehicle'; data: VehicleHistory }
  | { key: string; kind: 'driver'; data: DriverHistory }
  | { key: string; kind: 'error' }

type Directory = {
  revision: number
  vehicles: Vehicle[]
  drivers: Driver[]
  failed: boolean
}

const categories: Record<Category, string> = {
  assignment: 'Assignments',
  agreement: 'Rental Agreements',
  daily: 'Daily Records',
  expense: 'Expenses',
  payment: 'Payment History',
  debt: 'Debt Transactions',
}

const fieldClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

export default function HistoryPage() {
  const ft = useFleetText()
  const { i18n } = useTranslation()
  const [mode, setMode] = useState<Mode>('vehicle')
  const [params] = useSearchParams()
  const [entityId, setEntityId] = useState(() => {
    const id = params.get('vehicleId') ?? ''
    return /^[1-9]\d{0,9}$/.test(id) ? id : ''
  })
  const [category, setCategory] =
    useState<Category | 'all'>('all')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [revision, setRevision] = useState(0)
  const [limit, setLimit] = useState(30)

  const [directory, setDirectory] =
    useState<Directory | null>(null)

  const [result, setResult] =
    useState<HistoryResult | null>(null)

  const requestKey = `${mode}:${entityId}:${revision}`

  const money = (value: number) =>
    new Intl.NumberFormat(
      i18n.resolvedLanguage === 'ar' ? 'ar-EG' : 'en-EG',
      {
        style: 'currency',
        currency: 'EGP',
        maximumFractionDigits: 2,
      }
    ).format(value)

  const day = (value: string) => value.slice(0, 10)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getVehicles(controller.signal),
      getDrivers(controller.signal),
    ])
      .then(([vehicles, drivers]) => {
        if (!controller.signal.aborted) {
          setDirectory({
            revision,
            vehicles,
            drivers,
            failed: false,
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDirectory({
            revision,
            vehicles: [],
            drivers: [],
            failed: true,
          })
        }
      })

    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (!entityId) return

    const controller = new AbortController()
    const id = Number(entityId)
    const key = `${mode}:${entityId}:${revision}`

    async function load() {
      try {
        if (mode === 'vehicle') {
          const data = await getVehicleHistory(
            id,
            controller.signal
          )

          if (!controller.signal.aborted)
            setResult({ key, kind: 'vehicle', data })
        } else {
          const data = await getDriverHistory(
            id,
            controller.signal
          )

          if (!controller.signal.aborted)
            setResult({ key, kind: 'driver', data })
        }
      } catch {
        if (!controller.signal.aborted)
          setResult({ key, kind: 'error' })
      }
    }

    void load()

    return () => controller.abort()
  }, [mode, entityId, revision])

  const current =
    result?.key === requestKey ? result : null

  const readyDirectory =
    directory?.revision === revision ? directory : null

  const entries: Entry[] = []

  if (current && current.kind !== 'error') {
    const { data } = current

    for (const item of data.assignments) {
      entries.push({
        key: `assignment-${item.assignmentId}`,
        category: 'assignment',
        date: item.startDateTime,
        endDate: item.endDateTime,
        title:
          mode === 'vehicle'
            ? item.driverName
            : item.vehicleName,
        facts: [
          ['Start Date', day(item.startDateTime)],
          [
            'End Date',
            item.endDateTime
              ? day(item.endDateTime)
              : ft('Active'),
          ],
        ],
      })
    }

    for (const item of data.agreements) {
      entries.push({
        key: `agreement-${item.agreementId}`,
        category: 'agreement',
        date: item.startDate,
        endDate: item.endDate,
        title:
          mode === 'vehicle'
            ? item.driverName
            : item.vehicleName,
        facts: [
          ['Daily Rent', money(item.dailyRent)],
          ['Weekly Off:', ft(item.weeklyOffDay)],
          ['Start Date', day(item.startDate)],
          [
            'End Date',
            item.endDate
              ? day(item.endDate)
              : ft('Active'),
          ],
        ],
        note: item.notes,
      })
    }

    for (const item of data.dailyRecords) {
      entries.push({
        key: `daily-${item.dailyRecordId}`,
        category: 'daily',
        date: item.recordDate,
        title: ft(item.dayStatus),
        facts: [
          ['Vehicle', item.vehicleName],
          ['Driver', item.driverName ?? ft('Unassigned')],
          ['Rent Due', money(item.rentDue)],
          ['Amount Received (EGP)', money(item.amountPaid)],
          ['Shortfall', money(item.rentShortfall)],
          ['Rent Responsibility', ft(item.rentResponsibility)],
        ],
        note: item.notes,
      })
    }

    if (current.kind === 'vehicle') {
      for (const item of current.data.expenses) {
        entries.push({
          key: `expense-${item.expenseId}`,
          category: 'expense',
          date: item.expenseDate,
          title: ft(item.expenseCategory),
          facts: [
            ['Description', item.description ?? '—'],
            ['Total Amount', money(item.totalAmount)],
            ['Total Paid', money(item.totalPaid)],
            ['Outstanding', money(item.remainingAmount)],
            ['Total Allocated', money(item.totalAllocated)],
          ],
          note: item.notes,
        })

        for (const payment of item.payments) {
          entries.push({
            key: `payment-${payment.expensePaymentId}`,
            category: 'payment',
            date: payment.paymentDateTime,
            title: ft(item.expenseCategory),
            facts: [
              ['Paid By', ft(payment.paidByParty)],
              ['Amount (EGP)', money(payment.amount)],
              [
                'Payment Method',
                ft(payment.paymentMethod ?? 'Not specified'),
              ],
            ],
            note: payment.notes,
          })
        }
      }
    }

    if (current.kind === 'driver') {
      for (const item of current.data.debtTransactions) {
        entries.push({
          key: `debt-${item.transactionId}`,
          category: 'debt',
          date: item.transactionDate,
          title: ft(
            item.transactionType === 'DriverOwesCompany'
              ? 'Driver owes company'
              : item.transactionType === 'CompanyOwesDriver'
                ? 'Company owes driver'
                : item.transactionType
          ),
          facts: [
            ['Amount (EGP)', money(item.amount)],
            ['Reason', item.reason],
          ],
          note: item.notes,
        })
      }
    }
  }

  const invalidRange = Boolean(from && to && from > to)
  const term = search.trim().toLowerCase()

  const filtered = invalidRange
    ? []
    : entries
        .filter(item => {
          if (category !== 'all' && item.category !== category)
            return false

          const recordDate = day(item.date)

           if (from && recordDate < from) return false
           if (to && recordDate > to) return false

          const searchable = [
            item.title,
            ft(categories[item.category]),
            item.note ?? '',
            ...item.facts.flatMap(([key, value]) => [
              ft(key),
              value,
            ]),
          ]
            .join(' ')
            .toLowerCase()

          return !term || searchable.includes(term)
        })
        .sort((a, b) => b.date.localeCompare(a.date))

  function changeMode(next: Mode) {
    setMode(next)
    setEntityId('')
    setCategory('all')
    setLimit(30)
    setResult(null)
  }

  const options =
    mode === 'vehicle'
      ? (readyDirectory?.vehicles ?? []).map(vehicle => ({
          id: vehicle.vehicleId,
          name:
            `${vehicle.brand ?? ''} ${vehicle.model ?? ''}`.trim()
            + ` — ${vehicle.licensePlate ?? '—'}`,
          archived: vehicle.isArchived,
        }))
      : (readyDirectory?.drivers ?? []).map(driver => ({
          id: driver.driverId,
          name: driver.fullName,
          archived: driver.isArchived,
        }))

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-700">
            {ft('History')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ft('Review vehicle and driver history.')}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setRevision(v => v + 1)}
        >
          <RefreshCw className="size-4" />
          {ft('Refresh')}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={mode === 'vehicle' ? 'default' : 'outline'}
          aria-pressed={mode === 'vehicle'}
          onClick={() => changeMode('vehicle')}
        >
          {ft('Vehicle History')}
        </Button>

        <Button
          variant={mode === 'driver' ? 'default' : 'outline'}
          aria-pressed={mode === 'driver'}
          onClick={() => changeMode('driver')}
        >
          {ft('Driver History')}
        </Button>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-4">
        <label className="block space-y-2 text-sm">
          <span>{ft(mode === 'vehicle' ? 'Vehicle' : 'Driver')}</span>
          <select
          aria-label={ft(mode === 'vehicle' ? 'Vehicle' : 'Driver')}
          className={fieldClass}
          value={entityId}

            disabled={!readyDirectory || readyDirectory.failed}
            onChange={e => {
              setEntityId(e.target.value)
              setResult(null)
              setLimit(30)
            }}
          >
            <option value="">
              {ft(mode === 'vehicle' ? 'Select vehicle' : 'Select driver')}
            </option>

            {options.map(option => (
              <option key={option.id} value={option.id}>
                {option.name}
                {option.archived ? ` (${ft('Archived')})` : ''}
              </option>
            ))}
          </select>
        </label>

        {!readyDirectory && (
          <p role="status">{ft('Loading history...')}</p>
        )}

        {readyDirectory?.failed && (
          <p role="alert" className="text-red-600">
            {ft('Unable to load vehicles or drivers.')}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span>{ft('From date')}</span>
            <input
              type="date"
              className={fieldClass}
              value={from}
              onChange={e => {
                setFrom(e.target.value)
                setLimit(30)
              }}
            />
          </label>

          <label className="space-y-2 text-sm">
            <span>{ft('To date')}</span>
            <input
              type="date"
              className={fieldClass}
              value={to}
              onChange={e => {
                setTo(e.target.value)
                setLimit(30)
              }}
            />
          </label>

          <label className="space-y-2 text-sm">
            <span>{ft('Record type')}</span>
            <select
              aria-label={ft('Record type')}
              className={fieldClass}
              value={category}
              onChange={e => {
                setCategory(e.target.value as Category | 'all')
                setLimit(30)
              }}
            >
              <option value="all">{ft('All')}</option>
              {Object.entries(categories)
                .filter(([key]) =>
                  mode === 'vehicle'
                    ? key !== 'debt'
                    : key !== 'expense' && key !== 'payment'
                )
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {ft(label)}
                  </option>
                ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span>{ft('Search records')}</span>
            <input
              type="search"
              className={fieldClass}
              value={search}
              placeholder={ft('Search records...')}
              onChange={e => {
                setSearch(e.target.value)
                setLimit(30)
              }}
            />
          </label>
        </div>

        <Button
          variant="outline"
          onClick={() => {
            setFrom('')
            setTo('')
            setSearch('')
            setCategory('all')
            setLimit(30)
          }}
        >
          {ft('Clear filters')}
        </Button>

        {invalidRange && (
          <p role="alert" className="text-red-600">
            {ft('Invalid date range.')}
          </p>
        )}
      </div>

      {current?.kind === 'driver' &&
        current.data.debtBalance && (
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              {ft('Current balance')}
            </p>
            <p className="mt-1 text-xl font-semibold">
              {money(current.data.debtBalance.balance)}
            </p>
          </div>
        )}

      {!entityId && (
        <p className="text-sm text-muted-foreground">
          {ft('Select a vehicle or driver to view history.')}
        </p>
      )}

      {entityId && !current && (
        <p role="status">{ft('Loading history...')}</p>
      )}

      {current?.kind === 'error' && (
        <div role="alert" className="space-y-2 text-red-600">
          <p>{ft('Unable to load history.')}</p>
          <Button
            variant="outline"
            onClick={() => setRevision(v => v + 1)}
          >
            {ft('Retry History')}
          </Button>
        </div>
      )}

      {current && current.kind !== 'error' && !invalidRange && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {ft('Records found')}: {filtered.length}
          </p>

          {filtered.length === 0 && (
            <div className="rounded-xl border bg-card p-6 text-center">
              {ft('No records.')}
            </div>
          )}

          {filtered.slice(0, limit).map(item => (
            <article
              key={item.key}
              className="rounded-xl border bg-card p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-brand-700">
                    {ft(categories[item.category])}
                  </p>
                  <h3 className="mt-1 font-semibold">
                    {item.title}
                  </h3>
                </div>

                <span className="text-sm text-muted-foreground">
                  {day(item.date)}
                </span>
              </div>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {item.facts.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">
                      {ft(label)}
                    </dt>
                    <dd className="mt-1 break-words text-sm font-medium">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {item.note && (
                <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
                  {ft('Notes')}: {item.note}
                </p>
              )}
            </article>
          ))}

          {filtered.length > limit && (
            <Button
              className="w-full"
              variant="outline"
              onClick={() => setLimit(v => v + 30)}
            >
              {ft('Show more')}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}