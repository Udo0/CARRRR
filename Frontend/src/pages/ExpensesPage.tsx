import {
  readPendingExpense,
  savePendingExpense,
  clearPendingExpense,
} from '@/lib/expense-pending'
import type { PendingExpense } from '@/lib/expense-pending'
import { ApiError as ExpenseApiError } from '../api/client'
import { createFinancialRequestId } from '@/lib/financial-request-id'
import i18n from '../i18n'
import { useFleetText } from '../i18n/fleetText'

import { useEffect, useRef, useState } from 'react'
import { useNetworkStatus } from '@/hooks/use-network-status'
import { useTranslation as useNetworkTranslation } from 'react-i18next'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'

import {
  Receipt, Wallet, Clock, Building2,
  Plus, Search, RefreshCw, Pencil,
  CarFront, Eye, Users,
} from 'lucide-react'

import {
  getExpenses,
  createExpense,
  updateExpense,
  addExpensePayment,
  addExpenseAllocation,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
} from '../api/expenses'

import type {
  Expense,
  ExpenseParty,
} from '../api/expenses'

import { getVehicles } from '../api/vehicles'
import type { Vehicle } from '../api/vehicles'

import { getDrivers } from '../api/drivers'
import type { Driver } from '../api/drivers'

type Filter =
  'all' | 'unpaid' | 'partial' | 'paid'

type DialogMode =
  'create' | 'edit' | 'details' |
  'payment' | 'allocation' | null

const money = (value: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-sm'

function todayDate() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function localDateTime(date: string) {
  const now = new Date()

  if (date !== todayDate()) {
    return `${date}T00:00:00`
  }

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 19)
}

function validMoney(value: number) {
  return (
    Number.isFinite(value) &&
    value > 0 &&
    value <= 99999999.99 &&
    Math.abs(
      value * 100 - Math.round(value * 100)
    ) < 0.00001
  )
}

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const response = error as {
      response?: {
        data?: {
          message?: string
          title?: string
        }
      }
    }

    if (response.response?.data?.message) {
      return response.response.data.message
    }

    if (response.response?.data?.title) {
      return response.response.data.title
    }
  }

  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function paymentStatus(expense: Expense) {
  if (expense.remainingAmount <= 0) return 'Paid'
  if (expense.totalPaid <= 0) return 'Unpaid'
  return 'Partially Paid'
}

function statusClass(expense: Expense) {
  const status = paymentStatus(expense)

  if (status === 'Paid') {
    return 'border-green-500/30 bg-green-500/10 text-green-600'
  }

  if (status === 'Unpaid') {
    return 'border-red-500/30 bg-red-500/10 text-red-600'
  }

  return 'border-amber-500/30 bg-amber-500/10 text-amber-600'
}

function vehicleName(vehicle: Vehicle) {
  return [
    vehicle.brand,
    vehicle.model,
    vehicle.vehicleYear,
  ].filter(Boolean).join(' ') ||
    `${i18n.resolvedLanguage === 'ar' ? 'سيارة رقم ' : 'Vehicle #'}${vehicle.vehicleId}`
}

