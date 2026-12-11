import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, DoubleSide, Group, Mesh, MeshStandardMaterial, Plane, Vector3 } from 'three'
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

/** Most slabs an exploded view is cut into: body and up to two noses or thread stubs. */
const MAX_CUTS = 2

function makeMaterial(finish: Finish, xray: boolean, clips?: Plane[]): MeshStandardMaterial {
  const m = FINISH[finish]
  const mat = new MeshStandardMaterial({
    color: m.color,
    roughness: xray ? 0.15 : m.roughness,
    metalness: m.metalness,
    transparent: xray,
    opacity: xray ? 0.55 : 1,
    depthWrite: !xray,
    side: DoubleSide,
  })
  if (clips) mat.clippingPlanes = clips
  return mat
}

/**
 * Positions along the part's axis where its diameter steps: the shoulders between the hex body, the noses
 * and the thread stubs. An exploded view pulls the part apart at these. Model units.
 */
function sectionCuts(root: Group, axis: number): { min: number; cuts: number[]; length: number } {
  root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(root)
  const min = box.min.getComponent(axis)
  const length = box.max.getComponent(axis) - min
  const bins = 96
  const radius = new Float32Array(bins)
  const v = new Vector3()
  root.traverse(object => {
    if (!(object as Mesh).isMesh) return
    const positions = (object as Mesh).geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld)
      const bin = Math.min(bins - 1, Math.max(0, Math.floor(((v.getComponent(axis) - min) / length) * bins)))
      const r = Math.hypot(v.getComponent((axis + 1) % 3), v.getComponent((axis + 2) % 3))
      if (r > radius[bin]!) radius[bin] = r
    }
  })
  const widest = Math.max(...radius)
  const look = 4
  const level = (from: number, to: number) => {
    let sum = 0
    let n = 0
    for (let i = Math.max(0, from); i < Math.min(bins, to); i++) {
      if (radius[i]! > 0) {
        sum += radius[i]!
        n++
      }
    }
    return n ? sum / n : 0
  }
  const jumps: { at: number; size: number }[] = []
  for (let i = look; i <= bins - look; i++) {
    const before = level(i - look, i)
    const after = level(i, i + look)
    if (before > 0 && after > 0) jumps.push({ at: i, size: Math.abs(before - after) / widest })
  }
  // keep the largest steps, never two close together, never too near an end
  const chosen: number[] = []
  for (const j of jumps.sort((a, b) => b.size - a.size)) {
    if (j.size < 0.1) break
    if (j.at < 7 || j.at > bins - 7) continue
    if (chosen.some(c => Math.abs(c - j.at) < 8)) continue
    chosen.push(j.at)
    if (chosen.length === MAX_CUTS) break
  }
  chosen.sort((a, b) => a - b)
  return { min, cuts: chosen.map(c => min + (c / bins) * length), length }
}

interface ModelProps {
  url: string
  finish: Finish
  xray: boolean
  explode: boolean
  /** Called once this model is in place. */
  onReady?: () => void
}

/**
 * The model, drawn in one piece or pulled apart at its shoulders. The scene graph is three's, so it is
 * built and removed in an effect; React only decides which state it is in.
 */
