import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CalendarDays,
  Globe,
  ShieldCheck,
  UserRound,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import LanguageSwitcher from '../components/LanguageSwitcher'
import { getOwnerProfile } from '../api/auth'
import type { OwnerProfile } from '../types/auth'
import type { ReportingPeriodType } from '../api/reports'
import { useFleetText } from '../i18n/fleetText'
import {
  getDefaultReportPeriod,
  saveDefaultReportPeriod,
} from '../lib/preferences'

type ProfileResult = {
  revision: number
  profile: OwnerProfile | null
}

export default function SettingsPage() {
  const ft = useFleetText()
  const { i18n } = useTranslation()

  const [period, setPeriod] =
    useState(getDefaultReportPeriod)

  const [saveError, setSaveError] = useState(false)
  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<ProfileResult | null>(null)

  const current =
    result?.revision === revision ? result : null

  useEffect(() => {
    let active = true

    getOwnerProfile()
      .then(profile => {
        if (active)
          setResult({ revision, profile })
      })
      .catch(() => {
        if (active)
          setResult({ revision, profile: null })
      })

    return () => {
      active = false
    }
  }, [revision])

  function changePeriod(next: ReportingPeriodType) {
    const saved = saveDefaultReportPeriod(next)

    setSaveError(!saved)

    if (saved) setPeriod(next)
  }

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-brand-700">
          {ft('Settings')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {ft('Manage your account and app preferences.')}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-5" />
            {ft('Account information')}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {!current && (
            <p role="status">
              {ft('Loading account...')}
            </p>
          )}

          {current && !current.profile && (
            <div className="space-y-3">
              <p role="alert" className="text-red-600">
                {ft('Unable to load account.')}
              </p>

              <Button
                variant="outline"
                onClick={() => setRevision(v => v + 1)}
              >
                {ft('Retry')}
              </Button>
            </div>
          )}

          {current?.profile && (
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-4">
                <dt className="text-sm text-muted-foreground">
                  {ft('Username')}
                </dt>
                <dd className="mt-1 font-semibold">
                  {current.profile.username}
                </dd>
              </div>

              <div className="rounded-lg border p-4">
                <dt className="text-sm text-muted-foreground">
                  {ft('Role')}
                </dt>
                <dd className="mt-1 font-semibold">
                  {ft(current.profile.role)}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-5" />
            {ft('Language')}
          </CardTitle>
        </CardHeader>

        <CardContent className="flex items-center justify-between gap-3">
          <p className="font-medium">
            {i18n.resolvedLanguage === 'ar'
              ? 'العربية'
              : 'English'}
          </p>

          <LanguageSwitcher />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-5" />
            {ft('Report preferences')}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {ft('Choose the default report period.')}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={period === 'weekly' ? 'default' : 'outline'}
              aria-pressed={period === 'weekly'}
              onClick={() => changePeriod('weekly')}
            >
              {ft('Weekly')}
            </Button>

            <Button
              variant={period === 'monthly' ? 'default' : 'outline'}
              aria-pressed={period === 'monthly'}
              onClick={() => changePeriod('monthly')}
            >
              {ft('Monthly')}
            </Button>
          </div>

          {saveError && (
            <p role="alert" className="text-sm text-red-600">
              {ft('Unable to save preferences.')}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" />
            {ft('Security')}
          </CardTitle>
        </CardHeader>

        <CardContent>
          <p className="text-sm text-muted-foreground">
            {ft('Password changes are managed through hosting configuration in V1.')}
          </p>
        </CardContent>
      </Card>
    </section>
  )
}