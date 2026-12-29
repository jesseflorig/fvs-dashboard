import { useEffect, useRef } from 'react'

const FRAME_MS = 1000 / 30
const MAX_PIXEL_RATIO = 1 // the waves are soft, so extra pixels only cost power
const RIPPLE_SPEED = 0.25 // radians a second
const DRIFT_SPEED = 0.04

const VERTEX_SHADER = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`

// Rings spread from the centre and are bent by noise. Red, green and blue are sampled at
// slightly different distances, which colours the edges. Kept dark so white text stays readable.
const FRAGMENT_SHADER = `
precision highp float;
uniform vec2 resolution;
uniform float phase;
uniform vec2 drift;

const vec3 BACKGROUND = vec3(0.047, 0.067, 0.114); // gray-950
const vec3 GLOW = vec3(0.0, 0.208, 0.62);          // primary-900
const vec3 CREST = vec3(0.30, 0.34, 0.44);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
    f.y);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * resolution) / min(resolution.x, resolution.y);
  float bend = noise(p * 1.6 + drift) + 0.5 * noise(p * 3.1 - drift.yx);
  float rings = (length(p) + 0.55 * bend) * 11.0 - phase;

  vec3 wave = 0.5 + 0.5 * sin(rings + vec3(-0.45, 0.0, 0.45));
  vec3 crest = wave * wave * wave * wave;
  vec3 color = BACKGROUND + GLOW * wave.g * 0.35 + CREST * crest * 0.55;

  color += (hash(gl_FragCoord.xy) - 0.5) * 0.015; // grain, which also hides colour banding
  gl_FragColor = vec4(color, 1.0);
}
`

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

/** Returns a function that draws one moment of the animation, or null if WebGL cannot run it. */
function createRenderer(gl: WebGLRenderingContext): ((seconds: number) => void) | null {
  const program = gl.createProgram()
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  if (!program || !vertex || !fragment) return null

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) {
      console.warn('Wave background unavailable:', gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program))
    }
    return null
  }
  gl.useProgram(program)

  // One triangle large enough to cover the canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const resolution = gl.getUniformLocation(program, 'resolution')
  const phase = gl.getUniformLocation(program, 'phase')
  const drift = gl.getUniformLocation(program, 'drift')

  return seconds => {
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
    gl.viewport(0, 0, width, height)
    gl.uniform2f(resolution, width, height)
    // Both values repeat, so they stay precise on a dashboard left open for weeks.
    gl.uniform1f(phase, (seconds * RIPPLE_SPEED) % (2 * Math.PI))
    gl.uniform2f(drift, 2 * Math.cos(seconds * DRIFT_SPEED), 2 * Math.sin(seconds * DRIFT_SPEED))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

/** Decorative animated waves. Without WebGL the parent's plain background shows instead. */
export function WaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const gl = canvas?.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
    if (!canvas || !gl) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let render = createRenderer(gl)
    let request = 0
    let lastFrame = 0

    const draw = () => render?.(performance.now() / 1000)

    // Browsers stop animation frames while the page is hidden.
    function tick(now: number) {
      request = requestAnimationFrame(tick)
      if (now - lastFrame < FRAME_MS - 2) return
      lastFrame = now
      draw()
    }

    function start() {
      cancelAnimationFrame(request)
      draw()
      if (render && !reducedMotion.matches) request = requestAnimationFrame(tick)
    }

    function onLost(event: Event) {
      event.preventDefault() // lets the browser restore it
      cancelAnimationFrame(request)
      render = null
    }

    function onRestored() {
      render = createRenderer(gl!)
      start()
    }

    const resizeObserver = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio))
      draw()
    })

    resizeObserver.observe(canvas)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    reducedMotion.addEventListener('change', start)
    start()

    return () => {
      cancelAnimationFrame(request)
      resizeObserver.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      reducedMotion.removeEventListener('change', start)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full" />
}
