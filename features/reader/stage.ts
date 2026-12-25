import type { Life, LifeName, SkinName } from "@/content/stories";
import { fill, quad, type Quad, type Surface } from "@/lib/gl";

export type Shot = { src: string; focus: [number, number]; lamp: boolean; snow: boolean; life: Life[] };

/** How many small moving things one picture may have. */
const LIVES = 4;
const LIFE: Record<LifeName, number> = { glow: 1, flame: 2, blink: 3, signal: 4, left: 5, right: 6, steam: 7, pulse: 8 };
/** The usual size of each, as a part of the height of the picture. */
export const SIZE: Record<LifeName, number> = { glow: 0.2, flame: 0.16, blink: 0.06, signal: 0.2, left: 1, right: 1, steam: 1, pulse: 0.1 };

const KIND: Record<SkinName, number> = { snow: 0, ice: 1, frost: 2, candle: 3 };

/* Every story lets its pictures go in its own way: as blown snow, under water, behind frost, in embers. */
const FRAG = `
uniform sampler2D T; uniform vec2 R,F; uniform float A,D,t,K,L,U,M,V,N; uniform vec4 B[4];
float vn2(vec2 p){return .66*vn(p)+.34*vn(p*2.3+5.);}
void main(){
  vec2 uv=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R;
  float asp=R.x/R.y;
  vec2 p=vec2(uv.x*asp,uv.y);
  vec2 s=asp>A?vec2(1.,A/asp):vec2(asp/A,1.);
  s*=.94-.05*U;
  vec2 c=clamp(F,s*.5,1.-s*.5);
  float e=1.-D, a=1., n=fbm(p*3.2+4.);
  vec3 add=vec3(0.);
  vec2 w=vec2(0.);
  float g;
  if(K<.5){            // snow
    g=.62*fbm(p*5.+vec2(e*1.6,-e*.5))+.38*h21(floor(gl_FragCoord.xy/U3()));
    w=vec2(.16,.03)*e*(n-.2);
  }else if(K<1.5){     // under the ice
    g=fbm(p*2.1+vec2(0.,t*.02))*.94;
    vec2 q=vec2(fbm(p*3.5+t*.07),fbm(p*3.5+9.-t*.06))-.47;
    w=q*(.018+.17*e);
  }else if(K<2.5){     // a frosted pane, wiped by hand
    float f=ridge(p*4.2);
    g=.40*f+.42*fract(uv.y*.5+.12*sin(uv.x*6.+uv.y*3.)+.1)+.18*n;
    w=vec2(0.,.02)*e*f;
    add=vec3(.50,.62,.68)*.42*smoothstep(.46,.85,f)*smoothstep(.0,.5,e+.16);
  }else{               // embers
    g=.86*fbm(p*3.8)+.14*vn(p*46.);
    w=vec2(0.,.02)*e*n;
  }
  float d=D*1.3-.15;
  float soft=K<.5?.16:K<1.5?.30:K<2.5?.14:.035;
  a=smoothstep(g-soft,g+soft,d);
  // it breathes: a little nearer, a little further
  vec2 q=(uv-.5)*s*(.985+.015*sin(t*.16)*V)+c+w;
  // small lives inside the picture; everything else in it holds still
  vec3 lit=vec3(1.),haze=vec3(0.);
  vec2 sway=vec2(0.);
  for(int i=0;i<4;i++){vec4 b=B[i];if(b.w<.5)continue;
    float s0=float(i)*3.7;
    vec2 v=(q-b.xy)*vec2(A,1.);
    float near=exp(-dot(v,v)/(b.z*b.z)*2.2);
    float tr=.78+.34*vn(vec2(t*2.7+s0,3.))+.22*(vn(vec2(t*9.+s0,8.))-.5);
    if(b.w<1.5)lit*=mix(1.,tr,near);
    else if(b.w<2.5){lit*=mix(1.,tr*1.06,near);
      sway.x+=(vn(vec2(t*1.7+s0,q.y*9.-t*1.3))-.5)*.016*smoothstep(b.z*.5,-b.z*.6,v.y)*near;}
    else if(b.w<3.5)lit*=mix(1.,.45+1.25*smoothstep(-.25,.35,sin(t*4.4)),near);
    else if(b.w<4.5){float c=mod(t,7.);float f=c<3.6?smoothstep(.55,.72,abs(fract(c/1.2)-.5)*2.):1.;
      lit*=mix(1.,.10+1.15*(1.-f),near);}
    else if(b.w<6.5){float dir=b.w<5.5?-1.:1.,ph=fract(t/4.8+s0*.13);
      vec2 c=vec2(dir*(.03+.24*ph),-.02-.07*ph*ph)*b.z;
      float r=(.026+.12*ph)*b.z;vec2 k=(v-c)/r;
      float puff=exp(-dot(k,k)*1.1)*smoothstep(.0,.10,ph)*pow(1.-ph,1.5);
      haze+=vec3(.52,.59,.64)*puff*(.25+1.1*vn2(v*13.-vec2(t*.35*dir,-t*.1)));}
    else if(b.w<7.5){float up=max(0.,-v.y/(.30*b.z));
      float x=v.x/b.z-(vn2(vec2(up*2.1-t*.42+s0,s0))-.5)*.17*up;
      haze+=vec3(.58,.56,.52)*exp(-x*x/(.0007+.0045*up))*smoothstep(.0,.14,up)*smoothstep(1.,.12,up)*(.16+.75*vn2(vec2(v.x*15.+s0,v.y*8.+t*.5)));}
    else{float u=(q.x-b.x)/b.z,go=fract(t/2.6),beat=step(3.,mod(floor(t/2.6),4.));
      float on=step(0.,u)*step(u,1.)*smoothstep(.05,.03,abs(v.y));
      float h=beat*exp(-pow((u-.56)*22.,2.))*.045-beat*exp(-pow((u-.64)*24.,2.))*.02;
      float age=fract(go-u);
      lit*=mix(1.,.25+1.5*exp(-age*2.6),on*smoothstep(.012,.004,abs(v.y)));
      haze+=vec3(.20,1.,.42)*on*step(.004,abs(h))*smoothstep(.006,.001,abs(v.y+h))*exp(-age*2.6);
      haze+=vec3(.5,1.,.65)*exp(-dot(vec2((u-go)*b.z*A,v.y+h),vec2((u-go)*b.z*A,v.y+h))*9000.);}
  }
  vec3 col=texture2D(T,clamp(q+sway*V,.002,.998)).rgb;
  col=col*mix(vec3(1.),lit,V)+haze*V*(1.-.5*col);
  float lamp=1.-L*.62*smoothstep(.1,1.,.5+.5*sin(t*.55)*sin(t*.23+1.));
  col*=lamp;
  if(K>2.5){float b=smoothstep(g-.09,g,d)*(1.-smoothstep(g,g+.12,d))*step(.003,e)*step(.003,D);
    add+=vec3(1.,.36,.07)*b*.85*(.6+.4*vn(p*9.+t));a=max(a,b*.8);}
  if(K<.5){float b=smoothstep(.10,.0,abs(d-g))*step(.86,h21(floor(gl_FragCoord.xy/2.5)+floor(t*9.)))*step(.003,e)*step(.003,D);add+=vec3(.8,.88,.92)*b*.7;}
  // no frame: the picture ends in mist, and the mist moves
  float side=M>.5&&M<1.5?1.-uv.x:uv.x;
  vec2 dr=vec2(t*.016,-t*.007);
  float w1=fbm(p*1.55+dr),w2=fbm(p*4.6-dr*2.2+w1*1.4);
  float wisp=(w1-.48)*1.9+(w2-.48)*.75;
  float ed=M>1.5
    ?min(min(uv.x/.36,(1.06-uv.x)/.12),min((uv.y+.02)/.16,(1.-uv.y)/.30))
    :min(min((side+.03)/.20,(1.-side)/.34),min(uv.y/.24,(1.-uv.y)/.26));
  float m=smoothstep(.10,1.15,ed+wisp*clamp(1.5-ed*.55,0.,1.));
  m*=smoothstep(.0,.05,min(min(uv.x,1.-uv.x+step(1.5,M)),1.-uv.y));
  a*=m*step(.003,D);
  // its own fog hangs where picture and page meet
  float ring=smoothstep(.0,.35,m)*(1.-smoothstep(.45,1.,m));
  float fog=(ring*.85+.10*m)*smoothstep(.34,.72,w2)*smoothstep(.02,.5,D);
  vec3 fc=K<.5?vec3(.150,.185,.215):K<1.5?vec3(.080,.125,.165):K<2.5?vec3(.135,.165,.185):vec3(.150,.100,.060);
  // the quiet air between two pictures
  vec3 air=vec3(0.);
  if(K<.5||N>.5){for(int i=0;i<4;i++){float f=float(i),k=5.+f*4.5;
    vec2 q=p*k+vec2(t*(.22+.09*f)+sin(t*.3+f)*.3+f*7.1,-t*(.85+.16*f)),id=floor(q);
    vec2 o=(vec2(h21(id+f*3.1),h21(id.yx+f*5.7))-.5)*.7;
    air+=vec3(.66,.76,.82)*smoothstep(.060,.0,length(fract(q)-.5-o))*step(.66,h21(id+9.*f))*(.36-.05*f);}air*=K<.5?1.:m*D;}
  else if(K<1.5){float r=ridge(p*1.5+vec2(t*.013,-t*.02));
    air=vec3(.10,.19,.24)*smoothstep(.60,.96,r)*(.35+.65*fbm(p*1.3-t*.02));}
  else if(K>2.5){for(int i=0;i<3;i++){float f=float(i);vec2 q=p*(6.+f*4.)+vec2(sin(t*.2+f)*.5,t*(.09+.05*f)),id=floor(q);
    air+=vec3(.90,.62,.32)*smoothstep(.045,.0,length(fract(q)-.5-(vec2(h21(id+f),h21(id.yx+f))-.5)*.7))*step(.76,h21(id+f*9.))*.26;}}
  if(K<.5)air*=max(.55*m*(1.-a),N*a*1.5+m*(1.-a));
  else if(N<.5)air*=m*(1.-a);
  float fa=fog*.62;
  vec3 o=(col+add)*a;
  o=o*(1.-fa)+fc*fa+air;
  gl_FragColor=vec4(o,min(1.,a*(1.-fa)+fa+max(air.r,max(air.g,air.b))));
}`.replace("U3()", "2.");

