import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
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

type DashboardResult = {
  requestKey: string
  data: DashboardData | null
  forecast: RevenueForecast | null
  error: string
}

const quickLinks = [
  {
    title: 'navigation.dailyRecords',
    path: '/daily-records',
    icon: CalendarDays,
  },
  {
    title: 'navigation.vehicles',
    path: '/vehicles',
    icon: CarFront,
  },
  {
    title: 'navigation.drivers',
    path: '/drivers',
    icon: Users,
  },
  {
    title: 'navigation.expenses',
    path: '/expenses',
    icon: Wallet,
  },
]

function DashboardLoading() {
  const { t } = useTranslation()

  return (
    <div
      role="status"
      aria-label={t('dashboardPage.loading')}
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
  const { t, i18n } = useTranslation()
  const isArabic = i18n.resolvedLanguage === 'ar'

  const currencyFormatter = new Intl.NumberFormat(isArabic ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  })

  const monthFormatter = new Intl.DateTimeFormat(isArabic ? 'ar-EG-u-nu-latn' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  })

  const money = (value: number) =>
    currencyFormatter.format(value)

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
            error: 'dashboardPage.loadError',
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
      title: t('dashboardPage.collectedRevenue'),
      value: money(data.amountPaid),
      icon: Wallet,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: t('dashboardPage.expectedRevenue'),
      value: money(forecast.expectedMonthlyRevenue),
      icon: TrendingUp,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: t('dashboardPage.maintenance'),
      value: money(data.companyMaintenancePaid),
      icon: Wrench,
      color: 'text-primary',
      description: monthLabel,
    },
    {
      title: t('dashboardPage.driverDebt'),
      value: money(data.outstandingDriverDebt),
      icon: AlertCircle,
      color: data.redAlerts > 0
        ? 'text-red-600'
        : data.yellowAlerts > 0
          ? 'text-amber-600'
          : 'text-primary',
      description: t('dashboardPage.currentBalance'),
    },
    {
      title: t('dashboardPage.collectionRate'),
      value: `${data.collectionRate.toFixed(1)}%`,
      icon: Percent,
      color: 'text-primary',
      description: t('dashboardPage.recordedRent'),
    },
    {
      title: t('dashboardPage.pendingRecords'),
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
          <p className="mb-1 text-xs font-medium uppercase tracking-widest rtl:tracking-normal text-muted-foreground">
            {t('dashboardPage.monthlyOverview')}
          </p>

          <h2 className="text-2xl font-semibold tracking-tight rtl:tracking-normal text-foreground md:text-3xl">
            {t('dashboardPage.fleetOverview')}
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {t('dashboardPage.description')}
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Input
            type="month"
            aria-label={t('dashboardPage.selectMonth')}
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
            aria-label={t('dashboardPage.refresh')}
            disabled={loading}
            onClick={refreshDashboard}
          >
            <RefreshCw
              className={loading ? 'animate-spin' : ''}
            />
          </Button>
        </div>
      </div>

      <nav
        data-testid="dashboard-quick-actions"
        aria-label={t('dashboardPage.quickActions')}
        className="grid grid-cols-2 gap-3"
      >
        <Link
          to="/daily-records"
          state={{ quickCollection: true }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 active:bg-brand-800 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
          <span>{t('dashboardPage.collectToday')}</span>
        </Link>

        <Link
          to="/expenses"
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 py-3 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:bg-accent active:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Wallet className="size-5 shrink-0" aria-hidden="true" />
          <span>{t('dashboardPage.manageExpenses')}</span>
        </Link>
      </nav>

      {loading && <DashboardLoading />}

      {error && (
        <Card className="ring-red-200">
          <CardContent>
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm text-red-600">
                {t(error)}
              </p>

              <Button
                variant="outline"
                onClick={refreshDashboard}
              >
                {t('dashboardPage.retry')}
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
                {t('dashboardPage.monthlyProgress')}
              </CardTitle>

              <CardDescription>
                {t('dashboardPage.progressDescription')}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              {revenueProgress !== null ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      {t('dashboardPage.achievement')}
                    </span>

                    <span className="text-xl font-semibold tabular-nums text-primary">
                      {revenueProgress.toFixed(1)}%
                    </span>
                  </div>

                  <Progress
                    value={Math.min(100, Math.max(0, revenueProgress))}
                    aria-label={t('dashboardPage.progressLabel')}
                  />

                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {t('dashboardPage.collectedAmount', { amount: money(data.amountPaid) })}
                    </span>

                    <span>
                      {t('dashboardPage.expectedAmount', { amount: money(forecast.expectedMonthlyRevenue) })}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('dashboardPage.noForecast')}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('dashboardPage.quickNavigation')}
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
                        {t(item.title)}
                      </p>


                    </div>

                    <ArrowRight className="rtl:rotate-180 hidden size-4 shrink-0 sm:block" />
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
                  {t('dashboardPage.breakdown')}
                </CardTitle>
              </CardHeader>

              <CardContent className="divide-y">
                {[
                  {
                    label: t('dashboardPage.rentDue'),
                    value: data.rentDue,
                  },
                  {
                    label: t('dashboardPage.actualCollected'),
                    value: data.amountPaid,
                  },
                  {
                    label: t('dashboardPage.shortfall'),
                    value: data.driverRentShortfall,
                  },
                  {
                    label: t('dashboardPage.remaining'),
                    value: forecast.remainingExpectedRevenue,
                  },
                  {
                    label: t('dashboardPage.unrecorded'),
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
                  {t('dashboardPage.alerts')}
                </CardTitle>

                <CardDescription>
                  {t('dashboardPage.balances')}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                  <span>{t('dashboardPage.yellowAlerts')}</span>

                  <Badge variant="outline">
                    {data.yellowAlerts}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700">
                  <span>{t('dashboardPage.redAlerts')}</span>

                  <Badge variant="outline">
                    {data.redAlerts}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md bg-brand-50 p-3 text-sm">
                  <span>{t('dashboardPage.companyOwes')}</span>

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
                {t('dashboardPage.vehiclePerformance')}
              </CardTitle>

              <CardDescription>
                {t('dashboardPage.vehicleDescription')}
              </CardDescription>
            </CardHeader>

            <CardContent className="min-w-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">{t('dashboardPage.vehicle')}</TableHead>
                    <TableHead className="text-end">
                      {t('dashboardPage.due')}
                    </TableHead>
                    <TableHead className="text-end">
                      {t('dashboardPage.collected')}
                    </TableHead>
                    <TableHead className="text-end">
                      {t('dashboardPage.deficit')}
                    </TableHead>
                    <TableHead className="text-end">
                      {t('dashboardPage.maintenance')}
                    </TableHead>
                    <TableHead className="text-end">
                      {t('dashboardPage.collectionRate')}
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {data.vehicles.map(vehicle => (
                    <TableRow key={vehicle.vehicleId}>
                      <TableCell className="font-medium">
                        {vehicle.vehicleName}
                      </TableCell>

                      <TableCell className="text-end tabular-nums">
                        {money(vehicle.rentDue)}
                      </TableCell>

                      <TableCell className="text-end tabular-nums text-primary">
                        {money(vehicle.amountPaid)}
                      </TableCell>

                      <TableCell className="text-end tabular-nums">
                        {money(vehicle.driverRentShortfall)}
                      </TableCell>

                      <TableCell className="text-end tabular-nums">
                        {money(vehicle.companyMaintenancePaid)}
                      </TableCell>

                      <TableCell className="text-end font-medium tabular-nums">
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
                        {t('dashboardPage.noVehicles')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <footer className="py-3 text-center text-xs text-muted-foreground">
            Carrr | {t('dashboardPage.footer')}
          </footer>
        </>
      )}
    </div>
  )
}