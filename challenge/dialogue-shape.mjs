// Bake at the standard aspect ratio, with two texels per design pixel.
// Keep the whole signed range so the gradient survives even at narrow sizes.
const width = 960,
  height = 232;

function bake(points) {
  const data = new Float32Array(width * height);
  const path = points.map(([x, y]) => [x * width, y * height]);
  const edges = path.map(([x, y], i) => {
    const [u, v] = path[(i + 1) % path.length];
    const dx = u - x,
      dy = v - y;
    return { x, y, dx, dy, inv: 1 / (dx * dx + dy * dy) };
  });
  for (let i = 0; i < data.length; i++) {
    const x = (i % width) + 0.5,
      y = Math.floor(i / width) + 0.5;
    let inside = false,
      nearest = Infinity;
    for (const edge of edges) {
      const { dx, dy, inv } = edge;
      const px = x - edge.x,
        py = y - edge.y;
      // Toggle parity for every edge crossing the ray to the right.
      const crosses = dy > 0 ? py >= 0 && py < dy : py >= dy && py < 0;
      if (crosses && px < (py * dx) / dy) inside = !inside;
      const t = Math.min(1, Math.max(0, (px * dx + py * dy) * inv));
      const a = px - t * dx,
        b = py - t * dy;
      nearest = Math.min(nearest, a * a + b * b);
    }
    data[i] = (inside ? -0.5 : 0.5) * Math.sqrt(nearest);
  }
  return data;
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0-p.y);
  gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`;

// At standard size these reproduce the original CSS cuts exactly. The outer
// anchors carry pixel offsets so the notches and tail needn't grow with the box.
// On small boxes compress the offset regions to leave space for the center.
function anchored(value, extent, design, start, end) {
  const anchor = Math.min(1, Math.max(0, (value - start) / (end - start)));
  const offset = (value - anchor) * design;
  return anchor * extent + offset * Math.min(1, extent / (design * 0.75));
}

// Relative stroke weights follow the cuts clockwise from the upper left.
// Each tail has a fine tip, with heavier ink on the surrounding corners.
const speechWeights = [
  0.65, 1.4, 0.58, 1.12, 1.55, 0.76, 1.52, 0.8, 1.32, 0.35, 0.06, 0.32, 1.28, 0.7, 1.36, 0.65, 1.45, 1.05,
  0.48, 0.62, 1.5,
];
const panelWeights = [
  0.65, 1.4, 0.58, 1.12, 1.55, 0.76, 1.52, 0.8, 1.32, 0.5, 1.5, 0.75, 1.28, 0.7, 1.36, 0.65, 1.45, 1.05, 0.48,
  0.62, 1.5,
];
function vertices(points, w, h, { fixed, tail }) {
  const weights = tail ? speechWeights : panelWeights;
  return points.flatMap(([x, y], i) => [
    fixed ? anchored(x, w, width / 2, 0.09, tail ? 0.8 : 0.91) : x * w,
    fixed ? anchored(y, h, height / 2, 0.12, 0.88) : y * h,
    weights[i],
  ]);
}

const polygon = `
uniform vec3 vertices[21];
uniform int count;
uniform float variation;
vec2 coverage() {
  vec2 p = uv * size;
  vec3 a = vertices[count-1];
  float edge = 1e6, interior = 1e6;
  bool inside = false;
  for (int i=0; i<count; ++i) {
    vec3 b = vertices[i];
    vec2 e = b.xy - a.xy, delta = p - a.xy;
    float t = clamp(dot(delta,e) / max(dot(e,e), 1e-6), 0.0, 1.0);
    float d = length(delta - t * e);
    edge = min(edge, d);
    // Take the minimum over all strokes so the width stays continuous
    // when the closest edge changes. Zero variation gives a plain inset.
    float weight = mix(1.0, mix(a.z,b.z,t), variation);
    interior = min(interior, d - border * weight);
    if ((p.y >= a.y) != (p.y >= b.y)) {
      if (delta.x < e.x * delta.y / e.y) inside = !inside;
    }
    a = b;
  }
  float signedDistance = inside ? -edge : edge;
  return clamp(0.5 + scale * vec2(-signedDistance, inside ? interior : -edge-border), 0.0, 1.0);
}`;

const textureField = `
uniform highp sampler2D mask;
uniform bool correct;
vec2 coverage() {
  float d = texture(mask, uv).r;
  vec2 gradient = vec2(dFdx(d), dFdy(d));
  // Opposing sides of a sharp tip can cancel across a derivative pair.
  // When that happens, take the steeper one-sided slope on each axis.
  vec2 texels = vec2(textureSize(mask, 0));
  vec2 sourceStep = 0.5 * texels / (size * scale);
  if (length(gradient / sourceStep) < 0.9) {
    vec2 stepUV = 2.0 / texels;
    vec2 dx = vec2(texture(mask, uv+vec2(stepUV.x,0)).r, texture(mask, uv-vec2(stepUV.x,0)).r);
    vec2 dy = vec2(texture(mask, uv+vec2(0,stepUV.y)).r, texture(mask, uv-vec2(0,stepUV.y)).r);
    gradient = max(abs(vec2(dx.x, dy.x)-d), abs(vec2(dx.y, dy.y)-d)) * sourceStep;
  }
  float slope = max(length(gradient), 1e-5);
  // The zero contour is the outer edge. Negative distances run into the box.
  float distPx = d / slope;
  float alpha = 1.0 - smoothstep(-0.5, 0.5, distPx);
  float inset = correct ? border * scale : border / slope;
  float fill = 1.0 - smoothstep(-0.5, 0.5, distPx + inset);

  return vec2(alpha,fill);
}`;

function fragment(method) {
  return `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 rim, paperColor;
