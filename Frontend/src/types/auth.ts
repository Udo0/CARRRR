export interface LoginResponse {
  token: string
  tokenType: string
  expiresAt: string
  role: string
}

export interface OwnerProfile {
  username: string
  role: string
  authenticated: boolean
}