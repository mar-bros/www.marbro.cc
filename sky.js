// 首屏的夜空：南极光、南十字星和水面倒影，WebGL 实时渲染，没有图片和第三方库。水平线高度读 .sky 的 --hz；.sky.strip 只画一帧。
// 不支持 WebGL 或没有 JS 时，用样式里 .sky 的静态夜空渐变
const FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uDpr; uniform vec2 uPtr; uniform float uHz, uCross;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.03+7.1)*.3 + noise(p*4.1+3.7)*.15; }

// 极光：三层光幕。每层有一条起伏的下缘，光从下缘向上拉丝、变淡，颜色由绿到青再到一点紫
vec3 aurora(vec2 p){
  vec3 sum = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float x = p.x * (1. + k*.22) + k*4.7 + .10*sin(p.y*4. + p.x*2.2 + uTime*.12 + k);
    float w  = fbm(vec2(x*.95 + uTime*.018*(1.+k*.5), k*9.1 + uTime*.022));
    float w2 = fbm(vec2((x+.03)*.95 + uTime*.018*(1.+k*.5), k*9.1 + uTime*.022));
    float base = .10 + k*.13 + (w - .5)*1.05;
    float fold = clamp(abs(w2 - w) * 46., 0., 1.);
    float d = p.y - base;
    float h = mix(.22, .62, noise(vec2(x*1.6 + 3., uTime*.05 + k*5.)));
    float up = smoothstep(-.03, .035, d) * exp(-max(d, 0.) / h * 2.5);
    float ray = .5*noise(vec2(x*11. + w*9., uTime*.16 + k*7.)) + .5*noise(vec2(x*31. + w*14., uTime*.24 + k*3.));
    ray = mix(.34, 1.25, smoothstep(.22, .8, ray));
    float patchy = smoothstep(.26, .68, noise(vec2(x*.75 - uTime*.03, k*5.3 + 1.7)));
    float a = clamp(d / h, 0., 1.);
    vec3 c = mix(vec3(.20, .98, .58), vec3(.08, .62, .62), smoothstep(0., .5, a));
    c = mix(c, vec3(.42, .26, .72), smoothstep(.45, 1., a));
    sum += c * up * ray * patchy * (.62 + .75*fold) * (1. - k*.2);
  }
  return sum;
}

float star(vec2 px, vec2 at, float r){ float d = length(px - at) / r; return exp(-d*d*2.2) + .22*exp(-d*1.15); }

vec3 stars(vec2 px, float H){
  float s = 0.;
  for (int i = 0; i < 2; i++) {
    float k = float(i), cell = 46. + k*38.;
    vec2 g = px / cell, id = floor(g);
    float h = hash(id + k*31.7);
    if (h > .52) {
      vec2 at = (id + .2 + .6*vec2(hash(id+1.3+k), hash(id+4.1+k))) * cell;
      float tw = .62 + .38*sin(uTime*(.6 + h*1.9) + h*60.);
      s += star(px, at, .75 + k*.35) * (h - .5) * 1.9 * tw;
    }
  }
  return vec3(.86, .95, 1.) * s;
}

// 南十字星和两颗指极星，朝南看、十字立正时的位置。由 J2000 赤经赤纬做心射投影算出，单位是十字竖轴长度的一半
vec3 cross_(vec2 px, vec2 o, float u){
  float tw = .9 + .1*sin(uTime*.9);
  vec3 c = vec3(.80,.92,1.)  * star(px, o + u*vec2(  .08,-1.00), 2.5);        // 十字架二
  c += vec3(1.,.80,.62)      * star(px, o + u*vec2( -.11, 1.00), 2.1);        // 十字架一
  c += vec3(.80,.92,1.)      * star(px, o + u*vec2( -.80,  .11), 2.2) * tw;   // 十字架三
  c += vec3(.86,.95,1.)      * star(px, o + u*vec2(  .59,  .44), 1.7);        // 十字架四
  c += vec3(1.,.90,.78)      * star(px, o + u*vec2(  .31, -.10), 1.1);        // 十字架增一
  c += vec3(.84,.94,1.)      * star(px, o + u*vec2(-3.89, -.80), 1.9);        // 指极星：马腹一
  c += vec3(1.,.93,.80)      * star(px, o + u*vec2(-5.24,-1.58), 2.4);        // 指极星：南门二
  return c;
}

