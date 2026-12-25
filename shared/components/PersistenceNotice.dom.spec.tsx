import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppProvider } from '@/shared/runtime/AppProvider'
import { type AppRuntime, createAppRuntime } from '@/shared/runtime/createAppRuntime'
import { createSettingsRepository, type SettingsRepository } from '@/shared/settings/repository'
import { APPEARANCE_STORAGE_KEY, LOCALE_STORAGE_KEY, THEME_STORAGE_KEY } from '@/shared/settings/storageKeys'
import { EMPTY_MESSAGES } from '@/shared/state/atoms'
import { commitStylePatchAtom } from '@/shared/state/commands'
import { PersistenceNotice } from './PersistenceNotice'

const message = 'تعذّر حفظ الإعدادات.'
const retry = 'إعادة المحاولة'
let runtime: AppRuntime | undefined
let repository: SettingsRepository | undefined

beforeEach(async () => {
  await chrome.storage.local.clear()
})

afterEach(async () => {
  await repository?.flush().catch(() => {})
  runtime?.dispose()
  runtime = undefined
  repository = undefined
  vi.restoreAllMocks()
})

it.each([false, true])('keeps a failed save visible until Retry saves the chosen settings (compact=%s)', async compact => {
  await chrome.storage.local.set({
    [LOCALE_STORAGE_KEY]: { schemaVersion: 1, writerId: 'previous-context', value: 'ar' },
    [THEME_STORAGE_KEY]: { schemaVersion: 1, writerId: 'previous-context', value: 'dark' },
  })
  repository = createSettingsRepository('notice-editor', null, { waitBeforeRetry: async () => {} })
  runtime = await createAppRuntime(repository, {
    loadMessages: async () => ({ ...EMPTY_MESSAGES, 'content.saveError.message': message, 'content.saveError.retry': retry }),
  })
  const store = runtime.store
  let offline = true
  let retryGate = Promise.resolve()
  const originalSet = chrome.storage.local.set.bind(chrome.storage.local)
  vi.spyOn(chrome.storage.local, 'set').mockImplementation(async values => {
    if (offline) throw new Error('storage unavailable')
    await retryGate
    await originalSet(values)
  })
  render(
    <AppProvider runtime={runtime}>
      <div data-ylc-theme='light' dir='ltr'>
        <PersistenceNotice compact={compact} />
      </div>
    </AppProvider>,
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  act(() => store.set(commitStylePatchAtom, { appearance: { fontSize: 27 } }))
  const notice = await screen.findByRole('alert')
  expect(notice).toHaveTextContent(message)
  expect(notice).toHaveAttribute('data-ylc-theme', 'dark')
  expect(notice).toHaveAttribute('dir', 'rtl')
  expect(notice).toHaveAttribute('lang', 'ar')
  fireEvent.click(screen.getByRole('button', { name: retry }))
  await waitFor(() => expect(screen.getByRole('button', { name: retry })).toBeEnabled())
  expect(screen.getByRole('alert')).toHaveTextContent(message)

  offline = false
  let release!: () => void
  retryGate = new Promise<void>(resolve => {
    release = resolve
  })
  fireEvent.click(screen.getByRole('button', { name: retry }))
  try {
    expect(screen.getByRole('button', { name: retry })).toBeDisabled()
    expect(screen.getByRole('button', { name: retry })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  } finally {
    await act(async () => release())
  }
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  await repository.flush()
  expect((await chrome.storage.local.get(APPEARANCE_STORAGE_KEY))[APPEARANCE_STORAGE_KEY]).toMatchObject({
    value: { profile: { appearance: { fontSize: 27 } } },
  })
})
