/** The little that is needed to run one fragment shader over a canvas. */
export type Quad = {
  gl: WebGLRenderingContext;
  /** Ask before every set() and draw(). */
  ready: () => boolean;
  /** Not ready yet, but it will be. */
  busy: () => boolean;
  set: (name: string, ...v: number[]) => void;
  draw: () => void;
  /** Loads one picture into `uniform sampler2D T`. Its sides should be cut by the shader, not repeated. */
  picture: (src: string, done?: () => void) => void;
  free: () => void;
};

export type Surface = HTMLCanvasElement | OffscreenCanvas;

export function quad(canvas: Surface, frag: string): Quad | null {
  const gl = (canvas as HTMLCanvasElement).getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  // compiling takes a while on a phone, so nobody waits for it: ready() turns true when it is done
  const side = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const make = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const pr = gl.createProgram()!;
  const body = make(gl.FRAGMENT_SHADER, "precision highp float;\n" + NOISE + frag);
  gl.attachShader(pr, make(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
  gl.attachShader(pr, body);
  gl.bindAttribLocation(pr, 0, "a");
  gl.linkProgram(pr);
  let state: "making" | "ready" | "failed" = "making";
  const where = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    busy: () => state === "making" && !gl.isContextLost(),
    ready() {
      if (state !== "making") return state === "ready";
      if (gl.isContextLost()) return false;
      if (side && !gl.getProgramParameter(pr, side.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        console.error(gl.getShaderInfoLog(body) || gl.getProgramInfoLog(pr));
        state = "failed";
        return false;
      }
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      state = "ready";
      return true;
    },
    set(name, ...v) {
      if (!where.has(name)) where.set(name, gl.getUniformLocation(pr, name));
      const u = where.get(name)!;
      if (v.length === 1) gl.uniform1f(u, v[0]);
      else if (v.length === 2) gl.uniform2f(u, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(u, v[0], v[1], v[2]);
      else gl.uniform4f(u, v[0], v[1], v[2], v[3]);
    },
    draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    picture(src, done) {
      fetch(src)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b))
        .then((img) => {
          if (gl.isContextLost()) return;
          fill(gl, img);
          done?.();
        })
        .catch(() => {}); // without it the pane is only dark
    },
    free() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** A new texture from a picture of any size, left bound. */
export function fill(gl: WebGLRenderingContext, img: TexImageSource) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float ridge(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*(1.-abs(2.*vn(p)-1.));p=mat2(1.7,1.1,-1.1,1.7)*p+3.1;a*=.52;}return s;}
`;
