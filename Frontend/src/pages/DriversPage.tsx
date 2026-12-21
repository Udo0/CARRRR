import i18n from '../i18n'
import { useFleetText } from '../i18n/fleetText'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  Table, TableHeader, TableBody,
  TableRow, TableHead, TableCell,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogContent,
  AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter,
  AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog'

import {
  Users, UserCheck, CarFront, Wallet,
  Plus, Search, Pencil, Eye,
  Archive, ArchiveRestore, RefreshCw,
} from 'lucide-react'

import {
  getDrivers, createDriver, updateDriver,
  archiveDriver, restoreDriver,
  getActiveDriverAssignments,
  getDriverDebts, getDriverHistory,
} from '../api/drivers'

import type {
  Driver, DriverRequest, DriverAssignment,
  DriverDebt, DriverHistory,
} from '../api/drivers'

type Filter = 'all' | 'assigned' | 'available' | 'archived'

const emptyForm: DriverRequest = {
  fullName: '',
  mobileNumber: '',
  nationalId: null,
  address: null,
  emergencyContact: null,
  licenseNumber: '',
  licenseExpiryDate: null,
}

const money = (value: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function LicenseBadge({ expiry }: { expiry: string | null }) {
  const ft = useFleetText()
  const [today] = useState(() => {
    const now = new Date()

    return Date.UTC(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    )
  })

  if (!expiry) {
    return <Badge variant="outline">{ft("Unknown")}</Badge>
  }

  const days = Math.round(
    (Date.parse(expiry.slice(0, 10)) - today) / 86400000
  )

  if (!Number.isFinite(days)) {
    return <Badge variant="outline">{ft("Unknown")}</Badge>
  }

  if (days < 0) {
    return (
      <Badge className="bg-red-100 text-red-700">
        {ft("License Expired")}
      </Badge>
    )
  }

  if (days <= 30) {
    return (
      <Badge className="bg-amber-100 text-amber-700">
        {ft(`Expires in ${days} days`)}
      </Badge>
    )
  }

  return (
    <Badge className="bg-green-100 text-green-700">
      {ft("License Valid")}
    </Badge>
  )
}

function DebtBadge({ balance }: { balance: number | undefined }) {
  const ft = useFleetText()
  if (balance === undefined) {
    return <Badge variant="outline">{ft("Unknown")}</Badge>
  }

  const color = balance > 1000
    ? 'bg-red-100 text-red-700'
    : balance > 0
      ? 'bg-amber-100 text-amber-700'
      : balance < 0
        ? 'bg-blue-100 text-blue-700'
        : 'bg-green-100 text-green-700'

  return (
    <Badge className={color}>
      {balance < 0 ? ft("Credit: ") : ''}
      {money(Math.abs(balance))}
    </Badge>
  )
}

function MonthlyPerformance({ history }: {
  history: DriverHistory
}) {
  const ft = useFleetText()
  const [month, setMonth] = useState(() => {
    const now = new Date()

    return `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`
  })

  const records = history.dailyRecords.filter(record =>
    record.recordDate.startsWith(month + '-')
  )

  const working = records.filter(
    record => record.dayStatus === 'Working Day'
  ).length

  const off = records.filter(
    record => record.dayStatus === 'Off Day'
  ).length

  const maintenance = records.filter(
    record => record.dayStatus === 'Maintenance Day'
  ).length

  const absent = records.filter(
    record => record.dayStatus === 'Absent'
  ).length

  const driverOff = records.filter(record =>
    record.dayStatus === 'Off Day' &&
    record.rentResponsibility === 'Driver'
  ).length

  const companyOff = records.filter(record =>
    record.dayStatus === 'Off Day' &&
    record.rentResponsibility === 'Company'
  ).length

  const rentDue = records.reduce(
    (sum, record) => sum + record.rentDue, 0
  )

  const paid = records.reduce(
    (sum, record) => sum + record.amountPaid, 0
  )

  const shortfall = records.reduce(
    (sum, record) => sum + record.rentShortfall, 0
  )

  const stats = [
    { label: 'Working Days', value: working },
    { label: 'Off Days', value: off },
    { label: 'Maintenance Days', value: maintenance },
    { label: 'Absent Days', value: absent },
    { label: 'Driver Off Days', value: driverOff },
    { label: 'Company Off Days', value: companyOff },
    { label: 'Recorded Rent Due', value: money(rentDue) },
    { label: 'Actual Payments', value: money(paid) },
    { label: 'Monthly Shortfall', value: money(shortfall) },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{ft("Monthly Performance")}</h3>
        <div className="space-y-1">
          <Label htmlFor="performance-month">{ft("Month")}</Label>
          <Input
            id="performance-month"
            type="month"
            value={month}
            onChange={event => {
              if (event.target.value) {
                setMonth(event.target.value)
              }
            }}
            className="w-auto"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardHeader>
              <CardTitle className="text-xs text-muted-foreground">
                {ft(stat.label)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="break-words text-base font-semibold">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {ft("Based on recorded days only. Monthly shortfall is not the outstanding debt balance.")}
      </p>

      <h4 className="font-medium">{ft("Monthly Daily Records")}</h4>

      {records.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {ft("No daily records for this month.")}
        </p>
      ) : (
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {[...records]
            .sort((a, b) =>
              b.recordDate.localeCompare(a.recordDate))
            .map(record => (
              <div key={record.dailyRecordId}
                className="rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {record.recordDate}
                  </span>
                  <Badge variant="outline">
                    {ft(record.dayStatus)}
                  </Badge>
                </div>

                <p className="mt-2">{record.vehicleName}</p>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <span>{ft("Due:")} {money(record.rentDue)}</span>
                  <span>{ft("Paid:")} {money(record.amountPaid)}</span>
                  <span>
                    {ft("Responsibility:")} {ft(record.rentResponsibility)}
                  </span>
                  <span className={record.rentShortfall > 0
                    ? 'text-red-600' : 'text-muted-foreground'}>
                    {ft("Shortfall:")} {money(record.rentShortfall)}
                  </span>
                </div>

                {record.notes && (
                  <p className="mt-2 break-words text-muted-foreground">
                    {record.notes}
                  </p>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

export default function DriversPage() {
  const ft = useFleetText()
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [assignments, setAssignments] = useState<DriverAssignment[]>([])
  const [debts, setDebts] = useState<DriverDebt[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [refresh, setRefresh] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState<DriverRequest>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [selected, setSelected] = useState<Driver | null>(null)
  const [history, setHistory] = useState<DriverHistory | null>(null)
  const [historyError, setHistoryError] = useState('')

  const [confirmation, setConfirmation] = useState<Driver | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getDrivers(controller.signal),
      getActiveDriverAssignments(controller.signal),
      getDriverDebts(controller.signal),
    ])
      .then(([drivers, assignments, debts]) => {
        if (controller.signal.aborted) return
        setDrivers(drivers)
        setAssignments(assignments)
        setDebts(debts)
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(errorMessage(error))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [refresh])

  const selectedId = selected?.driverId

  useEffect(() => {
    if (selectedId === undefined) return

    const controller = new AbortController()

    getDriverHistory(selectedId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setHistory(data)
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setHistoryError(errorMessage(error))
        }
      })

    return () => controller.abort()
  }, [selectedId])

  function reload() {
    setError('')
    setLoading(true)
    setRefresh(value => value + 1)
  }

  function assignmentFor(id: number) {
    return assignments.find(a => a.driverId === id)
  }

  function balanceFor(id: number) {
    return debts.find(d => d.driverId === id)?.balance
  }

  function statusOf(driver: Driver) {
    if (driver.isArchived) return 'Archived'
    return assignmentFor(driver.driverId) ? 'Assigned' : 'Available'
  }

  function openForm(driver?: Driver) {
    setSelected(null)
    setEditing(driver?.driverId ?? null)
    setFormError('')

    setForm(driver ? {
      fullName: driver.fullName,
      mobileNumber: driver.mobileNumber,
      nationalId: driver.nationalId,
      address: driver.address,
      emergencyContact: driver.emergencyContact,
      licenseNumber: driver.licenseNumber,
      licenseExpiryDate: driver.licenseExpiryDate,
    } : { ...emptyForm })

    setFormOpen(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    const payload: DriverRequest = {
      ...form,
      fullName: form.fullName.trim(),
      mobileNumber: form.mobileNumber.trim(),
      licenseNumber: form.licenseNumber.trim(),
      nationalId: form.nationalId?.trim() || null,
      address: form.address?.trim() || null,
      emergencyContact: form.emergencyContact?.trim() || null,
      licenseExpiryDate: form.licenseExpiryDate || null,
    }

    try {
      if (editing === null) {
        await createDriver(payload)
      } else {
        await updateDriver(editing, payload)
      }

      setFormOpen(false)
      reload()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  function openDetails(driver: Driver) {
    setHistory(null)
    setHistoryError('')
    setSelected(driver)
  }

  async function changeArchive() {
    if (!confirmation) return
    setBusy(true)

    try {
      if (confirmation.isArchived) {
        await restoreDriver(confirmation.driverId)
      } else {
        await archiveDriver(confirmation.driverId)
      }
      setConfirmation(null)
      setSelected(null)
      reload()
    } catch (error) {
      setError(errorMessage(error))
      setConfirmation(null)
    } finally {
      setBusy(false)
    }
  }

  const active = drivers.filter(d => !d.isArchived)
  const assigned = active.filter(d => assignmentFor(d.driverId))
  const totalDebt = debts.reduce(
    (sum, d) => sum + Math.max(0, d.balance), 0
  )

  const visible = drivers.filter(driver => {
    const status = statusOf(driver).toLowerCase()

    const matchesFilter = filter === 'all'
      ? !driver.isArchived
      : status === filter

    const query = search.trim().toLowerCase()

    const matchesSearch = [
      driver.fullName,
      driver.mobileNumber,
      driver.licenseNumber,
      assignmentFor(driver.driverId)?.vehicleName ?? '',
    ].some(value => value.toLowerCase().includes(query))

    return matchesFilter && matchesSearch
  })

  const stats = [
    { label: 'Active Drivers', value: active.length, icon: Users },
    { label: 'Assigned Drivers', value: assigned.length, icon: CarFront },
    { label: 'Available Drivers', value: active.length - assigned.length, icon: UserCheck },
    { label: 'Outstanding Debts', value: money(totalDebt), icon: Wallet },
  ]

  function actions(driver: Driver) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline"
          onClick={() => openDetails(driver)}>
          <Eye className="size-4" /> {ft("Details")}
        </Button>

        <Button size="sm" variant="outline"
          onClick={() => openForm(driver)}>
          <Pencil className="size-4" /> {ft("Edit")}
        </Button>

        <Button size="sm" variant="outline"
          onClick={() => setConfirmation(driver)}>
          {driver.isArchived
            ? <ArchiveRestore className="size-4" />
            : <Archive className="size-4" />}
          {driver.isArchived ? ft("Restore") : ft("Archive")}
        </Button>
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{ft("Drivers")}</h1>
          <p className="text-sm text-muted-foreground">
            {ft("Manage drivers, assignments and outstanding balances.")}
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={reload}>
            <RefreshCw className="size-4" /> {ft("Refresh")}
          </Button>
          <Button onClick={() => openForm()}>
            <Plus className="size-4" /> {ft("Add Driver")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{ft(error)}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-sm">
                {ft(stat.label)}
                <stat.icon className="size-4 text-muted-foreground" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading || error
                ? <span className="text-muted-foreground">—</span>
                : <span className="text-xl font-bold">{stat.value}</span>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />
        <Input
          aria-label={ft("Search drivers")}
          placeholder={ft("Search drivers, phone or vehicle...")}
          className="ps-9"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <Tabs value={filter}
        onValueChange={value => setFilter(value as Filter)}>
        <TabsList>
          <TabsTrigger value="all">{ft("All")}</TabsTrigger>
          <TabsTrigger value="assigned">{ft("Assigned")}</TabsTrigger>
          <TabsTrigger value="available">{ft('Available')}</TabsTrigger>
          <TabsTrigger value="archived">{ft('Archived')}</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : !error && visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {ft("No drivers found.")}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="hidden overflow-hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{ft("Driver")}</TableHead>
                  <TableHead>{ft("Vehicle")}</TableHead>
                  <TableHead>{ft("Balance")}</TableHead>
                  <TableHead>{ft("License")}</TableHead>
                  <TableHead>{ft("Status")}</TableHead>
                  <TableHead>{ft("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(driver => (
                  <TableRow key={driver.driverId}>
                    <TableCell>
                      <div className="font-medium">{driver.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {driver.mobileNumber}
                      </div>
                    </TableCell>
                    <TableCell>
                      {assignmentFor(driver.driverId)?.vehicleName ?? '—'}
                    </TableCell>
                    <TableCell>
                      <DebtBadge balance={balanceFor(driver.driverId)} />
                    </TableCell>
                    <TableCell>
                      <LicenseBadge expiry={driver.licenseExpiryDate} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{ft(statusOf(driver))}</Badge>
                    </TableCell>
                    <TableCell>{actions(driver)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="grid gap-3 lg:hidden">
            {visible.map(driver => (
              <Card key={driver.driverId}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap justify-between gap-2">
                    <span className="min-w-0 break-words">
                      {driver.fullName}
                    </span>
                    <Badge variant="outline">{ft(statusOf(driver))}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm">{driver.mobileNumber}</p>
                  <p className="text-sm">
                    {ft("Vehicle:")} {assignmentFor(driver.driverId)?.vehicleName ?? '—'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <DebtBadge balance={balanceFor(driver.driverId)} />
                    <LicenseBadge expiry={driver.licenseExpiryDate} />
                  </div>
                  {actions(driver)}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Dialog open={formOpen}
        onOpenChange={open => {
          if (!saving) setFormOpen(open)
        }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing === null ? ft("Add Driver") : ft("Edit Driver")}
            </DialogTitle>
            <DialogDescription>
              {ft("Enter the driver's personal and license information.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={save} className="space-y-4">
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{ft(formError)}</AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ['fullName', 'Full Name', 100, true],
                ['mobileNumber', 'Mobile Number', 20, true],
                ['nationalId', 'National ID', 20, false],
                ['emergencyContact', 'Emergency Contact', 20, false],
                ['licenseNumber', 'License Number', 50, true],
                ['address', 'Address', 250, false],
              ] as const).map(([key, label, max, required]) => (
                <div className="space-y-2" key={key}>
                  <Label htmlFor={key}>{ft(label)}</Label>
                  <Input id={key}
                    required={required}
                    maxLength={max}
                    value={form[key] ?? ''}
                    onChange={event => setForm(previous => ({
                      ...previous, [key]: event.target.value,
                    }))}
                  />
                </div>
              ))}

              <div className="space-y-2">
                <Label htmlFor="licenseExpiryDate">{ft("License Expiry")}</Label>
                <Input id="licenseExpiryDate" type="date"
                  value={form.licenseExpiryDate ?? ''}
                  onChange={event => setForm(previous => ({
                    ...previous,
                    licenseExpiryDate: event.target.value || null,
                  }))}
                />
              </div>
            </div>

            <Button type="submit" disabled={saving} className="w-full">
              {saving ? ft("Saving...") : ft("Save Driver")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={selected !== null}
        onOpenChange={open => {
          if (!open) setSelected(null)
        }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.fullName}</DialogTitle>
                <DialogDescription>
                  {ft("Driver #")}{selected.driverId} · {ft(statusOf(selected))}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Mobile', selected.mobileNumber],
                  ['National ID', selected.nationalId],
                  ['Address', selected.address],
                  ['Emergency Contact', selected.emergencyContact],
                  ['License Number', selected.licenseNumber],
                  ['License Expiry', selected.licenseExpiryDate],
                  ['Vehicle', assignmentFor(selected.driverId)?.vehicleName],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{ft(label)}</p>
                    <p className="break-words font-medium">{value || '—'}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <LicenseBadge expiry={selected.licenseExpiryDate} />
                <span className="text-sm">{ft("Financial Balance")}</span>
                <DebtBadge balance={balanceFor(selected.driverId)} />
                <Button variant="outline" onClick={() => openForm(selected)}>
                  <Pencil className="size-4" /> {ft("Edit Driver")}
                </Button>
              </div>

              <h3 className="font-semibold">{ft("Driver History")}</h3>

              {historyError ? (
                <Alert variant="destructive">
                  <AlertDescription>{ft(historyError)}</AlertDescription>
                </Alert>
              ) : !history ? (
                <Skeleton className="h-24 w-full" />
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ['Assignments', history.assignments.length],
                      ['Agreements', history.agreements.length],
                      ['Daily Records', history.dailyRecords.length],
                      ['Debt Transactions', history.debtTransactions.length],
                    ].map(([label, value]) => (
                      <div className="rounded-lg border p-3" key={label}>
                        <p className="text-xs text-muted-foreground">{ft(label)}</p>
                        <p className="text-lg font-semibold">{value}</p>
                      </div>
                    ))}
                  </div>

                  <MonthlyPerformance history={history} />

                  <h4 className="font-medium">{ft("Rental Agreements")}</h4>

                  {history.agreements.map(agreement => (
                    <div key={agreement.agreementId}
                      className="rounded-lg border p-3 text-sm">
                      <p className="font-medium">{agreement.vehicleName}</p>
                      <p>{ft("Daily Rent:")} {money(agreement.dailyRent)}</p>
                      <p>{ft("Weekly Off:")} {ft(agreement.weeklyOffDay)}</p>
                      <p>{agreement.startDate} — {agreement.endDate ?? ft("Ongoing")}</p>
                    </div>
                  ))}

                  <h4 className="font-medium">{ft("Financial Transactions")}</h4>

                  {history.debtTransactions.map(transaction => (
                    <div key={transaction.transactionId}
                      className="rounded-lg border p-3 text-sm">
                      <p className="font-medium">{ft(transaction.transactionType)}</p>
                      <p>{transaction.transactionDate} · {money(transaction.amount)}</p>
                      <p>{transaction.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmation !== null}
        onOpenChange={open => {
          if (!open && !busy) setConfirmation(null)
        }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmation?.isArchived ? ft("Restore Driver?") : ft("Archive Driver?")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.fullName}{ft(". All historical and financial records will be preserved.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{ft("Cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={busy}
              onClick={event => {
                event.preventDefault()
                void changeArchive()
              }}>
              {busy ? ft("Processing...") : ft("Confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}