import { useFleetText } from '../i18n/fleetText'
import { useTranslation } from 'react-i18next'
import { useNetworkStatus } from '@/hooks/use-network-status'

import { useEffect, useRef, useState } from 'react'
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
import { Textarea } from '@/components/ui/textarea'

import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'

import {
  Wallet, Users, Building2, Plus,
  Search, RefreshCw, Eye, Receipt,
} from 'lucide-react'

import {
  getDebts,
  getDebtTransactions,
  createDebtTransaction,
  createDebtSettlement,
  DEBT_PAYMENT_METHODS,
} from '../api/debts'

import type {
  DriverDebt,
  DebtTransaction,
  DebtTransactionType,
  DebtPaymentMethod,
  CreateDebtTransactionRequest,
  CreateDebtSettlementRequest,
} from '../api/debts'

import { ApiError } from '../api/client'

type Filter = 'all' | 'debt' | 'liability' | 'settled'

type Mode = 'adjustment' | 'settlement' | 'history'

type PendingRequest =
  | {
      kind: 'adjustment'
      request: CreateDebtTransactionRequest
    }
  | {
      kind: 'settlement'
      request: CreateDebtSettlementRequest
    }

const PENDING_KEY = 'carrr.pending-debt-operation.v1'

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-sm'

function todayDate() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function validMoney(value: number) {
  return (
    Number.isFinite(value) &&
    value > 0 &&
    value <= 99999999.99 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.00001
  )
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function statusLabel(balance: number) {
  if (balance > 0) return 'Driver owes company'
  if (balance < 0) return 'Company owes driver'
  return 'Settled'
}

function statusClass(balance: number) {
  if (balance > 1000) {
    return 'border-red-500/30 bg-red-500/10 text-red-600'
  }

  if (balance > 0) {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-600'
  }

  if (balance < 0) {
    return 'border-blue-500/30 bg-blue-500/10 text-blue-600'
  }

  return 'border-green-500/30 bg-green-500/10 text-green-600'
}

function transactionLabel(transaction: DebtTransaction) {
  if (transaction.sourceType === 'DailyRentShortfall') {
    return 'Automatic rent adjustment'
  }

  switch (transaction.operationType) {
    case 'DriverSettlement':
      return 'Driver payment'
    case 'CompanySettlement':
      return 'Company refund'
    case 'ManualAdjustment':
      return 'Manual adjustment'
    default:
      return 'Legacy adjustment'
  }
}

function signedAmount(transaction: DebtTransaction) {
  return transaction.transactionType === 'DriverOwesCompany'
    ? transaction.amount
    : -transaction.amount
}

function readPending(): PendingRequest | null {
  const raw = sessionStorage.getItem(PENDING_KEY)

  if (!raw) return null

  const value = JSON.parse(raw) as PendingRequest

  if (
    !value.request?.requestId ||
    !['adjustment', 'settlement'].includes(value.kind)
  ) {
    throw new Error('Invalid pending financial operation.')
  }

  return value
}

function initializePendingStorage() {
  try {
    return {
      pending: readPending(),
      error: '',
    }
  } catch {
    return {
      pending: null,
      error:
        'Pending operation storage is unavailable or invalid. Financial submissions are disabled.',
    }
  }
}

export default function DebtsPage() {
  const ft = useFleetText()
  const { i18n } = useTranslation()
  const money = (value: number) =>
    new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 2,
    }).format(value)
  const [debts, setDebts] = useState<DriverDebt[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const [mode, setMode] = useState<Mode | null>(null)
  const [driverId, setDriverId] = useState(0)

  const [transactionType, setTransactionType] =
    useState<DebtTransactionType>('DriverOwesCompany')

  const [paymentMethod, setPaymentMethod] =
    useState<DebtPaymentMethod>('Cash')

  const [date, setDate] = useState(todayDate)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')

  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [initialStorage] = useState(initializePendingStorage)

const [pending, setPending] =
  useState<PendingRequest | null>(initialStorage.pending)

const [storageError, setStorageError] =
  useState(initialStorage.error)

  const submittingRef = useRef(false)
  const { isOffline } = useNetworkStatus()
  const { t: networkText } = useTranslation()

  const [transactions, setTransactions] =
    useState<DebtTransaction[]>([])

  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [historyRefresh, setHistoryRefresh] = useState(0)

  const selectedDriver =
    debts.find(driver => driver.driverId === driverId)

  const balance = selectedDriver?.balance ?? 0



  useEffect(() => {
    const controller = new AbortController()



    getDebts(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setDebts(result)
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setLoadError(errorMessage(error))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshKey])

  useEffect(() => {
    if (mode !== 'history' || !driverId) return

    const controller = new AbortController()



    getDebtTransactions(driverId, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setTransactions(result)
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setHistoryError(errorMessage(error))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setHistoryLoading(false)
        }
      })

    return () => controller.abort()
  }, [mode, driverId, historyRefresh])

  const totalReceivables = debts.reduce(
    (sum, driver) => sum + Math.max(driver.balance, 0),
    0
  )

  const totalLiabilities = debts.reduce(
    (sum, driver) => sum + Math.max(-driver.balance, 0),
    0
  )

  const driversInDebt = debts.filter(
    driver => driver.balance > 0
  ).length

  const visibleDebts = debts.filter(driver => {
    const matchesSearch = driver.fullName
      .toLowerCase()
      .includes(search.trim().toLowerCase())

    if (!matchesSearch) return false

    if (filter === 'debt') return driver.balance > 0
    if (filter === 'liability') return driver.balance < 0
    if (filter === 'settled') return driver.balance === 0

    return true
  })

  const stats = [
    {
      label: 'Total Receivables',
      value: money(totalReceivables),
      icon: Wallet,
    },
    {
      label: 'Company Liabilities',
      value: money(totalLiabilities),
      icon: Building2,
    },
    {
      label: 'Drivers in Debt',
      value: String(driversInDebt),
      icon: Users,
    },
    {
      label: 'Net Balance',
      value: money(totalReceivables - totalLiabilities),
      icon: Receipt,
    },
  ]

  const financialBlocked =

    Boolean(storageError) ||
    Boolean(pending) ||
    loading ||
    Boolean(loadError) ||
    submitting

  function refresh() {
  setLoading(true)
  setLoadError('')
  setRefreshKey(value => value + 1)
}

  function openForm(
    nextMode: 'adjustment' | 'settlement',
    driver?: DriverDebt
  ) {
    if (financialBlocked) return

    setDriverId(driver?.driverId ?? 0)
    setDate(todayDate())
    setAmount('')
    setReason('')
    setNotes('')
    setTransactionType('DriverOwesCompany')
    setPaymentMethod('Cash')
    setFormError('')
    setNotice('')
    setMode(nextMode)
  }

  function openHistory(driver: DriverDebt) {
  setHistoryLoading(true)
  setHistoryError('')
  setTransactions([])
  setDriverId(driver.driverId)
  setMode('history')
}

