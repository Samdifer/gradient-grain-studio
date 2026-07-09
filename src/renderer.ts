import type { Params } from "./types";

const MAXP = 32;

const VERT = `#version 300 es
precision highp float;
const vec2 verts[3] = vec2[3](vec2(-1.,-1.), vec2(3.,-1.), vec2(-1.,3.));
void main(){ gl_Position = vec4(verts[gl_VertexID], 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 u_res;
uniform float u_seed;
uniform int u_count;
uniform vec2 u_pts[${MAXP}];
uniform vec3 u_cols[${MAXP}];
uniform float u_sizes[${MAXP}];
uniform float u_power;
uniform int u_mode;        // 0 mesh (IDW), 1 grid (bilinear)
uniform int u_gw;
uniform int u_gh;
uniform vec3 u_bg;
uniform int u_effect;      // 0 none, 1 grain, 2 dither, 3 halftone
uniform float u_amount;
uniform float u_grainScale;
uniform bool u_mono;
uniform float u_levels;
uniform float u_htSize;
uniform float u_htAngle;
uniform float u_contrast;
uniform float u_brightness;
uniform float u_vignette;
uniform float u_flow;
uniform float u_warpScale;
uniform bool u_desat;
uniform float u_blur;            // gaussian blur radius (px)
uniform int u_blurMode;          // 0 gaussian, 1 motion (directional)
uniform float u_blurAngle;
uniform float u_ca;              // chromatic aberration / RGB-split (px)
uniform float u_caAngle;
uniform float u_grainOverlay;    // independent fine grain on top of everything
uniform float u_grainOverlaySize;
uniform float u_noiseBias;       // -1 push noise into shadows, +1 into highlights
uniform float u_aspect;

float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash21(i), b=hash21(i+vec2(1,0)), c=hash21(i+vec2(0,1)), d=hash21(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }

const float bayer8[64] = float[64](
 0.,32.,8.,40.,2.,34.,10.,42., 48.,16.,56.,24.,50.,18.,58.,26.,
 12.,44.,4.,36.,14.,46.,6.,38., 60.,28.,52.,20.,62.,30.,54.,22.,
 3.,35.,11.,43.,1.,33.,9.,41., 51.,19.,59.,27.,49.,17.,57.,25.,
 15.,47.,7.,39.,13.,45.,5.,37., 63.,31.,55.,23.,61.,29.,53.,21.);

float fbm(vec2 p){ return vnoise(p)*0.6 + vnoise(p*2.4 + 11.0)*0.3 + vnoise(p*5.1 + 23.0)*0.1; }

vec3 fieldAt(vec2 uv){
  vec2 wuv = uv;
  if(u_flow > 0.0){
    float s = max(u_warpScale, 0.2);
    float n1 = vnoise(uv*s + u_seed)*0.62 + vnoise(uv*s*2.3 + u_seed + 5.0)*0.38;
    float n2 = vnoise(uv*s + u_seed + 19.7)*0.62 + vnoise(uv*s*2.3 + u_seed + 25.0)*0.38;
    wuv += (vec2(n1,n2) - 0.5) * u_flow;
  }
  vec3 col;
  if(u_mode == 1){            // grid bilinear — smooth reconstruction of an NxM color field
    float gx = clamp(wuv.x, 0.0, 1.0) * float(u_gw - 1);
    float gy = clamp(wuv.y, 0.0, 1.0) * float(u_gh - 1);
    int x0 = int(floor(gx)), y0 = int(floor(gy));
    int x1 = min(x0+1, u_gw-1), y1 = min(y0+1, u_gh-1);
    float fx = fract(gx), fy = fract(gy);
    vec3 c00 = u_cols[y0*u_gw + x0], c10 = u_cols[y0*u_gw + x1];
    vec3 c01 = u_cols[y1*u_gw + x0], c11 = u_cols[y1*u_gw + x1];
    col = mix(mix(c00, c10, fx), mix(c01, c11, fx), fy);
  } else {                    // mesh — inverse-distance weighting over freeform points
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for(int i=0;i<${MAXP};i++){
      if(i >= u_count) break;
      vec2 d = wuv - u_pts[i]; d.x *= u_aspect;
      float dist = length(d) / max(u_sizes[i], 0.05);   // larger size -> wider influence
      float w = 1.0 / pow(dist + 0.0008, u_power);
      acc += u_cols[i]*w; wsum += w;
    }
    col = wsum > 0.0 ? acc/wsum : u_bg;
  }
  return col;
}

vec3 baseField(vec2 uv){           // blur-aware field sample
  if(u_blur <= 0.5) return fieldAt(uv);
  if(u_blurMode == 1){             // directional motion blur (13-tap)
    vec2 dir = vec2(cos(radians(u_blurAngle)), sin(radians(u_blurAngle)));
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for(int i=-6;i<=6;i++){
      vec2 off = dir * float(i) * (u_blur / 6.0) / u_res;
      float wq = 1.0 - abs(float(i)) / 8.0;
      acc += fieldAt(uv + off) * wq; wsum += wq;
    }
    return acc / wsum;
  }
  vec2 stp = (u_blur * 0.5) / u_res;   // gaussian 5x5
  float wsum = 0.0; vec3 acc = vec3(0.0);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){
    float wq = exp(-float(i*i + j*j) / 3.2);
    acc += fieldAt(uv + vec2(float(i), float(j)) * stp) * wq; wsum += wq;
  }
  return acc / wsum;
}

void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  uv.y = 1.0 - uv.y;                 // image-space (origin top-left)

  vec3 col = baseField(uv);
  if(u_ca > 0.5){                    // chromatic aberration: split R/B along an axis
    vec2 d = vec2(cos(radians(u_caAngle)), sin(radians(u_caAngle))) * (u_ca / u_res);
    col.r = baseField(uv + d).r;
    col.b = baseField(uv - d).b;
  }

  if(u_desat) col = vec3(dot(col, vec3(0.299,0.587,0.114)));
  col = (col - 0.5)*u_contrast + 0.5 + u_brightness;
  float biasAmt = u_amount * clamp(1.0 + u_noiseBias * (dot(col, vec3(0.299,0.587,0.114)) - 0.5) * 2.2, 0.0, 2.0);

  if(u_effect == 1){              // grain
    vec2 gp = gl_FragCoord.xy / max(u_grainScale, 0.001);
    if(u_mono){ float n = hash21(gp + u_seed) - 0.5; col += n*biasAmt; }
    else { col += (vec3(hash21(gp+u_seed), hash21(gp+u_seed+7.1), hash21(gp+u_seed+13.3)) - 0.5)*biasAmt; }
  } else if(u_effect == 2){       // ordered (Bayer) dither
    ivec2 ip = ivec2(mod(gl_FragCoord.xy, 8.0));
    float t = bayer8[ip.y*8 + ip.x]/64.0 - 0.5;
    float L = max(u_levels, 2.0) - 1.0;
    col = floor(col*L + 0.5 + t*u_amount*4.0)/L;
  } else if(u_effect == 3){       // halftone
    float a = radians(u_htAngle); mat2 R = mat2(cos(a),-sin(a),sin(a),cos(a));
    vec2 hp = (R*gl_FragCoord.xy)/max(u_htSize,2.0);
    vec2 cell = fract(hp) - 0.5;
    float lum = dot(col, vec3(0.299,0.587,0.114));
    float r = sqrt(max(0.0, 1.0-lum))*0.72;
    float ink = 1.0 - step(length(cell), r);
    col = mix(col, col*0.12, ink*u_amount);
  } else if(u_effect == 4){       // analog print — luminance-driven stochastic dither
    vec2 gp = gl_FragCoord.xy / max(u_grainScale, 0.001);
    float n = hash21(gp + u_seed);
    n = (n - 0.5)*1.4 + 0.5;      // widen so mid-tones still break up
    float lum = dot(col, vec3(0.299,0.587,0.114));
    float bw = step(n, lum);      // ink density follows luminance (dense in shadows)
    col = mix(col, vec3(bw), u_amount);
  } else if(u_effect == 5){       // scanlines (directional line texture)
    float a = radians(u_htAngle);
    float coord = gl_FragCoord.x*sin(a) + gl_FragCoord.y*cos(a);
    float s = 0.5 + 0.5*sin(coord / max(u_grainScale, 1.0) * 3.14159);
    col *= 1.0 - u_amount*0.6*s;
  } else if(u_effect == 6){       // fractal mottle (organic cloud noise)
    float f = fbm(uv * (1.0 + u_grainScale*1.5) * 3.0 + u_seed);
    col *= 1.0 + (f - 0.5) * u_amount * 1.8;
  }

  if(u_grainOverlay > 0.0){       // independent fine grain layered on top of any effect
    float gn = hash21(gl_FragCoord.xy / max(u_grainOverlaySize, 0.001) + u_seed + 99.0) - 0.5;
    col += gn * u_grainOverlay;
  }

  if(u_vignette > 0.0){
    float v = distance(uv, vec2(0.5));
    col *= 1.0 - smoothstep(0.40, 0.98, v)*u_vignette;
  }
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function hexToRGB(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader error");
  return s;
}

export class GLRenderer {
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null> = {};
  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error("WebGL2 not supported in this browser.");
    this.gl = gl;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link error");
    this.prog = prog;
    gl.useProgram(prog);
    for (const n of ["u_res","u_seed","u_count","u_pts","u_cols","u_sizes","u_power","u_mode","u_gw","u_gh","u_bg","u_effect","u_amount","u_grainScale","u_mono","u_levels","u_htSize","u_htAngle","u_contrast","u_brightness","u_vignette","u_flow","u_warpScale","u_desat","u_blur","u_blurMode","u_blurAngle","u_ca","u_caAngle","u_grainOverlay","u_grainOverlaySize","u_noiseBias","u_aspect"])
      this.u[n] = gl.getUniformLocation(prog, n);
  }

  render(p: Params, w: number, h: number) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.prog);
    const n = Math.min(p.points.length, MAXP);
    const pts = new Float32Array(MAXP * 2);
    const cols = new Float32Array(MAXP * 3);
    const sizes = new Float32Array(MAXP).fill(1);
    for (let i = 0; i < n; i++) {
      pts[i * 2] = p.points[i].x; pts[i * 2 + 1] = p.points[i].y;
      const [r, g, b] = hexToRGB(p.points[i].color);
      cols[i * 3] = r; cols[i * 3 + 1] = g; cols[i * 3 + 2] = b;
      sizes[i] = p.points[i].size ?? 1;
    }
    gl.uniform2f(this.u.u_res, w, h);
    gl.uniform1f(this.u.u_seed, p.seed);
    gl.uniform1i(this.u.u_count, n);
    gl.uniform2fv(this.u.u_pts, pts);
    gl.uniform3fv(this.u.u_cols, cols);
    gl.uniform1fv(this.u.u_sizes, sizes);
    gl.uniform1f(this.u.u_power, p.power);
    gl.uniform1i(this.u.u_mode, p.gradientMode === "grid" ? 1 : 0);
    gl.uniform1i(this.u.u_gw, p.gridW);
    gl.uniform1i(this.u.u_gh, p.gridH);
    gl.uniform3fv(this.u.u_bg, hexToRGB(p.bg));
    gl.uniform1i(this.u.u_effect, { none: 0, grain: 1, dither: 2, halftone: 3, analog: 4, scanlines: 5, fractal: 6 }[p.effect]);
    gl.uniform1f(this.u.u_amount, p.amount);
    gl.uniform1f(this.u.u_grainScale, p.grainScale);
    gl.uniform1i(this.u.u_mono, p.mono ? 1 : 0);
    gl.uniform1f(this.u.u_levels, p.levels);
    gl.uniform1f(this.u.u_htSize, p.halftoneSize);
    gl.uniform1f(this.u.u_htAngle, p.halftoneAngle);
    gl.uniform1f(this.u.u_contrast, p.contrast);
    gl.uniform1f(this.u.u_brightness, p.brightness);
    gl.uniform1f(this.u.u_vignette, p.vignette);
    gl.uniform1f(this.u.u_flow, p.flow);
    gl.uniform1f(this.u.u_warpScale, p.warpScale ?? 3);
    gl.uniform1i(this.u.u_desat, p.desaturate ? 1 : 0);
    gl.uniform1f(this.u.u_blur, p.blur ?? 0);
    gl.uniform1i(this.u.u_blurMode, p.blurMode === "motion" ? 1 : 0);
    gl.uniform1f(this.u.u_blurAngle, p.blurAngle ?? 0);
    gl.uniform1f(this.u.u_ca, p.chroma ?? 0);
    gl.uniform1f(this.u.u_caAngle, p.chromaAngle ?? 0);
    gl.uniform1f(this.u.u_grainOverlay, p.grainOverlay ?? 0);
    gl.uniform1f(this.u.u_grainOverlaySize, p.grainOverlaySize ?? 1.5);
    gl.uniform1f(this.u.u_noiseBias, p.noiseBias ?? 0);
    gl.uniform1f(this.u.u_aspect, w / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  async exportBlob(p: Params): Promise<Blob> {
    this.render(p, p.width, p.height);
    return await new Promise((res) => this.canvas.toBlob((b) => res(b!), "image/png"));
  }
}