vec3 sky(vec2 p){
  float y = clamp(p.y, 0., 1.4);
  vec3 c = mix(vec3(.030,.135,.135), vec3(.006,.030,.045), smoothstep(0., .85, y));
  c += vec3(.95,.52,.22) * .30 * exp(-y*13.) * (.55 + .45*smoothstep(-.2, 1.3, p.x));   // 地平线上最后一点暮光
  return c;
}

void main(){
  vec2 px = gl_FragCoord.xy / uDpr, R = uRes / uDpr;
  float hz = R.y * uHz;                       // 水平线
  float U = max(R.y - hz, R.x*.55);
  vec2 p = vec2((px.x + uPtr.x*10.) / R.y, (px.y - hz) / U);
  vec3 c;
  if (px.y > hz) {
    vec3 a = aurora(p);
    float up = smoothstep(.02, .3, p.y);
    c = sky(p) + a*1.02;
    vec2 sp = px + uPtr*5.;
    float dim = up * (1. - .55*clamp(dot(a, vec3(.4)), 0., 1.));
    c += stars(sp, R.y) * dim;
    float u = min(R.x*.075, uCross);
    c += cross_(sp, vec2(R.x - max(u*1.5, R.x*.13), R.y - max(u*1.9, R.y*.16)), u);
  } else {
    // 水面：把天空倒过来，越近波纹越大
    float z = (hz - px.y) / hz;
    float wave = noise(vec2(px.x*.010/(.12+z), 34.*log(1.+z*5.) - uTime*.35)) - .5;
    float fine = noise(vec2(px.x*.045/(.12+z), 90.*log(1.+z*5.) - uTime*.8)) - .5;
    vec2 q = vec2(p.x + (wave*.11 + fine*.03)*(.15+z), z*.42 + (wave*.16 + fine*.08)*z);
    c = (sky(abs(q)) + aurora(q)*.9) * mix(.78, .34, z);
    c += vec3(1.,.62,.3) * .05 * smoothstep(.12, .5, fine + wave*.4) * (1.-z);
  }
  c = 1. - exp(-c*1.5);
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 150.;   // 细噪点，防止暗部出现色带
  gl_FragColor = vec4(c, 1.);
}
`;

(function () {
  const canvas = document.createElement('canvas');
  canvas.id = 'sky';
  canvas.setAttribute('aria-hidden', 'true');
  const host = document.querySelector('.sky');
  host.prepend(canvas);
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }                      // 不支持就用 CSS 里的静态夜空
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); return s; };
  const prog = gl.createProgram();
  compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }');
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getShaderInfoLog(fs)); canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n);
  const uRes = u('uRes'), uTime = u('uTime'), uDpr = u('uDpr'), uPtr = u('uPtr'), uHz = u('uHz'), uCross = u('uCross');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // 办事页（窄天空）只画一帧：和门面同一片天，但不耗电、不分散注意力
  const still = { get matches() { return calm.matches || host.classList.contains('strip'); } };
  const START = 40;                                          // 从好看的一刻开始，静态时也停在这里
  let px = 0, py = 0, tx = 0, ty = 0, last = 0, clock = START, raf = 0;

  function draw() {
    // 极光本来就柔，最多 1.5 倍像素，省电
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h); gl.uniform1f(uTime, clock); gl.uniform1f(uDpr, dpr); gl.uniform2f(uPtr, px, py);
    gl.uniform1f(uHz, parseFloat(getComputedStyle(host).getPropertyValue('--hz')) / 100);
    gl.uniform1f(uCross, host.classList.contains('strip') ? 20 : 46);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 30) { return; }                         // 约 30 帧，慢动作够用
    clock += Math.min(now - last, 100) / 1000; last = now;
    px += (tx - px) * .05; py += (ty - py) * .05;
    draw();
  }
  function start() {
    cancelAnimationFrame(raf);
    if (still.matches) { draw(); } else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = .5 - e.clientY / innerHeight; }, { passive: true });
  addEventListener('resize', () => { if (still.matches) { draw(); } });
  document.addEventListener('visibilitychange', start);
  calm.addEventListener('change', start);
  new ResizeObserver(() => { if (still.matches) { draw(); } }).observe(host);
  draw(); start();
})();