/** Where the picture is let go: beside the text on the left, on the right, or over the whole screen behind it. */
export type Place = "left" | "right" | "full";
const MASK: Record<Place, number> = { left: 0, right: 1, full: 2 };

/** want: which picture; amount: how much of it (0..1); past: how far the reader is past it (0..1). */
export type Goal = { want: number; amount: number; past: number; see: boolean; place: Place };

/** One picture at a time, let in and out by the scroll. Runs in a worker where that is possible. */
export class Stage {
  private q: Quad | null;
  private g2: OffscreenCanvasRenderingContext2D | null = null;
  private tex: { t: WebGLTexture | null; img: ImageBitmap | null; asked: boolean }[];
  private goal: Goal = { want: -1, amount: 0, past: 0, see: false, place: "left" };
  private place: Place = "left";
  private shown = -1;
  private d = 0;
  private t = 0;
  private last = 0;
  private raf = 0;
  private drawn = false;
  private gone = false;

  constructor(
    private c: Surface,
    private shots: Shot[],
    private skin: SkinName,
    private still: boolean,
    private onPlace: (p: Place) => void,
  ) {
    this.q = quad(c, FRAG);
    if (!this.q) this.g2 = c.getContext("2d") as OffscreenCanvasRenderingContext2D | null;
    this.tex = shots.map(() => ({ t: null, img: null, asked: false }));
    this.warm();
  }

