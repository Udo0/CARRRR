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
  CarFront, Users, Plus, Search,
  Eye, RefreshCw, CheckCircle, History,
} from 'lucide-react'

import {
  getAssignments, createAssignment, endAssignment,
} from '../api/assignments'

import { getAssignmentAgreements, getActiveAgreements } from '../api/agreements'
import { getDrivers } from '../api/drivers'
import { getVehicles } from '../api/vehicles'

import type { Assignment } from '../api/assignments'
import type { Agreement } from '../api/agreements'
import type { Driver } from '../api/drivers'
import type { Vehicle } from '../api/vehicles'

type Filter = 'all' | 'active' | 'ended'

function localDateTime() {
  const now = new Date()
  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  )

  return local.toISOString().slice(0, 16)
}

function formatDate(value: string | null) {
  if (!value) return i18n.resolvedLanguage === 'ar' ? 'مستمر' : 'Ongoing'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB')
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function vehicleLabel(vehicle: Vehicle) {
  return [
    vehicle.brand,
    vehicle.model,
    vehicle.vehicleYear,
    vehicle.licensePlate,
  ].filter(Boolean).join(' ') || `${i18n.resolvedLanguage === 'ar' ? 'سيارة رقم ' : 'Vehicle #'}${vehicle.vehicleId}`
}

const money = (value: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-sm'

function AssignmentStatus({ assignment }: {
  assignment: Assignment
}) {
  const ft = useFleetText('assignment')
  return assignment.endDateTime === null ? (
    <Badge className="bg-green-100 text-green-700">
      {ft("Active")}
    </Badge>
  ) : (
    <Badge variant="outline">{ft("Ended")}</Badge>
  )
}

export default function AssignmentsPage() {
  const ft = useFleetText('assignment')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [activeAgreements, setActiveAgreements] = useState<Agreement[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const [formOpen, setFormOpen] = useState(false)
  const [vehicleId, setVehicleId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [startDateTime, setStartDateTime] = useState(localDateTime)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [selected, setSelected] = useState<Assignment | null>(null)
  const [history, setHistory] = useState<Agreement[] | null>(null)
  const [historyError, setHistoryError] = useState('')

  const [ending, setEnding] = useState<Assignment | null>(null)
  const [endDateTime, setEndDateTime] = useState(localDateTime)
  const [endError, setEndError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getAssignments(controller.signal),
      getDrivers(controller.signal),
      getVehicles(controller.signal),
      getActiveAgreements(controller.signal),
    ])
      .then(([assignments, drivers, vehicles, agreements]) => {
        if (controller.signal.aborted) return

        setAssignments(assignments)
        setDrivers(drivers)
        setVehicles(vehicles)
        setActiveAgreements(agreements)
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
  }, [refresh])

  const selectedId = selected?.assignmentId

  useEffect(() => {
    if (selectedId === undefined) return

    const controller = new AbortController()

    getAssignmentAgreements(selectedId, controller.signal)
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

  const active = assignments.filter(
    assignment => assignment.endDateTime === null
  )

  const availableVehicles = vehicles.filter(vehicle =>
    !vehicle.isArchived &&
    !active.some(a => a.vehicleId === vehicle.vehicleId)
  )

  const availableDrivers = drivers.filter(driver =>
    !driver.isArchived &&
    !active.some(a => a.driverId === driver.driverId)
  )

  function reload() {
    setError('')
    setLoading(true)
    setRefresh(value => value + 1)
  }

  function hasActiveAgreement(assignmentId: number) {
    return activeAgreements.some(
      agreement => agreement.assignmentId === assignmentId
    )
  }

  function openForm() {
    setVehicleId('')
    setDriverId('')
    setStartDateTime(localDateTime())
    setFormError('')
    setFormOpen(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return

    setFormError('')

    if (!vehicleId || !driverId || !startDateTime) {
      setFormError('Vehicle, driver and start date are required.')
      return
    }

    if (
      !availableVehicles.some(v => v.vehicleId === Number(vehicleId)) ||
      !availableDrivers.some(d => d.driverId === Number(driverId))
    ) {
      setFormError('Select an available vehicle and driver.')
      return
    }

    if (new Date(startDateTime).getTime() > Date.now()) {
      setFormError('Future assignments are not supported.')
      return
    }

    setSaving(true)

    try {
      await createAssignment({
        vehicleId: Number(vehicleId),
        driverId: Number(driverId),
        startDateTime,
      })

      setFormOpen(false)
      reload()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  function openDetails(assignment: Assignment) {
    setHistory(null)
    setHistoryError('')
    setSelected(assignment)
  }

  function openEnd(assignment: Assignment) {
    setSelected(null)
    setEndDateTime(localDateTime())
    setEndError('')
    setEnding(assignment)
  }

  async function confirmEnd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ending || busy) return

    setEndError('')

    if (hasActiveAgreement(ending.assignmentId)) {
      setEndError('End the active rental agreement first.')
      return
    }

    const end = new Date(endDateTime).getTime()
    const start = new Date(ending.startDateTime).getTime()

    if (!Number.isFinite(end) || end <= start) {
      setEndError('End date must be after the assignment start.')
      return
    }

    if (end > Date.now()) {
      setEndError('Future end dates are not supported.')
      return
    }

    setBusy(true)

    try {
      await endAssignment(ending.assignmentId, { endDateTime })

      setEnding(null)
      reload()
    } catch (error) {
      setEndError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const visible = assignments.filter(assignment => {
    const status = assignment.endDateTime === null
      ? 'active'
      : 'ended'

    const matchesFilter = filter === 'all' || filter === status
    const query = search.trim().toLowerCase()

    const matchesSearch = [
      assignment.driverName,
      assignment.vehicleName,
      String(assignment.assignmentId),
    ].some(value => value.toLowerCase().includes(query))

    return matchesFilter && matchesSearch
  }).sort((a, b) =>
    b.startDateTime.localeCompare(a.startDateTime)
  )

  const stats = [
    {
      label: 'Total Assignments',
      value: assignments.length,
      icon: Users,
    },
    {
      label: 'Active Assignments',
      value: active.length,
      icon: CheckCircle,
    },
    {
      label: 'Ended Assignments',
      value: assignments.length - active.length,
      icon: History,
    },
    {
      label: 'Available Vehicles',
      value: availableVehicles.length,
      icon: CarFront,
    },
  ]

  function actions(assignment: Assignment) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => openDetails(assignment)}
        >
          <Eye className="size-4" /> {ft("Details")}
        </Button>

        {assignment.endDateTime === null && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => openEnd(assignment)}
          >
            {ft("End Assignment")}
          </Button>
        )}
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{ft("Assignments")}</h1>
          <p className="text-sm text-muted-foreground">
            {ft("Manage driver and vehicle assignments.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className="size-4" /> {ft("Refresh")}
          </Button>

          <Button
            onClick={openForm}
            disabled={loading || Boolean(error)}
          >
            <Plus className="size-4" /> {ft("New Assignment")}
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
                <stat.icon className="size-4 shrink-0 text-muted-foreground" />
              </CardTitle>
            </CardHeader>

            <CardContent>
              {loading || error ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                <span className="text-xl font-bold">{stat.value}</span>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />

        <Input
          aria-label={ft("Search assignments")}
          placeholder={ft("Search driver, vehicle or assignment...")}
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
          <TabsTrigger value="active">{ft("Active")}</TabsTrigger>
          <TabsTrigger value="ended">{ft("Ended")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : error ? null : visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {ft("No assignments found.")}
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
                  <TableHead>{ft("Start Date")}</TableHead>
                  <TableHead>{ft("End Date")}</TableHead>
                  <TableHead>{ft("Status")}</TableHead>
                  <TableHead>{ft("Actions")}</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {visible.map(assignment => (
                  <TableRow key={assignment.assignmentId}>
                    <TableCell className="font-medium">
                      {assignment.driverName}
                    </TableCell>
                    <TableCell>{assignment.vehicleName}</TableCell>
                    <TableCell>
                      {formatDate(assignment.startDateTime)}
                    </TableCell>
                    <TableCell>
                      {formatDate(assignment.endDateTime)}
                    </TableCell>
                    <TableCell>
                      <AssignmentStatus assignment={assignment} />
                    </TableCell>
                    <TableCell>{actions(assignment)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="grid gap-3 lg:hidden">
            {visible.map(assignment => (
              <Card key={assignment.assignmentId}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap justify-between gap-2">
                    <span className="break-words">
                      {assignment.driverName}
                    </span>
                    <AssignmentStatus assignment={assignment} />
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <p>{ft("Vehicle:")} {assignment.vehicleName}</p>
                  <p>{ft("Start:")} {formatDate(assignment.startDateTime)}</p>
                  <p>{ft("End:")} {formatDate(assignment.endDateTime)}</p>

                  {actions(assignment)}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={formOpen}
        onOpenChange={open => {
          if (!saving) setFormOpen(open)
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{ft("New Assignment")}</DialogTitle>
            <DialogDescription>
              {ft("Assign an available driver to an available vehicle.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={save} className="space-y-4">
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{ft(formError)}</AlertDescription>
              </Alert>
            )}

            {(!availableVehicles.length || !availableDrivers.length) && (
              <Alert>
                <AlertDescription>
                  {ft("An available vehicle and driver are required. Archived and currently assigned resources are excluded.")}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="assignment-vehicle">{ft("Vehicle")}</Label>
              <select
                id="assignment-vehicle"
                className={selectClass}
                value={vehicleId}
                required
                disabled={saving}
                onChange={event => setVehicleId(event.target.value)}
              >
                <option value="">{ft("Select vehicle")}</option>

                {availableVehicles.map(vehicle => (
                  <option key={vehicle.vehicleId} value={vehicle.vehicleId}>
                    {vehicleLabel(vehicle)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignment-driver">{ft("Driver")}</Label>
              <select
                id="assignment-driver"
                className={selectClass}
                value={driverId}
                required
                disabled={saving}
                onChange={event => setDriverId(event.target.value)}
              >
                <option value="">{ft("Select driver")}</option>

                {availableDrivers.map(driver => (
                  <option key={driver.driverId} value={driver.driverId}>
                    {driver.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignment-start">{ft("Start Date & Time")}</Label>
              <Input
                id="assignment-start"
                type="datetime-local"
                required
                disabled={saving}
                value={startDateTime}
                onChange={event => setStartDateTime(event.target.value)}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              {ft("Rental terms are managed separately in Agreements.")}
            </p>

            <Button
              type="submit"
              className="w-full"
              disabled={
                saving ||
                !availableVehicles.length ||
                !availableDrivers.length
              }
            >
              {saving ? ft("Saving...") : ft("Create Assignment")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selected !== null}
        onOpenChange={open => {
          if (!open) setSelected(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {ft("Assignment #")}{selected.assignmentId}
                </DialogTitle>
                <DialogDescription>
                  {ft("Driver, vehicle and rental agreement history.")}
                </DialogDescription>
              </DialogHeader>

              <AssignmentStatus assignment={selected} />

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Driver', selected.driverName],
                  ['Vehicle', selected.vehicleName],
                  ['Start Date', formatDate(selected.startDateTime)],
                  ['End Date', formatDate(selected.endDateTime)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{ft(label)}</p>
                    <p className="break-words font-medium">{value}</p>
                  </div>
                ))}
              </div>

              <h3 className="font-semibold">{ft("Rental Agreement History")}</h3>

              {historyError ? (
                <Alert variant="destructive">
                  <AlertDescription>{ft(historyError)}</AlertDescription>
                </Alert>
              ) : history === null ? (
                <Skeleton className="h-24 w-full" />
              ) : history.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {ft("No rental agreements found.")}
                </p>
              ) : (
                <div className="space-y-3">
                  {history.map(agreement => (
                    <div
                      key={agreement.agreementId}
                      className="space-y-1 rounded-lg border p-3 text-sm"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-medium">
                          {ft("Agreement #")}{agreement.agreementId}
                        </span>

                        <Badge variant="outline">
                          {agreement.endDate ? ft("Ended") : ft("Active")}
                        </Badge>
                      </div>

                      <p>{ft("Daily Rent:")} {money(agreement.dailyRent)}</p>
                      <p>{ft("Weekly Off:")} {ft(agreement.weeklyOffDay)}</p>
                      <p>
                        {agreement.startDate} — {agreement.endDate ?? ft("Ongoing")}
                      </p>

                      {agreement.notes && (
                        <p className="break-words text-muted-foreground">
                          {agreement.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {selected.endDateTime === null && (
                <Button variant="outline" onClick={() => openEnd(selected)}>
                  {ft("End Assignment")}
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={ending !== null}
        onOpenChange={open => {
          if (!open && !busy) setEnding(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {ending && (
            <>
              <DialogHeader>
                <DialogTitle>{ft("End Assignment?")}</DialogTitle>
                <DialogDescription>
                  {ending.driverName} — {ending.vehicleName}{ft(". Historical and financial records will be preserved.")}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={confirmEnd} className="space-y-4">
                {hasActiveAgreement(ending.assignmentId) && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {ft("End the active rental agreement before ending this assignment.")}
                    </AlertDescription>
                  </Alert>
                )}

                {endError && (
                  <Alert variant="destructive">
                    <AlertDescription>{ft(endError)}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="assignment-end">{ft("End Date & Time")}</Label>
                  <Input
                    id="assignment-end"
                    type="datetime-local"
                    required
                    disabled={busy}
                    value={endDateTime}
                    onChange={event => setEndDateTime(event.target.value)}
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setEnding(null)}
                  >
                    {ft("Cancel")}
                  </Button>

                  <Button
                    type="submit"
                    variant="destructive"
                    disabled={
                      busy || hasActiveAgreement(ending.assignmentId)
                    }
                  >
                    {busy ? ft("Processing...") : ft("Confirm End Assignment")}
                  </Button>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
