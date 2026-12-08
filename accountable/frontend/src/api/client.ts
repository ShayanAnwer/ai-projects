/** A small typed fetch client for the Accountable API. */

export interface FieldProblem {
  field: string
  message: string
}

export const SERVER_DOWN = "Can't reach the Accountable server. Check that it's running, then try again."

export class ApiError extends Error {
  status: number
  problems: FieldProblem[]

  constructor(status: number, message: string, problems: FieldProblem[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problems = problems
  }

  /** The request never got an answer: the backend isn't running or can't be reached. */
  get unreachable(): boolean {
    return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, SERVER_DOWN)
  }
  if (response.status === 204) return undefined as T
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (!response.ok) {
    if (response.status >= 502 && response.status <= 504) throw new ApiError(response.status, SERVER_DOWN)
    const detail = (data as { detail?: unknown } | null)?.detail
    if (Array.isArray(detail)) {
      const problems = detail as FieldProblem[]
      throw new ApiError(response.status, problems.map((p) => p.message).join(' '), problems)
    }
    throw new ApiError(response.status, typeof detail === 'string' ? detail : 'Something went wrong. Try again.')
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
