import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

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
  Users,
  ArrowRight,
} from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  getDashboard,
  getRevenueForecast,
} from '../api/dashboard'

import type {
  DashboardData,
  RevenueForecast,
} from '../api/dashboard'

const currencyFormatter = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  maximumFractionDigits: 2,
})

const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
})

const money = (value: number) =>
  currencyFormatter.format(value)

type DashboardResult = {
  requestKey: string
  data: DashboardData | null
  forecast: RevenueForecast | null
  error: string
}

const quickLinks = [
  {
    title: 'Daily Records',
    path: '/daily-records',
    icon: CalendarDays,
    ready: false,
  },
  {
    title: 'Vehicles',
    path: '/vehicles',
    icon: CarFront,
    ready: true,
  },
  {
    title: 'Drivers',
    path: '/drivers',
    icon: Users,
    ready: false,
  },
  {
    title: 'Expenses',
    path: '/expenses',
    icon: Wallet,
    ready: false,
  },
]

function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard"
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton
            key={index}
            className="h-28 w-full rounded-lg"
          />
        ))}
      </div>

      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export default function DashboardPage() {
  const [period, setPeriod] = useState(() => {
    const today = new Date()

    return {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    }
  })

  const [refresh, setRefresh] = useState(0)

  const [result, setResult] =
    useState<DashboardResult | null>(null)

  const { year, month } = period

  const requestKey = `${year}-${month}-${refresh}`

  const currentResult =
    result?.requestKey === requestKey ? result : null

  const loading = currentResult === null
  const data = currentResult?.data ?? null
  const forecast = currentResult?.forecast ?? null
  const error = currentResult?.error ?? ''

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const [dashboard, revenue] = await Promise.all([
          getDashboard(year, month, controller.signal),
          getRevenueForecast(year, month, controller.signal),
        ])

        if (!controller.signal.aborted) {
          setResult({
            requestKey,
            data: dashboard,
            forecast: revenue,
            error: '',
          })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({
            requestKey,
            data: null,
            forecast: null,
            error: 'Unable to load dashboard data.',
          })
        }
      }
    }

    void load()

    return () => controller.abort()
  }, [year, month, requestKey])

  function refreshDashboard() {
    setRefresh(value => value + 1)
  }

  const monthLabel = monthFormatter.format(
    new Date(year, month - 1, 1)
  )

  const revenueProgress =
    data && forecast && forecast.expectedMonthlyRevenue > 0
      ? data.amountPaid / forecast.expectedMonthlyRevenue * 100
      : null

  const cards = data && forecast ? [
    {
      title: 'Collected Revenue',
      value: money(data.amountPaid),
      icon: Wallet,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: 'Expected Revenue',
      value: money(forecast.expectedMonthlyRevenue),
      icon: TrendingUp,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: 'Company Maintenance',
      value: money(data.companyMaintenancePaid),
      icon: Wrench,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: 'Outstanding Driver Debt',
      value: money(data.outstandingDriverDebt),
      icon: AlertCircle,
      color: data.redAlerts > 0
        ? 'text-red-600'
        : data.yellowAlerts > 0
          ? 'text-amber-600'
          : 'text-primary',
      description: 'Current balance',
    },
    {
      title: 'Collection Rate',
      value: `${data.collectionRate.toFixed(1)}%`,
      icon: Percent,
      color: 'text-primary',
      description: 'Recorded rent',
    },
    {
      title: 'Pending Daily Records',
      value: String(forecast.pendingDailyRecords),
      icon: CalendarDays,
      color: 'text-primary',
      description: monthLabel,
    },
  ] : []

  return (
    <div className="mx-auto max-w-7xl space-y-5">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Monthly overview
          </p>

          <h2 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Fleet Overview
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Monitor your fleet and financial performance.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Input
            type="month"
            aria-label="Select reporting month"
            min="1900-01"
            max="9998-12"
            value={`${year}-${String(month).padStart(2, '0')}`}
            onChange={event => {
              const [y, m] = event.target.value
                .split('-')
                .map(Number)

              if (
                Number.isInteger(y) &&
                Number.isInteger(m) &&
                y >= 1900 &&
                y <= 9998 &&
                m >= 1 &&
                m <= 12
              ) {
                setPeriod({ year: y, month: m })
              }
            }}
            className="h-11 min-w-0 flex-1 sm:w-44"
          />

          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0"
            aria-label="Refresh dashboard"
            disabled={loading}
            onClick={refreshDashboard}
          >
            <RefreshCw
              className={loading ? 'animate-spin' : ''}
            />
          </Button>
        </div>
      </div>

      {loading && <DashboardLoading />}

      {error && (
        <Card className="ring-red-200">
          <CardContent>
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm text-red-600">
                {error}
              </p>

              <Button
                variant="outline"
                onClick={refreshDashboard}
              >
                Try again
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && data && forecast && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {cards.map(card => {
              const Icon = card.icon

              return (
                <Card
                  key={card.title}
                  size="sm"
                  className="min-w-0 gap-2"
                >
                  <CardHeader className="flex items-start justify-between gap-2">
                    <CardDescription className="text-xs sm:text-sm">
                      {card.title}
                    </CardDescription>

                    <div className="shrink-0 rounded-md bg-brand-50 p-2 text-primary">
                      <Icon className="size-4" />
                    </div>
                  </CardHeader>

                  <CardContent>
                    <p className={`break-words text-lg font-semibold tabular-nums sm:text-xl ${card.color}`}>
                      {card.value}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {card.description}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Monthly Revenue Progress
              </CardTitle>

              <CardDescription>
                Collected revenue against the monthly forecast
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              {revenueProgress !== null ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      Forecast achievement
                    </span>

                    <span className="text-xl font-semibold tabular-nums text-primary">
                      {revenueProgress.toFixed(1)}%
                    </span>
                  </div>

                  <Progress
                    value={Math.min(100, Math.max(0, revenueProgress))}
                    aria-label="Monthly revenue progress"
                  />

                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {money(data.amountPaid)} collected
                    </span>

                    <span>
                      {money(forecast.expectedMonthlyRevenue)} expected
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No expected revenue for this period.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Quick Navigation
              </CardTitle>
            </CardHeader>

            <CardContent className="grid grid-cols-2 gap-2 xl:grid-cols-4">
              {quickLinks.map(item => {
                const Icon = item.icon

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="flex min-h-16 min-w-0 items-center gap-2 rounded-lg border p-3 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Icon className="size-5 shrink-0 text-primary" />

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium sm:text-sm">
                        {item.title}
                      </p>

                      {!item.ready && (
                        <p className="text-xs text-muted-foreground">
                          Coming soon
                        </p>
                      )}
                    </div>

                    <ArrowRight className="hidden size-4 shrink-0 sm:block" />
                  </Link>
                )
              })}
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="size-4 text-primary" />
                  Revenue Breakdown
                </CardTitle>
              </CardHeader>

              <CardContent className="divide-y">
                {[
                  {
                    label: 'Recorded rent due',
                    value: data.rentDue,
                  },
                  {
                    label: 'Actual collected',
                    value: data.amountPaid,
                  },
                  {
                    label: 'Recorded rent shortfall',
                    value: data.driverRentShortfall,
                  },
                  {
                    label: 'Remaining expected',
                    value: forecast.remainingExpectedRevenue,
                  },
                  {
                    label: 'Unrecorded expected',
                    value: forecast.unrecordedExpectedRevenue,
                  },
                ].map(item => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {item.label}
                    </span>

                    <span className="shrink-0 font-medium tabular-nums">
                      {money(item.value)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="size-4 text-primary" />
                  Financial Alerts
                </CardTitle>

                <CardDescription>
                  Current driver balances
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                  <span>Yellow debt alerts</span>

                  <Badge variant="outline">
                    {data.yellowAlerts}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700">
                  <span>Red debt alerts</span>

                  <Badge variant="outline">
                    {data.redAlerts}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md bg-brand-50 p-3 text-sm">
                  <span>Company owes drivers</span>

                  <strong className="tabular-nums">
                    {money(data.companyOwesDrivers)}
                  </strong>
                </div>
              </CardContent>
            </Card>

          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CarFront className="size-4 text-primary" />
                Vehicle Performance
              </CardTitle>

              <CardDescription>
                Monthly financial overview per vehicle
              </CardDescription>
            </CardHeader>

            <CardContent className="min-w-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vehicle</TableHead>
                    <TableHead className="text-right">
                      Rent Due
                    </TableHead>
                    <TableHead className="text-right">
                      Collected
                    </TableHead>
                    <TableHead className="text-right">
                      Shortfall
                    </TableHead>
                    <TableHead className="text-right">
                      Company Maintenance
                    </TableHead>
                    <TableHead className="text-right">
                      Collection Rate
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {data.vehicles.map(vehicle => (
                    <TableRow key={vehicle.vehicleId}>
                      <TableCell className="font-medium">
                        {vehicle.vehicleName}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {money(vehicle.rentDue)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-primary">
                        {money(vehicle.amountPaid)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {money(vehicle.driverRentShortfall)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {money(vehicle.companyMaintenancePaid)}
                      </TableCell>

                      <TableCell className="text-right font-medium tabular-nums">
                        {vehicle.collectionRate.toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}

                  {data.vehicles.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-muted-foreground"
                      >
                        No vehicle records found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <footer className="py-3 text-center text-xs text-muted-foreground">
            Carrr | Fleet & Rental Management
          </footer>
        </>
      )}
    </div>
  )
}