function Model({ url, finish, xray, explode, onReady }: ModelProps) {
  const { scene } = useGLTF(url, false)
  const group = useRef<Group>(null)
  const slabs = useRef<Group[]>([])
  /** For each slab, the two planes that bound it, in the model's own units. */
  const bounds = useRef<[Plane, Plane][]>([])
  const progress = useRef(0)
  const invalidate = useThree(s => s.invalidate)
  const reduceMotion = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  // The models are metres, centred, axis along their longest side. Work in millimetres and put the longest axis across the screen.
  const { axis, sideways, box, cuts } = useMemo(() => {
    const size = new Box3().setFromObject(scene).getSize(new Vector3())
    const longest = size.x >= size.z ? 0 : 2
    const found = explode ? sectionCuts(scene, longest) : { min: 0, cuts: [], length: 0 }
    return {
      axis: longest,
      sideways: size.z > size.x * 1.05,
      box: found,
      cuts: explode ? found.cuts : [],
    }
  }, [scene, explode])

  const spread = useMemo(() => (cuts.length ? box.length * (0.22 + cuts.length * 0.02) : 0), [cuts.length, box.length])

  useEffect(() => {
    const host = group.current
    if (!host) return
    const made: MeshStandardMaterial[] = []
    const nodes: Group[] = []
    const limits: [Plane, Plane][] = []
    // one more slab than there are cuts
    for (let i = 0; i <= cuts.length; i++) {
      const clone = scene.clone(true)
      // each slab keeps only the part of the model between two cuts; the planes are placed each frame, see below
      const clips: [Plane, Plane] | undefined = cuts.length ? [new Plane(), new Plane()] : undefined
      if (clips) limits.push(clips)
      const material = makeMaterial(finish, xray, clips)
      made.push(material)
      clone.traverse(object => {
        if ((object as Mesh).isMesh) (object as Mesh).material = material
      })
      const holder = new Group()
      holder.add(clone)
      host.add(holder)
      nodes.push(holder)
    }
    slabs.current = nodes
    bounds.current = limits
    progress.current = reduceMotion || !cuts.length ? 1 : 0
    invalidate()
    onReady?.()
    return () => {
      for (const node of nodes) host.remove(node)
      for (const material of made) material.dispose()
      slabs.current = []
      bounds.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onReady tells the page the model is in place; it must not rebuild the model
  }, [scene, axis, box, cuts, finish, xray, reduceMotion, invalidate])

  useFrame((_, delta) => {
    const nodes = slabs.current
    if (nodes.length < 2) return
    if (progress.current < 1) {
      progress.current = Math.min(1, progress.current + delta * 3.2)
      invalidate()
    }
    const eased = 1 - (1 - progress.current) ** 3
    const count = nodes.length
    const edges = [box.min, ...cuts, box.min + box.length]
    const normal = new Vector3().setComponent(axis, 1)
    const back = normal.clone().negate()
    nodes.forEach((node, i) => {
      node.position.setComponent(axis, (i - (count - 1) / 2) * spread * eased)
      // three.js clips in world space, where the model is scaled, turned and moved: so each slab's planes are
      // set in the model's units and then carried along with the slab, every frame it is drawn
      const [near, far] = bounds.current[i]!
      node.updateWorldMatrix(true, false)
      near.set(normal, -edges[i]!).applyMatrix4(node.matrixWorld)
      far.set(back, edges[i + 1]!).applyMatrix4(node.matrixWorld)
    })
  })

  return <group ref={group} rotation={[0, sideways ? Math.PI / 2 : 0, 0]} scale={1000} />
}

/** Places the camera: far enough to frame the part, or at the exact distance that shows it at life size. */
function CameraRig({ size, lifeSize }: { size: { x: number; y: number; z: number }; lifeSize: boolean }) {
  const camera = useThree(s => s.camera) as {
    fov: number
    position: Vector3
    updateProjectionMatrix: () => void
  }
  const controls = useThree(s => s.controls) as {
    target: Vector3
    update: () => void
    minDistance: number
    maxDistance: number
  } | null
  const height = useThree(s => s.size.height)
  const width = useThree(s => s.size.width)
  const invalidate = useThree(s => s.invalidate)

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
      // OrbitControls is an object outside React: its limits are set in place.
      Object.assign(controls, lifeSize ? { minDistance: 0.01, maxDistance: 1e6 } : { minDistance: half * 1.4, maxDistance: half * 14 })
      controls.target.set(0, 0, 0)
      controls.update()
    }
    invalidate()
  }, [camera, controls, size, lifeSize, height, width, invalidate])
  return null
}

export interface Viewer3DProps {
  url: string
  finish: Finish
  xray: boolean
  explode: boolean
  lifeSize: boolean
  onReady: () => void
  /** Called each time a model is in place, also when one model replaces another in the same view. */
  onModelReady?: () => void
  /** Turn slowly by itself until the visitor touches the view. */
  turning?: boolean
  label: string
}

/**
 * The interactive model. Loaded as a separate file, only when the visitor wants it: nothing of three.js
 * is downloaded for a page that is only read. Renders on demand, so it uses no battery while still.
 * Arrow keys turn the part in steps of a few degrees; the pointer turns it freely.
 */
