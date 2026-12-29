export function createLoop(draw: (seconds: number) => void, report: (fps: number) => void,
  canMeasure: () => boolean) {
  let request: number | undefined
  let previous: number | undefined
  let elapsed = 0
  let frames = 0
  let measuring = false

  function frame(now: number) {
    const delta = previous === undefined ? 0 : (now - previous) / 1000
    previous = now
    // The interval starts after the previous draw. A resize or restart can
    // also end preparation between frames. Exclude both boundaries.
    if (measuring && canMeasure()) {
      elapsed += delta
      if (delta > 0) frames++
      if (elapsed >= 1) {
        report(Math.round(frames / elapsed))
        frames = elapsed = 0
      }
    } else {
      frames = elapsed = 0
    }
    // Adapting resolution can clear the drawing buffer. Render after it.
    draw(delta)
    measuring = canMeasure()
    request = requestAnimationFrame(frame)
  }

  return {
    start() {
      if (request === undefined) request = requestAnimationFrame(frame)
    },
    stop() {
      if (request !== undefined) cancelAnimationFrame(request)
      request = previous = undefined
      measuring = false
      frames = elapsed = 0
    },
  }
}
