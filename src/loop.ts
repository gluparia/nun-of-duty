export function createLoop(draw: (seconds: number) => void, report: (fps: number) => void) {
  let request: number | undefined
  let previous: number | undefined
  let elapsed = 0
  let frames = 0

  function frame(now: number) {
    const delta = previous === undefined ? 0 : (now - previous) / 1000
    previous = now
    elapsed += delta
    if (delta > 0) frames++
    if (elapsed >= 1) {
      report(Math.round(frames / elapsed))
      frames = elapsed = 0
    }
    // Adapting resolution can clear the drawing buffer. Render after it.
    draw(delta)
    request = requestAnimationFrame(frame)
  }

  return {
    start() {
      if (request === undefined) request = requestAnimationFrame(frame)
    },
    stop() {
      if (request !== undefined) cancelAnimationFrame(request)
      request = previous = undefined
      frames = elapsed = 0
    },
  }
}
