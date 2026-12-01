// Cena 3D do fundo (carregada sob demanda por Ceu.tsx).
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FPS_MINIMO, type Qualidade } from '../modo.ts'
import { PLANETAS, planetaDe, type Planeta, type Secao } from '../planetas.ts'
import * as S from './shaders.ts'

const LUZ = new THREE.Vector3(-0.75, 0.35, 0.55).normalize() // direção do Sol
const VIAGEM_S = 1.9

interface Props {
  secao: Secao
  qualidade: Qualidade
  ativo: boolean // false = aba em segundo plano: não desenha nenhum quadro
  aoFicarLento: () => void
  aoMedirFps?: (fps: number) => void
}

// Qualidade baixa: menos pixels por ponto da tela, menos estrelas e esferas mais simples.
const AJUSTE = {
  alta: { dpr: [1, 1.75] as [number, number], estrelas: 5200, gomos: [96, 64] as const },
  baixa: { dpr: [1, 1.25] as [number, number], estrelas: 2600, gomos: [64, 40] as const },
}

export default function Galaxia({ secao, qualidade, ativo, aoFicarLento, aoMedirFps }: Props) {
  const ajuste = AJUSTE[qualidade]
  return (
    <Canvas
      frameloop={ativo ? 'always' : 'never'}
      dpr={ajuste.dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 40, near: 0.05, far: 600, position: [0, 4, 60] }}
      aria-hidden
    >
      <color attach="background" args={['#04050b']} />
      <Estrelas quantas={ajuste.estrelas} />
      {PLANETAS.map((p) => (
        <Corpo key={p.secao} planeta={p} focado={p.secao === secao} gomos={ajuste.gomos} />
      ))}
      <Camera secao={secao} />
      <Medidor aoFicarLento={aoFicarLento} aoMedirFps={aoMedirFps} />
    </Canvas>
  )
}

function material(fragmento: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: S.VERTICE,
    fragmentShader: fragmento,
    uniforms: { uLuz: { value: LUZ }, uTempo: { value: 0 } },
    ...extra,
  })
}

const FRAGMENTO: Record<Secao, string> = { hoje: S.TERRA, calendario: S.SATURNO, avisos: S.JUPITER }
const GIRO: Record<Secao, number> = { hoje: 0.02, calendario: 0.035, avisos: 0.04 } // rad/s

function Corpo({ planeta, focado, gomos }: { planeta: Planeta; focado: boolean; gomos: readonly [number, number] }) {
  const giro = useRef<THREE.Mesh>(null)
  const grupo = useRef<THREE.Group>(null)
  const mat = useMemo(() => material(FRAGMENTO[planeta.secao]), [planeta.secao])
  const halo = useMemo(
    () => (planeta.secao === 'hoje' ? material(S.ATMOSFERA, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) : null),
    [planeta.secao],
  )
  useEffect(() => () => { mat.dispose(); halo?.dispose() }, [mat, halo])
  useFrame(({ clock, camera }, dt) => {
    // durante a viagem todos aparecem; parada, só o planeta da seção (os outros ficariam cortados nas bordas)
    if (grupo.current) grupo.current.visible = focado || camera.userData.emViagem !== false
    if (!giro.current) return
    ;(giro.current.material as THREE.ShaderMaterial).uniforms.uTempo!.value = clock.elapsedTime
    giro.current.rotation.y += GIRO[planeta.secao] * dt
  })
  return (
    <group ref={grupo} position={planeta.posicao} rotation={planeta.secao === 'calendario' ? [0.3, 0, 0.47] : [0, 0, 0.41]}>
      <mesh ref={giro} material={mat}>
        <sphereGeometry args={[planeta.raio, gomos[0], gomos[1]]} />
      </mesh>
      {halo && (
        <mesh material={halo}>
          <sphereGeometry args={[planeta.raio * 1.045, 64, 48]} />
        </mesh>
      )}
      {planeta.secao === 'calendario' && <Aneis planeta={planeta} />}
    </group>
  )
}

function Aneis({ planeta }: { planeta: Planeta }) {
  const [interno, externo] = [planeta.raio * 1.24, planeta.raio * 2.27]
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: S.ANEIS_VERTICE,
        fragmentShader: S.ANEIS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uLuz: { value: LUZ },
          uCentro: { value: new THREE.Vector3(...planeta.posicao) },
          uRaio: { value: planeta.raio },
          uInterno: { value: interno },
          uExterno: { value: externo },
        },
      }),
    [planeta, interno, externo],
  )
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[interno, externo, 192, 1]} />
    </mesh>
  )
}

