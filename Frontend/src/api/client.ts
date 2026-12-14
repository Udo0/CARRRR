type QueryValue = string | number | boolean | null | undefined

interface RequestOptions {
  params?: Record<string, QueryValue>
  signal?: AbortSignal
}

interface ApiResponse<T> {
  data: T
  status: number
}

export class ApiError extends Error {
  readonly status: number
  readonly data: unknown

  readonly response: {
    status: number
    data: unknown
  }

  constructor(
    status: number,
    data: unknown,
    message: string
  ) {
    super(message)

    this.name = 'ApiError'
    this.status = status
    this.data = data

    this.response = {
      status,
      data,
    }
  }
}

let accessToken: string | null = null
let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(
  handler: (() => void) | null
) {
  unauthorizedHandler = handler
}

const BASE_URL = '/api'
const TIMEOUT = 15000

export function setAccessToken(token: string | null) {
  accessToken = token
}

function buildUrl(
  path: string,
  params?: Record<string, QueryValue>
) {
  const url = new URL(
    `${BASE_URL}${path}`,
    window.location.origin
  )

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value))
      }
    }
  }

  return `${url.pathname}${url.search}`
}

function getErrorMessage(
  data: unknown,
  status: number
): string {
  if (typeof data === 'string' && data.trim()) {
    return data
  }

  if (data && typeof data === 'object') {
    const error = data as Record<string, unknown>

    for (const key of ['message', 'detail', 'title']) {
      if (typeof error[key] === 'string') {
        return error[key]
      }
    }
  }

  return `Request failed with status ${status}`
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> {
  const controller = new AbortController()

  let timedOut = false

  const timeout = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, TIMEOUT)

  const abortRequest = () => controller.abort()

  if (options.signal?.aborted) {
    controller.abort()
  }

  options.signal?.addEventListener(
    'abort',
    abortRequest,
    { once: true }
  )

  const headers = new Headers({
    Accept: 'application/json',
  })

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const requestToken = accessToken

  if (requestToken) {
    headers.set(
      'Authorization',
      `Bearer ${requestToken}`
    )
  }

  try {
    const response = await fetch(
      buildUrl(path, options.params),
      {
        method,
        headers,
        signal: controller.signal,
        cache: 'no-store',
        body:
          body === undefined
            ? undefined
            : JSON.stringify(body),
      }
    )

    const raw = await response.text()

    let data: unknown = undefined

    if (raw) {
      try {
        data = JSON.parse(raw)
      } catch {
        data = raw
      }
    }

    if (
      response.status === 401 &&
      path !== '/auth/login' &&
      requestToken &&
      requestToken === accessToken
    ) {
      unauthorizedHandler?.()
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        data,
        getErrorMessage(data, response.status)
      )
    }

    return {
      data: data as T,
      status: response.status,
    }
  } catch (error) {
    if (timedOut) {
      throw new Error(
        'Request timed out. Please try again.'
      )
    }

    throw error
  } finally {
    window.clearTimeout(timeout)

    options.signal?.removeEventListener(
      'abort',
      abortRequest
    )
  }
}

export const api = {
  get<T>(
    path: string,
    options?: RequestOptions
  ) {
    return request<T>(
      'GET', path, undefined, options
    )
  },

  post<T = void>(
    path: string,
    body?: unknown,
    options?: RequestOptions
  ) {
    return request<T>(
      'POST', path, body, options
    )
  },

  put<T = void>(
    path: string,
    body?: unknown,
    options?: RequestOptions
  ) {
    return request<T>(
      'PUT', path, body, options
    )
  },

  patch<T = void>(
    path: string,
    body?: unknown,
    options?: RequestOptions
  ) {
    return request<T>(
      'PATCH', path, body, options
    )
  },

  delete<T = void>(
    path: string,
    options?: RequestOptions
  ) {
    return request<T>(
      'DELETE', path, undefined, options
    )
  },
}

