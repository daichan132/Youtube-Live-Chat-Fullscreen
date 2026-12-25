import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useShadowClickAway } from './useShadowClickAway'

const Menu = ({ revision = 'current' }: { revision?: string }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [dismissedBy, setDismissedBy] = useState<string | null>(null)
  useShadowClickAway(ref, () => setDismissedBy(revision))
  return dismissedBy ? (
    <p role='status'>Closed by {dismissedBy}</p>
  ) : (
    <div role='dialog' aria-label='Actions' ref={ref}>
      <button type='button'>Inside action</button>
    </div>
  )
}

describe('useShadowClickAway', () => {
  it('observes outside input only while its owner is enabled, including reopening and unmount', async () => {
    const user = userEvent.setup()
    const onAway = vi.fn()
    const Target = ({ enabled }: { enabled: boolean }) => {
      const ref = useRef<HTMLDivElement>(null)
      useShadowClickAway(ref, onAway, enabled)
      return <div ref={ref}>Menu owner</div>
    }
    const view = render(<Target enabled={false} />)
    await user.click(document.body)
    expect(onAway).not.toHaveBeenCalled()

    view.rerender(<Target enabled />)
    await user.click(view.getByText('Menu owner'))
    expect(onAway).not.toHaveBeenCalled()
    await user.click(document.body)
    expect(onAway).toHaveBeenCalledTimes(1)

    view.rerender(<Target enabled={false} />)
    await user.click(document.body)
    expect(onAway).toHaveBeenCalledTimes(1)
    view.rerender(<Target enabled />)
    await user.click(document.body)
    expect(onAway).toHaveBeenCalledTimes(2)
    view.unmount()
    await user.click(document.body)
    expect(onAway).toHaveBeenCalledTimes(2)
  })

  it('keeps a menu open for clicks inside its shadow root and closes it for an outside click', async () => {
    const user = userEvent.setup()
    const host = document.createElement('div')
    const outside = document.createElement('button')
    outside.textContent = 'Outside action'
    document.body.append(host, outside)
    const shadow = host.attachShadow({ mode: 'open' })
    const view = render(<Menu />, { container: shadow })

    try {
      // Native composed events are retargeted to the host at document level.
      // A fabricated composedPath would not catch a switch to event.target.
      await user.click(view.getByRole('button', { name: 'Inside action' }))
      expect(view.getByRole('dialog', { name: 'Actions' })).toBeVisible()
      expect(view.queryByRole('status')).toBeNull()

      await user.click(outside)
      expect(view.queryByRole('dialog')).toBeNull()
      expect(view.getByRole('status')).toHaveTextContent('Closed by current')
    } finally {
      view.unmount()
      host.remove()
      outside.remove()
    }
  })

  it('uses the current dismissal behavior after the owner rerenders', async () => {
    const user = userEvent.setup()
    const view = render(<Menu revision='previous' />)
    view.rerender(<Menu revision='latest' />)

    await user.click(document.body)

    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.getByRole('status')).toHaveTextContent('Closed by latest')
  })
})