// ~5.000 estrelas: 60% concentradas numa faixa (a Via Láctea), o resto espalhado.
function gerarEstrelas(pixel: number, n: number) {
  const pos = new Float32Array(n * 3), tam = new Float32Array(n), fase = new Float32Array(n), cor = new Float32Array(n * 3)
  const tons = [[0.75, 0.82, 1], [1, 1, 1], [1, 0.93, 0.82], [1, 0.82, 0.66]] as const
  const faixa = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.9, 0.2, 0.5))
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const naFaixa = i < n * 0.6
    const lon = Math.random() * Math.PI * 2
    // na faixa: latitude perto de zero (soma de aleatórios ≈ curva normal)
    const lat = naFaixa ? (Math.random() + Math.random() + Math.random() - 1.5) * 0.18 : Math.asin(Math.random() * 2 - 1)
    const r = 180 + Math.random() * 220
    v.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(r)
    if (naFaixa) v.applyMatrix4(faixa)
    pos.set([v.x, v.y, v.z], i * 3)
    tam[i] = naFaixa ? 0.6 + Math.random() ** 3 * 1.4 : 0.8 + Math.random() ** 4 * 3.2
    fase[i] = Math.random()
    const t = tons[Math.floor(Math.random() * tons.length)]!
    const b = naFaixa ? 0.45 + Math.random() * 0.35 : 0.6 + Math.random() * 0.4
    cor.set([t[0] * b, t[1] * b, t[2] * b], i * 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aTam', new THREE.BufferAttribute(tam, 1))
  geo.setAttribute('aFase', new THREE.BufferAttribute(fase, 1))
  geo.setAttribute('aCor', new THREE.BufferAttribute(cor, 3))
  const mat = new THREE.ShaderMaterial({
    vertexShader: S.ESTRELAS_VERTICE,
    fragmentShader: S.ESTRELAS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTempo: { value: 0 }, uPixel: { value: pixel } },
  })
  return { geo, mat }
}

function Estrelas({ quantas }: { quantas: number }) {
  const grupo = useRef<THREE.Points>(null)
  const { gl } = useThree()
  const { geo, mat } = useMemo(() => gerarEstrelas(gl.getPixelRatio(), quantas), [gl, quantas])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock, camera }, dt) => {
    const g = grupo.current
    if (!g) return
    ;(g.material as THREE.ShaderMaterial).uniforms.uTempo!.value = clock.elapsedTime
    g.rotation.y += dt * 0.006 // deriva lenta
    g.position.copy(camera.position) // céu sempre "no infinito"
  })
  return <points ref={grupo} geometry={geo} material={mat} />
}

// Onde a câmera fica para cada planeta: do lado iluminado, um pouco de lado,
// para aparecer a linha entre dia e noite.
function enquadrar(p: Planeta, retrato: boolean) {
  const centro = new THREE.Vector3(...p.posicao)
  const dir = LUZ.clone().multiplyScalar(0.55).add(new THREE.Vector3(0.55, 0.12, 0.62)).normalize()
  const dist = p.raio * (retrato ? 7.4 : 5) * p.enquadramento
  return { pos: centro.clone().addScaledVector(dir, dist), alvo: centro }
}

const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function Camera({ secao }: { secao: Secao }) {
  const { camera, size } = useThree()
  const retrato = size.width < 1024
  const viagem = useRef({ t: 0, de: new THREE.Vector3(0, 4, 60), deAlvo: new THREE.Vector3(), para: new THREE.Vector3(), paraAlvo: new THREE.Vector3() })
  const alvoAtual = useRef(new THREE.Vector3())

  useEffect(() => {
    const { pos, alvo } = enquadrar(planetaDe(secao), retrato)
    const v = viagem.current
    v.de.copy(camera.position)
    v.deAlvo.copy(alvoAtual.current)
    v.para.copy(pos)
    v.paraAlvo.copy(alvo)
    v.t = 0
  }, [secao, retrato, camera])

  // leva o planeta para o canto superior direito, atrás do conteúdo:
  // o centro do planeta vai para (cx, cy), em fração da tela, e sobe com a
  // rolagem, como se estivesse preso ao topo da página (não fica atrás do texto)
  const rolagem = useRef(-1)
  useEffect(() => {
    rolagem.current = -1 // tamanho mudou: reenquadra no próximo quadro
  }, [size, retrato])

  useFrame(({ camera: cam }, dt) => {
    if (scrollY !== rolagem.current) {
      rolagem.current = scrollY
      const persp = cam as THREE.PerspectiveCamera
      const [cx, cy] = retrato ? [0.8, 0.07] : [0.82, 0.2]
      persp.setViewOffset(size.width, size.height, size.width * (0.5 - cx), size.height * (0.5 - cy) + scrollY, size.width, size.height)
      persp.updateProjectionMatrix()
    }
    const v = viagem.current
    cam.userData.emViagem = v.t < 1
    if (v.t >= 1) return
    v.t = Math.min(1, v.t + dt / VIAGEM_S)
    const e = suave(v.t)
    const arco = Math.sin(Math.PI * e) * v.de.distanceTo(v.para) * 0.12 // sobe um pouco no meio do caminho
    cam.position.lerpVectors(v.de, v.para, e).y += arco
    alvoAtual.current.lerpVectors(v.deAlvo, v.paraAlvo, e)
    cam.lookAt(alvoAtual.current)
  })
  return null
}

// Mede a média de quadros por segundo; se o aparelho não aguenta, avisa uma vez.
// Pausas (aba escondida, troca de app, captura de tela) não contam como lentidão.
function Medidor({ aoFicarLento, aoMedirFps }: Pick<Props, 'aoFicarLento' | 'aoMedirFps'>) {
  const m = useRef({ quadros: 0, tempo: 0, avisou: false, janelas: 0, lentas: 0 })
  useFrame((_, dt) => {
    const s = m.current
    if (dt > 0.25 || document.hidden) return
    s.quadros++
    s.tempo += dt
    if (s.tempo < 2) return
    const fps = s.quadros / s.tempo
    s.janelas++
    aoMedirFps?.(fps)
    // ignora a primeira janela (compilação dos shaders) e exige duas lentas seguidas
    s.lentas = s.janelas > 1 && fps < FPS_MINIMO ? s.lentas + 1 : 0
    if (s.lentas >= 2 && !s.avisou) {
      s.avisou = true
      aoFicarLento()
    }
    s.quadros = 0
    s.tempo = 0
  })
  return null
}
