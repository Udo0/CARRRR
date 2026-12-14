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
  X,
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
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<'active' | 'archived'>('active')
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const [historyId, setHistoryId] = useState<number | null>(null)
  const [history, setHistory] = useState<VehicleHistory | null>(null)
  const [historyError, setHistoryError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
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


    getVehicles(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setVehicles(data)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load vehicles.')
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

  const active = vehicles.filter(v => !v.isArchived)
  const archived = vehicles.filter(v => v.isArchived)

  const filtered = (tab === 'active' ? active : archived).filter(vehicle =>
    [
      vehicle.brand,
      vehicle.model,
      vehicle.licensePlate,
      vehicle.vehicleYear,
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  const alerts = active.filter(vehicle => {
    const status = licenseStatus(vehicle.licenseExpiryDate)
    return status.label !== 'Valid' &&
      status.label !== 'Unknown'
  }).length

  const owned = active.filter(
    vehicle => vehicle.ownershipType === 'Company-Owned'
  ).length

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

    const name = `${vehicle.brand} ${vehicle.model} (${vehicle.licensePlate})`

    const message = action === 'delete'
      ? `Permanently delete ${name}? This cannot be undone.`
      : `${action === 'archive' ? 'Archive' : 'Restore'} ${name}?`

    if (!window.confirm(message)) return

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
        run: () => void changeVehicle(
          vehicle,
          vehicle.isArchived ? 'restore' : 'archive'
        ),
        disabled: false,
        color: 'text-amber-700',
      },
      {
        label: 'Delete',
        icon: Trash2,
        run: () => void changeVehicle(vehicle, 'delete'),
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
                aria-label={action.label}
                disabled={busy || loading || action.disabled}
                onClick={action.run}
                className={`w-[52px] h-[52px] xl:w-9 xl:h-9 flex items-center justify-center rounded-xl border border-brand-100 hover:bg-brand-50 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-brand-500 ${action.color}`}
              >
                <Icon size={20} />
              </button>
              <span className="pointer-events-none absolute bottom-full right-0 mb-2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 group-hover:delay-[1000ms] group-focus-within:opacity-100 transition-opacity z-20">
                {action.label}
              </span>
            </div>
          )
        })}
      </div>
    )
  }

  const inputClass =
    'w-full border border-brand-100 rounded-lg px-3 py-3 outline-none focus:border-brand-500 text-sm'

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-gray-500">
            Fleet Management
          </p>

          <h1 className="text-3xl font-semibold mt-2">
            Vehicles
          </h1>

          <p className="text-sm text-gray-500 mt-2">
            Manage vehicle information and license records.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="flex items-center gap-2 bg-brand-700 hover:bg-brand-600 text-white px-5 py-3 rounded-lg font-medium text-sm"
        >
          <Plus size={19} />
          Add Vehicle
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        {[
          {
            label: 'Active Vehicles',
            value: active.length,
            icon: CarFront,
          },
          {
            label: 'Company-Owned',
            value: owned,
            icon: CalendarDays,
          },
          {
            label: 'License Alerts',
            value: alerts,
            icon: AlertTriangle,
          },
        ].map(card => {
          const Icon = card.icon

          return (
            <section
              key={card.label}
              className="bg-white border border-brand-100 rounded-xl p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  {card.label}
                </p>

                <div className="bg-brand-50 p-3 rounded-lg text-brand-700">
                  <Icon size={20} />
                </div>
              </div>

              <p className="text-3xl font-semibold text-brand-700 mt-3">
                {loading || error ? 'â€”' : card.value}
              </p>
            </section>
          )
        })}

      </div>

      {actionError && (
        <div role="alert" className="bg-red-50 text-red-700 p-4 rounded-lg">
          {actionError}
        </div>
      )}

      <div className="flex gap-2 border-b border-brand-100">
        {(['active', 'archived'] as const).map(item => (
          <button
            key={item}
            onClick={() => setTab(item)}
            aria-pressed={tab === item}
            className={`px-4 py-3 text-sm font-medium rounded-t-lg ${
              tab === item
                ? 'bg-brand-700 text-white'
                : 'text-gray-600 hover:bg-brand-50'
            }`}
          >
            {item === 'active'
              ? `Active (${active.length})`
              : `Archived (${archived.length})`}
          </button>
        ))}
      </div>

      {success && (
        <div role="status" className="bg-brand-50 border border-brand-100 p-4 rounded-lg text-brand-700">
          {success}
        </div>
      )}

      <section className="bg-white border border-brand-100 rounded-xl overflow-hidden">

        <div className="p-5 flex items-center gap-3">

          <div className="flex items-center gap-3 border border-brand-100 rounded-lg px-3 flex-1 max-w-md">
            <Search size={18} className="text-gray-400" />

            <input
              aria-label="Search vehicles"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by brand, model or plate..."
              className="w-full py-3 outline-none text-sm"
            />
          </div>

          <button
            aria-label="Refresh vehicles"
            onClick={() => refreshVehicles()}
            className="border border-brand-100 rounded-lg p-3 hover:bg-brand-50"
          >
            <RefreshCw size={18} />
          </button>

        </div>

        {loading && (
          <p className="p-10 text-center text-gray-500">
            Loading vehicles...
          </p>
        )}

        {error && (
          <p role="alert" className="p-5 text-red-700">
            {error}
          </p>
        )}

        {!loading && !error && (
          <div className="hidden xl:block overflow-x-auto pb-8">

            <table className="w-full text-left text-sm whitespace-nowrap">

              <thead className="bg-brand-50 text-brand-700">
                <tr>
                  {[
                    'Vehicle',
                    'License Plate',
                    'Ownership',
                    'License Expiry',
                    'Status',
                    'Actions',
                  ].map(label => (
                    <th key={label} className="px-5 py-4 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-brand-100">

                {filtered.map(vehicle => {
                  const status = licenseStatus(
                    vehicle.licenseExpiryDate
                  )

                  return (
                    <tr
                      key={vehicle.vehicleId}
                      className="hover:bg-gray-50"
                    >

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">

                          <div className="bg-brand-50 p-3 rounded-lg text-brand-700">
                            <CarFront size={22} />
                          </div>

                          <div>
                            <p className="font-semibold">
                              {vehicle.brand} {vehicle.model}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              {vehicle.vehicleYear ?? 'Unknown year'}
                            </p>
                          </div>

                        </div>
                      </td>

                      <td className="px-5 py-4 font-medium">
                        {vehicle.licensePlate ?? 'â€”'}
                      </td>

                      <td className="px-5 py-4">
                        {vehicle.ownershipType ?? 'â€”'}
                      </td>

                      <td className="px-5 py-4">
                        {vehicle.licenseExpiryDate ?? 'â€”'}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`px-3 py-1.5 rounded-md text-xs font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <VehicleActions vehicle={vehicle} />
                      </td>

                    </tr>
                  )
                })}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-gray-500">
                      No vehicles found.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>

          </div>
        )}

      </section>

      {!loading && !error && (
        <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(vehicle => {
            const status = licenseStatus(vehicle.licenseExpiryDate)

            return (
              <article
                key={vehicle.vehicleId}
                className="bg-white border border-brand-100 rounded-2xl p-4 shadow-sm min-w-0"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-brand-50 text-brand-700 p-4 rounded-xl">
                    <CarFront size={26} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold break-words">
                      {vehicle.brand} {vehicle.model}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      {vehicle.vehicleYear} - {vehicle.ownershipType}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 my-4 border-y border-brand-100 py-4 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">License Plate</span>
                    <span className="font-medium break-all">{vehicle.licensePlate ?? '-'}</span>
                  </div>

                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">License Expiry</span>
                    <span>{vehicle.licenseExpiryDate ?? '-'}</span>
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <span className="text-gray-500">Status</span>
                    <span className={`px-3 py-1 rounded-lg text-xs ${status.color}`}>
                      {vehicle.isArchived ? 'Archived' : status.label}
                    </span>
                  </div>
                </div>

                <VehicleActions vehicle={vehicle} />
              </article>
            )
          })}

          {filtered.length === 0 && (
            <p className="text-center text-gray-500 p-6">
              No vehicles found.
            </p>
          )}
        </div>
      )}

      {(selected || historyId !== null) && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="vehicle-details-title"
            className="bg-white w-full max-w-3xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <header className="flex justify-between items-center border-b border-brand-100 p-5">
              <h2 id="vehicle-details-title" className="text-xl font-semibold">
                {selected ? 'Vehicle Details' : 'Vehicle History'}
              </h2>
              <button
                aria-label="Close details"
                onClick={() => {
                  setSelected(null)
                  setHistoryId(null)
                  setHistory(null)
                }}
                className="p-3 rounded-lg hover:bg-brand-50"
              >
                <X size={22} />
              </button>
            </header>

            <div className="p-5 space-y-4">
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
                    ['Ownership', selected.ownershipType],
                    ['Status', selected.isArchived ? 'Archived' : 'Active'],
                    ['Archived At', selected.archivedAt],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-brand-50 rounded-xl p-4">
                      <dt className="text-xs text-gray-500">{label}</dt>
                      <dd className="font-medium mt-1 break-all">{value ?? '-'}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {historyId !== null && !history && !historyError && (
                <p>Loading history...</p>
              )}

              {historyError && (
                <p role="alert" className="text-red-600">{historyError}</p>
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
                    <details key={label} className="border border-brand-100 rounded-xl p-4">
                      <summary className="font-medium cursor-pointer text-brand-700">
                        {label} ({records.length})
                      </summary>

                      <div className="space-y-3 mt-4">
                        {records.length === 0 && (
                          <p className="text-sm text-gray-500">No records.</p>
                        )}

                        {records.map((record, index) => (
                          <dl key={index} className="bg-gray-50 p-3 rounded-lg space-y-2">
                            {Object.entries(record).map(([key, value]) => (
                              <div key={key} className="text-sm">
                                <dt className="text-gray-500 capitalize">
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
          </section>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="vehicle-form-title"
            className="bg-white w-full max-w-2xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto"
          >

            <header className="flex justify-between items-center border-b border-brand-100 p-6">

              <div>
                <h2 id="vehicle-form-title" className="text-xl font-semibold">
                  {editing === null
                    ? 'Add New Vehicle'
                    : 'Edit Vehicle'}
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Company-owned vehicle information
                </p>
              </div>

              <button
                aria-label="Close form"
                disabled={saving}
                onClick={() => setModalOpen(false)}
              >
                <X size={22} />
              </button>

            </header>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

                {([
                  ['brand', 'Brand', 50],
                  ['model', 'Model', 50],
                  ['licensePlate', 'License Plate', 30],
                  ['chassisNumber', 'Chassis Number', 50],
                  ['engineNumber', 'Engine Number', 50],
                ] as const).map(([key, label, maxLength]) => (

                  <label key={key} className="block">

                    <span className="block text-sm font-medium mb-2">
                      {label}
                    </span>

                    <input
                      required
                      maxLength={maxLength}
                      value={form[key]}
                      onChange={e => setForm(previous => ({
                        ...previous,
                        [key]: e.target.value,
                      }))}
                      className={inputClass}
                    />

                  </label>
                ))}

                <label className="block">
                  <span className="block text-sm font-medium mb-2">
                    Model Year
                  </span>

                  <input
                    type="number"
                    required
                    min={1900}
                    max={2100}
                    value={form.vehicleYear || ''}
                    onChange={e => setForm(previous => ({
                      ...previous,
                      vehicleYear: Number(e.target.value),
                    }))}
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium mb-2">
                    License Expiry Date
                  </span>

                  <input
                    type="date"
                    required
                    value={form.licenseExpiryDate}
                    onChange={e => setForm(previous => ({
                      ...previous,
                      licenseExpiryDate: e.target.value,
                    }))}
                    className={inputClass}
                  />
                </label>

              </div>

              {formError && (
                <p role="alert" className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-5 border-t border-brand-100">

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="border border-brand-100 rounded-lg px-5 py-3 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-brand-700 hover:bg-brand-600 text-white rounded-lg px-5 py-3 text-sm font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Vehicle'}
                </button>

              </div>

            </form>

          </section>
        </div>
      )}

    </div>
  )
}

