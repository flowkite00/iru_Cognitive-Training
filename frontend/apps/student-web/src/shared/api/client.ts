const DEFAULT_API_BASE_URL = 'http://localhost:8080/api/v1'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL)
  .trim()
  .replace(/\/+$/, '')

type ApiSuccessResponse<T> = {
  data: T
  meta?: {
    requestId?: string
  }
  success: true
}

type ApiErrorResponse = {
  error?: {
    code?: string
    message?: string
  }
  success: false
}

type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
}

export async function apiRequest<TResponse>(path: string, options: RequestOptions = {}) {
  const requestBody = options.body === undefined ? undefined : JSON.stringify(options.body)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    body: requestBody,
  })
  const responseText = await response.text().catch(() => '')
  const payload = parseApiResponse<TResponse>(responseText)

  if (!response.ok || payload?.success === false) {
    const errorMessage =
      payload?.success === false ? payload.error?.message || payload.error?.code : null
    const fallbackMessage = `API request failed: ${response.status} ${response.statusText}`.trim()
    const error = new Error(errorMessage || fallbackMessage)

    if (import.meta.env.DEV) {
      console.error('[student-web] API request failed', {
        body: options.body,
        method: options.method ?? 'GET',
        path,
        responseBody: responseText,
        status: response.status,
        url: `${API_BASE_URL}${path}`,
      })
    }

    throw error
  }

  if (response.status === 204) {
    return undefined as TResponse
  }

  if (payload?.success === true) {
    return payload.data
  }

  return JSON.parse(responseText) as TResponse
}

function parseApiResponse<TResponse>(responseText: string): ApiResponse<TResponse> | null {
  if (!responseText) {
    return null
  }

  try {
    const parsed = JSON.parse(responseText) as Partial<ApiResponse<TResponse>>

    if (parsed.success === true || parsed.success === false) {
      return parsed as ApiResponse<TResponse>
    }
  } catch {
    return null
  }

  return null
}