  /** The first drawing of a shader is the slow one, so it is done while the title is still being read. */
  private warm = () => {
    const q = this.q;
    if (!q || this.gone) return;
    if (!q.ready()) return void (q.busy() && requestAnimationFrame(this.warm));
    if (this.drawn && this.d) return;
    const { gl } = q;
    q.set("R", this.c.width, this.c.height);
    q.set("K", KIND[this.skin]);
    q.set("A", 1);
    q.draw();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  size(w: number, h: number) {
    this.c.width = w;
    this.c.height = h;
    this.drawn = true;
    this.wake();
  }

  /** Fetches a picture ahead of its paragraph. */
  load(i: number) {
    const x = this.tex[i];
    if (!x || x.asked) return;
    x.asked = true;
    fetch(this.shots[i].src)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((img) => {
        const gl = this.q?.gl;
        if (this.gone || gl?.isContextLost()) return;
        if (gl) x.t = fill(gl, img);
        x.img = img;
        this.wake();
      })
      .catch(() => {
        x.asked = false; // the text is still there; the next try may work
      });
  }

  set(goal: Goal) {
    this.goal = goal;
    this.wake();
  }

  free() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.q?.free();
  }

  private wake() {
    if (!this.raf && !this.gone) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (ms: number) => {
    this.raf = 0;
    const g = this.goal;
    const moving = Math.abs((g.want === this.shown ? g.amount : 0) - this.d) > 0.002 || g.want !== this.shown;
    // sixty times a second is enough for a dissolve, half of that for a picture that only breathes
    if (ms - this.last < (moving ? 15 : 31)) return this.wake();
    const dt = Math.min(0.05, (ms - this.last) / 1000 || 0.016);
    this.last = ms;
    if (this.paint(dt, g)) this.wake();
  };

  /** Returns true while there is something left to move. */
  private paint(dt: number, { want, amount, past, see, place }: Goal): boolean {
    const got = want >= 0 && !!this.tex[want]?.img;
    const to = want === this.shown && got ? amount : 0;
    if (this.still) this.d = to;
    else this.d += (to - this.d) * (1 - Math.exp(-dt / 0.2));
    if (Math.abs(to - this.d) < 0.002) this.d = to;
    if (want !== this.shown && this.d < 0.004) {
      this.shown = want;
      this.d = 0;
      if (want >= 0 && place !== this.place) {
        this.place = place;
        this.onPlace(place);
      }
      this.wake();
    }
    const gl = this.q?.gl;
    const bare = this.d <= 0.002;
    const air = !this.still && see && !!this.q && this.skin === "snow";
    if (bare && !air) {
      if (this.drawn) {
        gl?.clearColor(0, 0, 0, 0);
        gl?.clear(gl.COLOR_BUFFER_BIT);
        this.g2?.clearRect(0, 0, this.c.width, this.c.height);
        this.drawn = false;
      }
      return to > 0;
    }
    if (!this.still) this.t += dt;
    const x = this.tex[this.shown];
    const shot = this.shots[this.shown];
    const W = this.c.width;
    const H = this.c.height;
    if (this.q && gl) {
      if (gl.isContextLost()) return false;
      if (!this.q.ready()) return this.q.busy();
      this.drawn = true;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, x?.t ?? null);
      const { set } = this.q;
      set("R", W, H);
      set("F", ...(shot?.focus ?? [0.5, 0.5]));
      set("A", x?.img ? x.img.width / x.img.height : 1);
      set("D", bare ? 0 : this.d);
      set("t", this.t);
      set("K", KIND[this.skin]);
      set("L", shot?.lamp && !this.still ? 1 : 0);
      set("U", past);
      set("M", MASK[this.place]);
      set("V", this.still ? 0 : 1);
      set("N", shot?.snow && !this.still ? 1 : 0);
      for (let i = 0; i < LIVES; i++) {
        const [kind, x, y, size] = shot?.life[i] ?? [];
        set(`B[${i}]`, x ?? 0, y ?? 0, kind ? (size ?? SIZE[kind]) : 1, kind && !this.still ? LIFE[kind] : 0);
      }
      this.q.draw();
      return !this.still || Math.abs(to - this.d) > 0.002;
    }
    // no WebGL: the same picture with soft edges and plain opacity
    const g = this.g2;
    if (!g || !x?.img) return false;
    this.drawn = true;
    const k = Math.max(W / x.img.width, H / x.img.height);
    const w = x.img.width * k;
    const h = x.img.height * k;
    const hold = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, W, H);
    g.globalAlpha = this.d;
    g.drawImage(x.img, hold(W / 2 - w * shot.focus[0], W - w, 0), hold(H / 2 - h * shot.focus[1], H - h, 0), w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "destination-in";
    for (const [x1, y1] of [
      [W, 0],
      [0, H],
    ]) {
      const f = g.createLinearGradient(0, 0, x1, y1);
      f.addColorStop(0, "transparent");
      f.addColorStop(0.35, "#000");
      f.addColorStop(0.7, "#000");
      f.addColorStop(1, this.place === "full" && x1 ? "#000" : "transparent");
      g.fillStyle = f;
      g.fillRect(0, 0, W, H);
    }
    return Math.abs(to - this.d) > 0.002;
  }
}
