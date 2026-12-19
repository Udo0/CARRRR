import { useFleetText } from '../i18n/fleetText'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

import { getVehicleHistory } from '../api/history'
import type { VehicleHistory } from '../api/history'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  CarFront,
  Plus,
  Search,
  Pencil,
  RefreshCw,
  AlertTriangle,
  CalendarDays,
  Eye,
  History,
  Archive,
  ArchiveRestore,
  Trash2,
} from 'lucide-react'

import {
  getVehicles,
  createVehicle,
  updateVehicle,
  archiveVehicle,
  restoreVehicle,
  deleteVehicle,
} from '../api/vehicles'

import type {
  Vehicle,
  VehicleRequest,
} from '../api/vehicles'

import { getActiveAssignments } from '../api/assignments'

const emptyForm: VehicleRequest = {
  brand: '',
  model: '',
  vehicleYear: new Date().getFullYear(),
  licensePlate: '',
  chassisNumber: '',
  engineNumber: '',
  licenseExpiryDate: '',
}

function licenseStatus(date: string | null) {
  if (!date) {
    return {
      label: 'Unknown',
      color: 'bg-gray-100 text-gray-600',
    }
  }

  const now = new Date()
  const today = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  )

  const days = Math.round(
    (Date.parse(date.slice(0, 10)) - today) / 86400000
  )

  if (days < 0) {
    return {
      label: 'Expired',
      color: 'bg-red-50 text-red-700',
    }
  }

  if (days <= 30) {
    return {
      label: `Expires in ${days} days`,
      color: 'bg-amber-50 text-amber-700',
    }
  }

  return {
    label: 'Valid',
    color: 'bg-brand-50 text-brand-700',
  }
}