uniform float border, scale;
in vec2 uv;
out vec4 color;
${method}
void main() {
  vec2 masks = coverage();
  float alpha = masks.x, fill = masks.y;
  vec2 axis = vec2(0.8660254, 0.5);
  float phase = dot((1.0-uv)*size-vec2(9.0,5.0), axis);
  float stripe = abs(mod(phase-3.0+8.0,16.0)-8.0);
  float ink = 1.0 - smoothstep(3.0-0.5/scale, 3.0+0.5/scale, stripe);
  vec3 paper = mix(paperColor, vec3(1), ink*13.0/255.0);
  color = vec4(mix(rim,paper,fill)*alpha,alpha);
}`;
}

export function createRenderer(canvas, usePolygon) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
  if (!gl) throw new Error('The shader preview requires WebGL 2. Enable hardware acceleration and reload.');
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment(usePolygon ? polygon : textureField)],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  if (!usePolygon) {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  let points, previousCut;
  return (cut, w, h, rim, border, options) => {
    if (previousCut !== cut) {
      points = Array.from(cut.matchAll(/([\d.]+)%\s+([\d.]+)%/g), (m) => [
        Number(m[1]) / 100,
        Number(m[2]) / 100,
      ]);
      if (points.length < 3 || points.length > panelWeights.length)
        throw new Error('Missing dialogue outline.');
      if (!usePolygon)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, width, height, 0, gl.RED, gl.FLOAT, bake(points));
      previousCut = cut;
    }
    // Supersample narrow points on low-density displays.
    const scale = Math.max(2, window.devicePixelRatio);
    const cw = Math.round(w * scale),
      ch = Math.round(h * scale);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    gl.viewport(0, 0, cw, ch);
    gl.uniform2f(uniform('size'), w, h);
    gl.uniform1f(uniform('scale'), scale);
    gl.uniform1f(uniform('border'), border);
    if (usePolygon) {
      gl.uniform1i(uniform('count'), points.length);
      gl.uniform3fv(uniform('vertices[0]'), vertices(points, w, h, options));
      gl.uniform1f(uniform('variation'), options.variation);
    } else {
      gl.uniform1i(uniform('correct'), options.correct);
    }
    gl.uniform3fv(uniform('rim'), rgb(rim));
    gl.uniform3fv(uniform('paperColor'), rgb(options.paper ?? '#2c2b32'));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

function rgb(hex) {
  return hex
    .trim()
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255);
}
