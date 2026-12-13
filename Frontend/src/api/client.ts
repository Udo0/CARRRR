import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function setAccessToken(token: string | null) {
  if (token) {
    api.defaults.headers.common.Authorization =
      `Bearer ${token}`
  } else {
    delete api.defaults.headers.common.Authorization
  }
}