export default function Viewer3D({ url, finish, xray, explode, lifeSize, onReady, onModelReady, turning = false, label }: Viewer3DProps) {
  const src = withBase(url)
  const [turn, setTurn] = useState({ x: 0, y: 0, step: 0 })
  // the slow turn runs until the view is touched; a new model starts it again
  // remembered per model, so another model in the same view turns again
  const [stoppedOn, setStoppedOn] = useState<string | null>(null)
  const auto = turning && stoppedOn !== src
  const stop = () => setStoppedOn(src)

  useEffect(() => () => useGLTF.clear(src), [src])

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 0.18
    if (e.key === 'ArrowLeft') setTurn(t => ({ x: t.x - step, y: t.y, step: t.step + 1 }))
    else if (e.key === 'ArrowRight') setTurn(t => ({ x: t.x + step, y: t.y, step: t.step + 1 }))
    else if (e.key === 'ArrowUp') setTurn(t => ({ x: t.x, y: t.y - step, step: t.step + 1 }))
    else if (e.key === 'ArrowDown') setTurn(t => ({ x: t.x, y: t.y + step, step: t.step + 1 }))
    else return
    // the arrows turn the part here, so they must not scroll the page as well
    e.preventDefault()
  }

  return (
    // The focusable element is this wrapper: the 3D library does not pass tabIndex on to its canvas,
    // so without it the view could not be reached by keyboard and the arrow keys did nothing.
    <div className="viewer" tabIndex={0} role="img" aria-label={label} onKeyDown={onKeyDown} onPointerDown={stop} onWheel={stop}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.75]}
        camera={{ fov: 32, near: 1, far: 60000, position: [0, 0, 200] }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          localClippingEnabled: true,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          onReady()
        }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[60, 120, 160]} intensity={1.6} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3.2} position={[0, 90, 60]} scale={[200, 60, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.4} position={[-120, 20, 40]} rotation-y={Math.PI / 2} scale={[160, 120, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.1} position={[120, 10, 40]} rotation-y={-Math.PI / 2} scale={[160, 120, 1]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={1.6} position={[0, 40, -140]} scale={140} target={[0, 0, 0]} />
        </Environment>
        <Rig url={src} finish={finish} xray={xray} explode={explode} lifeSize={lifeSize} turn={turn} onModelReady={onModelReady} />
        <KeepTurning on={auto} />
        <OrbitControls makeDefault enablePan={false} enableDamping={false} rotateSpeed={0.9} zoomSpeed={0.7} autoRotate={auto} autoRotateSpeed={1.6} />
      </Canvas>
    </div>
  )
}

function Rig(
  props: ModelProps & {
    lifeSize: boolean
    turn: { x: number; y: number; step: number }
    onModelReady?: () => void
  },
) {
  return (
    <>
      <Turn turn={props.turn}>
        <Model url={props.url} finish={props.finish} xray={props.xray} explode={props.explode} onReady={props.onModelReady} />
      </Turn>
      <SizeProbe {...props} />
    </>
  )
}

/** Asks for the next frame while the slow turn runs: the view draws only when asked, so it uses no battery when still. */
function KeepTurning({ on }: { on: boolean }) {
  const invalidate = useThree(s => s.invalidate)
  useFrame(() => {
    if (on) invalidate()
  })
  return null
}

/** Applies the keyboard turns around the orbit centre, on top of whatever the pointer did. The models are centred on the origin. */
function Turn({ turn, children }: { turn: { x: number; y: number; step: number }; children: React.ReactNode }) {
  const invalidate = useThree(s => s.invalidate)
  useEffect(() => invalidate(), [turn, invalidate])
  return <group rotation={[turn.y, turn.x, 0]}>{children}</group>
}

function SizeProbe(props: ModelProps & { lifeSize: boolean }) {
  const { scene } = useGLTF(props.url, false)
  const size = useMemo(() => new Box3().setFromObject(scene).getSize(new Vector3()).multiplyScalar(1000), [scene])
  // an exploded view is longer than the part: the camera steps back to keep every slab in frame
  const framed = useMemo(() => (props.explode ? { x: size.x * 1.35, y: size.y, z: size.z * 1.35 } : size), [size, props.explode])
  return <CameraRig size={framed} lifeSize={props.lifeSize} />
}
