import type { SkinName } from "@/content/stories";
import { quad, type Surface } from "@/lib/gl";

/* The air of each story, behind its title. */
const BODY: Record<SkinName, string> = {
  snow: `
  vec3 c=mix(vec3(.026,.035,.044),vec3(.060,.082,.098),smoothstep(1.,.35,uv.y));
  float hill=.70+.05*sin(p.x*2.1+.6)+.03*sin(p.x*5.3+1.)+.012*fbm(p*9.);
  float land=smoothstep(hill-.004,hill+.004,uv.y);
  float moon=length(p-vec2(asp*.80,.24));
  c+=vec3(.50,.62,.66)*exp(-moon*5.2)*.30*(1.-land);
  c=mix(c,vec3(.070,.094,.112)*(1.2-.75*(uv.y-hill)/(1.-hill))*(.8+.4*fbm(p*vec2(5.,16.))),land);
  float sn=0.;
  for(int i=0;i<5;i++){float f=float(i);float k=6.+f*5.;
    vec2 q=p*k+vec2(t*(.35+.12*f)+sin(t*.3+f)*.3+f*7.1,-t*(1.2+.22*f));
    vec2 id=floor(q);vec2 w=fract(q)-.5;
    vec2 o=(vec2(h21(id+f*3.1),h21(id.yx+f*5.7))-.5)*.7;
    sn+=smoothstep(.055,.0,length(w-o))*step(.62,h21(id+9.*f))*(.75-.11*f);}
  c+=vec3(.72,.82,.88)*sn*.62;`,
  ice: `
  float thin=mix(.45,1.,smoothstep(.6,1.2,asp)),hz=mix(.072,.25,smoothstep(.6,1.2,asp)),y=uv.y-hz;
  vec3 c=mix(vec3(.009,.015,.022),vec3(.022,.040,.052),smoothstep(-.1,hz,uv.y));
  float hill=hz-.035-.055*fbm(vec2(p.x*2.6,1.7));
  c=mix(c,vec3(.006,.011,.015),smoothstep(hill,hill+.005,uv.y));
  if(y>0.){
    float z=.20/(y+.022);
    vec2 q=vec2((p.x-asp*.5)*z*1.7+3.,z*2.6)*.92; vec2 id=floor(q),f=fract(q);
    float a=9.,b=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j));
      vec2 r=o+vec2(h21(id+o),h21((id+o).yx+4.7))*.92-f+.13*(fbm(q*2.6)-.5);float d=dot(r,r);
      if(d<a){b=a;a=d;}else if(d<b)b=d;}
    float cr=sqrt(b)-sqrt(a),near=smoothstep(.0,.30,y);
    float dep=fbm(q*.7+vec2(t*.010,0.));
    c=mix(vec3(.014,.026,.034),vec3(.018,.044,.058),dep)*(1.25-.7*uv.y);
    c+=vec3(.30,.46,.53)*smoothstep(.020,.0,cr)*near*.30*smoothstep(.30,.62,fbm(q*.8+3.));
    c+=vec3(.08,.13,.16)*smoothstep(.16,.0,cr)*near*.26;
    vec2 u=(p-vec2(asp*(.63+.05*sin(t*.10)),.70+.03*sin(t*.17)))*vec2(1.,2.1);
    c+=vec3(.36,.030,.045)*exp(-9.*length(u))*.60*(.65+.5*dep);
  }
  for(int i=0;i<17;i++){float f=float(i);
    float x=asp*(.04+.057*f+.022*(h21(vec2(f,2.))-.5)),s=.45+.55*h21(vec2(f,8.));
    s*=.86+.14*sin(t*(.6+s)+f*2.);
    vec2 d=vec2(p.x-x,uv.y-hz+.004);
    c+=vec3(1.,.66,.30)*s*(exp(-length(d)*210.)*.95+exp(-length(d)*34.)*.13*thin*thin);
    if(y>0.)c+=vec3(1.,.60,.26)*s*exp(-abs(d.x)*(150.-60.*min(1.,y*3.)))*exp(-y*7.5)*.17*thin*thin*(.55+.9*vn(vec2(p.x*24.,y*70.-t*.6)));}`,
  frost: `
  vec3 c=mix(vec3(.026,.038,.046),vec3(.014,.020,.025),uv.y);
  float lamp=exp(-3.4*length((p-vec2(asp*.63,.60))*vec2(1.,1.2)));
  c+=vec3(.46,.26,.065)*lamp*(.42+.03*sin(t*5.1)+.03*sin(t*8.3+1.));
  float ed=min(min(uv.x*asp,(1.-uv.x)*asp),min(uv.y*1.1,(1.-uv.y)*1.3));
  vec2 fit=asp>1.6?vec2(1.,1.6/asp):vec2(asp/1.6,1.);
  vec2 at=vec2(uv.x<.5?uv.x*fit.x:1.-(1.-uv.x)*fit.x,uv.y<.5?uv.y*fit.y:1.-(1.-uv.y)*fit.y);
  float ice=texture2D(T,at).r;
  float grow=(.12+.26*(1.-exp(-t*.42)))*min(1.,asp*.66);
  float cover=1.-smoothstep(.25,1.,(ed+.10*(fbm(p*3.)-.5))/grow);
  float quiet=smoothstep(0.,.22,abs(uv.x-.5)-.24)*.45+.55;
  float thin=mix(.30,1.,smoothstep(.6,1.2,asp));
  c+=vec3(.42,.56,.63)*cover*quiet*thin*(ice*.74+.05*fbm(p*7.));
  c+=vec3(.50,.30,.10)*ice*cover*lamp*.55*thin;
  vec2 q=p*vec2(9.,3.2);q.y-=t*.05*(.4+h21(vec2(floor(q.x),1.)));
  float run=smoothstep(.10,.0,abs(fract(q.x)-.5-.18*sin(q.y*2.1+floor(q.x)*3.)))*step(.72,h21(vec2(floor(q.x),7.)));
  c*=1.-.22*run*(1.-cover);c+=vec3(.20,.25,.27)*run*.05*(1.-cover);`,
  candle: `
  float fl=.86+.07*sin(t*7.1)*sin(t*2.3)+.05*sin(t*11.7+1.)+.04*sin(t*3.1);
  vec2 l=vec2(asp*.615,.94);float calm=mix(.42,1.,smoothstep(.6,1.3,asp));
  float d=length((p-l)*vec2(1.,.92));
  float wall=.62+.55*fbm(p*2.7+2.);
  vec3 c=vec3(.040,.026,.015)+(vec3(.40,.19,.058)*exp(-d*2.3)*wall+vec3(.34,.18,.06)*exp(-d*8.))*fl*calm;
  float du=0.;
  for(int i=0;i<3;i++){float f=float(i);vec2 q=p*(8.+f*5.)+vec2(sin(t*.2+f)*.5,t*(.10+.05*f));vec2 id=floor(q);
    du+=smoothstep(.05,.0,length(fract(q)-.5-(vec2(h21(id+f),h21(id.yx+f))-.5)*.7))*step(.78,h21(id+f*9.));}
  c+=vec3(1.,.70,.36)*du*.20*exp(-d*2.);`,
};

