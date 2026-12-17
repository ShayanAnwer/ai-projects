import { ApiError, SERVER_DOWN, api } from './client'

function respond(status: number, body?: unknown, raw?: string) {
  const text = raw ?? (body === undefined ? null : JSON.stringify(body))
  const spy = vi.fn(async () => new Response(text, { status }))
  globalThis.fetch = spy as unknown as typeof fetch
  return spy
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('expected the request to fail')
}

describe('api client', () => {
  it('GETs under /api with no body and returns the JSON', async () => {
    const spy = respond(200, { id: 1 })
    await expect(api.get('/deals/1')).resolves.toEqual({ id: 1 })
    expect(spy).toHaveBeenCalledWith('/api/deals/1', { method: 'GET', headers: undefined, body: undefined })
  })

  it('sends JSON bodies for POST, PUT and PATCH', async () => {
    const spy = respond(200, {})
    await api.post('/deals', { name: 'X' })
    await api.post('/deals/1/move')
    await api.put('/deals/1', { name: 'Y' })
    await api.patch('/activities/1/done', { done: true })
    const sent = spy.mock.calls.map((c) => {
      const init = (c as unknown as [string, RequestInit])[1]
      return [init.method, init.body, (init.headers as Record<string, string>)['Content-Type']]
    })
    expect(sent).toEqual([
      ['POST', '{"name":"X"}', 'application/json'],
      ['POST', '{}', 'application/json'],
      ['PUT', '{"name":"Y"}', 'application/json'],
      ['PATCH', '{"done":true}', 'application/json'],
    ])
  })

  it('returns nothing for 204 No Content', async () => {
    respond(204)
    await expect(api.delete('/deals/1')).resolves.toBeUndefined()
  })

  it('returns null when a success has no JSON body', async () => {
    respond(200, undefined, 'not json')
    await expect(api.get('/health')).resolves.toBeNull()
  })

  it('turns a 422 into field problems', async () => {
    respond(422, {
      detail: [
        { field: 'name', message: 'Enter a name.' },
        { field: 'value_cents', message: 'Enter a value.' },
      ],
    })
    const error = await caught(api.post('/deals', {}))
    expect(error.status).toBe(422)
    expect(error.message).toBe('Enter a name. Enter a value.')
    expect(error.problems).toHaveLength(2)
    expect(error.unreachable).toBe(false)
  })

  it('uses a string detail as the message', async () => {
    respond(404, { detail: 'Deal not found.' })
    const error = await caught(api.get('/deals/9'))
    expect(error).toMatchObject({ status: 404, message: 'Deal not found.', problems: [] })
    expect(error.name).toBe('ApiError')
  })

  it('falls back to a plain message when there is no detail', async () => {
    respond(500, undefined, '<html>oops</html>')
    const error = await caught(api.get('/deals'))
    expect(error).toMatchObject({ status: 500, message: 'Something went wrong. Try again.' })
    expect(error.unreachable).toBe(false)
  })

  it.each([502, 503, 504])('says the server is down on %i', async (status) => {
    respond(status, { detail: 'Bad gateway' })
    const error = await caught(api.get('/deals'))
    expect(error).toMatchObject({ status, message: SERVER_DOWN })
    expect(error.unreachable).toBe(true)
  })

  it('says the server is down when fetch itself fails', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    const error = await caught(api.get('/deals'))
    expect(error).toMatchObject({ status: 0, message: SERVER_DOWN })
    expect(error.unreachable).toBe(true)
  })
})
