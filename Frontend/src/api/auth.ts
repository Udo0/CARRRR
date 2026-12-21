import { api } from './client'
import type {
  LoginResponse,
  OwnerProfile,
} from '../types/auth'

export async function login(password: string) {
  const response = await api.post<LoginResponse>(
    '/auth/login',
    { password },
  )

  return response.data
}

export async function getOwnerProfile() {
  const response = await api.get<OwnerProfile>(
    '/auth/me',
  )

  return response.data
}