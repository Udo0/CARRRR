
import { useEffect, useState } from 'react'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import MainLayout from './layouts/MainLayout'

import { api, setAccessToken } from './api/client'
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

    const remaining =
      new Date(session.expiresAt).getTime() - Date.now()

    const timer = window.setTimeout(() => {
      setAccessToken(null)
      setSession(null)
    }, Math.max(0, remaining))

    const interceptor = api.interceptors.response.use(
      response => response,
      error => {
        if (error.response?.status === 401) {
          setAccessToken(null)
          setSession(null)
        }

        return Promise.reject(error)
      }
    )

    return () => {
      window.clearTimeout(timer)
      api.interceptors.response.eject(interceptor)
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
