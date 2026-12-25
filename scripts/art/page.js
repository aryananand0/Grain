import { WebGLPathTracer } from 'three-gpu-pathtracer'
import { THREE, rand, setCoat, studio } from './kit.js'
import { build } from './bodies.js'

const W = 960, H = 768 // rendered large, then shrunk: the last of the noise goes with it
let tracer, renderer, env
export async function shoot({ id, name, body, parts, samples = 160, out = 600 }) {
  if (!renderer) {
    await document.fonts.load('600 40px Archivo')
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: false })
    renderer.setSize(W, H, false)
    renderer.setPixelRatio(1)
    renderer.setClearColor(0, 0)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.92
    tracer = new WebGLPathTracer(renderer)
    tracer.bounces = 5
    tracer.filterGlossyFactor = 0.4
    tracer.renderToCanvas = false
    tracer.dynamicLowRes = false
    tracer.minSamples = 0
    tracer.fadeDuration = 0
    env = studio()
  }
  const scene = new THREE.Scene()
  scene.environment = env
  scene.background = null
  const r = rand(id)
  setCoat((r() * 6) | 0)
  const cam = build(body.shape, body, r, name)
  const side = new Set(['cine', 'super8', 'camcorder']).has(body.shape)
  cam.rotation.y = side ? -0.92 : body.shape === 'tlr' || body.shape === 'medium' ? -0.55 : -0.42
  scene.add(cam)
  scene.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(cam, true), c = box.getCenter(new THREE.Vector3())
  const view = new THREE.PerspectiveCamera(15, W / H, 1, 100)
  const dir = new THREE.Vector3(0, 0.23, 1).normalize()
  view.position.copy(c).addScaledVector(dir, 28); view.lookAt(c); view.updateMatrixWorld()
  // fit: measure the real silhouette, then place it on the same baseline as every other camera
  let x0 = 1, x1 = -1, y0 = 1, y1 = -1
  const v = new THREE.Vector3()
  cam.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(view); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } })
  const k = Math.min(1.84 / (x1 - x0), 1.72 / (y1 - y0))
  view.setViewOffset(W, H, 0, 0, W, H)
  const m = view.projectionMatrix.clone()
  const fix = new THREE.Matrix4().makeScale(k, k, 1); fix.setPosition(-((x0 + x1) / 2) * k, -0.88 - y0 * k, 0)
  view.projectionMatrix.copy(fix.multiply(m)); view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
  if (parts) return flat(cam, view, body, out)
  tracer.setScene(scene, view)
  while (tracer.samples < samples) { tracer.renderSample(); await new Promise((f) => setTimeout(f)) }
  // tone-map to the canvas
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: tracer.target.texture } }, depthTest: false,
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u; uniform sampler2D t; void main(){ vec4 c=texture2D(t,u); vec3 x=max(c.rgb/max(c.a,1e-3),0.)*.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x=clamp(x,0.,1.); x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)); gl_FragColor=vec4(x,clamp(c.a,0.,1.)); }`,
  }))
  const screen = new THREE.Scene(); screen.add(quad)
  renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.clear(); renderer.render(screen, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping
  const o = document.createElement('canvas'); o.width = out; o.height = (out * H) / W
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, o.width, o.height)
  cam.traverse((q) => q.geometry?.dispose())
  return o.toDataURL('image/webp', 0.86)
}
/** Which paint covers each pixel: shell in red, grip in green, accent in blue. Used to colour cameras people make themselves. */
function flat(cam, view, body, out) {
  const scene = new THREE.Scene(), key = [body.shell, body.grip, body.accent].map((c) => new THREE.Color(c).getHex())
  cam.traverse((o) => { if (!o.isMesh) return; const k = o.material.map ? -1 : key.indexOf(o.material.color.getHex()); o.material = new THREE.MeshBasicMaterial({ color: k < 0 ? 0 : [0xff0000, 0x00ff00, 0x0000ff][k], toneMapped: false }) })
  scene.add(cam)
  renderer.setRenderTarget(null); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, view); renderer.setClearColor(0, 0)
  const o = document.createElement('canvas'); o.width = out; o.height = (out * H) / W
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, o.width, o.height)
  return o.toDataURL('image/webp', 0.9)
}
window.shoot = shoot
