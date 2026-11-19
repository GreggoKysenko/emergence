import { createBreathingState, smoothValue } from './core/spatial-breathing';
import type { BreathingSettings } from './core/spatial-breathing';

export type GravitationalWellSettings = {
  enabled: boolean;
  alignToVortices: boolean;
  strength: number;
  radius: number;
};

const vertexShader = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;
const fragmentShader = `
precision highp float;
varying vec2 uv;
uniform sampler2D scene;
uniform vec2 viewport;
uniform vec2 centers[8];
uniform float weights[8];
uniform float radius;
uniform float amplitude;
uniform vec2 wellCenters[8];
uniform int wellCount;
uniform float wellStrength;
uniform float wellRadius;

// Forward render-space map. Future optical fields can be composed here.
vec2 breathingMap(vec2 p) {
  vec2 displacement = vec2(0.0);
  float totalWeight = 0.0;
  for (int i = 0; i < 8; i++) {
    if (weights[i] > 0.0001) {
      vec2 delta = (p - centers[i]) * viewport / min(viewport.x, viewport.y);
      float falloff = exp(-dot(delta, delta) / (radius * radius));
      displacement += (p - centers[i]) * falloff * weights[i];
      totalWeight += weights[i];
    }
  }
  // Smoothly anchor the viewport boundary so contraction exposes no blank edges.
  vec2 q = clamp(p, 0.0, 1.0);
  float edge = 16.0 * q.x * (1.0-q.x) * q.y * (1.0-q.y);
  return p + displacement * amplitude * edge / max(1.0, totalWeight);
}
// A separate forward map: compress the image toward softened, finite wells.
vec2 gravitationalMap(vec2 p) {
  vec2 displacement = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    if (i < wellCount) {
      vec2 delta = (p - wellCenters[i]) * viewport / min(viewport.x, viewport.y);
      float falloff = exp(-dot(delta, delta) / (wellRadius * wellRadius));
      displacement -= (p - wellCenters[i]) * falloff;
    }
  }
  vec2 q = clamp(p, 0.0, 1.0);
  float edge = 16.0 * q.x * (1.0-q.x) * q.y * (1.0-q.y);
  return p + displacement * wellStrength * edge / max(1.0, float(wellCount));
}
void main() {
  // Inverse sampling gives continuous ribbons without segment tessellation,
  // triangle seams, or gaps between background and foreground.
  vec2 source = uv;
  // Forward order: scene → breathing → gravity. Texture lookup reverses it.
  if (wellStrength > 0.00001) {
    for (int i = 0; i < 16; i++) source += uv - gravitationalMap(source);
  }
  vec2 afterBreathing = source;
  if (abs(amplitude) > 0.00001) {
    for (int i = 0; i < 10; i++) source += afterBreathing - breathingMap(source);
  }
  gl_FragColor = texture2D(scene, clamp(source, 0.0, 1.0));
}`;

export function createOpticalPipeline() {
  const state = createBreathingState();
  let field = { amplitude: 0, radius: 0.65, grainPulse: 0, texturePhase: 0 };
  const centers = new Float32Array(16);
  const weights = new Float32Array(8);
  const wellCenters = new Float32Array(16);
  const output = document.createElement('canvas');
  const gl = output.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  let available = !!gl;
  let program: WebGLProgram | undefined;
  let texture: WebGLTexture | undefined;
  let uniforms: Record<string, WebGLUniformLocation | null> = {};

  function initialize() {
    if (!gl) return;
    function compile(type: number, source: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
        const message = gl!.getShaderInfoLog(shader);
        gl!.deleteShader(shader);
        throw new Error(message || 'Could not compile optical shader');
      }
      return shader;
    }
    const vertex = compile(gl.VERTEX_SHADER, vertexShader);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentShader);
    program = gl.createProgram()!;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Could not link optical shader');
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    uniforms = Object.fromEntries(['scene', 'viewport', 'centers[0]', 'weights[0]', 'radius', 'amplitude',
      'wellCenters[0]', 'wellCount', 'wellStrength', 'wellRadius']
      .map(name => [name, gl.getUniformLocation(program!, name)]));
    gl.uniform1i(uniforms.scene, 0);
    available = true;
  }
  try { initialize(); } catch { available = false; }
  output.addEventListener('webglcontextlost', event => { event.preventDefault(); available = false; });
  output.addEventListener('webglcontextrestored', () => {
    try { initialize(); } catch { available = false; }
  });

  return {
    get available() { return available; },
    update(settings: BreathingSettings, bass: number, dt: number,
      vortexCenters: readonly { x: number; y: number }[]) {
      for (let i = 0; i < 8; i++) {
        const center = vortexCenters[i];
        if (center) {
          // Follow simulation centers exactly; only fade the field's contribution.
          centers[i * 2] = center.x;
          centers[i * 2 + 1] = 1 - center.y;
        }
        weights[i] = smoothValue(weights[i], center ? 1 : 0, Math.min(dt, 0.1), 0.35);
      }
      field = state.update(settings, bass, dt);
      // Use the positive breathing phase, preserving a completely clean rest phase.
      return { pulse: settings.strength === 0 ? 0 : field.grainPulse, phase: field.texturePhase };
    },
    render(target: CanvasRenderingContext2D, settings: BreathingSettings,
      gravity: GravitationalWellSettings, gravityCenters: readonly { x: number; y: number }[]) {
      // Exact bypass at zero strength; fading the toggle avoids activation jumps.
      const breathingAmplitude = settings.strength === 0 ? 0 : field.amplitude;
      const gravityStrength = gravity.enabled ? Math.max(0, Math.min(0.65, gravity.strength)) : 0;
      if (!gl || !available || (Math.abs(breathingAmplitude) < 0.00001 && gravityStrength === 0)) return;
      const source = target.canvas;
      // Cap the effect texture to ~2 megapixels on Retina / large projectors.
      const scale = Math.min(1, 1920 / Math.max(source.width, source.height),
        Math.sqrt(2_073_600 / (source.width * source.height)));
      const width = Math.max(1, Math.round(source.width * scale));
      const height = Math.max(1, Math.round(source.height * scale));
      if (output.width !== width || output.height !== height) {
        output.width = width;
        output.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.useProgram(program!);
      gl.bindTexture(gl.TEXTURE_2D, texture!);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.uniform2f(uniforms.viewport, source.width, source.height);
      gl.uniform2fv(uniforms['centers[0]'], centers);
      gl.uniform1fv(uniforms['weights[0]'], weights);
      gl.uniform1f(uniforms.radius, Math.max(0.15, field.radius));
      gl.uniform1f(uniforms.amplitude, breathingAmplitude);
      wellCenters.fill(0);
      const count = Math.min(8, gravityCenters.length);
      for (let i = 0; i < count; i++) {
        wellCenters[i * 2] = gravityCenters[i].x;
        wellCenters[i * 2 + 1] = 1 - gravityCenters[i].y;
      }
      gl.uniform2fv(uniforms['wellCenters[0]'], wellCenters);
      gl.uniform1i(uniforms.wellCount, count);
      gl.uniform1f(uniforms.wellStrength, gravityStrength);
      gl.uniform1f(uniforms.wellRadius, Math.max(0.1, gravity.radius));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.globalCompositeOperation = 'copy';
      target.globalAlpha = 1;
      target.drawImage(output, 0, 0, source.width, source.height);
      target.restore();
    },
  };
}