export default function VehiclesPage() {
  const ft = useFleetText()
  const vehicleText = (status: string) =>
    ft(status === 'Archived' || status === 'Available' ? status + ' vehicle' : status)

  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [assignedVehicleIds, setAssignedVehicleIds] =
    useState<number[]>([])
  const [search, setSearch] = useState('')
  const [tab, setTab] =
    useState<'all' | 'active' | 'available' | 'archived'>('all')
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const [historyId, setHistoryId] = useState<number | null>(null)
  const [history, setHistory] = useState<VehicleHistory | null>(null)
  const [historyError, setHistoryError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<{
    vehicle: Vehicle
    action: 'archive' | 'restore' | 'delete'
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState<VehicleRequest>(emptyForm)

  useEffect(() => {
    const controller = new AbortController()


    Promise.all([
      getVehicles(controller.signal),
      getActiveAssignments(controller.signal),
    ])
      .then(([data, assignments]) => {
        if (!controller.signal.aborted) {
          setVehicles(data)
          setAssignedVehicleIds(assignments.map(a => a.vehicleId))
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load vehicles or active assignments.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    if (historyId === null) return

    const controller = new AbortController()

    getVehicleHistory(historyId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setHistory(data)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setHistoryError('Unable to load vehicle history.')
      })

    return () => controller.abort()
  }, [historyId])

  const fleet = vehicles.filter(v => !v.isArchived)
  const active = fleet.filter(v => assignedVehicleIds.includes(v.vehicleId))
  const available = fleet.filter(v => !assignedVehicleIds.includes(v.vehicleId))
  const archived = vehicles.filter(v => v.isArchived)

  function vehicleStatus(vehicle: Vehicle) {
    if (vehicle.isArchived) return 'Archived'
    return assignedVehicleIds.includes(vehicle.vehicleId) ? 'Active' : 'Available'
  }

  const groups = { all: fleet, active, available, archived }
  const filtered = groups[tab].filter(vehicle =>
    [vehicle.brand, vehicle.model, vehicle.licensePlate, vehicle.vehicleYear]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  const alerts = fleet.filter(vehicle => {
    const status = licenseStatus(vehicle.licenseExpiryDate)
    return status.label !== 'Valid' && status.label !== 'Unknown'
  }).length

  const owned = fleet.filter(v => v.ownershipType === 'Company-Owned').length

  function refreshVehicles() {
    setLoading(true)
    setError('')
    setRefresh(value => value + 1)
  }

  function openAdd() {
    setEditing(null)
    setForm({ ...emptyForm })
    setFormError('')
    setSuccess('')
    setModalOpen(true)
  }

  function openEdit(vehicle: Vehicle) {
    setEditing(vehicle.vehicleId)

    setForm({
      brand: vehicle.brand ?? '',
      model: vehicle.model ?? '',
      vehicleYear: vehicle.vehicleYear ?? 0,
      licensePlate: vehicle.licensePlate ?? '',
      chassisNumber: vehicle.chassisNumber ?? '',
      engineNumber: vehicle.engineNumber ?? '',
      licenseExpiryDate:
        vehicle.licenseExpiryDate?.slice(0, 10) ?? '',
    })

    setFormError('')
    setSuccess('')
    setModalOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving) return

    setSaving(true)
    setFormError('')

    const payload = {
      ...form,
      brand: form.brand.trim(),
      model: form.model.trim(),
      licensePlate: form.licensePlate.trim(),
      chassisNumber: form.chassisNumber.trim(),
      engineNumber: form.engineNumber.trim(),
    }

    try {
      if (editing === null) {
        await createVehicle(payload)
        setSuccess('Vehicle added successfully.')
      } else {
        await updateVehicle(editing, payload)
        setSuccess('Vehicle updated successfully.')
      }

      setModalOpen(false)
      refreshVehicles()
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setFormError(
            'A vehicle with these identifiers already exists.'
          )
        } else if (err.status === 400) {
          setFormError(
            'Please check all required vehicle information.'
          )
        } else if (err.status === 404) {
          setFormError('Vehicle not found or cannot be edited.')
        } else {
          setFormError('Unable to save vehicle.')
        }
      } else {
        setFormError('An unexpected error occurred.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function changeVehicle(
    vehicle: Vehicle,
    action: 'archive' | 'restore' | 'delete'
  ) {
    if (busy) return

    setBusy(true)
    setActionError('')
    setSuccess('')

    try {
      if (action === 'archive') {
        await archiveVehicle(vehicle.vehicleId)
      } else if (action === 'restore') {
        await restoreVehicle(vehicle.vehicleId)
      } else {
        await deleteVehicle(vehicle.vehicleId)
      }

      setSuccess(
        action === 'archive' ? 'Vehicle archived successfully.' :
        action === 'restore' ? 'Vehicle restored successfully.' :
        'Vehicle deleted successfully.'
      )

      refreshVehicles()
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message ??
            'Unable to complete this operation. Refresh before retrying.'
          : 'An unexpected error occurred.'
      )
    } finally {
      setBusy(false)
    }
  }

  function VehicleActions({ vehicle }: { vehicle: Vehicle }) {
    const actions = [
      {
        label: 'Details',
        icon: Eye,
        run: () => setSelected(vehicle),
        disabled: false,
        color: 'text-brand-700',
      },
      {
        label: 'Edit',
        icon: Pencil,
        run: () => openEdit(vehicle),
        disabled: vehicle.isArchived ||
          vehicle.ownershipType !== 'Company-Owned',
        color: 'text-brand-700',
      },
      {
        label: 'History',
        icon: History,
        run: () => {
          setHistory(null)
          setHistoryError('')
          setHistoryId(vehicle.vehicleId)
        },
        disabled: false,
        color: 'text-brand-700',
      },
      {
        label: vehicle.isArchived ? 'Restore' : 'Archive',
        icon: vehicle.isArchived ? ArchiveRestore : Archive,
        run: () => setConfirmation({
          vehicle,
          action: vehicle.isArchived ? 'restore' : 'archive',
        }),
        disabled: false,
        color: 'text-amber-700',
      },
      {
        label: 'Delete',
        icon: Trash2,
        run: () => setConfirmation({ vehicle, action: 'delete' }),
        disabled: false,
        color: 'text-red-600',
      },
    ]

    return (
      <div className="flex flex-wrap justify-center gap-2 xl:justify-end">
        {actions.map(action => {
          const Icon = action.icon
          return (
            <div key={action.label} className="relative group">
              <button
                type="button"
                aria-label={ft(action.label)}
                disabled={busy || loading || action.disabled}
                onClick={action.run}
                className={`w-[52px] h-[52px] xl:w-9 xl:h-9 flex items-center justify-center rounded-xl border border-border hover:bg-brand-50 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-brand-500 ${action.color}`}
              >
                <Icon size={20} />
              </button>
              <span className="pointer-events-none absolute bottom-full end-0 mb-2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 group-hover:delay-[1000ms] group-focus-within:opacity-100 transition-opacity z-20">
                {ft(action.label)}
              </span>
            </div>
          )
        })}
      </div>
    )
  }


  return (
    <div className="mx-auto max-w-7xl space-y-6">

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest rtl:tracking-normal text-muted-foreground">
            {ft("Fleet Management")}
          </p>

          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {ft("Vehicles")}
          </h1>

          <p className="text-sm text-muted-foreground">
            {ft("Manage vehicle information and license records.")}
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={openAdd}
          className="h-10 w-full gap-2 px-4 text-sm sm:w-auto"
        >
          <Plus className="size-4" />
          {ft("Add Vehicle")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: 'Total Vehicles',
            value: fleet.length,
            icon: CarFront,
            description: 'All non-archived vehicles',
          },
          {
            label: 'Active Vehicles',
            value: active.length,
            icon: CarFront,
            description: 'Vehicles assigned to drivers',
          },
          {
            label: 'Available Vehicles',
            value: available.length,
            icon: CarFront,
            description: 'Vehicles without active assignments',
          },
          {
            label: 'Company-Owned',
            value: owned,
            icon: CalendarDays,
            description: 'Company-owned fleet vehicles',
          },
          {
            label: 'License Alerts',
            value: alerts,
            icon: AlertTriangle,
            description: 'Expired or expiring within 30 days',
          },
        ].map(card => {
          const Icon = card.icon

          return (
            <Card key={card.label}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {ft(card.label)}
                </CardTitle>

                <div className="rounded-lg bg-muted p-2.5">
                  <Icon className="size-5 text-foreground" />
                </div>
              </CardHeader>

              <CardContent className="space-y-2">
                {loading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <p className="text-3xl font-semibold tracking-tight tabular-nums">
                    {error ? '-' : card.value}
                  </p>
                )}

                <p className="text-xs text-muted-foreground">
                  {ft(card.description)}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {actionError && (
        <Alert variant="destructive" className="p-4">
          <AlertDescription>{ft(actionError)}</AlertDescription>
        </Alert>
      )}

      <Tabs
        value={tab}
        onValueChange={value => {
          if (value === 'all' || value === 'active' || value === 'available' || value === 'archived') {
            setTab(value)
          }
        }}
      >
        <TabsList className="h-auto w-full flex-wrap sm:w-auto">
          <TabsTrigger value="all">{ft("All")} ({fleet.length})</TabsTrigger>
          <TabsTrigger value="active">{ft("Active")} ({active.length})</TabsTrigger>
          <TabsTrigger value="available">{ft('Available vehicle')} ({available.length})</TabsTrigger>
          <TabsTrigger value="archived">{ft('Archived vehicle')} ({archived.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {success && (
        <div role="status" className="bg-brand-50 border border-border p-4 rounded-lg text-brand-700">
          {ft(success)}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card">

        <div className="flex items-center gap-3 p-4">

          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-input px-3 focus-within:ring-2 focus-within:ring-ring/30 sm:max-w-md">
            <Search size={18} className="text-gray-400" />

            <Input
              aria-label={ft("Search vehicles")}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={ft("Search by brand, model or plate...")}
              className="h-10 border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label={ft("Refresh vehicles")}
            disabled={loading}
            onClick={refreshVehicles}
            className="size-10"
          >
            <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
          </Button>

        </div>

        {loading && (
          <div
            role="status"
            aria-label={ft("Loading vehicles")}
            className="space-y-3 p-5"
          >
            <span className="sr-only">{ft("Loading vehicles...")}</span>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        )}

        {error && (
          <p role="alert" className="p-5 text-red-700">
            {ft(error)}
          </p>
        )}

        {!loading && !error && (
          <div className="hidden xl:block overflow-x-auto pb-8">

            <Table className="w-full text-start text-sm whitespace-nowrap">

              <TableHeader className="bg-muted/50 text-foreground">
                <TableRow>
                  {[
                    'Vehicle',
                    'License Plate',
                    'Ownership',
                    'License Expiry',
                    'Status',
                    'Actions',
                  ].map(label => (
                    <TableHead key={label} className="px-5 py-4 font-medium">
                      {ft(label)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody className="divide-y divide-border">

                {filtered.map(vehicle => {
                  const status = licenseStatus(
                    vehicle.licenseExpiryDate
                  )

                  return (
                    <TableRow
                      key={vehicle.vehicleId}
                      className="hover:bg-muted/40"
                    >

                      <TableCell className="px-5 py-4">
                        <div className="flex items-center gap-3">

                          <div className="bg-brand-50 p-3 rounded-lg text-brand-700">
                            <CarFront size={22} />
                          </div>

                          <div>
                            <p className="font-semibold">
                              {vehicle.brand} {vehicle.model}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {vehicle.vehicleYear ?? ft("Unknown year")}
                            </p>
                          </div>

                        </div>
                      </TableCell>

                      <TableCell className="px-5 py-4 font-medium">
                        {vehicle.licensePlate ?? '-'}
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        {ft(vehicle.ownershipType ?? '-')}
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        {vehicle.licenseExpiryDate ?? '-'}
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className={vehicle.isArchived
                            ? 'bg-gray-100 text-gray-600'
                            : assignedVehicleIds.includes(vehicle.vehicleId)
                              ? 'bg-green-100 text-green-700'
                              : 'bg-amber-100 text-amber-700'}>
                            {vehicleText(vehicleStatus(vehicle))}
                          </Badge>
                          {!vehicle.isArchived && (
                            <Badge variant="outline" className={status.color}>{ft(status.label)}</Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        <VehicleActions vehicle={vehicle} />
                      </TableCell>

                    </TableRow>
                  )
                })}

                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="p-10 text-center text-muted-foreground">
                      {ft("No vehicles found.")}
                    </TableCell>
                  </TableRow>
                )}

              </TableBody>
            </Table>

          </div>
        )}

      </section>

      {!loading && !error && (
        <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(vehicle => {
            const status = licenseStatus(vehicle.licenseExpiryDate)

            return (
              <Card
                key={vehicle.vehicleId}
                className="min-w-0 gap-3 p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-brand-50 text-brand-700 p-4 rounded-xl">
                    <CarFront size={26} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold break-words">
                      {vehicle.brand} {vehicle.model}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      {vehicle.vehicleYear} - {vehicle.ownershipType}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 my-4 border-y border-border py-4 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">{ft("License Plate")}</span>
                    <span className="font-medium break-all">{vehicle.licensePlate ?? '-'}</span>
                  </div>

                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">{ft("License Expiry")}</span>
                    <span>{vehicle.licenseExpiryDate ?? '-'}</span>
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <span className="text-muted-foreground">{ft("Status")}</span>
                    <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className={vehicle.isArchived
                            ? 'bg-gray-100 text-gray-600'
                            : assignedVehicleIds.includes(vehicle.vehicleId)
                              ? 'bg-green-100 text-green-700'
                              : 'bg-amber-100 text-amber-700'}>
                            {vehicleText(vehicleStatus(vehicle))}
                          </Badge>
                          {!vehicle.isArchived && (
                            <Badge variant="outline" className={status.color}>{ft(status.label)}</Badge>
                          )}
                        </div>
                  </div>
                </div>

                <VehicleActions vehicle={vehicle} />
              </Card>
            )
          })}

          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground p-6">
              {ft("No vehicles found.")}
            </p>
          )}
        </div>
      )}


      <AlertDialog
        open={confirmation !== null}
        onOpenChange={open => {
          if (!open && !busy) setConfirmation(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold">
              {confirmation?.action === 'delete'
                ? ft("Permanently delete vehicle?")
                : confirmation?.action === 'archive'
                  ? ft("Archive vehicle?")
                  : ft("Restore vehicle?")}
            </AlertDialogTitle>

            <AlertDialogDescription className="text-sm">
              {confirmation && (
                <>
                  {confirmation.vehicle.brand}{' '}
                  {confirmation.vehicle.model}{' '}
                  ({confirmation.vehicle.licensePlate ?? '-'})
                  {'. '}
                  {confirmation.action === 'delete'
                    ? ft("This action cannot be undone.")
                    : confirmation.action === 'archive'
                      ? ft("This vehicle will move to the archived fleet.")
                      : ft("This vehicle will return to the fleet.")}
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {ft("Cancel")}
            </AlertDialogCancel>

            <AlertDialogAction
              type="button"
              variant={
                confirmation?.action === 'delete'
                  ? 'destructive'
                  : 'default'
              }
              disabled={busy || !confirmation}
              onClick={async () => {
                if (!confirmation || busy) return

                const { vehicle, action } = confirmation

                await changeVehicle(vehicle, action)
                setConfirmation(null)
              }}
            >
              {busy
                ? ft("Processing...")
                : confirmation?.action === 'delete'
                  ? ft("Delete Vehicle")
                  : confirmation?.action === 'archive'
                    ? ft("Archive Vehicle")
                    : ft("Restore Vehicle")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={selected !== null || historyId !== null}
        onOpenChange={open => {
          if (!open) {
            setSelected(null)
            setHistoryId(null)
            setHistory(null)
            setHistoryError('')
          }
        }}
      >
        <DialogContent
          className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-3xl"
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg font-semibold">
              {selected ? ft("Vehicle Details") : ft("Vehicle History")}
            </DialogTitle>

            <DialogDescription>
              {selected
                ? ft("Review vehicle information and license records.")
                : ft("Review assignments, agreements, daily records and expenses.")}
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 space-y-4 overflow-y-auto p-1">
              {selected && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    ['Brand', selected.brand],
                    ['Model', selected.model],
                    ['Year', selected.vehicleYear],
                    ['License Plate', selected.licensePlate],
                    ['Chassis Number', selected.chassisNumber],
                    ['Engine Number', selected.engineNumber],
                    ['License Expiry', selected.licenseExpiryDate],
                    ['Ownership', ft(selected.ownershipType)],
                    ['Status', vehicleText(vehicleStatus(selected))],
                    ['Archived At', selected.archivedAt],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-border bg-muted/30 p-4">
                      <dt className="text-xs text-muted-foreground">{ft(label)}</dt>
                      <dd className="font-medium mt-1 break-all">{value ?? '-'}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {historyId !== null && !history && !historyError && (
                <p>{ft("Loading history...")}</p>
              )}

              {historyError && (
                <p role="alert" className="text-red-600">{ft(historyError)}</p>
              )}

              {history && (
                <>
                  <h3 className="font-semibold text-lg">
                    {history.vehicle.brand} {history.vehicle.model}
                  </h3>

                  {([
                    ['Assignments', history.assignments],
                    ['Rental Agreements', history.agreements],
                    ['Daily Records', history.dailyRecords],
                    ['Expenses', history.expenses],
                  ] as const).map(([label, records]) => (
                    <details key={label} className="rounded-lg border border-border p-4">
                      <summary className="font-medium cursor-pointer text-brand-700">
                        {ft(label)} ({records.length})
                      </summary>

                      <div className="space-y-3 mt-4">
                        {records.length === 0 && (
                          <p className="text-sm text-muted-foreground">{ft("No records.")}</p>
                        )}

                        {records.map((record, index) => (
                          <dl key={index} className="space-y-2 rounded-lg bg-muted/40 p-3">
                            {Object.entries(record).map(([key, value]) => (
                              <div key={key} className="text-sm">
                                <dt className="text-muted-foreground capitalize">
                                  {key.replace(/([A-Z])/g, ' $1')}
                                </dt>
                                <dd className="font-medium break-words whitespace-pre-wrap">
                                  {value === null ? '-' :
                                    typeof value === 'object'
                                      ? JSON.stringify(value, null, 2)
                                      : String(value)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ))}
                      </div>
                    </details>
                  ))}
                </>
              )}
            </div>

        </DialogContent>
      </Dialog>

      <Dialog
        open={modalOpen}
        onOpenChange={open => {
          if (!saving) setModalOpen(open)
        }}
      >
        <DialogContent
          showCloseButton={!saving}
          className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-2xl"
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg font-semibold">
              {editing === null
                ? ft("Add New Vehicle")
                : ft("Edit Vehicle")}
            </DialogTitle>

            <DialogDescription>
              {ft("Company-owned vehicle information")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="min-w-0 space-y-5 overflow-y-auto p-1">

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                {([
                  ['brand', 'Brand', 50],
                  ['model', 'Model', 50],
                  ['licensePlate', 'License Plate', 30],
                  ['chassisNumber', 'Chassis Number', 50],
                  ['engineNumber', 'Engine Number', 50],
                ] as const).map(([key, label, maxLength]) => (

                  <label key={key} className="block">

                    <span className="mb-2 block text-sm font-medium text-foreground">
                      {ft(label)}
                    </span>

                    <Input
                      required
                      maxLength={maxLength}
                      value={form[key]}
                      onChange={e => setForm(previous => ({
                        ...previous,
                        [key]: e.target.value,
                      }))}
                      className="h-10 text-sm"
                    />

                  </label>
                ))}

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-foreground">
                    {ft("Model Year")}
                  </span>

                  <Input
                    type="number"
                    required
                    min={1900}
                    max={2100}
                    value={form.vehicleYear || ''}
                    onChange={e => setForm(previous => ({
                      ...previous,
                      vehicleYear: Number(e.target.value),
                    }))}
                    className="h-10 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-foreground">
                    {ft("License Expiry Date")}
                  </span>

                  <Input
                    type="date"
                    required
                    value={form.licenseExpiryDate}
                    onChange={e => setForm(previous => ({
                      ...previous,
                      licenseExpiryDate: e.target.value,
                    }))}
                    className="h-10 text-sm"
                  />
                </label>

              </div>

              {formError && (
                <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  {ft(formError)}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">

                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  variant="outline" className="h-10 px-5 text-sm"
                >
                  {ft("Cancel")}
                </Button>

                <Button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 text-sm"
                >
                  {saving ? ft("Saving...") : ft("Save Vehicle")}
                </Button>

              </div>

            </form>

        </DialogContent>
      </Dialog>

    </div>
  )
}

