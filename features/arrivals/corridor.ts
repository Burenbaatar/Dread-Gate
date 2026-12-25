import { clamp, lerp, smooth } from "@/lib/math";
import { DOOR, HALF, SEG, TALL, atEnd, behind, doorZ, length, pose, sideOf, wallZ, type Pose } from "./walk";

type V3 = [number, number, number];

const VERT = `#version 300 es
in vec2 a; uniform mat4 P; uniform vec3 O,U,W; uniform vec4 R; out vec2 uv; out vec3 w;
void main(){w=O+U*a.x+W*a.y;uv=mix(vec2(.0016),vec2(.9984),vec2(mix(R.x,R.z,a.x),1.-mix(R.y,R.w,a.y)));gl_Position=P*vec4(w,1.);}`;

/* The pictures already carry the light of one lamp. This decides how much of it is on, and adds the night. */
const FRAG = `#version 300 es
precision highp float;
in vec2 uv; in vec3 w; out vec4 o;
uniform sampler2D T; uniform vec3 E,C,D,G; uniform vec2 S; uniform vec3 V; uniform float K,A,t,M; uniform float L[8];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec4 x=texture(T,uv); vec3 c=pow(x.rgb,vec3(2.2)); float al=A;
  vec3 p=vec3(w.x,abs(w.y),w.z);
  if(K<.5||K>3.5){          // walls, floor, doors
    if(x.a<.5)discard;
    vec3 l=vec3(.004,.0075,.008);
    for(int i=0;i<8;i++){float d=(w.z-(3.+6.*float(i)))/2.1;l+=L[i]*vec3(.60,.565,.47)/(1.+d*d*d*d*.8+d*d*.7);}
    // what falls out of the open door
    float far=abs(w.x-D.x),beam=smoothstep(-.05,.45,.50+.62*far-abs(w.z-D.y));
    l+=G*D.z*beam*(.04+smoothstep(.02,.5,far))*exp(-far*.42)*(.45+.55*smoothstep(2.6,.2,p.y));
    c*=l*C;
    if(K>3.5){              // the floor lets you see a little of what stands on it
      float wet=smoothstep(.62,.36,vn(p.xz*vec2(2.1,.9))+.35*vn(p.xz*5.)-.18);
      float look=pow(1.-clamp(normalize(E-w).y,0.,1.),2.2);
      al=1.-clamp(.10+.62*look+.30*wet,0.,.80);
    }
  }else if(K<1.5){          // the world behind a door
    vec2 q=uv*vec2(4.8,5.7);
    float gl=1.;
    if(M<1.5||M>2.5&&M<3.5) gl=1.+.05*sin(t*1.7)*step(M,1.5);
    if(M>3.5) gl=.80+.34*vn(vec2(t*2.3,uv.x*3.))+.10*(vn(vec2(t*9.,uv.x*7.))-.5);
    c*=gl*1.5*A; al=1.;
    if(M<2.5)for(int i=0;i<3;i++){float f=float(i),k=2.6+f*1.9;
      vec2 s=q*k+vec2(t*(.16+.10*f)+sin(t*.4+f)*.2+f*7.1,-t*(.75+.2*f)),id=floor(s);
      vec2 e=(vec2(h21(id+f*3.1),h21(id.yx+f*5.7))-.5)*.7;
      c+=mix(vec3(.55,.42,.27),vec3(.42,.52,.60),step(1.5,M))*A*smoothstep(.07,.0,length(fract(s)-.5-e))*step(.55,h21(id+9.*f))*(.40-.08*f)*smoothstep(1.,.25,uv.y);}
  }else if(K<2.5){          // somebody
    c=vec3(.0016,.0024,.0024)+c*.10; al=x.a*A;
  }else{                    // light under a closed door
    c=G*exp(-(1.-uv.y)*(1.-uv.y)*7.)*smoothstep(0.,.12,uv.x)*smoothstep(1.,.88,uv.x); al=1.; c*=A; o=vec4(pow(c,vec3(1./2.2)),0.); return;
  }
  float d=distance(E,w),f=exp(-d*d*.0042);
  if(K<.5||K>3.5) c=mix(vec3(.0022,.0042,.0044),c,f);
  vec2 s=gl_FragCoord.xy/S-.5;
  c*=1.-.95*dot(s,s);
  // the dark in which the words can be read: beside the door, or along the bottom
  float dk=.93*V.y*(1.-smoothstep(.25,1.12,length((s-vec2(V.x*.24,0.))/vec2(.36,.56))));
  dk=max(dk,.985*V.z*smoothstep(.12,-.30,s.y));
  c*=1.-dk;
  c=pow(max(c,0.),vec3(1./2.2));
  c+=(h21(gl_FragCoord.xy+fract(t)*61.)-.5)*.018;
  o=vec4(c*al,al);
}`;

