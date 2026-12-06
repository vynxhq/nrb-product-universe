import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { withBase } from '../../lib/base'

export type Finish = 'steel' | 'brass'

const FINISH: Record<Finish, { color: string; roughness: number; metalness: number }> = {
  // brushed stainless
  steel: { color: '#c9ced3', roughness: 0.34, metalness: 1 },
  // turned brass
  brass: { color: '#d3a648', roughness: 0.3, metalness: 1 },
}

/** Millimetres on screen per CSS pixel when the part is shown at life size: 96 px to the inch. */
export const PX_PER_MM = 96 / 25.4

interface ModelProps {
  url: string
  finish: Finish
  xray: boolean
  api: React.MutableRefObject<{ rotate: (dx: number, dy: number) => void } | null>
}

function Model({ url, finish, xray, api }: ModelProps) {
  const gltf = useGLTF(url, false)
  const group = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  const m = FINISH[finish]

  // The models are metres, centred, axis along X. Work in millimetres and put the longest axis across the screen.
  const { sideways } = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene)
    const s = new Vector3()
    box.getSize(s)
    return { sideways: s.z > s.x * 1.05 }
  }, [gltf])

  useEffect(() => {
    api.current = {
      rotate: (dx, dy) => {
        if (!group.current) return
        group.current.rotation.y += dx
        group.current.rotation.x += dy
        invalidate()
      },
    }
  }, [api, invalidate])

  const material = useMemo(() => new MeshStandardMaterial(), [])
  material.color.set(m.color)
  material.roughness = xray ? 0.15 : m.roughness
  material.metalness = m.metalness
  material.transparent = xray
  material.opacity = xray ? 0.55 : 1
  material.depthWrite = !xray
  material.side = DoubleSide
  material.needsUpdate = true

  useEffect(() => {
    // the models carry no material worth keeping: one steel or brass look for the whole range
    gltf.scene.traverse((object) => {
      if ((object as Mesh).isMesh) (object as Mesh).material = material
    })
  }, [gltf, material])

  return (
    <group ref={group} rotation={[0, sideways ? Math.PI / 2 : 0, 0]} scale={1000}>
      <primitive object={gltf.scene} />
    </group>
  )
}

/** Places the camera: far enough to frame the part, or at the exact distance that shows it at life size. */
function CameraRig({ size, lifeSize, resetKey }: { size: { x: number; y: number; z: number }; lifeSize: boolean; resetKey: number }) {
  const camera = useThree((s) => s.camera) as { fov: number; position: Vector3; updateProjectionMatrix: () => void }
  const controls = useThree((s) => s.controls) as { target: Vector3; update: () => void; minDistance: number; maxDistance: number } | null
  const height = useThree((s) => s.size.height)
  const width = useThree((s) => s.size.width)
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    const fov = (camera.fov * Math.PI) / 180
    const half = Math.max(size.x, size.y) / 2
    if (lifeSize) {
      const d = height / PX_PER_MM / (2 * Math.tan(fov / 2))
      camera.position.set(0, 0, d)
    } else {
      const radius = Math.hypot(size.x, size.y, size.z) / 2
      const fitH = radius / Math.tan(fov / 2)
      const fitW = fitH / Math.max(width / Math.max(height, 1), 0.2)
      const d = Math.max(fitH, fitW) * 1.08
      camera.position.set(d * 0.36, d * 0.42, d * 0.94)
    }
    camera.updateProjectionMatrix()
    if (controls) {
      controls.target.set(0, 0, 0)
      if (!lifeSize) {
        controls.minDistance = half * 1.4
        controls.maxDistance = half * 14
      } else {
        controls.minDistance = 0.01
        controls.maxDistance = 1e6
      }
      controls.update()
    }
    invalidate()
  }, [camera, controls, size, lifeSize, resetKey, height, width, invalidate])
  return null
}

export interface Viewer3DProps {
  url: string
  finish: Finish
  xray: boolean
  lifeSize: boolean
  resetKey: number
  onReady: () => void
  label: string
}

/**
 * The interactive model. Loaded as a separate file, only when the visitor wants it: nothing of three.js
 * is downloaded for a page that is only read. Renders on demand, so it uses no battery while still.
 */
export default function Viewer3D({ url, finish, xray, lifeSize, resetKey, onReady, label }: Viewer3DProps) {
  const src = withBase(url)
  const api = useRef<{ rotate: (dx: number, dy: number) => void } | null>(null)
  useEffect(() => () => useGLTF.clear(src), [src])

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ fov: 32, near: 1, far: 60000, position: [0, 0, 200] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0)
        onReady()
      }}
      role="img"
      aria-label={label}
      onKeyDown={(e) => {
        const step = 0.18
        if (e.key === 'ArrowLeft') api.current?.rotate(-step, 0)
        else if (e.key === 'ArrowRight') api.current?.rotate(step, 0)
        else if (e.key === 'ArrowUp') api.current?.rotate(0, -step)
        else if (e.key === 'ArrowDown') api.current?.rotate(0, step)
        else return
        e.preventDefault()
      }}
      tabIndex={0}
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[60, 120, 160]} intensity={1.6} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.2} position={[0, 90, 60]} scale={[200, 60, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} position={[-120, 20, 40]} rotation-y={Math.PI / 2} scale={[160, 120, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} position={[120, 10, 40]} rotation-y={-Math.PI / 2} scale={[160, 120, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.6} position={[0, 40, -140]} scale={140} target={[0, 0, 0]} />
      </Environment>
      <Rig url={src} finish={finish} xray={xray} lifeSize={lifeSize} resetKey={resetKey} api={api} />
      <OrbitControls makeDefault enablePan={false} enableDamping={false} rotateSpeed={0.9} zoomSpeed={0.7} />
    </Canvas>
  )
}

function Rig(props: ModelProps & { lifeSize: boolean; resetKey: number }) {
  return (
    <>
      <Model url={props.url} finish={props.finish} xray={props.xray} api={props.api} />
      <SizeProbe {...props} />
    </>
  )
}

function SizeProbe(props: ModelProps & { lifeSize: boolean; resetKey: number }) {
  const { scene } = useGLTF(props.url, false)
  const size = useMemo(() => new Box3().setFromObject(scene).getSize(new Vector3()).multiplyScalar(1000), [scene])
  return <CameraRig size={size} lifeSize={props.lifeSize} resetKey={props.resetKey} />
}
