import { useEffect, useState } from 'react'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import MainLayout from './layouts/MainLayout'

import {
  setAccessToken,
  setUnauthorizedHandler,
} from './api/client'

import type { LoginResponse } from './types/auth'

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

  if (!session) {
    return <LoginPage onLogin={handleLogin} />
  }

  return (
    <MainLayout onLogout={handleLogout}>
      <DashboardPage />
    </MainLayout>
  )
}
