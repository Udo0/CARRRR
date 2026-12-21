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
import { Textarea } from '@/components/ui/textarea'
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
  FileText, CheckCircle, History, Wallet,
  Plus, Search, Eye, RefreshCw,
} from 'lucide-react'

import {
  getAgreements,
  createAgreement,
  renewAgreement,
  endAgreement,
  WEEKLY_OFF_DAYS,
} from '../api/agreements'

import { getActiveAssignments } from '../api/assignments'

import type {
  Agreement,
  AgreementTermsRequest,
  WeeklyOffDay,
} from '../api/agreements'

import type { Assignment } from '../api/assignments'

type Filter = 'all' | 'active' | 'ended'

function today() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function nextDay(value: string) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

function money(value: number) {
  return new Intl.NumberFormat(i18n.resolvedLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.'
}

function AgreementStatus({ agreement }: {
  agreement: Agreement
}) {
  const ft = useFleetText('agreement')
  return agreement.endDate === null ? (
    <Badge className="bg-green-100 text-green-700">
      {ft("Active")}
    </Badge>
  ) : (
    <Badge variant="outline">{ft("Ended")}</Badge>
  )
}

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-sm'

export default function AgreementsPage() {
  const ft = useFleetText('agreement')
  const [agreements, setAgreements] = useState<Agreement[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const [formOpen, setFormOpen] = useState(false)
  const [renewing, setRenewing] = useState<Agreement | null>(null)
  const [assignmentId, setAssignmentId] = useState('')
  const [dailyRent, setDailyRent] = useState('')
  const [weeklyOffDay, setWeeklyOffDay] =
    useState<WeeklyOffDay>('Not Fixed')

  const [startDate, setStartDate] = useState(today)
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [selected, setSelected] = useState<Agreement | null>(null)

  const [ending, setEnding] = useState<Agreement | null>(null)
  const [endDate, setEndDate] = useState(today)
  const [endError, setEndError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getAgreements(controller.signal),
      getActiveAssignments(controller.signal),
    ])
      .then(([agreements, assignments]) => {
        if (controller.signal.aborted) return

        setAgreements(agreements)
        setAssignments(assignments)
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

  const active = agreements.filter(a => a.endDate === null)

  const availableAssignments = assignments.filter(
    assignment => !active.some(
      agreement => agreement.assignmentId === assignment.assignmentId
    )
  )

  const totalDailyRent = active.reduce(
    (sum, agreement) => sum + agreement.dailyRent,
    0
  )

  function reload() {
    setError('')
    setLoading(true)
    setRefresh(value => value + 1)
  }

  function openForm(agreement?: Agreement) {
    setSelected(null)
    setRenewing(agreement ?? null)
    setAssignmentId(agreement ? String(agreement.assignmentId) : '')
    setDailyRent(agreement ? String(agreement.dailyRent) : '')

    const existingOffDay = agreement?.weeklyOffDay as WeeklyOffDay

    setWeeklyOffDay(
      WEEKLY_OFF_DAYS.includes(existingOffDay)
        ? existingOffDay
        : 'Not Fixed'
    )

    setStartDate(today())
    setNotes(agreement?.notes ?? '')
    setFormError('')
    setFormOpen(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving) return

    setFormError('')

    const rate = Number(dailyRent)

    if (!Number.isFinite(rate) || rate <= 0) {
      setFormError('Daily rent must be greater than zero.')
      return
    }

    if (!startDate || startDate > today()) {
      setFormError('Select a valid start date that is not in the future.')
      return
    }

    if (renewing) {
      if (startDate <= renewing.startDate.slice(0, 10)) {
        setFormError(
          'The renewed agreement must start after the existing agreement start date.'
        )
        return
      }
    } else {
      const assignment = availableAssignments.find(
        item => item.assignmentId === Number(assignmentId)
      )

      if (!assignment) {
        setFormError('Select an available active assignment.')
        return
      }

      if (startDate < assignment.startDateTime.slice(0, 10)) {
        setFormError(
          'The agreement cannot start before the assignment.'
        )
        return
      }
    }

    const payload: AgreementTermsRequest = {
      dailyRent: rate,
      weeklyOffDay,
      startDate,
      notes: notes.trim() || null,
    }

    setSaving(true)

    try {
      if (renewing) {
        await renewAgreement(renewing.agreementId, payload)
      } else {
        await createAgreement({
          ...payload,
          assignmentId: Number(assignmentId),
        })
      }

      setFormOpen(false)
      reload()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  function openEnd(agreement: Agreement) {
    setSelected(null)
    setEnding(agreement)
    setEndDate(today())
    setEndError('')
  }

  async function confirmEnd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!ending || busy) return

    setEndError('')

    if (
      !endDate ||
      endDate < ending.startDate.slice(0, 10) ||
      endDate > today()
    ) {
      setEndError('Select a valid agreement end date.')
      return
    }

    setBusy(true)

    try {
      await endAgreement(ending.agreementId, { endDate })

      setEnding(null)
      reload()
    } catch (error) {
      setEndError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const visible = agreements.filter(agreement => {
    const status = agreement.endDate === null
      ? 'active'
      : 'ended'

    const query = search.trim().toLowerCase()

    return (
      (filter === 'all' || filter === status) &&
      [
        agreement.driverName,
        agreement.vehicleName,
        agreement.weeklyOffDay,
        String(agreement.agreementId),
      ].some(value => value.toLowerCase().includes(query))
    )
  }).sort((a, b) =>
    b.startDate.localeCompare(a.startDate) ||
    b.agreementId - a.agreementId
  )

  const history = selected
    ? agreements.filter(
        agreement => agreement.assignmentId === selected.assignmentId
      ).sort((a, b) => b.startDate.localeCompare(a.startDate))
    : []

  const stats = [
    {
      label: 'Total Agreements',
      value: agreements.length,
      icon: FileText,
    },
    {
      label: 'Active Agreements',
      value: active.length,
      icon: CheckCircle,
    },
    {
      label: 'Ended Agreements',
      value: agreements.length - active.length,
      icon: History,
    },
    {
      label: 'Active Daily Rent',
      value: money(totalDailyRent),
      icon: Wallet,
    },
  ]

  function actions(agreement: Agreement) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSelected(agreement)}
        >
          <Eye className="size-4" /> {ft("Details")}
        </Button>

        {agreement.endDate === null && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => openForm(agreement)}
            >
              {ft("Renew")}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => openEnd(agreement)}
            >
              {ft("End Agreement")}
            </Button>
          </>
        )}
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{ft("Rental Agreements")}</h1>
          <p className="text-sm text-muted-foreground">
            {ft("Manage daily rental rates, weekly off days and agreement history.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={reload}
            disabled={loading}
          >
            <RefreshCw className="size-4" /> {ft("Refresh")}
          </Button>

          <Button
            onClick={() => openForm()}
            disabled={loading || Boolean(error)}
          >
            <Plus className="size-4" /> {ft("New Agreement")}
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
                <span className="break-words text-xl font-bold">
                  {stat.value}
                </span>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {ft("Active Daily Rent is the sum of current contractual rates, not actual collections or expected revenue after off days.")}
      </p>

      <div className="relative">
        <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />

        <Input
          aria-label={ft("Search agreements")}
          placeholder={ft("Search driver, vehicle or agreement...")}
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
            {ft("No rental agreements found.")}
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
                  <TableHead>{ft("Daily Rent")}</TableHead>
                  <TableHead>{ft("Weekly Off")}</TableHead>
                  <TableHead>{ft("Start Date")}</TableHead>
                  <TableHead>{ft("End Date")}</TableHead>
                  <TableHead>{ft("Status")}</TableHead>
                  <TableHead>{ft("Actions")}</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {visible.map(agreement => (
                  <TableRow key={agreement.agreementId}>
                    <TableCell className="font-medium">
                      {agreement.driverName}
                    </TableCell>
                    <TableCell>{agreement.vehicleName}</TableCell>
                    <TableCell>{money(agreement.dailyRent)}</TableCell>
                    <TableCell>{ft(agreement.weeklyOffDay)}</TableCell>
                    <TableCell>{agreement.startDate.slice(0, 10)}</TableCell>
                    <TableCell>{agreement.endDate?.slice(0, 10) ?? ft("Ongoing")}</TableCell>
                    <TableCell>
                      <AgreementStatus agreement={agreement} />
                    </TableCell>
                    <TableCell>{actions(agreement)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="grid gap-3 lg:hidden">
            {visible.map(agreement => (
              <Card key={agreement.agreementId}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap justify-between gap-2">
                    <span className="break-words">
                      {agreement.driverName}
                    </span>

                    <AgreementStatus agreement={agreement} />
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <p>{ft("Vehicle:")} {agreement.vehicleName}</p>

                  <p className="text-lg font-semibold">
                    {money(agreement.dailyRent)} {ft("/ day")}
                  </p>

                  <p>{ft("Weekly Off:")} {ft(agreement.weeklyOffDay)}</p>
                  <p>{ft("Start:")} {agreement.startDate.slice(0, 10)}</p>
                  <p>{ft("End:")} {agreement.endDate?.slice(0, 10) ?? ft("Ongoing")}</p>

                  {actions(agreement)}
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
            <DialogTitle>
              {renewing ? ft("Renew Agreement") : ft("New Agreement")}
            </DialogTitle>

            <DialogDescription>
              {renewing
                ? ft("Create new rental terms while preserving the previous agreement.")
                : ft("Create rental terms for an active driver and vehicle assignment.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={save} className="space-y-4">
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{ft(formError)}</AlertDescription>
              </Alert>
            )}

            {renewing ? (
              <div className="space-y-1 rounded-lg border p-3 text-sm">
                <p className="font-medium">{renewing.driverName}</p>
                <p>{renewing.vehicleName}</p>
                <p>{ft("Current Rate:")} {money(renewing.dailyRent)}</p>
                <p>{ft("Current Weekly Off:")} {ft(renewing.weeklyOffDay)}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="agreement-assignment">
                  {ft("Active Assignment")}
                </Label>

                <select
                  id="agreement-assignment"
                  className={selectClass}
                  value={assignmentId}
                  required
                  disabled={saving}
                  onChange={event => setAssignmentId(event.target.value)}
                >
                  <option value="">{ft("Select assignment")}</option>

                  {availableAssignments.map(assignment => (
                    <option
                      key={assignment.assignmentId}
                      value={assignment.assignmentId}
                    >
                      {assignment.driverName} — {assignment.vehicleName}
                    </option>
                  ))}
                </select>

                {!availableAssignments.length && (
                  <Alert>
                    <AlertDescription>
                      {ft("Create an active assignment without an existing active agreement first.")}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="agreement-rent">{ft("Daily Rent (EGP)")}</Label>

              <Input
                id="agreement-rent"
                type="number"
                min="0.01"
                step="0.01"
                required
                disabled={saving}
                value={dailyRent}
                onChange={event => setDailyRent(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="agreement-off-day">{ft("Weekly Off Day")}</Label>

              <select
                id="agreement-off-day"
                className={selectClass}
                value={weeklyOffDay}
                disabled={saving}
                onChange={event =>
                  setWeeklyOffDay(event.target.value as WeeklyOffDay)
                }
              >
                {WEEKLY_OFF_DAYS.map(day => (
                  <option key={day} value={day}>{ft(day)}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="agreement-start">{ft("Start Date")}</Label>

              <Input
                id="agreement-start"
                type="date"
                required
                min={
                  renewing
                    ? nextDay(renewing.startDate)
                    : availableAssignments.find(
                        a => a.assignmentId === Number(assignmentId)
                      )?.startDateTime.slice(0, 10)
                }
                max={today()}
                disabled={saving}
                value={startDate}
                onChange={event => setStartDate(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="agreement-notes">{ft("Notes (Optional)")}</Label>

              <Textarea
                id="agreement-notes"
                value={notes}
                disabled={saving}
                onChange={event => setNotes(event.target.value)}
              />
            </div>

            {renewing && (
              <Alert>
                <AlertDescription>
                  {ft("The previous agreement will end one day before the new start date. Existing financial records remain protected by backend validation.")}
                </AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={
                saving ||
                (!renewing && !availableAssignments.length)
              }
            >
              {saving
                ? ft("Saving...")
                : renewing
                  ? ft("Confirm Renewal")
                  : ft("Create Agreement")}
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
                  {ft("Agreement #")}{selected.agreementId}
                </DialogTitle>
                <DialogDescription>
                  {ft("Rental terms and agreement history.")}
                </DialogDescription>
              </DialogHeader>

              <AgreementStatus agreement={selected} />

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Driver', selected.driverName],
                  ['Vehicle', selected.vehicleName],
                  ['Daily Rent', money(selected.dailyRent)],
                  ['Weekly Off', ft(selected.weeklyOffDay)],
                  ['Start Date', selected.startDate.slice(0, 10)],
                  ['End Date', selected.endDate?.slice(0, 10) ?? ft("Ongoing")],
                  ['Assignment', `#${selected.assignmentId}`],
                  ['Notes', selected.notes || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{ft(label)}</p>
                    <p className="break-words font-medium">{value}</p>
                  </div>
                ))}
              </div>

              <h3 className="font-semibold">{ft("Agreement History")}</h3>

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
                      <AgreementStatus agreement={agreement} />
                    </div>

                    <p>{ft("Daily Rent:")} {money(agreement.dailyRent)}</p>
                    <p>{ft("Weekly Off:")} {ft(agreement.weeklyOffDay)}</p>
                    <p>
                      {agreement.startDate.slice(0, 10)} — {agreement.endDate?.slice(0, 10) ?? ft("Ongoing")}
                    </p>
                  </div>
                ))}
              </div>

              {selected.endDate === null && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => openForm(selected)}
                  >
                    {ft("Renew Agreement")}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => openEnd(selected)}
                  >
                    {ft("End Agreement")}
                  </Button>
                </div>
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
                <DialogTitle>{ft("End Agreement?")}</DialogTitle>
                <DialogDescription>
                  {ending.driverName} — {ending.vehicleName}{ft(". The assignment will remain active.")}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={confirmEnd} className="space-y-4">
                {endError && (
                  <Alert variant="destructive">
                    <AlertDescription>{ft(endError)}</AlertDescription>
                  </Alert>
                )}

                <div className="rounded-lg border p-3 text-sm">
                  <p>{ft("Daily Rent:")} {money(ending.dailyRent)}</p>
                  <p>{ft("Start Date:")} {ending.startDate.slice(0, 10)}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="agreement-end">{ft("End Date")}</Label>

                  <Input
                    id="agreement-end"
                    type="date"
                    required
                    min={ending.startDate.slice(0, 10)}
                    max={today()}
                    disabled={busy}
                    value={endDate}
                    onChange={event => setEndDate(event.target.value)}
                  />
                </div>

                <Alert>
                  <AlertDescription>
                    {ft("Existing financial records and agreement history will be preserved.")}
                  </AlertDescription>
                </Alert>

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
                    disabled={busy}
                  >
                    {busy ? ft("Processing...") : ft("Confirm End Agreement")}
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