function retryHistory() {
  setHistoryLoading(true)
  setHistoryError('')
  setTransactions([])
  setHistoryRefresh(value => value + 1)
}

  function closeDialog() {
    if (submittingRef.current) return

    setMode(null)
    setFormError('')
  }

  function clearPending() {
    sessionStorage.removeItem(PENDING_KEY)
    setPending(null)
  }

  async function executeRequest(operation: PendingRequest) {
    if (
      submittingRef.current ||
      isOffline ||
      !navigator.onLine
    ) return

    submittingRef.current = true
    setSubmitting(true)
    setFormError('')
    setNotice('')

    try {
      if (operation.kind === 'adjustment') {
        await createDebtTransaction(operation.request)

        setNotice('Financial adjustment recorded successfully.')
      } else {
        const result = await createDebtSettlement(
          operation.request
        )

        setNotice(
          result.isReplay
            ? 'Previous settlement confirmed. No duplicate payment was created.'
            : 'Settlement recorded successfully.'
        )
      }

      clearPending()
      setMode(null)
      refresh()
    } catch (error) {
      const message = errorMessage(error)

      // Validation failures are definitive for this request.
      // Other failures may leave the outcome uncertain.
      if (
        error instanceof ApiError &&
        (
          [400, 404, 422].includes(error.status) ||
          (
            error.status === 409 &&
            typeof error.data === 'object' &&
            error.data !== null &&
            'code' in error.data &&
            error.data.code === 'DEBT_SETTLEMENT_REJECTED'
          )
        )
      ) {
        try {
          clearPending()
        } catch {
          setStorageError('Unable to clear pending operation storage.')
        }

        setFormError(message)
        setNotice(message)
      } else {
        setFormError(
          `${message} Retry the saved operation using the same request ID.`
        )

        setNotice(
          'Operation not confirmed. Retry the saved request before creating another transaction.'
        )
      }

      refresh()
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      submittingRef.current ||
      pending ||
      storageError ||
      isOffline ||
      !navigator.onLine
    ) return

    setFormError('')

    if (!selectedDriver) {
      setFormError('Select a valid driver.')
      return
    }

    const numericAmount = Number(amount)

    if (!validMoney(numericAmount)) {
      setFormError('Enter a valid positive amount with up to two decimal places.')
      return
    }

    if (!date || date > todayDate()) {
      setFormError('Enter a valid transaction date.')
      return
    }

    if (notes.trim().length > 1000) {
      setFormError('Notes cannot exceed 1000 characters.')
      return
    }

    if (mode === 'adjustment') {
      if (!reason.trim() || reason.trim().length > 200) {
        setFormError('A reason of up to 200 characters is required.')
        return
      }
    }

    if (mode === 'settlement') {
      if (balance === 0) {
        setFormError('This driver has no outstanding balance.')
        return
      }

      if (numericAmount > Math.abs(balance)) {
        setFormError('Amount cannot exceed the outstanding balance.')
        return
      }
    }

    let operation: PendingRequest

    try {
      const common = {
        requestId: crypto.randomUUID(),
        driverId,
        transactionDate: date,
        amount: numericAmount,
        notes: notes.trim() || null,
      }

      if (mode === 'adjustment') {
        operation = {
          kind: 'adjustment',
          request: {
            ...common,
            transactionType,
            reason: reason.trim(),
          },
        }
      } else if (mode === 'settlement') {
        operation = {
          kind: 'settlement',
          request: {
            ...common,
            settlementType: balance > 0
              ? 'DriverSettlement'
              : 'CompanySettlement',
            paymentMethod,
          },
        }
      } else {
        return
      }

      // Save before sending to preserve the exact request
      // across navigation and reloads in the same tab.
      sessionStorage.setItem(
        PENDING_KEY,
        JSON.stringify(operation)
      )

      setPending(operation)
    } catch {
      setFormError(
        'Unable to safely prepare the financial request. No request was sent.'
      )
      return
    }

    await executeRequest(operation)
  }

  const previewAmount = Number(amount)

  const projectedBalance =
    balance + (
      mode === 'adjustment'
        ? transactionType === 'DriverOwesCompany'
          ? previewAmount
          : -previewAmount
        : balance > 0
          ? -previewAmount
          : previewAmount
    )

  return (
    <section className="min-w-0 space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {ft("Driver Debts")}
          </h1>

          <p className="text-sm text-muted-foreground">
            {ft("Manage balances, settlements and financial history.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={refresh}
            disabled={loading || submitting}
          >
            <RefreshCw className="size-4" />
            {ft("Refresh")}
          </Button>

          <Button
            disabled={financialBlocked || debts.length === 0}
            onClick={() => openForm('adjustment')}
          >
            <Plus className="size-4" />
            {ft("Add Adjustment")}
          </Button>
        </div>
      </div>

      {notice && (
        <Alert>
          <AlertDescription role="status">
            {ft(notice)}
          </AlertDescription>
        </Alert>
      )}

      {storageError && (
        <Alert>
          <AlertDescription role="alert">
            {ft(storageError)}
          </AlertDescription>
        </Alert>
      )}

      {pending && (
        <Card className="border-amber-500/50">
          {isOffline && (
            <div
              role="alert"
              data-testid="pending-debt-offline-warning"
              className="mx-4 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
            >
              {networkText('networkStatus.offline')}
            </div>
          )}
          <CardHeader>
            <CardTitle>{ft("Pending financial operation")}</CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            <p className="text-sm">
              {ft("The previous operation requires confirmation. New financial operations are temporarily blocked.")}
            </p>

            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                {ft("Driver:")} {
                  debts.find(
                    driver => driver.driverId === pending.request.driverId
                  )?.fullName ?? `#${pending.request.driverId}`
                }
              </div>

              <div>
                {ft("Amount:")} {money(pending.request.amount)}
              </div>

              <div>
                {ft("Date:")} {pending.request.transactionDate}
              </div>

              <div>
                {ft("Operation:")} {
                  pending.kind === 'adjustment'
                    ? ft("Manual adjustment")
                    : pending.request.settlementType === 'DriverSettlement'
                      ? ft("Driver payment")
                      : ft("Company refund")
                }
              </div>
            </div>

            <p className="break-all text-xs text-muted-foreground">
              {ft("Request ID:")} {pending.request.requestId}
            </p>

            <Button
              disabled={isOffline || submitting || Boolean(storageError)}
              onClick={() => void executeRequest(pending)}
            >
              {submitting ? ft("Confirming...") : ft("Retry Saved Operation")}
            </Button>
          </CardContent>
        </Card>
      )}

      {loadError ? (
        <Alert>
          <AlertDescription className="space-y-3">
            <p role="alert">{ft(loadError)}</p>
            <Button variant="outline" onClick={refresh}>
              {ft("Retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : loading ? (
        <div role="status" aria-label={ft("Loading driver debts")}
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(stat => (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-medium">
                    {ft(stat.label)}
                  </CardTitle>

                  <stat.icon className="size-4 text-muted-foreground" />
                </CardHeader>

                <CardContent>
                  <p className="text-xl font-semibold tabular-nums">
                    {stat.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                aria-label={ft("Search drivers")}
                placeholder={ft("Search drivers...")}
                className="ps-9"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </div>

            <select
              aria-label={ft("Filter balances")}
              className={`${selectClass} sm:w-48`}
              value={filter}
              onChange={event => setFilter(event.target.value as Filter)}
            >
              <option value="all">{ft("All drivers")}</option>
              <option value="debt">{ft("In debt")}</option>
              <option value="liability">{ft("Company owes")}</option>
              <option value="settled">{ft("Settled")}</option>
            </select>
          </div>

          <p className="text-xs text-muted-foreground">
            {i18n.resolvedLanguage === 'ar' ? `عدد السائقين المعروضين: ${visibleDebts.length} من ${debts.length}` : `Showing ${visibleDebts.length} of ${debts.length} drivers`}
          </p>

          {visibleDebts.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                {ft("No matching driver balances.")}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleDebts.map(driver => (
                <Card key={driver.driverId}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="break-words">
                          {driver.fullName}
                        </CardTitle>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {ft("Driver #")}{driver.driverId}
                        </p>
                      </div>

                      <Badge
                        variant="outline"
                        className={statusClass(driver.balance)}
                      >
                        {ft(statusLabel(driver.balance))}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {ft("Outstanding balance")}
                      </p>

                      <p className={`text-2xl font-semibold tabular-nums ${
                        driver.balance > 1000
                          ? 'text-red-600'
                          : driver.balance > 0
                            ? 'text-amber-600'
                            : driver.balance < 0
                              ? 'text-blue-600'
                              : 'text-green-600'
                      }`}>
                        {money(Math.abs(driver.balance))}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t pt-3">
                      <Button
                        variant="outline"
                        onClick={() => openHistory(driver)}
                      >
                        <Eye className="size-4" />
                        {ft("View History")}
                      </Button>

                      <Button
                        variant="outline"
                        disabled={financialBlocked}
                        onClick={() => openForm('adjustment', driver)}
                      >
                        <Plus className="size-4" />
                        {ft("Adjustment")}
                      </Button>

                      {driver.balance !== 0 && (
                        <Button
                          disabled={financialBlocked}
                          onClick={() => openForm('settlement', driver)}
                        >
                          <Wallet className="size-4" />
                          {driver.balance > 0
                            ? ft("Collect Payment")
                            : ft("Issue Refund")}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog
        open={mode !== null}
        onOpenChange={open => {
          if (!open) closeDialog()
        }}
      >
        <DialogContent
          showCloseButton={!submitting}
          className={`max-h-[90dvh] overflow-y-auto ${
            mode === 'history'
              ? 'sm:max-w-3xl'
              : 'sm:max-w-lg'
          }`}
        >
          <DialogHeader>
            <DialogTitle>
              {mode === 'history'
                ? ft("Transaction History")
                : mode === 'adjustment'
                  ? ft("Add Financial Adjustment")
                  : balance > 0
                    ? ft("Collect Driver Payment")
                    : ft("Issue Company Refund")}
            </DialogTitle>

            <DialogDescription>
              {selectedDriver?.fullName ??
                ft("Select a driver to continue.")}
            </DialogDescription>
          </DialogHeader>

          {mode === 'history' ? (
            <div className="space-y-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">
                  {ft("Current balance")}
                </p>

                <p className="text-xl font-semibold">
                  {money(Math.abs(balance))}
                </p>

                <p>{ft(statusLabel(balance))}</p>
              </div>

              {historyLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : historyError ? (
                <Alert>
                  <AlertDescription className="space-y-2">
                    <p>{ft(historyError)}</p>
                    <Button
                      variant="outline"
                      onClick={retryHistory}
                    >
                      {ft("Retry History")}
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : transactions.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">
                  {ft("No transactions recorded.")}
                </p>
              ) : (
                transactions.map(transaction => (
                  <div
                    key={transaction.transactionId}
                    className="space-y-2 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="font-medium">
                          {ft(transactionLabel(transaction))}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {transaction.transactionDate}
                          {' · #'}{transaction.transactionId}
                        </p>
                      </div>

                      <p className={`font-semibold tabular-nums ${
                        signedAmount(transaction) > 0
                          ? 'text-red-600'
                          : 'text-green-600'
                      }`}>
                        {signedAmount(transaction) > 0 ? '+' : '-'}
                        {money(transaction.amount)}
                      </p>
                    </div>

                    <p className="break-words">
                      {transaction.reason}
                    </p>

                    {transaction.paymentMethod && (
                      <Badge variant="outline">
                        {ft(transaction.paymentMethod)}
                      </Badge>
                    )}

                    {transaction.sourceDailyRecordId !== null && (
                      <p className="text-xs text-muted-foreground">
                        {ft("Daily record #")}{transaction.sourceDailyRecordId}
                      </p>
                    )}

                    {transaction.notes && (
                      <p className="whitespace-pre-wrap break-words text-muted-foreground">
                        {transaction.notes}
                      </p>
                    )}
                  </div>
                ))
              )}

              <p className="text-xs text-muted-foreground">
                {ft("Financial history is permanent. Corrections require a new adjustment.")}
              </p>

              <Button variant="outline" onClick={closeDialog}>
                {ft("Close")}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">

              {isOffline && (
                <div
                  role="alert"
                  data-testid="debt-offline-warning"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
                >
                  {networkText('networkStatus.offline')}
                </div>
              )}

              {formError && (
                <Alert>
                  <AlertDescription role="alert">
                    {ft(formError)}
                  </AlertDescription>
                </Alert>
              )}

              <fieldset
                disabled={submitting || Boolean(pending)}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="debt-driver">{ft("Driver")}</Label>

                  <select
                    id="debt-driver"
                    className={selectClass}
                    value={driverId}
                    disabled={mode === 'settlement'}
                    onChange={event => setDriverId(Number(event.target.value))}
                  >
                    <option value={0}>{ft("Select driver")}</option>

                    {debts.map(driver => (
                      <option key={driver.driverId} value={driver.driverId}>
                        {driver.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedDriver && (
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">
                      {ft("Current balance")}
                    </p>

                    <p className="text-lg font-semibold">
                      {money(Math.abs(balance))}
                    </p>

                    <p>{ft(statusLabel(balance))}</p>
                  </div>
                )}

                {mode === 'adjustment' && (
                  <div className="space-y-2">
                    <Label htmlFor="debt-direction">
                      {ft("Adjustment Type")}
                    </Label>

                    <select
                      id="debt-direction"
                      className={selectClass}
                      value={transactionType}
                      onChange={event => setTransactionType(
                        event.target.value as DebtTransactionType
                      )}
                    >
                      <option value="DriverOwesCompany">
                        {ft("Increase driver debt")}
                      </option>

                      <option value="CompanyOwesDriver">
                        {ft("Credit driver balance")}
                      </option>
                    </select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="debt-date">
                    {ft("Transaction Date")}
                  </Label>

                  <Input
                    id="debt-date"
                    type="date"
                    value={date}
                    max={todayDate()}
                    required
                    onChange={event => setDate(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="debt-amount">{ft("Amount (EGP)")}</Label>

                  <Input
                    id="debt-amount"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    max={mode === 'settlement'
                      ? Math.min(Math.abs(balance), 99999999.99)
                      : 99999999.99}
                    required
                    value={amount}
                    onChange={event => setAmount(event.target.value)}
                  />

                  {mode === 'settlement' && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAmount(String(
                        Math.min(Math.abs(balance), 99999999.99)
                      ))}
                    >
                      {ft("Use Full Balance")}
                    </Button>
                  )}
                </div>

                {mode === 'settlement' && (
                  <div className="space-y-2">
                    <Label htmlFor="debt-method">
                      {ft("Payment Method")}
                    </Label>

                    <select
                      id="debt-method"
                      className={selectClass}
                      value={paymentMethod}
                      onChange={event => setPaymentMethod(
                        event.target.value as DebtPaymentMethod
                      )}
                    >
                      {DEBT_PAYMENT_METHODS.map(method => (
                        <option key={method} value={method}>
                          {ft(method)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'adjustment' && (
                  <div className="space-y-2">
                    <Label htmlFor="debt-reason">{ft("Reason")}</Label>

                    <Input
                      id="debt-reason"
                      value={reason}
                      maxLength={200}
                      required
                      onChange={event => setReason(event.target.value)}
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="debt-notes">
                    {ft("Notes (optional)")}
                  </Label>

                  <Textarea
                    id="debt-notes"
                    value={notes}
                    maxLength={1000}
                    onChange={event => setNotes(event.target.value)}
                  />
                </div>

                {selectedDriver && validMoney(previewAmount) && (
                  <div className="rounded-lg border bg-muted/40 p-3">
                    <p className="text-xs text-muted-foreground">
                      {ft("Estimated balance after transaction")}
                    </p>

                    <p className="text-lg font-semibold">
                      {money(Math.abs(projectedBalance))}
                    </p>

                    <p>
                      {ft(statusLabel(
                        Math.round(projectedBalance * 100) / 100
                      ))}
                    </p>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  {ft("This transaction will be permanently recorded. Verify the amount and driver before confirming.")}
                </p>
              </fieldset>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={closeDialog}
                >
                  {ft("Cancel")}
                </Button>

                {pending ? (
                  <Button
                    type="button"
                    disabled={isOffline || submitting || Boolean(storageError)}
                    onClick={() => void executeRequest(pending)}
                  >
                    {submitting ? ft("Confirming...") : ft("Retry Saved Operation")}
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={
                      isOffline || submitting ||
                      !selectedDriver ||

                      Boolean(storageError) ||
                      loading ||
                      Boolean(loadError)
                    }
                  >
                    {submitting
                      ? ft("Saving...")
                      : mode === 'adjustment'
                        ? ft("Save Adjustment")
                        : balance > 0
                          ? ft("Confirm Payment")
                          : ft("Confirm Refund")}
                  </Button>
                )}
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
