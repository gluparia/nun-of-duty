import { WebGLRenderer, type PerspectiveCamera } from 'three'
import { config } from './config.ts'

export function resolution(width: number, height: number, dpr: number, quality: number) {
  const limit = Math.min(dpr, config.maxDpr, Math.sqrt(config.pixelBudget / (width * height)))
  // Preserve facial details on standard-density screens at low frame rates.
  return Math.min(limit, Math.max(0.875, limit * quality))
}

export function fieldOfView(aspect: number) {
  // Keep the original framing on tablets, limiting horizontal stretch
  // on wide phones while leaving room above the moon and below the path.
  const vertical = 2 * Math.atan(Math.tan(52 * Math.PI / 180) / aspect)
  return Math.max(56, Math.min(71, vertical * 180 / Math.PI))
}

// Three.js resets the canvas even when both pixel dimensions are unchanged.
// A change to the logical viewport still needs to reach Three and the camera.
export function createViewport(camera: PerspectiveCamera, setSize: WebGLRenderer['setDrawingBufferSize']) {
  let width = 0
  let height = 0
  let ratio = 0
  return (w: number, h: number, scale: number, force = false) => {
    if (!force && w === width && h === height &&
        Math.floor(w * scale) === Math.floor(w * ratio) &&
        Math.floor(h * scale) === Math.floor(h * ratio)) return
    setSize(w, h, scale)
    width = w
    height = h
    ratio = scale
    camera.aspect = w / h
    camera.fov = fieldOfView(camera.aspect)
    camera.updateProjectionMatrix()
  }
}

export function createRenderer(canvas: HTMLCanvasElement, camera: PerspectiveCamera, onResize: () => void) {
  const context = canvas.getContext('webgl2', { antialias: true, stencil: true, alpha: false })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, stencil: true })
  const viewport = createViewport(camera, renderer.setDrawingBufferSize.bind(renderer))
  let quality = 1
  let density = 0
  function resize(force = false) {
    const width = Math.max(canvas.clientWidth, 1)
    const height = Math.max(canvas.clientHeight, 1)
    density = window.devicePixelRatio
    viewport(width, height, resolution(width, height, density, quality), force)
  }
  const observer = new ResizeObserver(() => {
    resize()
    onResize()
  })
  observer.observe(canvas)
  resize()
  return {
    renderer,
    restore: () => resize(true),
    adapt(fps: number) {
      const previous = quality
      if (fps < config.targetFps * 0.75) quality = Math.max(0.5, quality - 0.125)
      if (fps >= config.targetFps - 2) quality = Math.min(1, quality + 0.125)
      if (quality !== previous || density !== window.devicePixelRatio) resize()
    },
    dispose() {
      observer.disconnect()
      renderer.dispose()
    },
  }
}
