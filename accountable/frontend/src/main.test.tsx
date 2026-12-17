import { useQueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen } from '@testing-library/react'
import { Link, useLocation } from 'react-router'
import { ApiError } from './api/client'

type Retry = (count: number, error: Error) => boolean
const probe = vi.hoisted(() => ({ retry: undefined as unknown }))

// The real pages are tested elsewhere; this stands in for them to look at what main.tsx sets up.
vi.mock('./App', () => ({
  App: function Probe() {
    probe.retry = useQueryClient().getDefaultOptions().queries?.retry
    const { pathname } = useLocation()
    return (
      <>
        <p>At {pathname}</p>
        <Link to="/deals">Deals</Link>
        <Link to="/?followups=overdue#follow-ups">Follow-ups</Link>
      </>
    )
  },
}))

const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

beforeAll(async () => {
  document.body.innerHTML = '<div id="root"></div>'
  await act(async () => {
    await import('./main')
  })
})

describe('main', () => {
  it('renders the app into #root inside a router', () => {
    expect(document.getElementById('root')).toContainElement(screen.getByText('At /'))
  })

  it('starts each page at the top, but not when following a link to a panel', async () => {
    scrollTo.mockClear()
    await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Deals' })))
    expect(screen.getByText('At /deals')).toBeInTheDocument()
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    scrollTo.mockClear()
    await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Follow-ups' })))
    expect(screen.getByText('At /')).toBeInTheDocument()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("retries a failed query once, but not when the server is down or the record doesn't exist", () => {
    const retry = probe.retry as Retry
    expect(retry(0, new Error('flaky'))).toBe(true)
    expect(retry(1, new Error('flaky'))).toBe(false)
    expect(retry(0, new ApiError(500, 'oops'))).toBe(true)
    expect(retry(0, new ApiError(0, 'down'))).toBe(false)
    expect(retry(0, new ApiError(404, 'gone'))).toBe(false)
  })
})
