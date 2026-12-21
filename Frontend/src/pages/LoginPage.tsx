
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  CarFront,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  UserRound,
  ArrowRight,
} from 'lucide-react'

import { login } from '../api/auth'
import LanguageSwitcher from '../components/LanguageSwitcher'
import type { LoginResponse } from '../types/auth'

interface Props {
  onLogin: (session: LoginResponse) => void
}

export default function LoginPage({ onLogin }: Props) {
  const { t } = useTranslation()

  const [copyrightYear] = useState(() => new Date().getFullYear())
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (loading) return

    setError('')
    setLoading(true)

    try {
      const session = await login(password)
      setPassword('')
      onLogin(session)
    } catch (err) {
      if (err instanceof ApiError) {
        const status = err.status

        if (status === 401) {
          setError('loginPage.incorrectPassword')
        } else if (status === 429) {
          setError('loginPage.tooManyAttempts')
        } else {
          setError('loginPage.connectionError')
        }
      } else {
        setError('loginPage.unexpectedError')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-dvh w-full min-w-0 bg-background flex flex-col pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]">

      <header className="bg-white border-b border-brand-100 px-4 md:px-12 py-4 flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-3">
          <div className="bg-brand-700 text-white p-3 rounded-xl">
            <CarFront size={28} />
          </div>

          <div>
            <h1 className="text-3xl font-bold tracking-tight text-brand-700">
              Carrr
            </h1>
            <p className="text-[10px] tracking-[0.2em] rtl:tracking-normal text-gray-500">
              {t('loginPage.fleetManagement')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <LanguageSwitcher />

          <div className="hidden sm:flex items-center gap-2 text-sm text-brand-700">
            <ShieldCheck size={18} />
            {t('loginPage.ownerPortal')}
          </div>
        </div>

      </header>

      <div className="flex-1 min-w-0 flex items-center justify-center px-4 py-6 sm:py-12">

        <section className="w-full min-w-0 max-w-md bg-card border border-border rounded-2xl p-5 sm:p-10 shadow-sm">

          <div className="text-center mb-8">

            <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-brand-50 flex items-center justify-center">
              <ShieldCheck size={32} className="text-brand-700" />
            </div>

            <h2 className="text-3xl font-semibold tracking-tight text-brand-900">
              {t('loginPage.welcome')}
            </h2>

            <p className="text-gray-500 mt-2 text-sm">
              {t('loginPage.description')}
            </p>

          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm font-medium mb-2">
                {t('loginPage.account')}
              </label>

              <div className="flex items-center gap-3 bg-brand-50 border border-brand-100 rounded-lg p-3.5">
                <UserRound size={18} className="text-brand-700" />
                <span className="text-sm">{t('loginPage.owner')}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium mb-2"
              >
                {t('loginPage.password')}
              </label>

              <div className="flex items-center gap-3 border border-brand-100 rounded-lg p-3.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-50">

                <Lock size={18} className="text-gray-500 shrink-0" />

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={t('loginPage.passwordPlaceholder')}
                  autoComplete="current-password"
                  required
                  className="flex-1 min-w-0 bg-transparent outline-none text-base text-brand-900"
                />

                <button
                  type="button"
                  aria-label={showPassword ? t('loginPage.hidePassword') : t('loginPage.showPassword')}
                  onClick={() => setShowPassword(!showPassword)}
                  className="shrink-0 flex size-11 items-center justify-center text-gray-500 hover:text-brand-700"
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>

              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
              >
                {t(error)}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-600 text-white rounded-lg py-3.5 font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? t('loginPage.signingIn') : t('loginPage.signIn')}
              {!loading && <ArrowRight size={18} className="rtl:rotate-180" />}
            </button>

          </form>

          <div className="border-t border-brand-100 mt-8 pt-5 flex items-center justify-center gap-2 text-xs text-gray-500">
            <ShieldCheck size={15} />
            {t('loginPage.authorizedOnly')}
          </div>

        </section>

      </div>

      <footer className="border-t border-brand-100 py-5 px-6 text-center text-xs text-gray-500">
        Carrr © {copyrightYear} — {t('loginPage.footer')}
      </footer>

    </main>
  )
}
