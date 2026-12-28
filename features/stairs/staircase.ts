import { clamp, lerp, smooth } from "@/lib/math";
import { Climber, DOOR, FOOT, GATE, HALF, HALL, PREMIUM, RISE, SEG, TALL, TOP, WELL, behind, doorZ, sideOf, slope, type Pose } from "./climb";

type V3 = [number, number, number];

const VERT = `#version 300 es
in vec2 a; uniform mat4 P; uniform vec3 O,U,W; uniform vec4 R; out vec2 uv,q; out vec3 w;
void main(){q=a;w=O+U*a.x+W*a.y;uv=mix(vec2(.0016),vec2(.9984),vec2(mix(R.x,R.z,a.x),1.-mix(R.y,R.w,a.y)));gl_Position=P*vec4(w,1.);}`;

/* The pictures already carry the light of one lamp. This decides how much of it is on, and adds the night. */
const FRAG = `#version 300 es
precision highp float;
in vec2 uv,q; in vec3 w; out vec4 o;
uniform sampler2D T; uniform vec3 E,C,D,G; uniform vec2 S; uniform vec3 V; uniform vec3 Z; uniform float K,A,t,M,B; uniform float L[8];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec4 x=texture(T,uv); vec3 c=pow(x.rgb,vec3(2.2)); float al=A;
  if(K<.5||K>3.5&&K<5.5||K>6.5){ // walls, floors, steps, doors
    if(x.a<.5)discard;
    vec3 l=vec3(.004,.0075,.008),lamp=vec3(.60,.565,.47);
    float y=abs(w.y);
    if(w.z<.001){             // the hall: its own lamp, and what comes down from the gate
      float d=length(vec2(w.x-1.5,w.z+1.7))/2.7,r=length(vec2(w.x-3.,w.z*.8));
      l+=Z.x*lamp/(1.+d*d*.7+d*d*d*d*.5)+vec3(.50,.035,.012)*Z.z*smoothstep(3.2,.4,r)*.35;
    }else if(w.x>1.5&&w.z<7.4){ // the stairs: the lamp of the hall, a weak one on the way, and the gate
      float a=w.z/2.3,b=(w.z-3.4)/1.7,e=7.3-w.z;
      l+=lamp*(.62*Z.x/(1.+a*a*1.3+a*a*a*a*.5)+Z.y/(1.+b*b+b*b*b*b));
      l+=vec3(.95,.075,.022)*Z.z*(.16+1./(1.+e*e*.42));
    }else{                    // the corridor: a lamp over every door
      for(int i=0;i<8;i++){float d=(w.z-6.*(B+float(i))+3.)/2.1;l+=L[i]*lamp/(1.+d*d*d*d*.8+d*d*.7);}
      // what falls out of the open door
      float far=abs(w.x-D.x),beam=smoothstep(-.05,.45,.50+.62*far-abs(w.z-D.y));
      l+=G*D.z*beam*(.04+smoothstep(.02,.5,far))*exp(-far*.42)*(.45+.55*smoothstep(2.6,.2,y));
    }
    c*=l*C;
    // the edge of a step catches the light, its face falls away from it
    if(K>6.5){                // the floor of the corridor lets you see a little of what stands on it
      float wet=smoothstep(.62,.36,vn(w.xz*vec2(2.1,.9))+.35*vn(w.xz*5.)-.18);
      float look=pow(1.-clamp(normalize(E-w).y,0.,1.),2.2);
      al=1.-clamp(.10+.62*look+.30*wet,0.,.80);
    }else if(K>4.5) c*=mix(.45,.95,q.y);
    else if(K>3.5) c*=1.25+.8*smoothstep(.10,.01,q.x);
  }else if(K<1.5){          // the world behind a door
    vec2 r=uv*vec2(4.8,5.7);
    float gl=1.;
    if(M<1.5||M>2.5&&M<3.5) gl=1.+.05*sin(t*1.7)*step(M,1.5);
    if(M>3.5) gl=.80+.34*vn(vec2(t*2.3,uv.x*3.))+.10*(vn(vec2(t*9.,uv.x*7.))-.5);
    c*=gl*1.5*A; al=1.;
    if(M<2.5)for(int i=0;i<3;i++){float f=float(i),k=2.6+f*1.9;
      vec2 s=r*k+vec2(t*(.16+.10*f)+sin(t*.4+f)*.2+f*7.1,-t*(.75+.2*f)),id=floor(s);
      vec2 e=(vec2(h21(id+f*3.1),h21(id.yx+f*5.7))-.5)*.7;
      c+=mix(vec3(.55,.42,.27),vec3(.42,.52,.60),step(1.5,M))*A*smoothstep(.07,.0,length(fract(s)-.5-e))*step(.55,h21(id+9.*f))*(.40-.08*f)*smoothstep(1.,.25,uv.y);}
  }else if(K>5.5){          // the light behind the gate, and somebody who walks past it
    c*=A*(1.-.94*smoothstep(.40,.16,abs(w.x-3.-M))*smoothstep(4.95,4.6,w.y)); al=0.;
  }else if(K<2.5){          // somebody
    c=vec3(.0016,.0024,.0024)+c*.10; al=x.a*A;
  }else{                    // light under a closed door
    c=G*exp(-(1.-uv.y)*(1.-uv.y)*7.)*smoothstep(0.,.12,uv.x)*smoothstep(1.,.88,uv.x); al=1.; c*=A; o=vec4(pow(c,vec3(1./2.2)),0.); return;
  }
  float d=distance(E,w),f=exp(-d*d*.0042);
  bool fire=K>5.5&&K<6.5;
  if(fire) c*=mix(1.,f,.5);
  else if(K<.5||K>3.5) c=mix(vec3(.0022,.0042,.0044),c,f);
  vec2 s=gl_FragCoord.xy/S-.5;
  c*=1.-.95*dot(s,s);
  // the dark in which the words can be read: beside the door or the way up, or along the bottom
  float dk=.93*V.y*(1.-smoothstep(.25,1.12,length((s-vec2(V.x*.24,0.))/vec2(.36,.56))));
  dk=max(dk,.985*V.z*smoothstep(.12,-.30,s.y));
  c*=1.-dk;
  c=pow(max(c,0.),vec3(1./2.2));
  if(fire){o=vec4(c,0.);return;}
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
/** dir: where the pictures are. doors: which door every story has, by its number in the file names; 0 is the gate. */
export type Scene = { dir: string; doors: number[] };
type Tex = { t: WebGLTexture | null };
/** Without these there is no house. */
const ALWAYS = ["stair-foot", "stair-ground", "ceiling", "wall", "plain", "floor", "end", "stair-side", "stair-top", "stair-front", "stair-gate"];

/** Draws the house. to() and rise() say where you go; everything else follows by itself. */
export class Staircase {
  private gl: WebGL2RenderingContext | null;
  private pr: WebGLProgram | null = null;
  private side: { COMPLETION_STATUS_KHR: number } | null = null;
  private where = new Map<string, WebGLUniformLocation | null>();
  private tex = new Map<string, Tex>();
  private n: number;
  private me: Climber;
  private wish = FOOT;
  private heat = 0.5; // the light behind the gate
  private bang = 0;
  private knocked = false;
  private on = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private pace = 0;
  private lamp: { v: number; to: number; strike: number }[];
  private who = 1; // somebody before the gate
  private other = 1; // and at the end of the corridor
  private seen: number | null | undefined;
  private shown = false;
  private linked = false;
  private waiting: [Tex, ImageBitmap][] = [];
  private hand = 0;

  constructor(
    private c: OffscreenCanvas | HTMLCanvasElement,
    private o: Scene,
    private say: (m: { at?: number | null; ready?: true; failed?: true }) => void,
  ) {
    this.n = o.doors.length;
    this.me = new Climber(this.n);
    this.lamp = Array.from({ length: this.n + 1 }, () => ({ v: 0, to: 0, strike: 0 }));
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
    const kinds = [...new Set(o.doors.filter(Boolean))];
    [...ALWAYS, "stair-rail", "stair-fire", "figure", ...kinds.flatMap((d) => [`door-${d}`, `room-${d}`])].forEach((k) => this.load(k));
  }

  size(w: number, h: number) {
    this.c.width = w;
    this.c.height = h;
    this.me.size(w / Math.max(1, h));
    this.wake();
  }

  /** The page is this far, as in climb.ts. straight: past the doors on the way. */
  to(q: number, straight: boolean) {
    this.me.to(q, straight);
    if (straight) this.wish = FOOT;
    this.wake();
  }

  /** Up the stairs, to the gate. */
  rise() {
    this.me.rise();
    this.wish = FOOT;
    this.wake();
  }

  /** Somebody thinks of a door: its lamp comes on up there. */
  hint(i: number) {
    this.wish = i;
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
    if (ms - this.last < (this.me.busy ? 7 : 30)) return this.wake();
    const dt = Math.min(0.05, (ms - this.last) / 1000 || 0.016);
    this.last = ms;
    this.t += dt;
    this.wake();
    if (!this.ready(gl)) return;
    if (!ALWAYS.every((k) => this.tex.get(k)?.t)) return;
    this.me.step(dt);
    const cam = this.me.pose();
    // steps are felt when you walk; when you rush you no longer count them
    const v = Math.abs(this.me.speed);
    this.pace += (clamp(v / 1.6) * (1 - 0.85 * smooth(3, 8, v)) - this.pace) * (1 - Math.exp(-dt / 0.18));
    this.light(cam, dt);
    this.paint(gl, cam, this.c.width, this.c.height);
    if (!this.shown) {
      this.shown = true;
      this.say({ ready: true });
    }
    const at = this.me.at();
    if (at !== this.seen) {
      this.seen = at;
      this.say({ at });
    }
  };

  /** Lamps come on as you get near, and go out behind you. The one you are going to is the first. */
  private light(cam: Pose, dt: number) {
    const { goal, open } = this.me;
    const door = Math.max(PREMIUM, this.me.door);
    const inside = door > PREMIUM ? open[door] * cam.turn : 0;
    this.lamp.forEach((l, i) => {
      const d = doorZ(i) - cam.z;
      let to = i ? (d < -3.6 ? 0 : d < 4.5 ? 1 : d < 10.5 ? 0.42 : 0.16) : cam.z < 1 ? 0.8 : 0;
      if (i && (i === goal || i === this.wish)) to = 1;
      if (!i) to *= 1 - 0.8 * cam.gate;
      if (inside) to *= 1 - 0.72 * inside;
      if (to > l.to + 0.25 && !inside) l.strike = 0.9;
      l.to = to;
      l.strike = Math.max(0, l.strike - dt);
      l.v += (to - l.v) * (1 - Math.exp(-dt / (to < l.v ? 0.16 : 0.3)));
    });
    // something beats behind the gate, faster when you think of it
    const awake = Math.max(open[PREMIUM], this.wish === PREMIUM ? 0.7 : 0);
    this.beat = (this.beat + dt / lerp(1.7, 1.15, awake)) % 1;
    const hump = (at: number, wide: number) => Math.exp(-(((this.beat - at) / wide) ** 2));
    const to = 0.42 + 0.38 * awake + (0.26 + 0.2 * awake) * (hump(0.2, 0.06) + 0.6 * hump(0.4, 0.07));
    this.heat += (to - this.heat) * (1 - Math.exp(-dt / 0.06));
    // it knocks once when you stand before it
    if (open[PREMIUM] > 0.55 && !this.knocked) this.bang = 1;
    this.knocked = open[PREMIUM] > 0.55 || (this.knocked && open[PREMIUM] > 0);
    this.bang *= Math.exp(-dt / 0.13);
    // whoever stands up there is gone as soon as you look for them
    this.other += ((cam.z > doorZ(Math.min(3, this.n)) - 7 ? 0 : 1) - this.other) * (1 - Math.exp(-dt / 0.25));
    this.who += ((cam.z > -3.6 || this.wish === PREMIUM || goal === PREMIUM ? 0 : 1) - this.who) * (1 - Math.exp(-dt / 0.12));
  }
  private beat = 0;

  private level(i: number): number {
    const l = this.lamp[i];
    if (!l) return 0;
    const t = this.t;
    const n = (a: number) => Math.sin(t * a + i * 2.3) * Math.sin(t * a * 0.37 + i);
    let v = l.v * (0.94 + 0.06 * n(9));
    // an old tube starts in two tries; the last one never quite makes it
    if (l.strike > 0) v *= l.strike > 0.74 ? 0.8 : l.strike > 0.5 ? 0.12 : l.strike > 0.4 ? 0.9 : l.strike > 0.24 ? 0.2 : 1;
    if (i === this.n) v *= 0.55 + 0.45 * smooth(-0.5, 0.1, n(1.1));
    return v;
  }

  private paint(gl: WebGL2RenderingContext, cam: Pose, W: number, H: number) {
    const step = this.pace;
    const way = cam.z * (Math.PI / (this.me.p < 0 ? 0.6 : 0.78)); // two stairs, or one step
    const shake = this.bang * Math.sin(this.t * 71) * 0.011;
    const eye: V3 = [cam.x + shake + Math.sin(way) * 0.016 * step, cam.y + Math.abs(Math.sin(way)) * 0.03 * step + Math.sin(this.t * 0.9) * 0.004 + shake * 0.6, cam.z];
    const yaw = cam.yaw + Math.sin(this.t * 0.31) * 0.006;
    const pitch = Math.sin(this.t * 0.43) * 0.004 + cam.pitch;
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    const F: V3 = [sy * cp, sp, cy * cp];
    const R: V3 = [cy, 0, -sy];
    const U: V3 = [-sy * sp, cp, -cy * sp];
    const f = 1 / cam.tan;
    const fx = (f * H) / W;
    const [near, far] = [0.08, 60];
    const [za, zb] = [(far + near) / (far - near), (-2 * far * near) / (far - near)];
    const dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const row = [R.map((v, i) => v * fx + F[i] * cam.shiftX), U.map((v, i) => v * f + F[i] * cam.shiftY), F.map((v) => v * za), F];
    const t = [dot(R) * fx + dot(F) * cam.shiftX, dot(U) * f + dot(F) * cam.shiftY, dot(F) * za + zb, dot(F)];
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
    // eight lamps are enough for what can be seen from one place
    const base = Math.max(0, Math.round(cam.z / SEG) - 1);
    gl.uniform1f(this.u("B"), base);
    gl.uniform1fv(this.u("L"), Float32Array.from({ length: 8 }, (_, i) => this.level(base + i)));
    gl.uniform3f(this.u("Z"), this.level(0), 0.14 + 0.05 * Math.sin(this.t * 1.7) * Math.sin(this.t * 13), this.heat);
    // the door that is nearest gives its colour to the corridor
    const { open, door } = this.me;
    const k = door > PREMIUM ? door : clamp(Math.round(cam.z / SEG + 0.5), 1, this.n - 1);
    const lit = open[k] ?? 0;
    const kind = this.o.doors[k] ?? 1;
    const fire = kind === 4 ? 0.88 + 0.12 * Math.sin(this.t * 7) * Math.sin(this.t * 2.9) : 1;
    gl.uniform3f(this.u("D"), sideOf(k) * HALF, doorZ(k), (0.05 + 0.95 * lit) * fire);
    gl.uniform3f(this.u("G"), ...GLOW[(kind - 1) % GLOW.length]);

    const upright = W / H < 0.95;
    const dark = Math.max(cam.words, cam.foot * 0.96);
    gl.uniform3f(this.u("V"), cam.turn > 0 && sideOf(door) < 0 ? 1 : -1, upright ? 0 : dark, Math.max(upright ? dark : 0, cam.end * 0.7));
    const q: Quad = (key, o, u, v, x = {}) => this.quad(gl, key, o, u, v, x);
    if (cam.gate < 1) {
      // first the corridor upside down, then its floor over it, then the corridor
      this.corridor(gl, (key, o, u, v, x) => q(key, [o[0], -o[1], o[2]], [u[0], -u[1], u[2]], [v[0], -v[1], v[2]], x), cam, false);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (let s = 0; s < this.n; s++) q("floor", [-HALF, 0, s * SEG], [0, 0, SEG], [2 * HALF, 0, 0], { kind: 7 });
      this.corridor(gl, q, cam, true);
    }
    if (cam.z < 1) this.hall(q);
    if (cam.z < 1 || cam.x > HALL.mid) this.stairs(gl, q);
  }

  /** Where you come in: a wall with two openings. */
  private hall(q: Quad) {
    const { mid, wide, deep } = HALL;
    q("stair-foot", [mid - wide / 2, 0, 0], [wide, 0, 0], [0, TALL, 0]);
    for (const e of [-1, 1]) q("plain", [mid + e * (wide / 2 + SEG / 2) - SEG / 2, 0, 0], [SEG, 0, 0], [0, TALL, 0]);
    for (const i of [-1, 0, 1])
      for (const j of [1, 2]) {
        q("ceiling", [mid + (i - 0.5) * SEG, TALL, -deep * j], [SEG, 0, 0], [0, 0, deep]);
        q("stair-ground", [mid + (i - 0.5) * SEG, 0, -deep * j], [SEG, 0, 0], [0, 0, deep]);
      }
  }

  /** The long corridor, a door in every piece of it but the last. Everything but its floor. */
  private corridor(gl: WebGL2RenderingContext, q: Quad, cam: Pose, real: boolean) {
    const up: V3 = [0, TALL, 0];
    const aside = behind(2.6, this.c.width / this.c.height);
    for (let i = 1; i <= this.n; i++) {
      const c = doorZ(i);
      const z = c - SEG / 2;
      if (z + SEG < cam.z - 6 || z > cam.z + 34) continue;
      const kind = this.o.doors[i];
      const side = kind ? sideOf(i) : 0;
      q("ceiling", [-HALF, TALL, z], [0, 0, SEG], [2 * HALF, 0, 0]);
      q(side === 1 ? "wall" : "plain", [HALF, 0, z + SEG], [0, 0, -SEG], up);
      q(side === -1 ? "wall" : "plain", [-HALF, 0, z], [0, 0, SEG], up);
      if (!side) continue;
      const open = this.me.open[i];
      const x0 = side * HALF;
      const h = DOOR.w / 2;
      // the thickness of the wall
      const jamb: Look = { uv: [0.5 + 0.54 / SEG, 0, 0.5 + 0.655 / SEG, DOOR.h / TALL], tint: 0.55 };
      for (const e of [-1, 1]) q("wall", [x0, 0, c + e * (h + 0.012)], [side * 0.2, 0, 0], [0, DOOR.h + 0.012, 0], jamb);
      q("wall", [x0, DOOR.h + 0.012, c - h - 0.012], [side * 0.2, 0, 0], [0, 0, DOOR.w + 0.024], { ...jamb, tint: 0.3 });
      q("wall", [x0, 0.002, c - h], [side * 0.3, 0, 0], [0, 0, DOOR.w], { ...jamb, tint: 0.4 });
      if (open > 0.001) q(`room-${kind}`, [side * (HALF + 2.6), -2.4, c - aside + side * 2.4], [0, 0, -side * 4.8], [0, 5.7, 0], { kind: 1, alpha: 0.25 + 0.75 * open, room: kind });
      const phi = open * 1.82;
      q(`door-${kind}`, [x0 + side * 0.05, 0, c + side * h], [side * Math.sin(phi) * DOOR.w, 0, -side * Math.cos(phi) * DOOR.w], [0, DOOR.h, 0], { tint: lerp(1, 0.3, Math.sin(Math.min(phi, 1.57))) });
      // its light comes out under it
      if (real && open < 0.5 && this.me.door === i) {
        gl.depthMask(false);
        q("plain", [x0 - side * 0.01, 0.004, c + h], [0, 0, -DOOR.w], [-side * 0.5, 0, 0], { kind: 3, alpha: 0.5 * smooth(0.1, 0.8, cam.turn) * (1 - open * 2) });
        gl.depthMask(true);
      }
    }
    q("end", [-HALF, 0, this.n * SEG], [2 * HALF, 0, 0], up);
    if (real && this.other > 0.01) q("figure", [-0.62, 0, this.n * SEG - 5.4], [0.95, 0, 0], [0, 1.9, 0], { kind: 2, alpha: this.other });
  }

  /** Sixteen steps up, a rail on each wall, and the gate. */
  private stairs(gl: WebGL2RenderingContext, q: Quad) {
    const { x: M, foot, steps, run, up } = WELL;
    const [X0, X1] = [M - HALF, M + HALF];
    const wide: V3 = [2 * HALF, 0, 0];
    const high: V3 = [0, RISE + TALL, 0];
    q("stair-side", [X0, 0, 0], [0, 0, GATE], high);
    q("stair-side", [X1, 0, GATE], [0, 0, -GATE], high, { uv: [1, 0, 0, 1] });
    for (const [a, b, u0, u1] of [[0, TOP - 1.2, 0, 0.46], [TOP - 1.2, GATE, 0.27, 0.73]])
      q("ceiling", [X0, a ? RISE + TALL : TALL, a], [0, a ? 0 : RISE, b - a], wide, { uv: [u0, 0, u1, 1] });
    // the picture from above lies on its side: its lower edge is the right wall
    const floor = (a: number, b: number, y: number, kind = 0) => q("stair-top", [X0, y, a], [0, 0, b - a], wide, { kind, uv: [a / GATE, 1, b / GATE, 0] });
    floor(0, foot, 0);
    floor(TOP, GATE, RISE);
    for (let i = 0; i < steps; i++) {
      const z = foot + i * run;
      q("stair-front", [X0, i * up, z], wide, [0, up, 0], { kind: 5, uv: [0, i / steps, 1, (i + 1) / steps] });
      floor(z, z + run, (i + 1) * up, 4);
    }
    const long: V3 = [0, RISE, TOP - foot];
    for (const e of [-1, 1]) {
      const x = M + e * (HALF - 0.12);
      q("stair-rail", [x, 1.0, foot], long, [0, 0.058, 0]);
      q("stair-rail", [x, 1.058, foot], long, [e * 0.058, 0, 0], { tint: 1.5 });
    }
    const jolt = this.bang * Math.sin(this.t * 83) * 0.014;
    q("stair-gate", [X0 + jolt, RISE, GATE], wide, [0, TALL, 0], { tint: 1.15 });
    gl.depthMask(false);
    const pass = ((this.t * 0.42) % 5) - 1.6; // to and fro is not needed: it always goes the same way
    q("stair-fire", [X0 + jolt, RISE, GATE - 0.01], wide, [0, TALL, 0], { kind: 6, alpha: 1.7 * this.heat, room: pass });
    if (this.who > 0.01) q("figure", [M + 0.12, RISE, TOP + 0.6], [0.95, 0, 0], [0, 1.9, 0], { kind: 2, alpha: this.who });
    gl.depthMask(true);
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

type Look = { kind?: number; alpha?: number; tint?: number; uv?: [number, number, number, number]; /** Which room it is; for the light of the gate, where the one behind it walks. */
  room?: number };
type Quad = (k: string, o: V3, u: V3, v: V3, x?: Look) => void;
