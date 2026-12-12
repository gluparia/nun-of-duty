// Lazily bind controls when gameplay needs them. The cube needs no listeners.
export function bindInput(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const keys = new Set<string>()
  const pointers = new Map<number, PointerEvent>()
  const clear = () => { keys.clear(); pointers.clear() }
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('keydown', e => keys.add(e.code), { signal })
  window.addEventListener('keyup', e => keys.delete(e.code), { signal })
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }, { signal })
  canvas.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e)
  }, { signal })
  canvas.addEventListener('lostpointercapture', e => pointers.delete(e.pointerId), { signal })
  signal.addEventListener('abort', clear, { once: true })
  return { keys, pointers, gamepads: () => navigator.getGamepads?.() ?? [] }
}
