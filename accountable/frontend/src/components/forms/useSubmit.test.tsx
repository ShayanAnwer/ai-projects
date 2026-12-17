import { act, renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ApiError } from '../../api/client'
import { useSubmit } from './useSubmit'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

interface Values {
  name: string
  email: string
}

function setup() {
  return renderHook(() => {
    const form = useForm<Values>({ defaultValues: { name: '', email: '' } })
    const setFocus = vi.spyOn(form, 'setFocus')
    return { form, setFocus, submit: useSubmit(form, ['name', 'email'], { mail: 'email' }) }
  })
}

describe('useSubmit', () => {
  it('saves, toasts and closes', async () => {
    const { result } = setup()
    const done = vi.fn()
    await act(() => result.current.submit.run(async () => {}, 'Saved.', done))
    expect(toast.success).toHaveBeenCalledWith('Saved.')
    expect(done).toHaveBeenCalled()
    expect(result.current.submit.formErrors).toEqual([])
  })

  it('maps an aliased server field and focuses it', async () => {
    const { result } = setup()
    const done = vi.fn()
    const error = new ApiError(422, 'Bad email.', [{ field: 'mail', message: 'Bad email.' }])
    await act(() => result.current.submit.run(() => Promise.reject(error), 'Saved.', done))
    expect(result.current.form.getFieldState('email').error?.message).toBe('Bad email.')
    expect(result.current.setFocus).toHaveBeenCalledWith('email')
    expect(done).not.toHaveBeenCalled()
  })

  it('shows an unexpected failure at the top, focusing nothing', async () => {
    const { result } = setup()
    await act(() =>
      result.current.submit.run(
        () => Promise.reject(new Error('boom')),
        'Saved.',
        () => {},
      ),
    )
    expect(result.current.submit.formErrors).toEqual(['Something went wrong. Try again.'])
    expect(result.current.setFocus).not.toHaveBeenCalled()
  })

  it('focuses the first invalid field on screen, or nothing if none is known', () => {
    const { result } = setup()
    act(() => result.current.submit.onInvalid({ email: { type: 'x' }, name: { type: 'x' } }))
    expect(result.current.setFocus).toHaveBeenLastCalledWith('name')
    result.current.setFocus.mockClear()
    act(() => result.current.submit.onInvalid({}))
    expect(result.current.setFocus).not.toHaveBeenCalled()
  })
})
