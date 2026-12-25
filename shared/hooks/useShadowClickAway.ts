import { type RefObject, useEffect } from 'react'

export function useShadowClickAway(ref: RefObject<HTMLElement | null>, onClickAway: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const handleClickOutside = (event: MouseEvent) => {
      const path = event.composedPath?.() || []
      if (ref.current && !path.includes(ref.current)) {
        onClickAway()
      }
    }
    document.addEventListener('mousedown', handleClickOutside, { passive: true })
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [ref, onClickAway, enabled])
}
