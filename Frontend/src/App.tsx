import { lazy, Suspense, useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import LoginPage from './pages/LoginPage'
import { Skeleton } from '@/components/ui/skeleton'

import {
  setAccessToken,
  setUnauthorizedHandler,
} from './api/client'

import type { LoginResponse } from './types/auth'

const MainLayout = lazy(() => import('./layouts/MainLayout'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const VehiclesPage = lazy(() => import('./pages/VehiclesPage'))
const DriversPage = lazy(() => import('./pages/DriversPage'))
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'))
const AgreementsPage = lazy(() => import('./pages/AgreementsPage'))
const DailyRecordsPage = lazy(() => import('./pages/DailyRecordsPage'))
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'))
const DebtsPage = lazy(() => import('./pages/DebtsPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
function PageLoading() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-4">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32 w-full" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

function PendingPage({ title }: { title: string }) {
  return (
    <section className="rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This module is under development.
      </p>
    </section>
  )
}

export default function App() {
  const [session, setSession] =
    useState<LoginResponse | null>(null)

  function handleLogin(data: LoginResponse) {
    setAccessToken(data.token)
    setSession(data)
  }

  function handleLogout() {
    setAccessToken(null)
    setSession(null)
  }

  useEffect(() => {
    if (!session) return

    function expireSession() {
      setAccessToken(null)
      setSession(null)
    }

    setUnauthorizedHandler(expireSession)

    const remaining =
      new Date(session.expiresAt).getTime() - Date.now()

    const timer = window.setTimeout(
      expireSession,
      Math.max(0, remaining)
    )

    return () => {
      window.clearTimeout(timer)
      setUnauthorizedHandler(null)
    }
  }, [session])

  return (
    <BrowserRouter>
      {!session ? (
        <Routes>
          <Route
            path="/login"
            element={<LoginPage onLogin={handleLogin} />}
          />
          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />
        </Routes>
      ) : (
        <Suspense fallback={<PageLoading />}>
          <MainLayout onLogout={handleLogout}>
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/vehicles" element={<VehiclesPage />} />
                <Route path="/drivers" element={<DriversPage />} />
                <Route path="/assignments" element={<AssignmentsPage />} />
                <Route path="/agreements" element={<AgreementsPage />} />
                <Route path="/daily-records" element={<DailyRecordsPage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/debts" element={<DebtsPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<PendingPage title="Settings" />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </MainLayout>
        </Suspense>
      )}
    </BrowserRouter>
  )
}
