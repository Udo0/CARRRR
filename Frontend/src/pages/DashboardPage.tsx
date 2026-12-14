
import { useEffect, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  Wrench,
  AlertCircle,
  CalendarDays,
  CarFront,
  RefreshCw,
  Percent,
  Receipt,
} from 'lucide-react'

import {
  getDashboard,
  getRevenueForecast,
} from '../api/dashboard'

import type {
  DashboardData,
  RevenueForecast,
} from '../api/dashboard'

const money = (value: number) =>
  new Intl.NumberFormat('en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)

export default function DashboardPage() {
  const [today] = useState(() => new Date())

  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)

  const [data, setData] = useState<DashboardData | null>(null)
  const [forecast, setForecast] = useState<RevenueForecast | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError('')
      setData(null)
      setForecast(null)

      try {
        const [dashboard, revenue] = await Promise.all([
          getDashboard(year, month, controller.signal),
          getRevenueForecast(year, month, controller.signal),
        ])

        if (!controller.signal.aborted) {
          setData(dashboard)
          setForecast(revenue)
        }
      } catch {
        if (!controller.signal.aborted) {
          setError('Unable to load dashboard data.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => controller.abort()
  }, [year, month, refresh])

  const monthLabel = new Date(
    year, month - 1, 1
  ).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  })

  const cards = data && forecast ? [
    {
      title: 'Collected Revenue',
      value: money(data.amountPaid),
      icon: Wallet,
      color: 'text-brand-700',
    },
    {
      title: 'Expected Revenue',
      value: money(forecast.expectedMonthlyRevenue),
      icon: TrendingUp,
      color: 'text-brand-700',
    },
    {
      title: 'Company Maintenance',
      value: money(data.companyMaintenancePaid),
      icon: Wrench,
      color: 'text-brand-700',
    },
    {
      title: 'Outstanding Driver Debt',
      value: money(data.outstandingDriverDebt),
      icon: AlertCircle,
      color: data.redAlerts > 0
        ? 'text-red-600'
        : data.yellowAlerts > 0
          ? 'text-amber-600'
          : 'text-brand-700',
    },
    {
      title: 'Collection Rate',
      value: `${data.collectionRate.toFixed(1)}%`,
      icon: Percent,
      color: 'text-brand-700',
    },
    {
      title: 'Pending Daily Records',
      value: String(forecast.pendingDailyRecords),
      icon: CalendarDays,
      color: 'text-brand-700',
    },
  ] : []

  return (
    <div className="max-w-7xl mx-auto space-y-7">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs tracking-widest text-gray-500 uppercase mb-2">
            Monthly overview
          </p>

          <h1 className="text-3xl font-semibold text-brand-900">
            Fleet Overview
          </h1>

          <p className="text-gray-500 mt-2 text-sm">
            Monitor your fleet and financial performance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            aria-label="Select month"
            type="month"
            value={`${year}-${String(month).padStart(2, '0')}`}
            onChange={e => {
              if (!e.target.value) return
              const [y, m] = e.target.value.split('-').map(Number)
              setYear(y)
              setMonth(m)
            }}
            className="bg-white border border-brand-100 rounded-lg px-3 py-2.5 text-sm"
          />

          <button
            aria-label="Refresh dashboard"
            onClick={() => setRefresh(n => n + 1)}
            className="bg-white border border-brand-100 rounded-lg p-3 hover:bg-brand-50"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="bg-white border border-brand-100 rounded-xl p-10 text-center text-gray-500">
          Loading dashboard...
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-5 text-red-700">
          {error}
          <button
            onClick={() => setRefresh(n => n + 1)}
            className="ml-4 underline"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && data && forecast && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {cards.map(card => {
              const Icon = card.icon

              return (
                <section
                  key={card.title}
                  className="bg-white border border-brand-100 rounded-xl p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-5">
                    <p className="text-sm text-gray-500">
                      {card.title}
                    </p>
                    <div className="bg-brand-50 p-2.5 rounded-lg text-brand-700">
                      <Icon size={20} />
                    </div>
                  </div>

                  <p className={`text-2xl font-semibold tabular-nums ${card.color}`}>
                    {card.value}
                  </p>

                  <p className="text-xs text-gray-400 mt-2">
                    {card.title === 'Outstanding Driver Debt'
                      ? 'Current balance'
                      : monthLabel}
                  </p>
                </section>
              )
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

            <section className="bg-white border border-brand-100 rounded-xl p-6">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <TrendingUp size={20} />
                Revenue Breakdown
              </h2>

              <div className="mt-5 divide-y divide-brand-100">
                {[
                  ['Recorded rent due', data.rentDue],
                  ['Actual collected', data.amountPaid],
                  ['Recorded rent shortfall', data.driverRentShortfall],
                  ['Remaining expected', forecast.remainingExpectedRevenue],
                  ['Unrecorded expected', forecast.unrecordedExpectedRevenue],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex justify-between gap-4 py-3 text-sm"
                  >
                    <span className="text-gray-500">
                      {label}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {money(Number(value))}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-brand-100 rounded-xl p-6">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <Receipt size={20} />
                Financial Alerts
              </h2>

              <div className="space-y-4 mt-6">
                <div className="bg-amber-50 rounded-lg p-4 flex justify-between text-amber-800">
                  <span>Yellow debt alerts</span>
                  <strong>{data.yellowAlerts}</strong>
                </div>

                <div className="bg-red-50 rounded-lg p-4 flex justify-between text-red-700">
                  <span>Red debt alerts</span>
                  <strong>{data.redAlerts}</strong>
                </div>

                <div className="bg-brand-50 rounded-lg p-4 flex justify-between">
                  <span>Company owes drivers</span>
                  <strong>{money(data.companyOwesDrivers)}</strong>
                </div>
              </div>
            </section>

          </div>

          <section className="bg-white border border-brand-100 rounded-xl overflow-hidden">

            <div className="p-6 flex items-center gap-3">
              <CarFront size={22} className="text-brand-700" />
              <div>
                <h2 className="text-lg font-semibold">
                  Vehicle Performance
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Monthly financial overview per vehicle
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="bg-brand-50 text-brand-700">
                  <tr>
                    {[
                      'Vehicle',
                      'Rent Due',
                      'Collected',
                      'Shortfall',
                      'Company Maintenance',
                      'Collection Rate',
                    ].map(label => (
                      <th key={label} className="px-5 py-4 font-medium">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-brand-100">
                  {data.vehicles.map(vehicle => (
                    <tr
                      key={vehicle.vehicleId}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-5 py-4 font-semibold">
                        {vehicle.vehicleName}
                      </td>
                      <td className="px-5 py-4">
                        {money(vehicle.rentDue)}
                      </td>
                      <td className="px-5 py-4 text-brand-700">
                        {money(vehicle.amountPaid)}
                      </td>
                      <td className="px-5 py-4">
                        {money(vehicle.driverRentShortfall)}
                      </td>
                      <td className="px-5 py-4">
                        {money(vehicle.companyMaintenancePaid)}
                      </td>
                      <td className="px-5 py-4 font-medium">
                        {vehicle.collectionRate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}

                  {data.vehicles.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500">
                        No vehicle records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </section>

          <footer className="text-center text-xs text-gray-400 py-4">
            Carrr | Fleet & Rental Management
          </footer>
        </>
      )}

    </div>
  )
}
