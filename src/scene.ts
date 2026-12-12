import { AmbientLight, Color, DirectionalLight, Float32BufferAttribute, Mesh,
  MeshStandardMaterial, PerspectiveCamera, Scene } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { config } from './config.ts'

export function createScene() {
  const scene = new Scene()
  scene.background = new Color(0x101115)
  const camera = new PerspectiveCamera(40, 1, 0.1, 50)
  const geometry = new RoundedBoxGeometry(2, 2, 2, 4, 0.055)
  const positions = geometry.getAttribute('position')
  const colors = []
  for (let i = 0; i < positions.count; i++) {
    const t = (positions.getY(i) + 1) / 2
    const c = new Color(0x4332ed).lerp(new Color(0x41dfff), t)
    colors.push(c.r, c.g, c.b)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.29 })
  const cube = new Mesh(geometry, material)
  cube.rotation.set(0.44, -0.58, 0)
  const key = new DirectionalLight(0xffffff, 3.1)
  key.position.set(-4, 7, 3)
  const rim = new DirectionalLight(0x98caff, 2.5)
  rim.position.set(3, 2, -4)
  scene.add(cube, new AmbientLight(0xffffff, 0.82), key, rim)
  return {
    scene, camera, cube,
    update(seconds: number) {
      cube.rotation.y += config.radiansPerSecond * seconds
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
