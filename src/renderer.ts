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

export function createRenderer(canvas: HTMLCanvasElement, camera: PerspectiveCamera, onResize: () => void) {
  const context = canvas.getContext('webgl2', { antialias: true, stencil: true, alpha: false })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, stencil: true })
  let quality = 1
  let density = 0
  function resize() {
    const width = Math.max(canvas.clientWidth, 1)
    const height = Math.max(canvas.clientHeight, 1)
    density = window.devicePixelRatio
    renderer.setDrawingBufferSize(width, height, resolution(width, height, density, quality))
    camera.aspect = width / height
    camera.fov = fieldOfView(camera.aspect)
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(() => {
    resize()
    onResize()
  })
  observer.observe(canvas)
  resize()
  return {
    renderer, resize,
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