export type Air = { size: (w: number, h: number) => void; run: (on: boolean) => void };

/** Paints the air of a story on a canvas, on the page or in a worker. */
export function air(c: Surface, skin: SkinName, still: boolean, frost: string, centre = false): Air | null {
  const q = quad(
    c,
    `uniform sampler2D T;uniform vec2 R;uniform float t;void main(){vec2 uv=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R;float asp=R.x/R.y;vec2 p=vec2(uv.x*asp,uv.y);${centre ? BODY[skin].replace("asp*.615", "asp*.5") : BODY[skin]}
    c+=(h21(gl_FragCoord.xy+fract(t))-.5)*.010;
    float fade=smoothstep(1.,.76,uv.y);gl_FragColor=vec4(c*fade,fade);}`,
  );
  if (!q) return null;
  let raf = 0;
  let on = false;
  let from = 0;
  let last = 0;
  const draw = (ms: number) => {
    if (!q.ready()) return false;
    if (!from) from = still ? 1 : ms;
    q.set("R", c.width, c.height);
    q.set("t", (ms - from) / 1000 + 2);
    q.draw();
    return true;
  };
  // reduced motion: one frame, as soon as it can be drawn
  const once = () => {
    cancelAnimationFrame(raf);
    if (!draw(9000) && q.busy()) raf = requestAnimationFrame(once);
  };
  const loop = (ms: number) => {
    raf = on ? requestAnimationFrame(loop) : 0;
    // slow air does not need more than this, whatever the screen can do
    if (ms - last < 27) return;
    last = ms;
    draw(ms);
  };
  if (skin === "frost") q.picture(frost, () => still && once());
  return {
    size(w, h) {
      c.width = w;
      c.height = h;
      if (still) once();
    },
    run(v) {
      if (still || v === on) return;
      on = v;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
    },
  };
}