export default function ExpensesPage() {
  const ft = useFleetText()
  const [today] = useState(todayDate)

  const [expenses, setExpenses] =
    useState<Expense[]>([])

  const [vehicles, setVehicles] =
    useState<Vehicle[]>([])

  const [drivers, setDrivers] =
    useState<Driver[]>([])

  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] =
    useState<Filter>('all')

  const [vehicleFilter, setVehicleFilter] =
    useState('all')

  const [month, setMonth] =
    useState(() => todayDate().slice(0, 7))

  const [mode, setMode] =
    useState<DialogMode>(null)

  const [selectedId, setSelectedId] =
    useState<number | null>(null)

  const [vehicleId, setVehicleId] = useState('')
  const [expenseDate, setExpenseDate] =
    useState(todayDate)

  const [category, setCategory] =
    useState('Maintenance')

  const [description, setDescription] =
    useState('')

  const [totalAmount, setTotalAmount] =
    useState('')

  const [notes, setNotes] = useState('')

  const [party, setParty] =
    useState<ExpenseParty>('Company')

  const [driverId, setDriverId] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] =
    useState(todayDate)

  const [paymentMethod, setPaymentMethod] =
    useState('Cash')

  const [saving, setSaving] = useState(false)
  const expenseSavingNow = useRef(false)

  const [recovery, setRecovery] = useState<{
    pending: PendingExpense | null
    storageError: boolean
  }>(() => {
    try {
      return {
        pending: readPendingExpense(sessionStorage),
        storageError: false,
      }
    } catch {
      return { pending: null, storageError: true }
    }
  })

  const { pending, storageError } = recovery
  const [recoveryError, setRecoveryError] = useState('')


  const { isOffline } = useNetworkStatus()
  const { t: networkText } = useNetworkTranslation()
  const [formError, setFormError] = useState('')

  const selected =
    expenses.find(
      expense => expense.expenseId === selectedId
    ) ?? null

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getExpenses(controller.signal),
      getVehicles(controller.signal),
      getDrivers(controller.signal),
    ])
      .then(([expenseData, vehicleData, driverData]) => {
        if (controller.signal.aborted) return

        setExpenses(expenseData)
        setVehicles(vehicleData)
        setDrivers(driverData)
        setError('')
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return

        setError(errorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refresh])

  function reload() {
    setError('')
    setLoading(true)
    setRefresh(value => value + 1)
  }

  function closeDialog() {
    if (saving) return

    setMode(null)
    setSelectedId(null)
    setFormError('')
  }

  function openCreate() {
    if (pending || storageError || expenseSavingNow.current) return
    setSelectedId(null)
    setVehicleId('')
    setExpenseDate(todayDate())
    setCategory('Maintenance')
    setDescription('')
    setTotalAmount('')
    setNotes('')
    setFormError('')
    setSuccess('')
    setMode('create')
  }

  function openEdit(expense: Expense) {
    if (pending || storageError || expenseSavingNow.current) return
    setSelectedId(expense.expenseId)
    setVehicleId(String(expense.vehicleId))
    setExpenseDate(expense.expenseDate.slice(0, 10))
    setCategory(expense.expenseCategory)
    setDescription(expense.description ?? '')
    setTotalAmount(String(expense.totalAmount))
    setNotes(expense.notes ?? '')
    setFormError('')
    setSuccess('')
    setMode('edit')
  }

  function openDetails(expense: Expense) {
    setSelectedId(expense.expenseId)
    setFormError('')
    setMode('details')
  }

  function openPayment(expense: Expense) {
    if (pending || storageError || expenseSavingNow.current) return
    setSelectedId(expense.expenseId)
    setParty('Company')
    setDriverId('')
    setAmount(String(expense.remainingAmount))
    setPaymentDate(todayDate())
    setPaymentMethod('Cash')
    setNotes('')
    setFormError('')
    setSuccess('')
    setMode('payment')
  }

  function openAllocation(expense: Expense) {
    if (pending || storageError || expenseSavingNow.current) return
    setSelectedId(expense.expenseId)
    setParty('Company')
    setDriverId('')
    setAmount(String(expense.unallocatedAmount))
    setNotes('')
    setFormError('')
    setSuccess('')
    setMode('allocation')
  }

  function replaceExpense(expense: Expense) {
    setExpenses(previous => {
      const exists = previous.some(
        item => item.expenseId === expense.expenseId
      )

      const next = exists
        ? previous.map(item =>
            item.expenseId === expense.expenseId
              ? expense
              : item
          )
        : [expense, ...previous]

      return next.sort(
        (a, b) =>
          b.expenseDate.localeCompare(a.expenseDate) ||
          b.expenseId - a.expenseId
      )
    })
  }

  const total = Number(totalAmount)
  const transactionAmount = Number(amount)

  const minimumTotal = selected
    ? Math.max(
        selected.totalPaid,
        selected.totalAllocated
      )
    : 0

  const expenseValid =
    vehicleId !== '' &&
    Number(vehicleId) > 0 &&
    expenseDate !== '' &&
    expenseDate <= today &&
    category.trim() !== '' &&
    category.length <= 50 &&
    validMoney(total) &&
    total >= minimumTotal &&
    description.length <= 500 &&
    notes.length <= 500

  const paymentValid =
    selected !== null &&
    validMoney(transactionAmount) &&
    transactionAmount <= selected.remainingAmount &&
    paymentDate !== '' &&
    paymentDate >= selected.expenseDate.slice(0, 10) &&
    paymentDate <= today &&
    (party !== 'Driver' || Number(driverId) > 0) &&
    notes.length <= 500

  const allocationValid =
    selected !== null &&
    validMoney(transactionAmount) &&
    transactionAmount <= selected.unallocatedAmount &&
    (party !== 'Driver' || Number(driverId) > 0) &&
    notes.length <= 500

  async function executePendingExpense(
    operation: PendingExpense,
    retry = false
  ) {
    if (
      expenseSavingNow.current ||
      storageError ||
      isOffline ||
      !navigator.onLine
    ) return

    expenseSavingNow.current = true
    setSaving(true)
    setFormError('')
    setRecoveryError('')

    let stored = false

    try {
      // Persist the exact request before any network write.
      savePendingExpense(sessionStorage, operation)
      stored = true

      let result: Expense

      switch (operation.kind) {
        case 'create':
          result = await createExpense(operation.request)
          break
        case 'update':
          result = await updateExpense(
            operation.expenseId, operation.request)
          break
        case 'payment':
          result = await addExpensePayment(
            operation.expenseId, operation.request)
          break
        case 'allocation':
          result = await addExpenseAllocation(
            operation.expenseId, operation.request)
          break
      }

      clearPendingExpense(
        sessionStorage,
        operation.request.requestId
      )

      setRecovery({ pending: null, storageError: false })
      replaceExpense(result)
      setSelectedId(result.expenseId)
      setMode('details')

      setSuccess({
        create: 'Expense created successfully.',
        update: 'Expense updated successfully.',
        payment: 'Payment recorded successfully.',
        allocation: 'Allocation recorded successfully.',
      }[operation.kind])
    } catch (err: unknown) {
      const message = errorMessage(err)

      if (!stored) {
        try {
          const saved = readPendingExpense(sessionStorage)
          setRecovery({
            pending: saved,
            storageError: saved === null,
          })
        } catch {
          setRecovery({ pending: null, storageError: true })
        }
        setRecoveryError(message)
        setMode(null)
        return
      }

      const definitiveRejection =
        !retry &&
        err instanceof ExpenseApiError &&
        (
          [400, 404, 422].includes(err.status) ||
          (
            err.status === 409 &&
            [
              'Expense amount conflicts with existing payments or allocations.',
              'Expense violates a database constraint.',
              'Payment exceeds the remaining expense amount.',
              'Allocation exceeds the remaining unallocated amount.',
            ].includes(err.message)
          )
        )

      if (definitiveRejection) {
        try {
          clearPendingExpense(
            sessionStorage,
            operation.request.requestId
          )
          setRecovery({ pending: null, storageError: false })
          setFormError(message)
          return
        } catch {
          // Preserve the request if cleanup cannot be confirmed.
        }
      }

      setRecovery({ pending: operation, storageError: false })
      setRecoveryError(message)
      setMode(null)
    } finally {
      expenseSavingNow.current = false
      setSaving(false)
    }
  }

  async function saveExpense(event: FormEvent) {
    event.preventDefault()

    if (!expenseValid || saving || pending || storageError) return
    if (mode === 'edit' && !selected) return
    if (isOffline || !navigator.onLine || expenseSavingNow.current) return

    const request = {
      requestId: createFinancialRequestId(),
      vehicleId: Number(vehicleId),
      expenseDate,
      expenseCategory: category.trim(),
      description: description.trim() || null,
      totalAmount: total,
      notes: notes.trim() || null,
    }

    await executePendingExpense(
      mode === 'edit' && selected
        ? {
            version: 1, kind: 'update',
            expenseId: selected.expenseId, request,
          }
        : {
            version: 1, kind: 'create',
            expenseId: null, request,
          }
    )
  }

  async function savePayment(event: FormEvent) {
    event.preventDefault()

    if (!paymentValid || !selected || saving || pending || storageError) return
    if (isOffline || !navigator.onLine || expenseSavingNow.current) return

    await executePendingExpense({
      version: 1,
      kind: 'payment',
      expenseId: selected.expenseId,
      request: {
        requestId: createFinancialRequestId(),
        paymentDateTime: localDateTime(paymentDate),
        paidByParty: party,
        paidByDriverId: party === 'Driver' ? Number(driverId) : null,
        paidByOwnerId: null,
        amount: transactionAmount,
        paymentMethod: paymentMethod || null,
        notes: notes.trim() || null,
      },
    })
  }

  async function saveAllocation(event: FormEvent) {
    event.preventDefault()

    if (!allocationValid || !selected || saving || pending || storageError) return
    if (isOffline || !navigator.onLine || expenseSavingNow.current) return

    await executePendingExpense({
      version: 1,
      kind: 'allocation',
      expenseId: selected.expenseId,
      request: {
        requestId: createFinancialRequestId(),
        responsibleParty: party,
        responsibleDriverId: party === 'Driver' ? Number(driverId) : null,
        responsibleOwnerId: null,
        amount: transactionAmount,
        notes: notes.trim() || null,
      },
    })
  }

  const periodExpenses = expenses.filter(expense =>
    (!month || expense.expenseDate.startsWith(month)) &&
    (
      vehicleFilter === 'all' ||
      expense.vehicleId === Number(vehicleFilter)
    )
  )

  const totalExpenses = periodExpenses.reduce(
    (sum, expense) => sum + expense.totalAmount,
    0
  )

  const totalPaid = periodExpenses.reduce(
    (sum, expense) => sum + expense.totalPaid,
    0
  )

  const outstanding = periodExpenses.reduce(
    (sum, expense) => sum + expense.remainingAmount,
    0
  )

  const companyPaid = periodExpenses.reduce(
    (sum, expense) => sum + expense.companyPaid,
    0
  )

  const visibleExpenses = periodExpenses.filter(expense => {
    const query = search.trim().toLowerCase()

    const matchesSearch = [
      expense.vehicleName,
      expense.expenseCategory,
      ft(expense.expenseCategory),
      expense.description ?? '',
      expense.notes ?? '',
    ].some(value =>
      value.toLowerCase().includes(query)
    )

    const status = paymentStatus(expense)

    const matchesFilter =
      filter === 'all' ||
      (filter === 'paid' && status === 'Paid') ||
      (filter === 'unpaid' && status === 'Unpaid') ||
      (
        filter === 'partial' &&
        status === 'Partially Paid'
      )

    return matchesSearch && matchesFilter
  })

  const availableVehicles = vehicles.filter(vehicle =>
    !vehicle.isArchived ||
    mode === 'edit' &&
    vehicle.vehicleId === Number(vehicleId)
  )

  const categories = Array.from(
    new Set([...EXPENSE_CATEGORIES, category])
  )

  function getDriverName(id: number | null) {
    if (id === null) return ''

    return drivers.find(
      driver => driver.driverId === id
    )?.fullName ?? `${i18n.resolvedLanguage === 'ar' ? 'سائق رقم ' : 'Driver #'}${id}`
  }

  const stats = [
    {
      label: 'Total Expenses',
      value: totalExpenses,
      icon: Receipt,
    },
    {
      label: 'Total Paid',
      value: totalPaid,
      icon: Wallet,
    },
    {
      label: 'Outstanding',
      value: outstanding,
      icon: Clock,
    },
    {
      label: 'Company Paid',
      value: companyPaid,
      icon: Building2,
    },
  ]

  return (
    <section className="space-y-6">
      {(pending || storageError) && (
        <Card data-testid="expense-recovery-panel" className="border-amber-500/50">
          <CardHeader>
            <CardTitle>
              {i18n.resolvedLanguage === 'ar'
                ? '????? ????? ??? ?????'
                : 'Unconfirmed financial operation'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p role="alert">
              {i18n.resolvedLanguage === 'ar'
                ? '???? ??????? ??????? ??? ????? ????? ?????.'
                : 'Confirm the pending operation before starting another.'}
            </p>
            {storageError && (
              <p role="alert">
                {i18n.resolvedLanguage === 'ar'
                  ? '???? ?????? ??? ????? ???????. ?????? ????? ??????.'
                  : 'Pending storage unavailable. Financial writes are disabled.'}
              </p>
            )}
            {recoveryError && <p>{ft(recoveryError)}</p>}
            {pending && (
              <>
                <p className="font-semibold">
                  {money(
                    pending.kind === 'create' || pending.kind === 'update'
                      ? pending.request.totalAmount
                      : pending.request.amount
                  )}
                </p>
                <Button
                  data-testid="retry-expense-operation"
                  disabled={saving || isOffline || storageError}
                  onClick={() => void executePendingExpense(pending, true)}
                >
                  {i18n.resolvedLanguage === 'ar'
                    ? '????? ?????? ??????? ????????'
                    : 'Retry Saved Operation'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}


      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            {ft("Expenses")}
          </h1>

          <p className="text-sm text-muted-foreground">
            {ft("Manage vehicle expenses, payments and financial responsibilities.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={reload}
            disabled={loading}
          >
            <RefreshCw className="mr-2 size-4" />
            {ft("Refresh")}
          </Button>

          <Button
            onClick={openCreate}
            disabled={loading || !!error}
          >
            <Plus className="mr-2 size-4" />
            {ft("New Expense")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {ft(error)}
          </AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-green-500/30">
          <AlertDescription className="text-green-600">
            {ft(success)}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                {ft(stat.label)}
              </CardTitle>

              <stat.icon className="size-4 text-muted-foreground" />
            </CardHeader>

            <CardContent>
              {loading ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <p className="break-words text-xl font-bold">
                  {money(stat.value)}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">

          <div className="grid gap-3 md:grid-cols-3">

            <div className="space-y-2">
              <Label htmlFor="expense-month">
                {ft("Expense Month")}
              </Label>

              <div className="flex gap-2">
                <Input
                  id="expense-month"
                  type="month"
                  value={month}
                  max={today.slice(0, 7)}
                  onChange={event =>
                    setMonth(event.target.value)
                  }
                />

                <Button
                  variant="outline"
                  onClick={() => setMonth('')}
                >
                  {ft("All")}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expense-vehicle-filter">
                {ft("Vehicle")}
              </Label>

              <select
                id="expense-vehicle-filter"
                className={selectClass}
                value={vehicleFilter}
                onChange={event =>
                  setVehicleFilter(event.target.value)
                }
              >
                <option value="all">
                  {ft("All Vehicles")}
                </option>

                {vehicles.map(vehicle => (
                  <option
                    key={vehicle.vehicleId}
                    value={vehicle.vehicleId}
                  >
                    {vehicleName(vehicle)}
                    {vehicle.isArchived ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expense-search">
                {ft("Search expenses")}
              </Label>

              <div className="relative">
                <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />

                <Input
                  id="expense-search"
                  className="ps-9"
                  placeholder={ft("Vehicle, category, description...")}
                  value={search}
                  onChange={event =>
                    setSearch(event.target.value)
                  }
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {ft("Summary includes expenses created in the selected expense month and all payments against them.")}
          </p>

          <Tabs
            value={filter}
            onValueChange={value =>
              setFilter(value as Filter)
            }
          >
            <TabsList className="h-auto max-w-full flex-wrap">
              <TabsTrigger value="all">
                {ft("All")}
              </TabsTrigger>

              <TabsTrigger value="unpaid">
                {ft("Unpaid")}
              </TabsTrigger>

              <TabsTrigger value="partial">
                {ft("Partially Paid")}
              </TabsTrigger>

              <TabsTrigger value="paid">
                {ft("Paid")}
              </TabsTrigger>
            </TabsList>
          </Tabs>

        </CardContent>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map(item => (
            <Skeleton
              key={item}
              className="h-64 rounded-xl"
            />
          ))}
        </div>
      ) : !error && (
        <>
          <p className="text-sm text-muted-foreground">
            {i18n.resolvedLanguage === 'ar' ? `عدد المصروفات: ${visibleExpenses.length}` : `${visibleExpenses.length} expenses found`}
          </p>

          {visibleExpenses.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-12">
                <Receipt className="size-10 text-muted-foreground" />

                <p className="text-sm text-muted-foreground">
                  {ft("No expenses found.")}
                </p>

                <Button onClick={openCreate}>
                  <Plus className="mr-2 size-4" />
                  {ft("New Expense")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleExpenses.map(expense => {
                const percentage = Math.min(
                  100,
                  expense.totalAmount > 0
                    ? expense.totalPaid /
                      expense.totalAmount * 100
                    : 0
                )

                return (
                  <Card key={expense.expenseId}>

                    <CardHeader className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <CarFront className="size-5 shrink-0 text-muted-foreground" />

                          <CardTitle className="break-words text-base">
                            {expense.vehicleName}
                          </CardTitle>
                        </div>

                        <Badge
                          variant="outline"
                          className={statusClass(expense)}
                        >
                          {ft(paymentStatus(expense))}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                          {ft(expense.expenseCategory)}
                        </Badge>

                        <span className="text-xs text-muted-foreground">
                          {expense.expenseDate.slice(0, 10)}
                        </span>
                      </div>

                      {expense.description && (
                        <p className="break-words text-sm text-muted-foreground">
                          {expense.description}
                        </p>
                      )}
                    </CardHeader>

                    <CardContent className="space-y-4">

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {ft("Total Amount")}
                          </p>

                          <p className="break-words font-semibold">
                            {money(expense.totalAmount)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground">
                            {ft("Total Paid")}
                          </p>

                          <p className="break-words font-semibold text-green-600">
                            {money(expense.totalPaid)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground">
                            {ft("Remaining")}
                          </p>

                          <p className="break-words font-semibold">
                            {money(expense.remainingAmount)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground">
                            {ft("Company Paid")}
                          </p>

                          <p className="break-words font-semibold">
                            {money(expense.companyPaid)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{ft("Payment Progress")}</span>
                          <span>{percentage.toFixed(0)}%</span>
                        </div>

                        <div
                          className="h-2 overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-label={ft("Payment progress")}
                          aria-valuenow={percentage}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className="h-full rounded-full bg-green-500"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">
                          {ft("Unallocated Responsibility")}
                        </p>

                        <p className="break-words font-medium">
                          {money(expense.unallocatedAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 border-t pt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDetails(expense)}
                        >
                          <Eye className="mr-1 size-4" />
                          {ft("View Details")}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(expense)}
                        >
                          <Pencil className="mr-1 size-4" />
                          {ft("Edit")}
                        </Button>

                        <Button
                          size="sm"
                          disabled={expense.remainingAmount <= 0}
                          onClick={() => openPayment(expense)}
                        >
                          <Plus className="mr-1 size-4" />
                          {ft("Payment")}
                        </Button>
                      </div>

                    </CardContent>
                  </Card>
                )
              })}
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
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">

          <DialogHeader>
            <DialogTitle>
              {mode === 'create' && ft("New Expense")}
              {mode === 'edit' && ft("Edit Expense")}
              {mode === 'details' && ft("Expense Details")}
              {mode === 'payment' && ft("Record Payment")}
              {mode === 'allocation' && ft("Allocate Responsibility")}
            </DialogTitle>

            <DialogDescription>
              {mode === 'create'
                ? ft("Register a new vehicle expense.")
                : selected?.vehicleName ??
                  ft("Manage expense information.")}
            </DialogDescription>
          </DialogHeader>

          {isOffline && (
                  <div
                    role="alert"
                    data-testid="expense-offline-warning"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
                  >
                    {networkText('networkStatus.offline')}
                  </div>
                )}

                {formError && (
            <Alert variant="destructive">
              <AlertDescription>
                {ft(formError)}
              </AlertDescription>
            </Alert>
          )}

          {(mode === 'create' || mode === 'edit') && (
            <form
              className="space-y-4"
              onSubmit={saveExpense}
            >

              <div className="space-y-2">
                <Label htmlFor="expense-vehicle">
                  {ft("Vehicle")}
                </Label>

                <select
                  id="expense-vehicle"
                  className={selectClass}
                  value={vehicleId}
                  disabled={mode === 'edit' || saving}
                  required
                  onChange={event =>
                    setVehicleId(event.target.value)
                  }
                >
                  <option value="">
                    {ft("Select vehicle")}
                  </option>

                  {availableVehicles.map(vehicle => (
                    <option
                      key={vehicle.vehicleId}
                      value={vehicle.vehicleId}
                    >
                      {vehicleName(vehicle)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">

                <div className="space-y-2">
                  <Label htmlFor="expense-date">
                    {ft("Expense Date")}
                  </Label>

                  <Input
                    id="expense-date"
                    type="date"
                    value={expenseDate}
                    max={today}
                    required
                    onChange={event =>
                      setExpenseDate(event.target.value)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expense-category">
                    {ft("Category")}
                  </Label>

                  <select
                    id="expense-category"
                    className={selectClass}
                    value={category}
                    onChange={event =>
                      setCategory(event.target.value)
                    }
                  >
                    {categories.map(item => (
                      <option key={item} value={item}>
                        {ft(item)}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              <div className="space-y-2">
                <Label htmlFor="expense-total">
                  {ft("Total Amount (EGP)")}
                </Label>

                <Input
                  id="expense-total"
                  type="number"
                  min="0.01"
                  max="99999999.99"
                  step="0.01"
                  value={totalAmount}
                  required
                  onChange={event =>
                    setTotalAmount(event.target.value)
                  }
                />

                {mode === 'edit' &&
                  total < minimumTotal && (
                    <p className="text-sm text-red-600">
                      {ft("Total amount cannot be less than existing payments or allocations.")}
                    </p>
                  )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="expense-description">
                  {ft("Description")}
                </Label>

                <Textarea
                  id="expense-description"
                  value={description}
                  maxLength={500}
                  placeholder={ft("Describe the expense...")}
                  onChange={event =>
                    setDescription(event.target.value)
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="expense-notes">
                  {ft("Notes (Optional)")}
                </Label>

                <Textarea
                  id="expense-notes"
                  value={notes}
                  maxLength={500}
                  onChange={event =>
                    setNotes(event.target.value)
                  }
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={closeDialog}
                >
                  {ft("Cancel")}
                </Button>

                <Button
                  type="submit"
                  disabled={isOffline || !expenseValid || saving}
                >
                  {saving
                    ? ft("Saving...")
                    : mode === 'edit'
                      ? ft("Save Changes")
                      : ft("Create Expense")}
                </Button>
              </div>
            </form>
          )}

          {mode === 'details' && selected && (
            <div className="space-y-5">

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {ft(selected.expenseCategory)}
                </Badge>

                <Badge
                  variant="outline"
                  className={statusClass(selected)}
                >
                  {ft(paymentStatus(selected))}
                </Badge>

                <span className="text-sm text-muted-foreground">
                  {selected.expenseDate.slice(0, 10)}
                </span>
              </div>

              {selected.description && (
                <p className="break-words text-sm">
                  {selected.description}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Total Amount', selected.totalAmount],
                  ['Total Paid', selected.totalPaid],
                  ['Remaining', selected.remainingAmount],
                  ['Company Paid', selected.companyPaid],
                  ['Driver Paid', selected.driverPaid],
                  ['Owner Paid', selected.ownerPaid],
                  ['Total Allocated', selected.totalAllocated],
                  ['Unallocated', selected.unallocatedAmount],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border p-3"
                  >
                    <p className="text-xs text-muted-foreground">
                      {ft(label)}
                    </p>

                    <p className="break-words font-semibold">
                      {money(Number(value))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-3">

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    {ft("Payment History")}
                  </h3>

                  <Button
                    size="sm"
                    disabled={selected.remainingAmount <= 0}
                    onClick={() => openPayment(selected)}
                  >
                    <Plus className="mr-1 size-4" />
                    {ft("Add Payment")}
                  </Button>
                </div>

                {selected.payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {ft("No payments recorded.")}
                  </p>
                ) : (
                  selected.payments.map(payment => (
                    <div
                      key={payment.expensePaymentId}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <Badge variant="outline">
                          {ft(payment.paidByParty)}
                        </Badge>

                        <span className="font-semibold text-green-600">
                          {money(payment.amount)}
                        </span>
                      </div>

                      {payment.paidByDriverId !== null && (
                        <p className="text-sm">
                          {getDriverName(payment.paidByDriverId)}
                        </p>
                      )}

                      <p className="text-xs text-muted-foreground">
                        {payment.paymentDateTime.slice(0, 10)}
                        {' · '}
                        {ft(payment.paymentMethod || 'Not specified')}
                      </p>

                      {payment.notes && (
                        <p className="break-words text-sm">
                          {payment.notes}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3 border-t pt-4">

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    {ft("Financial Responsibility")}
                  </h3>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={selected.unallocatedAmount <= 0}
                    onClick={() => openAllocation(selected)}
                  >
                    <Users className="mr-1 size-4" />
                    {ft("Add Allocation")}
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground">
                  {ft("Allocations identify who is responsible for the expense. They do not automatically create driver debt.")}
                </p>

                {selected.allocations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {ft("No allocations recorded.")}
                  </p>
                ) : (
                  selected.allocations.map(allocation => (
                    <div
                      key={allocation.expenseAllocationId}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <Badge variant="outline">
                          {ft(allocation.responsibleParty)}
                        </Badge>

                        <span className="font-semibold">
                          {money(allocation.amount)}
                        </span>
                      </div>

                      {allocation.responsibleDriverId !== null && (
                        <p className="text-sm">
                          {getDriverName(
                            allocation.responsibleDriverId
                          )}
                        </p>
                      )}

                      {allocation.notes && (
                        <p className="break-words text-sm">
                          {allocation.notes}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              {selected.notes && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">
                    {ft("Expense Notes")}
                  </p>

                  <p className="break-words text-sm">
                    {selected.notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => openEdit(selected)}
                >
                  <Pencil className="mr-1 size-4" />
                  {ft("Edit Expense")}
                </Button>

                <Button onClick={closeDialog}>
                  {ft("Close")}
                </Button>
              </div>

            </div>
          )}

          {(mode === 'payment' ||
            mode === 'allocation') &&
            selected && (
            <form
              className="space-y-4"
              onSubmit={
                mode === 'payment'
                  ? savePayment
                  : saveAllocation
              }
            >

              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  {mode === 'payment'
                    ? ft("Remaining Expense Amount")
                    : ft("Unallocated Amount")}
                </p>

                <p className="break-words text-xl font-bold">
                  {money(
                    mode === 'payment'
                      ? selected.remainingAmount
                      : selected.unallocatedAmount
                  )}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expense-party">
                  {mode === 'payment'
                    ? ft("Paid By")
                    : ft("Responsible Party")}
                </Label>

                <select
                  id="expense-party"
                  className={selectClass}
                  value={party}
                  onChange={event => {
                    setParty(
                      event.target.value as ExpenseParty
                    )

                    setDriverId('')
                  }}
                >
                  <option value="Company">
                    {ft("Company")}
                  </option>

                  <option value="Driver">
                    {ft("Driver")}
                  </option>
                </select>
              </div>

              {party === 'Driver' && (
                <div className="space-y-2">
                  <Label htmlFor="expense-driver">
                    {ft("Driver")}
                  </Label>

                  <select
                    id="expense-driver"
                    className={selectClass}
                    value={driverId}
                    required
                    onChange={event =>
                      setDriverId(event.target.value)
                    }
                  >
                    <option value="">
                      {ft("Select driver")}
                    </option>

                    {drivers.map(driver => (
                      <option
                        key={driver.driverId}
                        value={driver.driverId}
                      >
                        {driver.fullName}
                        {driver.isArchived ? ' (Archived)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="expense-transaction-amount">
                  {ft("Amount (EGP)")}
                </Label>

                <Input
                  id="expense-transaction-amount"
                  type="number"
                  min="0.01"
                  max={
                    mode === 'payment'
                      ? selected.remainingAmount
                      : selected.unallocatedAmount
                  }
                  step="0.01"
                  value={amount}
                  required
                  onChange={event =>
                    setAmount(event.target.value)
                  }
                />

                {mode === 'payment' &&
                  transactionAmount >
                    selected.remainingAmount && (
                    <p className="text-sm text-red-600">
                      {ft("Payment exceeds the remaining expense amount.")}
                    </p>
                  )}

                {mode === 'allocation' &&
                  transactionAmount >
                    selected.unallocatedAmount && (
                    <p className="text-sm text-red-600">
                      {ft("Allocation exceeds the remaining unallocated amount.")}
                    </p>
                  )}
              </div>

              {mode === 'payment' && (
                <div className="grid gap-4 sm:grid-cols-2">

                  <div className="space-y-2">
                    <Label htmlFor="expense-payment-date">
                      {ft("Payment Date")}
                    </Label>

                    <Input
                      id="expense-payment-date"
                      type="date"
                      min={selected.expenseDate.slice(0, 10)}
                      max={today}
                      value={paymentDate}
                      required
                      onChange={event =>
                        setPaymentDate(event.target.value)
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="expense-payment-method">
                      {ft("Payment Method")}
                    </Label>

                    <select
                      id="expense-payment-method"
                      className={selectClass}
                      value={paymentMethod}
                      onChange={event =>
                        setPaymentMethod(event.target.value)
                      }
                    >
                      <option value="">
                        {ft("Not specified")}
                      </option>

                      {PAYMENT_METHODS.map(method => (
                        <option
                          key={method}
                          value={method}
                        >
                          {ft(method)}
                        </option>
                      ))}
                    </select>
                  </div>

                </div>
              )}

              {mode === 'allocation' && (
                <Alert>
                  <AlertDescription>
                    {ft("This allocation does not automatically create or settle driver debt.")}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="expense-transaction-notes">
                  {ft("Notes (Optional)")}
                </Label>

                <Textarea
                  id="expense-transaction-notes"
                  value={notes}
                  maxLength={500}
                  onChange={event =>
                    setNotes(event.target.value)
                  }
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => openDetails(selected)}
                >
                  {ft("Back")}
                </Button>

                <Button
                  type="submit"
                  disabled={
                    isOffline || saving ||
                    (
                      mode === 'payment'
                        ? !paymentValid
                        : !allocationValid
                    )
                  }
                >
                  {saving
                    ? ft("Saving...")
                    : mode === 'payment'
                      ? ft("Save Payment")
                      : ft("Save Allocation")}
                </Button>
              </div>

            </form>
          )}

        </DialogContent>
      </Dialog>

    </section>
  )
}
