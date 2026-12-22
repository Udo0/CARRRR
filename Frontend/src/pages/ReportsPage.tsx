import { useFleetText } from '../i18n/fleetText'
import { useTranslation } from 'react-i18next'
import { getDefaultReportPeriod } from '../lib/preferences'
import ReportSharePanel from '../components/ReportSharePanel'

import { useEffect, useState } from 'react'
import {
  Activity,
  CarFront,
  Wallet,
  Wrench,
} from 'lucide-react'

import { reportsApi } from '@/api/reports'
import type {
  PeriodFleetReportDto,
  ReportingPeriodType,
} from '@/api/reports'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function getLocalReportDate() {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}
export default function ReportsPage() {
  const ft = useFleetText()
  const { i18n } = useTranslation()
  const [periodType, setPeriodType] =
    useState<ReportingPeriodType>(getDefaultReportPeriod())
  const [referenceDate, setReferenceDate] = useState(getLocalReportDate)
  const [report, setReport] =
    useState<PeriodFleetReportDto | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadReport() {
      setLoading(true)
      setReport(null)
      setError(null)

      try {
        const response = await reportsApi.getPeriod({
        periodType,
        referenceDate,
        signal: controller.signal,
    })

     if (!controller.signal.aborted) {
     setReport(response.data)
}


setReport(response.data)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load report.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadReport()

    return () => controller.abort()
  }, [periodType, referenceDate])

  const money = (value: number) =>
    new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 2,
    }).format(value)

  const stats = report
    ? [
        {
          title: 'Net Cash Flow',
          value: money(report.cashFlow.netCashFlow),
          icon: Activity,
        },
        {
          title: 'Rental Collections',
          value: money(report.cashFlow.rentalCollections),
          icon: Wallet,
        },
        {
          title: 'Maintenance Paid',
          value: money(report.cashFlow.maintenancePaid),
          icon: Wrench,
        },
        {
          title: 'Closing Driver Debt',
          value: money(report.debt.closingDriverReceivables),
          icon: CarFront,
        },
      ]
    : []

  return (
    <section className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {ft("Financial Reports")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ft("Fleet financial performance and operations.")}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant={periodType === 'weekly' ? 'default' : 'outline'}
            onClick={() => setPeriodType('weekly')}
          >
            {ft("Weekly")}
          </Button>

          <Button
            variant={periodType === 'monthly' ? 'default' : 'outline'}
            onClick={() => setPeriodType('monthly')}
          >
            {ft("Monthly")}
          </Button>
        </div>
      </div>

      <label className="block max-w-sm space-y-2 text-sm">
        <span>{ft('Report reference date')}</span>

        <input
          type="date"
          aria-label={ft('Report reference date')}
          className="h-10 w-full rounded-md border border-input bg-background px-3"
          value={referenceDate}
          max={getLocalReportDate()}
          onChange={e => {
            const next = e.target.value || getLocalReportDate()

            if (next !== referenceDate) {
              setReport(null)
              setLoading(true)
              setError(null)
              setReferenceDate(next)
            }
          }}
        />
      </label>

      {loading && (
        <div className="py-12 text-center text-muted-foreground">
          {ft("Loading financial reports...")}
        </div>
      )}

{error && (
        <div className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
          {ft(error)}
        </div>
      )}

      {!loading && !error && report && (
        <>
             <ReportSharePanel
                key={`${periodType}:${referenceDate}`}
                periodType={periodType}
                referenceDate={referenceDate}
                vehicles={report.vehicles}
                />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(item => {
              const Icon = item.icon

              return (
                <Card key={item.title}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium">
                      {ft(item.title)}
                    </CardTitle>
                    <Icon className="size-5 text-muted-foreground" />
                  </CardHeader>

                  <CardContent>
                    <p className="text-xl font-bold">
                      {item.value}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{ft("Fleet Financial Summary")}</CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Debt Collections', report.cashFlow.debtCollections],
                  ['Company Refunds', report.cashFlow.companyRefunds],
                  ['Other Expenses', report.cashFlow.otherExpensesPaid],
                  ['Total Cash Inflows', report.cashFlow.totalCashInflows],
                  ['Total Cash Outflows', report.cashFlow.totalCashOutflows],
                  ['Opening Debt', report.debt.openingNetBalance],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">
                      {ft(label)}
                    </p>
                    <p className="mt-2 font-semibold">
                      {money(Number(value))}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{ft("Vehicle Performance")}</CardTitle>
            </CardHeader>

            <CardContent>
              {/* Mobile Cards */}
              <div className="grid gap-3 md:hidden">
                {report.vehicles.map(vehicle => (
                  <div
                    key={vehicle.vehicleId}
                    className="rounded-lg border p-4 space-y-4"
                  >
                    <div className="border-b pb-3">
                      <p className="font-semibold break-words">
                        {vehicle.vehicleName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ft("Vehicle #")}{vehicle.vehicleId}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">{ft("Rent Due")}</p>
                        <p className="text-sm font-semibold">
                          {money(vehicle.rentDue)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">{ft("Collected")}</p>
                        <p className="text-sm font-semibold">
                          {money(vehicle.rentalCollections)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">{ft("Shortfall")}</p>
                        <p className="text-sm font-semibold">
                          {money(vehicle.driverRentShortfall)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">{ft("Maintenance")}</p>
                        <p className="text-sm font-semibold">
                          {money(vehicle.maintenancePaid)}
                        </p>
                      </div>
                    </div>

                    <div className="border-t pt-3 flex justify-between items-center">
                      <span className="text-sm font-medium">{ft("Net Cash Flow")}</span>
                      <span className="font-bold">
                        {money(vehicle.netVehicleCashFlow)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-start">
                      <th className="p-3">{ft("Vehicle")}</th>
                      <th className="p-3">{ft("Rent Due")}</th>
                      <th className="p-3">{ft("Collected")}</th>
                      <th className="p-3">{ft("Shortfall")}</th>
                      <th className="p-3">{ft("Maintenance")}</th>
                      <th className="p-3">{ft("Net Cash Flow")}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {report.vehicles.map(vehicle => (
                      <tr key={vehicle.vehicleId} className="border-b">
                        <td className="p-3 font-medium">
                          {vehicle.vehicleName}
                        </td>
                        <td className="p-3">{money(vehicle.rentDue)}</td>
                        <td className="p-3">{money(vehicle.rentalCollections)}</td>
                        <td className="p-3">{money(vehicle.driverRentShortfall)}</td>
                        <td className="p-3">{money(vehicle.maintenancePaid)}</td>
                        <td className="p-3 font-semibold">
                          {money(vehicle.netVehicleCashFlow)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </section>
  )
}

