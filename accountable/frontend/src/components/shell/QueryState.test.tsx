import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError, SERVER_DOWN } from '../../api/client'
import { ErrorMessage, QueryState, errorText } from './QueryState'

function Harness({ load, label }: { load: () => Promise<string>; label?: string }) {
  const query = useQuery({ queryKey: ['thing'], queryFn: load, retry: false })
  return (
    <QueryState query={query} label={label}>
      {(data) => <p>Got {data}</p>}
    </QueryState>
  )
}

function renderHarness(load: () => Promise<string>, label?: string) {
  const client = new QueryClient()
  return render(
    <QueryClientProvider client={client}>
      <Harness load={load} label={label} />
    </QueryClientProvider>,
  )
}

describe('QueryState', () => {
  it('shows Loading… until the data arrives, then the data', async () => {
    let resolve: (value: string) => void = () => {}
    renderHarness(() => new Promise<string>((r) => (resolve = r)))
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    resolve('the deals')
    expect(await screen.findByText('Got the deals')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('uses a given loading label', () => {
    renderHarness(() => new Promise<string>(() => {}), 'Loading the pipeline…')
    expect(screen.getByRole('status')).toHaveTextContent('Loading the pipeline…')
  })

  it('shows the error with Retry, which loads again', async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new ApiError(0, SERVER_DOWN))
    load.mockResolvedValueOnce('it now')
    renderHarness(load)
    expect(await screen.findByRole('alert')).toHaveTextContent(SERVER_DOWN)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Got it now')).toBeInTheDocument()
    expect(load).toHaveBeenCalledTimes(2)
  })
})

describe('errorText', () => {
  it('names the problem plainly', () => {
    expect(errorText(new ApiError(503, 'x'))).toBe(SERVER_DOWN)
    expect(errorText(new ApiError(404, 'Not Found'))).toBe("This record doesn't exist. It may have been deleted.")
    expect(errorText(new ApiError(409, 'That name is taken.'))).toBe('That name is taken.')
    expect(errorText(new Error('boom'))).toBe('Something went wrong. Try again.')
  })
})

describe('ErrorMessage', () => {
  it('has no Retry button without onRetry', () => {
    render(<ErrorMessage error={new ApiError(404, 'gone')} />)
    expect(screen.getByRole('alert')).toHaveTextContent("This record doesn't exist.")
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
