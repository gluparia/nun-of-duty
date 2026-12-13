import type { createLoop } from './loop.ts'

export function manageLifecycle(canvas: HTMLCanvasElement, loop: ReturnType<typeof createLoop>,
  resize: () => void, release: () => void, onContextChange: (lost: boolean) => void,
  portrait: () => boolean) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let lost = false
  function sync() {
    if (lost || document.hidden || portrait()) loop.stop()
    else loop.start()
  }
  function dispose() {
    loop.stop()
    controller.abort()
    release()
  }
  document.addEventListener('visibilitychange', sync, options)
  window.addEventListener('resize', sync, options)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    lost = true
    sync()
    onContextChange(lost)
  }, options)
  // Three registers its internal restoration listener before this one.
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    resize()
    onContextChange(lost)
    sync()
  }, options)
  window.addEventListener('pagehide', event => {
    if (event.persisted) loop.stop()
    else dispose()
  }, options)
  window.addEventListener('pageshow', sync, options)
  sync()
  return dispose
}
