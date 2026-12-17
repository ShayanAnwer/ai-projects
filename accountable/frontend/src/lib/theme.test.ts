import { act, renderHook } from '@testing-library/react'
import { THEME_KEY, applyTheme, readTheme, saveTheme, useTheme } from './theme'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.restoreAllMocks()
})

describe('readTheme', () => {
  it('is light when nothing is saved', () => {
    expect(readTheme()).toBe('light')
  })

  it('reads a saved dark mode', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    expect(readTheme()).toBe('dark')
  })

  it('is light when the saved value is not a mode', () => {
    localStorage.setItem(THEME_KEY, 'purple')
    expect(readTheme()).toBe('light')
  })

  it('is light, quietly, when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const error = vi.spyOn(console, 'error')
    expect(readTheme()).toBe('light')
    expect(error).not.toHaveBeenCalled()
  })
})

describe('saveTheme', () => {
  it('saves the mode', () => {
    saveTheme('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
  })

  it('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => saveTheme('dark')).not.toThrow()
  })
})

it('applyTheme sets the mode on the page', () => {
  applyTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
})

it('useTheme starts from the saved mode, and applies and saves a change', () => {
  localStorage.setItem(THEME_KEY, 'dark')
  const { result } = renderHook(() => useTheme())
  expect(result.current[0]).toBe('dark')
  act(() => result.current[1]('light'))
  expect(result.current[0]).toBe('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem(THEME_KEY)).toBe('light')
})
