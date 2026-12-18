import type { Point } from "./FairyLights";

// Draws the cave painting lit through its normal map, then adds the fairy-light glows on top.
// All positions are CSS pixels with y pointing down; "world" positions are before the dive zoom.

export const LIGHT_COUNT = 4;

// How sharply a glow fades from its centre: the centre brightness is multiplied by
// smoothstep(0, 1, GLOW_FALLOFF * (1 - distance / radius)).
const GLOW_FALLOFF = 0.1;
// Each glow is two triangles, and each corner carries x, y, offset x, offset y, reach and brightness.
const GLOW_FLOATS_PER_CORNER = 6;
const GLOW_CORNERS = [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]];

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const PAINTING_VERTEX = `
attribute vec2 corner;
uniform vec2 size;
uniform vec2 zoomCentre;
uniform float zoom;
uniform vec4 artBox;
varying vec2 uv;
void main() {
  vec2 screen = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5 * size;
  vec2 world = zoomCentre + (screen - zoomCentre) / zoom;
  uv = (world - artBox.xy) / artBox.zw;
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

// The lighting matches Phaser 3's Light2D shader so the scene looks the same as it always has.
const PAINTING_FRAGMENT = `${PRECISION}
const int LIGHT_COUNT = ${LIGHT_COUNT};
uniform sampler2D art;
uniform sampler2D normals;
uniform vec2 size;
uniform float zoom;
uniform float pixelRatio;
uniform vec3 ambient;
uniform vec2 lightPosition[LIGHT_COUNT];
uniform vec3 lightColour[LIGHT_COUNT];
uniform float lightIntensity[LIGHT_COUNT];
uniform float lightRadius[LIGHT_COUNT];
varying vec2 uv;
void main() {
  vec3 colour = texture2D(art, uv).rgb;
  vec3 normal = normalize(texture2D(normals, uv).rgb * 2.0 - 1.0);
  vec2 scale = vec2(min(size.x, size.y) * 0.5 * zoom);
  vec2 here = gl_FragCoord.xy / pixelRatio;
  vec3 lit = vec3(0.0);
  for (int i = 0; i < LIGHT_COUNT; i++) {
    vec3 toLight = vec3((lightPosition[i] - here) / scale, 0.1);
    float distance = length(toLight) * zoom;
    float diffuse = max(dot(normal, normalize(toLight)), 0.0);
    float radius = lightRadius[i] / scale.x * zoom * zoom;
    float falloff = clamp(1.0 - distance * distance / (radius * radius), 0.0, 1.0);
    lit += falloff * diffuse * lightColour[i] * lightIntensity[i];
  }
  gl_FragColor = vec4(colour * (ambient + lit), 1.0);
}
`;

const GLOW_VERTEX = `
attribute vec2 position;
attribute vec2 offset;
attribute float reach;
attribute float brightness;
uniform vec2 size;
varying vec2 fromCentre;
varying float glowReach;
varying float glowBrightness;
void main() {
  fromCentre = offset;
  glowReach = reach;
  glowBrightness = brightness;
  gl_Position = vec4(position.x / size.x * 2.0 - 1.0, 1.0 - position.y / size.y * 2.0, 0.0, 1.0);
}
`;

const GLOW_FRAGMENT = `${PRECISION}
varying vec2 fromCentre;
varying float glowReach;
varying float glowBrightness;
void main() {
  float glow = smoothstep(0.0, 1.0, ${GLOW_FALLOFF.toFixed(2)} * (1.0 - length(fromCentre) / glowReach)) * glowBrightness;
  gl_FragColor = vec4(vec3(glow), 0.0);
}
`;

export interface SceneLight {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  colour: [number, number, number];
}

export interface Glow {
  x: number;
  y: number;
  radius: number;
  brightness: number;
}

export interface CaveFrame {
  /** Screen point the dive zoom scales around. */
  zoomCentre: Point;
  zoom: number;
  /** Where the painting sits before the zoom: left, top, width, height. */
  artBox: [number, number, number, number];
  /** Grey level of the light that reaches everywhere, 0 to 1. */
  ambient: number;
  lights: SceneLight[];
  glows: Glow[];
}

export interface CaveRenderer {
  resize(width: number, height: number, pixelRatio: number): void;
  draw(frame: CaveFrame): void;
  destroy(): void;
}

type Gl = WebGLRenderingContext;

const compile = (gl: Gl, type: number, source: string) => {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader failed");
  return shader;
};

const link = (gl: Gl, vertex: string, fragment: string) => {
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link failed");
  return program;
};

const upload = (gl: Gl, unit: number, image: TexImageSource) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
};

function buildPainting(gl: Gl, art: TexImageSource, normals: TexImageSource) {
  const program = link(gl, PAINTING_VERTEX, PAINTING_FRAGMENT);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const textures = [upload(gl, 0, art), upload(gl, 1, normals)];
  gl.useProgram(program);
  gl.uniform1i(at("art"), 0);
  gl.uniform1i(at("normals"), 1);

  return {
    program,
    corners,
    cornerAt: gl.getAttribLocation(program, "corner"),
    size: at("size"),
    pixelRatio: at("pixelRatio"),
    zoomCentre: at("zoomCentre"),
    zoom: at("zoom"),
    artBox: at("artBox"),
    ambient: at("ambient"),
    lightPosition: at("lightPosition"),
    lightColour: at("lightColour"),
    lightIntensity: at("lightIntensity"),
    lightRadius: at("lightRadius"),
    destroy() {
      textures.forEach(texture => gl.deleteTexture(texture));
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };
}

function buildGlows(gl: Gl) {
  const program = link(gl, GLOW_VERTEX, GLOW_FRAGMENT);
  const vertices = gl.createBuffer();
  const attribute = (name: string) => gl.getAttribLocation(program, name);
  return {
    program,
    vertices,
    size: gl.getUniformLocation(program, "size"),
    attributes: [
      { at: attribute("position"), count: 2, from: 0 },
      { at: attribute("offset"), count: 2, from: 2 },
      { at: attribute("reach"), count: 1, from: 4 },
      { at: attribute("brightness"), count: 1, from: 5 },
    ],
    destroy() {
      gl.deleteBuffer(vertices);
      gl.deleteProgram(program);
    },
  };
}

function glowVertices(frame: CaveFrame) {
  const { zoomCentre, zoom } = frame;
  const data = new Float32Array(frame.glows.length * GLOW_CORNERS.length * GLOW_FLOATS_PER_CORNER);
  let i = 0;
  frame.glows.forEach(glow => {
    const x = zoomCentre.x + (glow.x - zoomCentre.x) * zoom;
    const y = zoomCentre.y + (glow.y - zoomCentre.y) * zoom;
    const reach = glow.radius * zoom;
    GLOW_CORNERS.forEach(([cornerX, cornerY]) => {
      data.set([x + cornerX * reach, y + cornerY * reach, cornerX * reach, cornerY * reach, reach, glow.brightness], i);
      i += GLOW_FLOATS_PER_CORNER;
    });
  });
  return data;
}

export default function createCaveRenderer(canvas: HTMLCanvasElement, art: TexImageSource, normals: TexImageSource): CaveRenderer | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  let painting: ReturnType<typeof buildPainting>;
  let glows: ReturnType<typeof buildGlows>;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;

  const build = () => {
    painting = buildPainting(gl, art, normals);
    glows = buildGlows(gl);
    gl.blendFunc(gl.ONE, gl.ONE);
  };

  const applySize = () => {
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const onLost = (event: Event) => event.preventDefault();
  const onRestored = () => {
    build();
    applySize();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  build();

  const drawPainting = (frame: CaveFrame) => {
    const p = painting;
    gl.useProgram(p.program);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.corners);
    gl.enableVertexAttribArray(p.cornerAt);
    gl.vertexAttribPointer(p.cornerAt, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(p.size, width, height);
    gl.uniform1f(p.pixelRatio, canvas.width / width);
    gl.uniform2f(p.zoomCentre, frame.zoomCentre.x, frame.zoomCentre.y);
    gl.uniform1f(p.zoom, frame.zoom);
    gl.uniform4fv(p.artBox, frame.artBox);
    gl.uniform3f(p.ambient, frame.ambient, frame.ambient, frame.ambient);

    // The shader measures light positions from the bottom of the screen, after the zoom.
    const toScreen = (light: SceneLight) => [
      frame.zoomCentre.x + (light.x - frame.zoomCentre.x) * frame.zoom,
      height - (frame.zoomCentre.y + (light.y - frame.zoomCentre.y) * frame.zoom),
    ];
    gl.uniform2fv(p.lightPosition, frame.lights.flatMap(toScreen));
    gl.uniform3fv(p.lightColour, frame.lights.flatMap(light => light.colour));
    gl.uniform1fv(p.lightIntensity, frame.lights.map(light => light.intensity));
    gl.uniform1fv(p.lightRadius, frame.lights.map(light => light.radius));

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(p.cornerAt);
  };

  const drawGlows = (frame: CaveFrame) => {
    if (frame.glows.length === 0) return;
    const g = glows;
    gl.useProgram(g.program);
    gl.enable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, glowVertices(frame), gl.DYNAMIC_DRAW);
    const stride = GLOW_FLOATS_PER_CORNER * Float32Array.BYTES_PER_ELEMENT;
    g.attributes.forEach(({ at, count, from }) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, stride, from * Float32Array.BYTES_PER_ELEMENT);
    });
    gl.uniform2f(g.size, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, frame.glows.length * GLOW_CORNERS.length);
    g.attributes.forEach(({ at }) => gl.disableVertexAttribArray(at));
  };

  return {
    resize(nextWidth, nextHeight, nextPixelRatio) {
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextPixelRatio;
      applySize();
    },
    draw(frame) {
      if (width === 0 || height === 0 || gl.isContextLost()) return;
      drawPainting(frame);
      drawGlows(frame);
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      painting.destroy();
      glows.destroy();
    },
  };
}
