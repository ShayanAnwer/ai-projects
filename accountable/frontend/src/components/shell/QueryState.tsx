import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ApiError, SERVER_DOWN } from '../../api/client'

/** Shows "Loading…" or a plain error with Retry in place of a screen's data. */
export function QueryState<T>({
  query,
  children,
  label = 'Loading…',
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
  label?: string
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.isError) return <ErrorMessage error={query.error} onRetry={() => query.refetch()} />
  return (
    <p className="loading" role="status">
      {label}
    </p>
  )
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.unreachable) return SERVER_DOWN
    if (error.status === 404) return "This record doesn't exist. It may have been deleted."
    return error.message
  }
  return 'Something went wrong. Try again.'
}

export function ErrorMessage({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <span>{errorText(error)}</span>
      {onRetry ? (
        <button type="button" className="btn small" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  )
}
