import { createScene } from './scene.ts'
import { createRenderer } from './renderer.ts'
import { createLoop } from './loop.ts'
import { manageLifecycle } from './lifecycle.ts'

const canvas = document.querySelector('canvas')!
const fps = document.querySelector<HTMLElement>('#fps')!
const error = document.querySelector<HTMLElement>('#error')!

function message(text: string) {
  error.textContent = text
  error.hidden = !text
  fps.hidden = !!text
}

function start() {
  const world = createScene()
  const view = createRenderer(canvas, world.camera)
  if (!view) {
    world.dispose()
    message('WebGL 2 is unavailable. Enable hardware acceleration or use a compatible browser and device.')
    return
  }
  const loop = createLoop(seconds => {
    world.update(seconds)
    view.renderer.render(world.scene, world.camera)
  }, value => {
    fps.textContent = value + ' FPS'
    view.adapt(value)
  })
  const dispose = manageLifecycle(canvas, loop, view.resize, () => {
    world.dispose()
    view.dispose()
  }, message)
  import.meta.hot?.dispose(dispose)
}
start()