/** The colour of the light behind every door. */
const GLOW: V3[] = [
  [0.95, 0.56, 0.24],
  [0.34, 0.46, 0.58],
  [0.16, 0.3, 0.44],
  [0.95, 0.42, 0.11],
];

/** dir: where the pictures are. doors: which door every story has, by its number in the file names. */
export type Scene = { dir: string; doors: number[] };
type Tex = { t: WebGLTexture | null };

/** Draws the corridor. set() says how far the page is; everything else follows by itself. */
export class Corridor {
  private gl: WebGL2RenderingContext | null;
  private pr: WebGLProgram | null = null;
  private side: { COMPLETION_STATUS_KHR: number } | null = null;
  private where = new Map<string, WebGLUniformLocation | null>();
  private tex = new Map<string, Tex>();
  private n: number;
  private p = -1;
  private goal = 0;
  private on = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private pace = 0;
  private lamp: { v: number; to: number; strike: number }[];
  private who = 1;
  private seen = -2;
  private shown = false;
  private linked = false;
  private waiting: [Tex, ImageBitmap][] = [];
  private hand = 0;

  constructor(
    private c: OffscreenCanvas | HTMLCanvasElement,
    private o: Scene,
    private say: (m: { at?: number; ready?: true; failed?: true }) => void,
  ) {
    this.n = o.doors.length;
    this.lamp = Array.from({ length: this.n + 2 }, () => ({ v: 0, to: 0, strike: 0 }));
    const gl = (this.gl = (c as OffscreenCanvas).getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" }) as WebGL2RenderingContext | null);
    if (!gl) {
      say({ failed: true });
      return;
    }
    this.side = gl.getExtension("KHR_parallel_shader_compile") as typeof this.side;
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const pr = (this.pr = gl.createProgram()!);
    gl.attachShader(pr, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(pr, 0, "a");
    gl.linkProgram(pr);
    ["wall", "plain", "floor", "ceiling", "end", ...o.doors.map((d) => `door-${d}`), "figure", ...o.doors.map((d) => `room-${d}`)].forEach((k) => this.load(k));
  }

  size(w: number, h: number) {
    this.c.width = w;
    this.c.height = h;
    this.wake();
  }

  /** p in screen heights, as in walk.ts */
  set(p: number) {
    this.goal = p;
    if (this.p < 0) this.p = p;
    this.wake();
  }

  run(on: boolean) {
    this.on = on;
    this.last = 0;
    this.wake();
  }

  free() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.hand);
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private wake() {
    if (this.on && !this.raf && this.gl) this.raf = requestAnimationFrame(this.frame);
  }

  /** Everything is fetched before the walk begins, so that nothing has to be unpacked on the way. */
  private load(k: string) {
    const x: Tex = { t: null };
    this.tex.set(k, x);
    fetch(`${this.o.dir}/${k}.webp`)
      .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
      .then((b) => createImageBitmap(b, { premultiplyAlpha: "none" }))
      .then((img) => {
        this.waiting.push([x, img]);
        if (!this.hand) this.hand = +setTimeout(this.unpack, 0);
      })
      .catch(() => {}); // a door without its picture stays dark
  }

  /** One picture at a time goes to the graphics card, with a breath in between. */
  private unpack = () => {
    this.hand = 0;
    const next = this.waiting.shift();
    const gl = this.gl;
    if (!next || !gl || gl.isContextLost()) return;
    const [x, img] = next;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fine = gl.getExtension("EXT_texture_filter_anisotropic");
    if (fine) gl.texParameteri(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    img.close();
    x.t = t;
    if (this.waiting.length) this.hand = +setTimeout(this.unpack, 24);
    this.wake();
  };

  private u(name: string) {
    if (!this.where.has(name)) this.where.set(name, this.gl!.getUniformLocation(this.pr!, name));
    return this.where.get(name)!;
  }

  /** The shader is compiled beside us; until it is done there is nothing to draw with. */
  private ready(gl: WebGL2RenderingContext): boolean {
    if (this.linked) return true;
    if (this.side && !gl.getProgramParameter(this.pr!, this.side.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(this.pr!, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(this.pr!));
      this.say({ failed: true });
      this.gl = null;
      return false;
    }
    gl.useProgram(this.pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.linked = true;
    return true;
  }

  private frame = (ms: number) => {
    this.raf = 0;
    const gl = this.gl;
    if (!gl || !this.on || gl.isContextLost()) return;
    const moving = Math.abs(this.goal - this.p) > 0.0008;
    if (ms - this.last < (moving ? 7 : 30)) return this.wake();
    const dt = Math.min(0.05, (ms - this.last) / 1000 || 0.016);
    this.last = ms;
    this.t += dt;
    const was = this.p;
    this.p += (this.goal - this.p) * (1 - Math.exp(-dt / 0.13));
    if (Math.abs(this.goal - this.p) < 0.0004) this.p = this.goal;
    this.wake();
    if (!this.ready(gl)) return;
    const W = this.c.width;
    const H = this.c.height;
    const cam = pose(this.p, this.n, W / H);
    const before = pose(was, this.n, W / H);
    this.pace += (clamp(Math.abs(cam.z - before.z) / dt / 1.6) - this.pace) * (1 - Math.exp(-dt / 0.18));
    this.light(cam, dt);
    if (!["wall", "plain", "floor", "ceiling"].every((k) => this.tex.get(k)?.t)) return;
    this.paint(gl, cam, W, H);
    if (!this.shown) {
      this.shown = true;
      this.say({ ready: true });
    }
    const at = this.p < 0.12 ? -1 : cam.door >= 0 && cam.open[cam.door] > 0.6 && cam.turn > 0.8 ? cam.door : atEnd(this.p, this.n) ? this.n : -3;
    if (at !== this.seen) {
      this.seen = at;
      this.say({ at });
    }
  };

  /** Lamps come on as you get near, and go out behind you. */
  private light(cam: Pose, dt: number) {
    const inside = cam.door >= 0 ? cam.open[cam.door] * cam.turn : 0;
    this.lamp.forEach((l, i) => {
      const d = SEG * (i + 0.5) - cam.z;
      let to = d < -3.6 ? 0 : d < 4.5 ? (i ? 1 : 0.62) : d < 10.5 ? 0.42 : 0.13;
      if (inside) to *= 1 - 0.72 * inside;
      if (to > l.to + 0.3 && !inside) l.strike = 0.9;
      l.to = to;
      l.strike = Math.max(0, l.strike - dt);
      l.v += (to - l.v) * (1 - Math.exp(-dt / (to < l.v ? 0.16 : 0.3)));
    });
    // whoever stands at the end is there only as long as you are far away
    const gone = cam.z > doorZ(Math.min(2, this.n - 1)) - 1.5;
    this.who += ((gone ? 0 : 1) - this.who) * (1 - Math.exp(-dt / 0.25));
  }

  private level(i: number): number {
    const l = this.lamp[i];
    if (!l) return 0;
    const t = this.t;
    const n = (a: number) => Math.sin(t * a + i * 2.3) * Math.sin(t * a * 0.37 + i);
    let v = l.v * (0.94 + 0.06 * n(9));
    // an old tube starts in two tries; the last lamp never quite makes it
    if (l.strike > 0) v *= l.strike > 0.74 ? 0.8 : l.strike > 0.5 ? 0.12 : l.strike > 0.4 ? 0.9 : l.strike > 0.24 ? 0.2 : 1;
    if (i === this.n + 1) v *= 0.55 + 0.45 * smooth(-0.5, 0.1, n(1.1));
    return v;
  }

  private paint(gl: WebGL2RenderingContext, cam: Pose, W: number, H: number) {
    const step = this.pace;
    const eye: V3 = [cam.x + Math.sin((cam.z * Math.PI) / 0.78) * 0.016 * step, cam.y + Math.abs(Math.sin((cam.z * Math.PI) / 0.78)) * 0.03 * step + Math.sin(this.t * 0.9) * 0.004, cam.z];
    const yaw = cam.yaw + Math.sin(this.t * 0.31) * 0.006;
    const pitch = Math.sin(this.t * 0.43) * 0.004 - 0.02 * (1 - cam.turn);
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    const F: V3 = [sy * cp, sp, cy * cp];
    const R: V3 = [cy, 0, -sy];
    const U: V3 = [-sy * sp, cp, -cy * sp];
    const f = 1 / cam.tan;
    const fx = (f * H) / W;
    const [near, far] = [0.08, 60];
    const [za, zb] = [(far + near) / (far - near), (-2 * far * near) / (far - near)];
    const dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const row = [R.map((v) => v * fx), U.map((v, i) => v * f + F[i] * cam.shift), F.map((v) => v * za), F];
    const t = [dot(R) * fx, dot(U) * f + dot(F) * cam.shift, dot(F) * za + zb, dot(F)];
    const P = new Float32Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) P[c * 4 + r] = row[r][c];
      P[12 + r] = t[r];
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.004, 0.008, 0.008, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(this.u("P"), false, P);
    gl.uniform3f(this.u("E"), ...eye);
    gl.uniform2f(this.u("S"), W, H);
    gl.uniform1f(this.u("t"), this.t % 1000);
    const levels = new Float32Array(8);
    for (let i = 0; i < Math.min(8, this.n + 2); i++) levels[i] = this.level(i);
    gl.uniform1fv(this.u("L"), levels);
    // the door that is nearest gives its colour to the corridor
    const k = cam.door >= 0 ? cam.door : clamp(Math.round(cam.z / SEG - 1.5), 0, this.n - 1);
    const lit = cam.open[k] ?? 0;
    const kind = this.o.doors[k];
    const fire = kind === 4 ? 0.88 + 0.12 * Math.sin(this.t * 7) * Math.sin(this.t * 2.9) : 1;
    gl.uniform3f(this.u("D"), sideOf(k) * HALF, doorZ(k), (0.05 + 0.95 * lit) * fire);
    gl.uniform3f(this.u("G"), ...GLOW[(kind - 1) % GLOW.length]);

    const words = lit * cam.turn;
    const upright = W / H < 0.95;
    gl.uniform3f(this.u("V"), k % 2 ? 1 : -1, upright ? 0 : words, Math.max(upright ? words : 0, smooth(0.5, 0.05, this.p), smooth(-0.6, -0.1, this.p - length(this.n)) * 0.7));

    this.world(gl, cam, -1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (let s = 0; s < this.n + 2; s++) this.quad(gl, "floor", [-HALF, 0, s * SEG], [0, 0, SEG], [2 * HALF, 0, 0], { kind: 4 });
    this.world(gl, cam, 1);
  }

  /** Everything but the floor; m is -1 for what the floor shows. */
  private world(gl: WebGL2RenderingContext, cam: Pose, m: 1 | -1) {
    const q = (k: string, o: V3, u: V3, v: V3, x: Look = {}) => this.quad(gl, k, [o[0], o[1] * m, o[2]], [u[0], u[1] * m, u[2]], [v[0], v[1] * m, v[2]], x);
    const up: V3 = [0, TALL, 0];
    const aside = behind(2.6, this.c.width / this.c.height);
    for (let s = 0; s < this.n + 2; s++) {
      const z = s * SEG;
      if (z + SEG < cam.z - 6 || z > cam.z + 34) continue;
      q("ceiling", [-HALF, TALL, z], [0, 0, SEG], [2 * HALF, 0, 0]);
      const i = s - 1;
      const door = i >= 0 && i < this.n ? sideOf(i) : 0;
      q(door === 1 ? "wall" : "plain", [HALF, 0, z + SEG], [0, 0, -SEG], up);
      q(door === -1 ? "wall" : "plain", [-HALF, 0, z], [0, 0, SEG], up);
      if (!door) continue;
      const open = cam.open[i];
      const c = doorZ(i);
      const x0 = door * HALF;
      const h = DOOR.w / 2;
      // the thickness of the wall
      const jamb: Look = { uv: [0.5 + 0.54 / SEG, 0, 0.5 + 0.655 / SEG, DOOR.h / TALL], tint: 0.55 };
      for (const e of [-1, 1]) q("wall", [x0, 0, c + e * (h + 0.012)], [door * 0.2, 0, 0], [0, DOOR.h + 0.012, 0], jamb);
      q("wall", [x0, DOOR.h + 0.012, c - h - 0.012], [door * 0.2, 0, 0], [0, 0, DOOR.w + 0.024], { ...jamb, tint: 0.3 });
      q("wall", [x0, 0.002, c - h], [door * 0.3, 0, 0], [0, 0, DOOR.w], { ...jamb, tint: 0.4 });
      const kind = this.o.doors[i];
      if (open > 0.001) q(`room-${kind}`, [door * (HALF + 2.6), -2.4, c - aside + door * 2.4], [0, 0, -door * 4.8], [0, 5.7, 0], { kind: 1, alpha: 0.25 + 0.75 * open, room: kind });
      const phi = open * 1.82;
      q(`door-${kind}`, [x0 + door * 0.05, 0, c + door * h], [door * Math.sin(phi) * DOOR.w, 0, -door * Math.cos(phi) * DOOR.w], [0, DOOR.h, 0], { tint: lerp(1, 0.3, Math.sin(Math.min(phi, 1.57))) });
      // its light comes out under it
      if (m > 0 && open < 0.5 && cam.door === i) {
        gl.depthMask(false);
        q("plain", [x0 - door * 0.01, 0.004, c + h], [0, 0, -DOOR.w], [-door * 0.5, 0, 0], { kind: 3, alpha: 0.5 * smooth(0.1, 0.8, cam.turn) * (1 - open * 2) });
        gl.depthMask(true);
      }
    }
    q("end", [-HALF, 0, wallZ(this.n)], [2 * HALF, 0, 0], up);
    if (m > 0 && this.who > 0.01) q("figure", [-0.62, 0, wallZ(this.n) - 5.4], [0.95, 0, 0], [0, 1.9, 0], { kind: 2, alpha: this.who });
  }

  private quad(gl: WebGL2RenderingContext, k: string, o: V3, u: V3, v: V3, { kind = 0, alpha = 1, tint = 1, uv = [0, 0, 1, 1], room = 0 }: Look) {
    const t = this.tex.get(k)?.t;
    if (!t) return;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform3f(this.u("O"), ...o);
    gl.uniform3f(this.u("U"), ...u);
    gl.uniform3f(this.u("W"), ...v);
    gl.uniform4f(this.u("R"), ...uv);
    gl.uniform3f(this.u("C"), tint, tint, tint);
    gl.uniform1f(this.u("K"), kind);
    gl.uniform1f(this.u("A"), alpha);
    gl.uniform1f(this.u("M"), room);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

type Look = { kind?: number; alpha?: number; tint?: number; uv?: [number, number, number, number]; room?: number };
