import i18n from '../i18n'
import { useFleetText } from '../i18n/fleetText'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNetworkStatus } from '@/hooks/use-network-status'
import { verifyDailyRecord } from '@/lib/daily-record-verification'
import { ApiError } from '../api/client'
import { useTranslation as useNetworkTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import type { FormEvent } from 'react'

import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'

import {
  CalendarDays, CarFront, RefreshCw,
  Search, Wallet, Clock, Pencil, Plus,
} from 'lucide-react'

import {
  getDailyRecords,
  createDailyRecord,
  updateDailyRecord,
} from '../api/daily-records'

import { getAgreements } from '../api/agreements'
import { getAssignments } from '../api/assignments'

import type {
  DailyRecord,
  DailyRecordRequest,
  DayStatus,
  RentResponsibility,
} from '../api/daily-records'

import type { Agreement } from '../api/agreements'

type Filter = 'all' | 'pending' | 'recorded'

type VerificationState =
  | 'uncertain'
  | 'checking'
  | 'matched'
  | 'conflict'
  | 'not-found'
  | 'unavailable'

interface PendingVerification {
  request: DailyRecordRequest
  recordId?: number
}

interface CollectionRow {
  vehicleId: number
  vehicleName: string
  driverName: string
  agreement: Agreement | null
  record: DailyRecord | null
  conflict: boolean
}

const money = (value: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-sm'

const statuses: DayStatus[] = [
  'Working Day',
  'Off Day',
  'Maintenance Day',
]

function todayDate() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function validMoney(value: number) {
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 99999999.99 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.00001
  )
}

function eligible(row: CollectionRow) {
  return !row.record && !row.conflict && row.agreement !== null
}

export default function DailyRecordsPage() {
  const location = useLocation()
  return (
    <DailyCollection
      key={location.key}
      quickStart={location.state?.quickCollection === true}
    />
  )
}

function DailyCollection({ quickStart }: { quickStart: boolean }) {
  const quickRequested = useRef(quickStart)
  const [completed, setCompleted] = useState<ReadonlySet<number>>(() => new Set<number>())
  const savingNow = useRef(false)
  const checkingNow = useRef(false)

  const [pendingVerification, setPendingVerification] =
    useState<PendingVerification | null>(null)

  const [verificationState, setVerificationState] =
    useState<VerificationState>('uncertain')
  const { isOffline } = useNetworkStatus()
  const { t: networkText } = useNetworkTranslation()
  const [quick, setQuick] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [quickNotice, setQuickNotice] = useState('')
  const ft = useFleetText()
  const [date, setDate] = useState(todayDate)
  const [today] = useState(todayDate)

  const [rows, setRows] = useState<CollectionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const [selected, setSelected] =
    useState<CollectionRow | null>(null)

  const [dayStatus, setDayStatus] =
    useState<DayStatus>('Working Day')

  const [responsibility, setResponsibility] =
    useState<RentResponsibility>('Driver')

  const [rentDue, setRentDue] = useState('')
  const [amountPaid, setAmountPaid] = useState('')
  const [notes, setNotes] = useState('')

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  const openRecord = useCallback((row: CollectionRow, fast = false) => {
    setQuick(fast)
    setExpanded(false)
    setQuickNotice('')
    const record = row.record

    setDayStatus(record?.dayStatus ?? 'Working Day')
    setResponsibility(record?.rentResponsibility ?? 'Driver')

    setRentDue(
      String(record?.rentDue ?? row.agreement?.dailyRent ?? 0)
    )

    setAmountPaid(
      record ? String(record.amountPaid) : ''
    )

    setNotes(record?.notes ?? '')
    setFormError('')
    if (!fast) setSuccess('')
    setSelected(row)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getDailyRecords(
        { from: date, to: date },
        controller.signal
      ),
      getAgreements(controller.signal),
      getAssignments(controller.signal),
    ])
      .then(([records, agreements, assignments]) => {
        if (controller.signal.aborted) return

        const validAgreements = agreements.filter(agreement => {
          const assignment = assignments.find(
            item => item.assignmentId === agreement.assignmentId
          )

          return (
            assignment !== undefined &&
            agreement.startDate.slice(0, 10) <= date &&
            (
              !agreement.endDate ||
              agreement.endDate.slice(0, 10) >= date
            ) &&
            assignment.startDateTime.slice(0, 10) <= date &&
            (
              !assignment.endDateTime ||
              assignment.endDateTime.slice(0, 10) >= date
            )
          )
        })

        const result = new Map<number, CollectionRow>()

        for (const agreement of validAgreements) {
          const existing = result.get(agreement.vehicleId)

          if (existing) {
            existing.conflict = true
            continue
          }

          result.set(agreement.vehicleId, {
            vehicleId: agreement.vehicleId,
            vehicleName: agreement.vehicleName,
            driverName: agreement.driverName,
            agreement,
            record: null,
            conflict: false,
          })
        }

        for (const record of records) {
          const existing = result.get(record.vehicleId)

          result.set(record.vehicleId, {
            vehicleId: record.vehicleId,
            vehicleName: record.vehicleName,
            driverName: record.driverName ?? 'Unassigned',
            agreement: agreements.find(
              item => item.agreementId === record.agreementId
            ) ?? null,
            record,
            conflict: existing?.conflict ?? false,
          })
        }

        const fresh = Array.from(result.values()).sort((a, b) =>
          a.vehicleName.localeCompare(b.vehicleName)
        )
        setRows(fresh)
        if (quickRequested.current) {
          quickRequested.current = false
          const next = fresh.find(row => eligible(row) && !completed.has(row.vehicleId))
          if (next) openRecord(next, true)
          else setQuickNotice(fresh.some(row => row.conflict && !row.record)
            ? 'Review conflicting agreements before recording.'
            : 'No eligible vehicles left today.')
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(errorMessage(error))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [date, refresh, openRecord, completed])

  function reload() {
    setError('')
    setLoading(true)
    setRefresh(value => value + 1)
  }

  function changeDate(value: string) {
    if (!value || value > today || value === date) return

    setSuccess('')
    setError('')
    setLoading(true)
    quickRequested.current = false
    setQuickNotice('')
    setCompleted(new Set<number>())
    setRows([])
    setDate(value)
  }

  function changeStatus(status: DayStatus) {
    setDayStatus(status)
    if (quick && status === 'Maintenance Day') {
      setRentDue(String(selected?.agreement?.dailyRent ?? 0))
    }
    if (quick) setAmountPaid(status === 'Off Day' ? '0' : '')

    if (status === 'Off Day') {
      setRentDue('0')
    } else if (status === 'Working Day') {
      setRentDue(
        String(
          selected?.record?.agreementRate ??
          selected?.agreement?.dailyRent ??
          0
        )
      )
    }
  }

  const due = Number(rentDue)
  const paid = Number(amountPaid)

  const shortfall =
    responsibility === 'Driver' &&
    validMoney(due) &&
    validMoney(paid)
      ? Math.max(0, Math.round((due - paid) * 100) / 100)
      : 0

  async function checkPendingRecord() {
    if (
      !pendingVerification ||
      checkingNow.current ||
      savingNow.current ||
      isOffline ||
      !navigator.onLine
    ) return

    checkingNow.current = true
    setVerificationState('checking')

    try {
      const result = await verifyDailyRecord(
        pendingVerification.request,
        pendingVerification.recordId,
      )

      setVerificationState(result.status)

      if (result.status === 'matched') {
        setCompleted(previous =>
          new Set(previous).add(result.record.vehicleId)
        )
      }
    } finally {
      checkingNow.current = false
    }
  }

  function closeCollection() {
    if (savingNow.current || checkingNow.current) return

    if (pendingVerification) {
      if (
        verificationState !== 'matched' &&
        !window.confirm(networkText('dailyVerification.closeWarning'))
      ) return

      quickRequested.current = false
      setPendingVerification(null)
      setVerificationState('uncertain')
      setSelected(null)
      reload()
      return
    }

    setSelected(null)
  }

  function verificationMessage() {
    switch (verificationState) {
      case 'checking':
        return networkText('dailyVerification.checking')
      case 'matched':
        return networkText('dailyVerification.matched')
      case 'conflict':
        return networkText('dailyVerification.conflict')
      case 'not-found':
        return networkText('dailyVerification.notFound')
      case 'unavailable':
        return networkText('dailyVerification.unavailable')
      default:
        return networkText('dailyVerification.uncertainMessage')
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !selected ||
      saving ||
      savingNow.current ||
      selected.conflict ||
      pendingVerification ||
      checkingNow.current
    ) return

    if (isOffline || !navigator.onLine) {
      return
    }
    if (quick && date !== todayDate()) {
      setFormError('The date changed. Reopen quick collection.')
      return
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const advance = quick && submitter?.getAttribute('data-next') === 'true'

    setFormError('')

    if (
      !rentDue.trim() ||
      !amountPaid.trim() ||
      !validMoney(due) ||
      !validMoney(paid)
    ) {
      setFormError('Enter valid non-negative amounts.')
      return
    }

    if (paid > due) {
      setFormError('Amount received cannot exceed agreed rent.')
      return
    }

    if (notes.length > 250) {
      setFormError('Notes cannot exceed 250 characters.')
      return
    }

    const request: DailyRecordRequest = {
      vehicleId: selected.vehicleId,
      recordDate: selected.record?.recordDate ?? date,
      dayStatus,
      rentDue: due,
      amountPaid: paid,
      rentResponsibility: responsibility,
      notes: notes.trim() || null,
    }

    savingNow.current = true
    setSaving(true)

    try {
      if (selected.record) {
        await updateDailyRecord(
          selected.record.dailyRecordId,
          request
        )
      } else {
        await createDailyRecord(request)
      }

      setSuccess(
        selected.record
          ? 'Daily record updated successfully.'
          : 'Daily record saved successfully.'
      )

      if (quick) {
        const savedId = selected.vehicleId
        setCompleted(previous => new Set(previous).add(savedId))
      }
      quickRequested.current = advance
      setSelected(null)
      reload()
    } catch (error) {
      const uncertain =
        !(error instanceof ApiError) ||
        error.status === 408 ||
        error.status >= 500

      if (uncertain) {
        quickRequested.current = false
        setSuccess('')
        setFormError('')
        setPendingVerification({
          request: { ...request },
          ...(selected.record
            ? { recordId: selected.record.dailyRecordId }
            : {}),
        })
        setVerificationState('uncertain')
      } else {
        setFormError(errorMessage(error))
      }
    } finally {
      savingNow.current = false
      setSaving(false)
    }
  }

  const recorded = rows.flatMap(
    row => row.record ? [row.record] : []
  )

  const totalDue = recorded.reduce(
    (sum, record) => sum + record.rentDue, 0
  )

  const totalPaid = recorded.reduce(
    (sum, record) => sum + record.amountPaid, 0
  )

  const totalDebt = recorded.reduce(
    (sum, record) => sum + record.rentShortfall, 0
  )

  const choices = quick
    ? rows.filter(row => eligible(row) && !completed.has(row.vehicleId))
    : []

  const pending = rows.filter(row => !row.record).length

  const stats = [
    {
      label: 'Recorded Rent Due',
      value: money(totalDue),
      icon: CalendarDays,
    },
    {
      label: 'Total Collected',
      value: money(totalPaid),
      icon: Wallet,
    },
    {
      label: 'New Debt',
      value: money(totalDebt),
      icon: Wallet,
    },
    {
      label: 'Pending Records',
      value: pending,
      icon: Clock,
    },
  ]

  const visible = rows.filter(row => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'recorded' && row.record !== null) ||
      (filter === 'pending' && row.record === null)

    const query = search.trim().toLowerCase()

    const matchesSearch = [
      row.vehicleName,
      row.driverName,
    ].some(value => value.toLowerCase().includes(query))

    return matchesFilter && matchesSearch
  })

  return (
    <section className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{ft("Daily Records")}</h1>

          <p className="text-sm text-muted-foreground">
            {ft("Manage daily rent, collections and driver shortfalls.")}
          </p>
        </div>

        <Button
          variant="outline"
          onClick={reload}
          disabled={loading || saving}
        >
          <RefreshCw className="size-4" />
          {ft("Refresh")}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{ft(error)}</AlertDescription>
        </Alert>
      )}

      {quickNotice && !loading && !error && (
        <p role="status" className="rounded-lg border p-3">{ft(quickNotice)}</p>
      )}

      {success && (
        <Alert>
          <AlertDescription className="text-green-600">
            {ft(success)}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">

          <div className="space-y-2">
            <Label htmlFor="collection-date">
              {ft("Collection Date")}
            </Label>

            <Input
              id="collection-date"
              type="date"
              value={date}
              max={today}
              onChange={event => changeDate(event.target.value)}
            />
          </div>

          <Button
            variant="outline"
            onClick={() => changeDate(today)}
          >
            {ft("Today")}
          </Button>

          {!loading && !error && (
            <span className="text-sm text-muted-foreground">
              {i18n.resolvedLanguage === 'ar' ? `تم تسجيل ${recorded.length} من ${rows.length}` : `${recorded.length} of ${rows.length} recorded`}
            </span>
          )}

        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-sm">
                {ft(stat.label)}

                <stat.icon className="size-4 shrink-0 text-muted-foreground" />
              </CardTitle>
            </CardHeader>

            <CardContent>
              {loading || error ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                <span className="break-words text-xl font-bold">
                  {stat.value}
                </span>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />

        <Input
          aria-label={ft("Search daily records")}
          placeholder={ft("Search vehicle or driver...")}
          className="ps-9"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <Tabs
        value={filter}
        onValueChange={value => setFilter(value as Filter)}
      >
        <TabsList>
          <TabsTrigger value="all">{ft("All")}</TabsTrigger>
          <TabsTrigger value="pending">{ft("Pending")}</TabsTrigger>
          <TabsTrigger value="recorded">{ft("Recorded")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : error ? null : visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {ft("No daily records or eligible rental agreements found.")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">

          {visible.map(row => (
            <Card key={row.vehicleId}>

              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <CarFront className="size-5 shrink-0" />
                    {row.vehicleName}
                  </span>

                  {row.record ? (
                    <Badge className="bg-green-100 text-green-700">
                      {ft("Recorded")}
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-100 text-amber-700">
                      {ft("Pending")}
                    </Badge>
                  )}
                </CardTitle>

                <p className="text-sm text-muted-foreground">
                  {row.driverName === 'Unassigned' ? ft('Unassigned') : row.driverName}
                </p>
              </CardHeader>

              <CardContent className="space-y-3 text-sm">

                {row.conflict && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {ft("Multiple rental agreements match this date. Resolve the agreement conflict first.")}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    {ft("Contract Rent")}
                  </span>

                  <span className="font-medium">
                    {row.record?.agreementRate != null
                      ? money(row.record.agreementRate)
                      : row.agreement
                        ? money(row.agreement.dailyRent)
                        : ft("Unavailable")}
                  </span>
                </div>

                {row.record && (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {ft("Agreed Rent Today")}
                      </span>

                      <span className="font-medium">
                        {money(row.record.rentDue)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {ft("Collected")}
                      </span>

                      <span className="font-medium text-green-600">
                        {money(row.record.amountPaid)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {ft("New Debt")}
                      </span>

                      <span className={
                        row.record.rentShortfall > 0
                          ? 'font-medium text-red-600'
                          : 'font-medium text-green-600'
                      }>
                        {money(row.record.rentShortfall)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">
                        {ft(row.record.dayStatus)}
                      </Badge>

                      <Badge variant="outline">
                        {ft(row.record.rentResponsibility)}
                      </Badge>
                    </div>

                    {row.record.notes && (
                      <p className="break-words text-muted-foreground">
                        {row.record.notes}
                      </p>
                    )}
                  </>
                )}

                {!row.record && row.agreement && (
                  <p className="text-xs text-muted-foreground">
                    {ft("Weekly Off:")} {ft(row.agreement.weeklyOffDay)}
                  </p>
                )}

                <Button
                  className="w-full"
                  variant={row.record ? 'outline' : 'default'}
                  disabled={row.conflict || saving}
                  onClick={() => openRecord(row)}
                >
                  {row.record ? (
                    <>
                      <Pencil className="size-4" />
                      {ft("Edit Record")}
                    </>
                  ) : (
                    <>
                      <Plus className="size-4" />
                      {ft("Record Collection")}
                    </>
                  )}
                </Button>

              </CardContent>
            </Card>
          ))}

        </div>
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={open => {
          if (!open) closeCollection()
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">

          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {quick ? ft('Quick collection') : selected.record
                    ? ft("Edit Daily Record")
                    : ft("Record Daily Collection")}
                </DialogTitle>

                <DialogDescription>
                  {selected.vehicleName} — {selected.driverName === 'Unassigned' ? ft('Unassigned') : selected.driverName}
                </DialogDescription>
              </DialogHeader>

              {pendingVerification && (
                <div
                  data-testid="daily-verification-panel"
                  data-status={verificationState}
                  role={verificationState === 'matched' ? 'status' : 'alert'}
                  className={
                    'space-y-3 rounded-xl border p-4 text-sm ' +
                    (verificationState === 'matched'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : verificationState === 'conflict'
                        ? 'border-red-300 bg-red-50 text-red-900'
                        : 'border-amber-300 bg-amber-50 text-amber-900')
                  }
                  ref={element => {
                    if (element) {
                      element.scrollIntoView({
                        block: 'nearest',
                      })
                    }
                  }}
                >
                  <p className="font-semibold">
                    {verificationState === 'matched'
                      ? networkText('dailyVerification.confirmed')
                      : networkText('dailyVerification.uncertainTitle')}
                  </p>

                  <p>{verificationMessage()}</p>

                  <div className="flex flex-wrap justify-between gap-2">
                    <span>{pendingVerification.request.recordDate}</span>
                    <span className="font-semibold">
                      {ft('Amount Received (EGP)')}{' '}
                      {money(pendingVerification.request.amountPaid)}
                    </span>
                  </div>

                  {verificationState !== 'matched' && (
                    <Button
                      type="button"
                      data-testid="verify-daily-record"
                      className="min-h-11 w-full"
                      disabled={
                        isOffline ||
                        verificationState === 'checking'
                      }
                      onClick={checkPendingRecord}
                    >
                      <RefreshCw
                        className={
                          verificationState === 'checking'
                            ? 'size-4 animate-spin'
                            : 'size-4'
                        }
                      />
                      {verificationState === 'checking'
                        ? networkText('dailyVerification.checking')
                        : networkText('dailyVerification.verify')}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    data-testid="review-daily-records"
                    className="min-h-11 w-full"
                    disabled={verificationState === 'checking'}
                    onClick={closeCollection}
                  >
                    {networkText('dailyVerification.review')}
                  </Button>
                </div>
              )}

              <form key={selected.vehicleId} onSubmit={save}>
                <fieldset
                  disabled={pendingVerification !== null}
                  className={
                    'min-w-0 border-0 p-0 ' +
                    (quick ? 'space-y-3' : 'space-y-4')
                  }
                >
                {quick && (
                  <div className="space-y-2">
                    <Label htmlFor="quick-vehicle">{ft('Vehicle')}</Label>
                    <select
                      id="quick-vehicle"
                      className="h-11 w-full rounded-lg border bg-background px-2 text-base"
                      disabled={saving}
                      value={selected.vehicleId}
                      onChange={event => {
                        const row = choices.find(item => item.vehicleId === Number(event.target.value))
                        if (!row || row.vehicleId === selected.vehicleId) return
                        const dirty = amountPaid !== '' || notes !== '' ||
                          dayStatus !== 'Working Day' || responsibility !== 'Driver' ||
                          rentDue !== String(selected.agreement?.dailyRent)
                        if (dirty && !window.confirm(ft('Discard the current entry and switch vehicles?'))) return
                        openRecord(row, true)
                      }}
                    >
                      {choices.map(row => (
                        <option key={row.vehicleId} value={row.vehicleId}>
                          {row.vehicleName} — {row.driverName} (#{row.vehicleId})
                        </option>
                      ))}
                    </select>
                    <Button type="button" variant="outline" className="min-h-11 h-auto w-full whitespace-normal text-wrap"
                      disabled={saving} aria-expanded={expanded}
                      onClick={() => setExpanded(!expanded)}>
                      {ft(dayStatus)} · {ft(responsibility)} · {ft('Day, rent and notes')}
                    </Button>
                  </div>
                )}

                {isOffline && (
                  <div
                    role="alert"
                    data-testid="daily-offline-warning"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
                  >
                    {networkText('networkStatus.offline')}
                  </div>
                )}

                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{ft(formError)}</AlertDescription>
                  </Alert>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">
                      {ft("Record Date")}
                    </p>

                    <p className="font-medium">
                      {selected.record?.recordDate ?? date}
                    </p>
                  </div>

                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">
                      {ft("Contract Rent")}
                    </p>

                    <p className="font-medium">
                      {money(
                        selected.record?.agreementRate ??
                        selected.agreement?.dailyRent ??
                        0
                      )}
                    </p>
                  </div>
                </div>

                {(!quick || expanded) && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="day-status">{ft("Day Status")}</Label>

                      <select
                        id="day-status"
                        className={selectClass}
                        value={dayStatus}
                        disabled={saving}
                        onChange={event =>
                          changeStatus(event.target.value as DayStatus)
                        }
                      >
                        {statuses.map(status => (
                          <option key={status} value={status}>
                            {ft(status)}
                          </option>
                        ))}

                        {selected.record?.dayStatus === 'Absent' && (
                          <option value="Absent">{ft("Absent")}</option>
                        )}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="rent-responsibility">
                        {ft("Rent Responsibility")}
                      </Label>

                      <select
                        id="rent-responsibility"
                        className={selectClass}
                        value={responsibility}
                        disabled={saving}
                        onChange={event =>
                          setResponsibility(
                            event.target.value as RentResponsibility
                          )
                        }
                      >
                        <option value="Driver">{ft("Driver")}</option>
                        <option value="Company">{ft("Company")}</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="rent-due">
                        {ft("Agreed Rent Today (EGP)")}
                      </Label>

                      <Input
                        id="rent-due"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="99999999.99"
                        step="0.01"
                        required
                        disabled={saving}
                        value={rentDue}
                        onChange={event => setRentDue(event.target.value)}
                      />

                      <p className="text-xs text-muted-foreground">
                        {ft("Changing today's rent does not change the contract.")}
                      </p>
                    </div>

                  </>
                )}

                {quick && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" className="min-h-11" variant="outline"
                      disabled={saving || !rentDue.trim() || !validMoney(due)}
                      onClick={() => setAmountPaid(rentDue)}>
                      {ft('Full rent')}
                    </Button>
                    <Button type="button" className="min-h-11" variant="outline"
                      disabled={saving} onClick={() => setAmountPaid('0')}>
                      {ft('No payment')}
                    </Button>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="amount-paid">
                    {ft("Amount Received (EGP)")}
                  </Label>

                  <Input
                    id="amount-paid"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={validMoney(due) ? due : undefined}
                    step="0.01"
                    required
                    disabled={saving}
                    value={amountPaid}
                    onChange={event => setAmountPaid(event.target.value)}
                  />
                </div>

                {paid > due && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {ft("Amount received cannot exceed agreed rent.")}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2 rounded-lg border p-3" aria-live="polite">

                  <div className="flex justify-between gap-2 text-sm">
                    <span>{ft("Rent Due")}</span>
                    <span>{money(validMoney(due) ? due : 0)}</span>
                  </div>

                  <div className="flex justify-between gap-2 text-sm">
                    <span>{ft("Collected")}</span>
                    <span>{money(validMoney(paid) ? paid : 0)}</span>
                  </div>

                  <div className="flex justify-between gap-2 border-t pt-3 font-semibold">
                    <span>{ft("Daily Rent Shortfall")}</span>

                    <span className={
                      shortfall > 0
                        ? 'text-red-600'
                        : 'text-green-600'
                    }>
                      {amountPaid.trim() ? money(shortfall) : '—'}
                    </span>
                  </div>

                  {responsibility === 'Company' && (
                    <p className="text-xs text-muted-foreground">
                      {ft("No driver debt will be created.")}
                    </p>
                  )}

                </div>

                <div className={quick && !expanded && !notes ? 'hidden' : 'space-y-2'}>
                  <Label htmlFor="record-notes">
                    {ft("Notes (Optional)")}
                  </Label>

                  <Textarea
                    id="record-notes"
                    value={notes}
                    maxLength={250}
                    disabled={saving}
                    onChange={event => setNotes(event.target.value)}
                    placeholder={ft("Add a reason or daily note...")}
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 flex-1"
                    disabled={saving}
                    onClick={() => setSelected(null)}
                  >
                    {ft("Cancel")}
                  </Button>

                  <Button
                    type="submit"
                    className="min-h-11 flex-1"
                    disabled={isOffline || saving || paid > due}
                  >
                    {saving
                      ? ft("Saving...")
                      : selected.record
                        ? ft("Save Changes")
                        : ft("Save Daily Record")}
                  </Button>
                </div>

                {quick && choices.length > 1 && (
                  <Button type="submit" data-next="true" className="min-h-11 w-full"
                    disabled={isOffline || saving || paid > due || !amountPaid.trim()}>
                    {ft('Save and next')}
                  </Button>
                )}
                </fieldset>
              </form>
            </>
          )}

        </DialogContent>
      </Dialog>

    </section>
  )
}
