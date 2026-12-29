import { useEffect, useRef, type PointerEvent } from 'react'

const HOLD_MS = 600
const MAX_MOVE_PX = 10 // a finger is never perfectly still

/**
 * Handlers that report a spot held with one finger or the main mouse button, measured from the
 * element's top left corner. These are browser events because the map hides movement from its
 * own events while it is being dragged.
 */
export function useLongPress(onLongPress: (x: number, y: number) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef({ x: 0, y: 0 })

  const cancel = () => clearTimeout(timer.current)
  useEffect(() => cancel, [])

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      cancel()
      // A second finger means zooming or turning, and so does holding Ctrl.
      if (!event.isPrimary || event.button !== 0 || event.ctrlKey) return
      const { clientX, clientY } = event
      const { left, top } = event.currentTarget.getBoundingClientRect()
      start.current = { x: clientX, y: clientY }
      timer.current = setTimeout(() => onLongPress(clientX - left, clientY - top), HOLD_MS)
    },
    onPointerMove({ clientX, clientY }: PointerEvent<HTMLElement>) {
      if (Math.hypot(clientX - start.current.x, clientY - start.current.y) > MAX_MOVE_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
  }
}
