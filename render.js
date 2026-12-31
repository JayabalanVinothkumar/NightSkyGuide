// Draws the photo-real sky with WebGL 2: air, Milky Way, stars, lit planets and the landscape.
// app.js draws lines and labels on a clear canvas above it. Without WebGL 2, app.js paints a simple sky itself.
const Render = (() => {
  const cv = document.querySelector('#gl'); let gl = null, ok = false, prog = {}, tex = {}, starBuf, quad, nStars = 0, starData = null, onload = () => {}, W = 0, H = 0, dpr = 1;
  const COMMON = `#version 300 es
precision highp float;
const float PI=3.14159265359;
vec4 wrapped(sampler2D s, vec2 uv){ // no seam where the map joins
  float a=fract(uv.x), b=fract(uv.x+.5), ax=dFdx(a), bx=dFdx(b), ay=dFdy(a), by=dFdy(b);
  return textureGrad(s, vec2(a,uv.y), vec2(abs(ax)<abs(bx)?ax:bx,dFdx(uv.y)), vec2(abs(ay)<abs(by)?ay:by,dFdy(uv.y))); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
`;
  // colour of the clear air in one direction. d and sun: x north, y west, z up
  const AIR = `
uniform vec3 uSun, uMoon; uniform float uMoonLight;
vec3 air(vec3 d){
  float h=max(d.z,0.), s=degrees(asin(clamp(uSun.z,-1.,1.)));
  float c=dot(d,uSun), side=dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5));
  float day=smoothstep(-6.,12.,s), dusk=smoothstep(-17.,-3.,s)*(1.-smoothstep(3.,16.,s));
  vec3 night=mix(vec3(.040,.130,.155),vec3(.005,.026,.040),pow(h,.42));
  night+=vec3(.045,.075,.095)*uMoonLight*(.35+.65*pow(max(dot(d,uMoon),0.),6.));
  vec3 blue=mix(vec3(.66,.80,.88),vec3(.10,.31,.55),pow(h,.40));
  vec3 col=mix(night,blue,day);
  float tw=smoothstep(-18.,-4.,s);
  col=mix(col,mix(vec3(.20,.33,.46),vec3(.035,.10,.21),pow(h,.45)),tw*(1.-day)*.85);
  float near=pow(.5+.5*side,2.2);
  col+=dusk*near*(vec3(1.,.42,.16)*exp(-h*9.)*.85+vec3(.62,.24,.22)*exp(-h*3.6)*.38);
  col+=dusk*(1.-near)*vec3(.34,.17,.24)*exp(-pow((h-.13)*8.,2.))*.35;
  float ang=acos(clamp(c,-1.,1.)), over=smoothstep(-2.,1.,s);
  col+=over*(vec3(1.,.90,.70)*exp(-ang*14.)*.9+vec3(1.,.82,.58)*exp(-ang*3.6)*.28);
  return col; }
`;
  const VS = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }`;
  const RAY = `
in vec2 v; out vec4 o; uniform vec2 uRes, uC; uniform float uK; uniform mat3 uCam;
vec3 ray(){ vec2 p=vec2((v.x*.5+.5)*uRes.x-uC.x, uC.y-(.5-v.y*.5)*uRes.y)/(2.*uK); float q=dot(p,p), d=(1.-q)/(1.+q); return normalize(uCam*vec3(p*(1.+d),d)); }
`;
  const SRC = {
    sky: [VS, COMMON + AIR + RAY + `
uniform mat3 uGal; uniform sampler2D uMilky; uniform float uMilkyOn;
void main(){ vec3 d=ray(), c=air(d); float s=degrees(asin(clamp(uSun.z,-1.,1.)));
  if(uMilkyOn>0.&&s<-6.){ vec3 g=uGal*d; vec3 m=wrapped(uMilky,vec2(.5-atan(g.y,g.x)/(2.*PI),.5-asin(clamp(g.z,-1.,1.))/PI)).rgb;
    float f=uMilkyOn*(1.-smoothstep(-16.,-7.,s))*(1.-.72*uMoonLight)*smoothstep(-.02,.30,d.z); c+=pow(m,vec3(1.25))*vec3(.86,.98,1.06)*f; }
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)/200.,1.); }`],
    land: [VS, COMMON + AIR + RAY + `
uniform sampler2D uLand;
void main(){ vec3 d=ray(); float alt=degrees(asin(clamp(d.z,-1.,1.))); 
  float pa=alt>0.?alt*2.2:alt; // hills are drawn lower than in the photo so they hide less of the sky
  vec4 t=wrapped(uLand,vec2(atan(-d.y,d.x)/(2.*PI)+.12,(12.-pa)/102.)); t.a*=smoothstep(5.4,5.2,alt);
  float s=degrees(asin(clamp(uSun.z,-1.,1.))), day=smoothstep(-5.,14.,s), tw=smoothstep(-17.,-2.,s); vec3 b=pow(t.rgb,vec3(1.5)); float g=dot(b,vec3(.3,.6,.1));
  vec3 night=mix(vec3(g),b,.35)*vec3(.17,.31,.36)*(2.4+1.8*uMoonLight);
  vec3 dusk=b*vec3(.62,.60,.78)+b*vec3(1.1,.42,.16)*pow(max(.5+.5*dot(normalize(d.xy),-normalize(uSun.xy+1e-5)),0.),2.)*.7;
  vec3 c=mix(mix(night,dusk,tw),b*vec3(1.75,1.62,1.42),day);
  vec3 hz=air(normalize(vec3(d.xy,.02))); float far=smoothstep(-7.,1.5,alt); c=mix(c,hz,far*mix(.34,.30,day)); // distance haze
  c*=mix(.62,1.,smoothstep(-75.,-8.,alt));
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.)*t.a; }`],
    star: [`#version 300 es
in vec3 a; in vec4 b; uniform mat3 uRot, uCam; uniform vec2 uRes, uC; uniform float uK, uLim, uDim, uZoom, uDpr; out vec3 col; out float mg, sz;
void main(){ vec3 h=uRot*a; vec3 e=h*uCam; // e: right, up, forward
  float m=2.*uK/(1.+e.z); vec2 p=uC+vec2(e.x,-e.y)*m; mg=b.w; float keep=(b.w<uLim&&h.z>-.01&&e.z>-.6)?1.:0.;
  gl_Position=keep>0.?vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.):vec4(9.,9.,0.,1.);
  sz=max(5.,(6.2-b.w)*(b.w<1.6?6.2:3.4))*min(1.6,uZoom); gl_PointSize=sz*uDpr;
  float low=smoothstep(0.,.32,h.z); col=mix(vec3(1.,.74,.52),vec3(1.),.35+.65*low)*b.rgb*mix(.55,1.,low)*uDim; }`, COMMON + `
in vec3 col; in float mg, sz; out vec4 o;
void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p), px=r*sz*.5; float w=max(.62,(4.6-mg)*.36);
  float core=exp(-px*px/(w*w)), halo=mg<3.2?exp(-r*4.6)*.30*smoothstep(3.4,.2,mg):0.;
  float spike=mg<1.6?(exp(-abs(p.x)*46.)*exp(-abs(p.y)*4.2)+exp(-abs(p.y)*46.)*exp(-abs(p.x)*4.2))*.42*smoothstep(1.7,-.6,mg):0.;
  float edge=smoothstep(1.,.72,r), I=clamp(1.18-mg*.105,.34,1.25);
  vec3 c=mix(col,vec3(dot(col,vec3(.34))),core*.45)*core*I*1.15+col*(halo+spike); o=vec4(c*edge,0.); }`],
    ball: [`#version 300 es
in vec2 a; uniform vec2 uRes, uAt; uniform float uR, uPad; out vec2 v; void main(){ v=a*uPad; vec2 p=uAt+vec2(v.x,-v.y)*uR; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`, COMMON + `
in vec2 v; out vec4 o; uniform sampler2D uMap, uRing; uniform mat3 uBody; uniform vec3 uL, uTint; uniform float uR, uDay, uDim; uniform int uKind; // 0 rock, 1 air, 2 ringed, 3 glowing
void main(){ float r=length(v), px=1./uR, cover=smoothstep(1.+px*.7,1.-px*.7,r); vec3 n=vec3(v,sqrt(max(0.,1.-r*r))); vec3 b=uBody*n;
  vec4 c=vec4(0.); vec2 uv=vec2(.5+atan(b.y,b.x)/(2.*PI),.5-asin(clamp(b.z,-1.,1.))/PI);
  vec3 t=wrapped(uMap,uv).rgb; float mu=n.z;
  if(uKind==3){ vec3 hot=mix(uTint,vec3(1.),.30+.45*mu); vec3 s=hot*(.62+.62*dot(t,vec3(.5,.35,.15)))*(.45+.62*pow(mu,.55)); float e=max(r-1.,0.); vec3 g=uTint*(exp(-e*5.5)*.55+exp(-e*17.)*.55);
    float fade=smoothstep(2.35,1.5,r); o=vec4(mix(g*fade,s,cover),max(cover,max(g.r,max(g.g,g.b))*fade*.8)); return; }
  float l=dot(n,uL); float lit=uKind==0?smoothstep(-.02,.16,l)*(.42+.62*pow(max(l,0.),.55)):smoothstep(-.10,.30,l)*(.28+.80*pow(max(l,0.),.8));
  if(uKind==0){ // raise craters: turn small brightness steps into slopes
    float k=dot(t,vec3(.33)); vec2 gr=vec2(dFdx(k),-dFdy(k)); lit*=clamp(1.-dot(gr,uL.xy)*2.2*(1.-abs(l)),.55,1.5); }
  vec3 s=t*uTint*lit*(uKind==0?1.32:1.08); if(uKind!=0) s*=.5+.5*pow(mu,.6);
  s+=t*vec3(.020,.034,.042)*(1.-lit)*1.4; if(uKind==1) s+=uTint*pow(1.-mu,3.2)*max(l+.15,0.)*.38;
  vec3 pole=vec3(uBody[0].z,uBody[1].z,uBody[2].z); // the body's north, seen on screen
  if(uKind==2){ vec3 sd=uL; float k=dot(n,pole)/min(-.02,-abs(dot(sd,pole)))*sign(dot(sd,pole)); // ring shadow on the globe
    vec3 q=n+sd*max(0.,k); float rr=length(q); if(k>0.&&rr>1.24&&rr<2.27) s*=1.-.62*texture(uRing,vec2((rr-1.24)/1.03,.5)).a; }
  float alpha=cover*mix(1.,clamp(lit*1.3,0.,1.),uDay); c=vec4(s*alpha,alpha);
  if(uKind==2&&abs(pole.z)>.004){ float z=-(pole.x*v.x+pole.y*v.y)/pole.z; vec3 P=vec3(v,z); float rr=length(P); float aa=fwidth(rr);
    if(rr>1.2&&rr<2.3&&aa<.6){ vec4 g=texture(uRing,vec2((rr-1.24)/1.03,.5)); g.a*=smoothstep(1.24-aa,1.24+aa,rr)*smoothstep(2.27+aa,2.27-aa,rr);
      float along=dot(P,uL), miss=length(P-uL*along); float sh=along<0.&&miss<1.?.12:1.; vec3 rc=g.rgb*uTint*sh*1.05; float ra=g.a*.95;
      if(z>0.||r>1.) c=vec4(rc*ra,ra)+c*(1.-ra); else c=c+vec4(rc*ra,ra)*(1.-c.a); } }
  o=c*uDim; }`]
  };
  function make(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'b'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } return { p, u }; }
  function load(name, file, alpha) {
    const t = tex[name] = gl.createTexture(), my = gl; t.ready = false; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(alpha ? [0, 0, 0, 0] : [0, 0, 0, 255]));
    const i = new Image(); i.onload = () => { if (gl !== my || gl.isContextLost()) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, name === 'ring' ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); t.ready = true; onload(name); }; i.src = 'tex/' + file + '.webp';
  }
  function setup() {
    gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return false;
    try { for (const k in SRC) prog[k] = make(...SRC[k]); } catch (e) { console.warn('3D sky is off:', e.message); return false; }
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    starBuf = gl.createBuffer(); if (starData) { gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW); }
    for (const n of ['milky', 'moon', 'land', 'ring', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) load(n, n, n === 'land' || n === 'ring');
    gl.disable(gl.DEPTH_TEST); return true;
  }
  const use = (k, set) => { const P = prog[k]; gl.useProgram(P.p); for (const n in set) { const l = P.u[n], v = set[n]; if (!l) continue; if (v.length === 9) gl.uniformMatrix3fv(l, false, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else gl.uniform1f(l, v); } return P; };
  const bind = (P, n, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i); };
  const tri = () => { gl.disableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const KIND = { Moon: 0, Mercury: 0, Mars: 0, Venus: 1, Jupiter: 1, Uranus: 1, Neptune: 1, Saturn: 2, Sun: 3, Star: 3 }, TINT = { Venus: [1.05, 1, .92], Mars: [1.12, 1, .94], Sun: [1, .80, .46], Uranus: [.95, 1.05, 1.05] };
  function ball(b, res) { const P = use('ball', { uRes: res, uAt: b.at, uR: b.r, uPad: KIND[b.name] > 1 ? 2.4 : 1.12, uBody: b.body, uL: b.light, uTint: b.tint || TINT[b.name] || [1, 1, 1], uDay: b.day || 0, uDim: b.dim ?? 1 }); gl.uniform1i(P.u.uKind, KIND[b.name]); bind(P, 'uMap', tex[b.name === 'Star' ? 'sun' : b.name.toLowerCase()], 0); bind(P, 'uRing', tex.ring, 1); tri(); }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; onload('lost'); }); cv.addEventListener('webglcontextrestored', () => { ok = setup(); onload('restored'); });
  return {
    get ok() { return ok; }, KIND,
    start(stars, cb) { onload = cb; nStars = stars.length; starData = new Float32Array(nStars * 7); stars.forEach((s, i) => { const c = [1, 3, 5].map(j => parseInt(s.col.slice(j, j + 2), 16) / 255); starData.set([...s.v, ...c.map(x => x ** 1.7), s.mag], i * 7); }); ok = setup(); cv.hidden = !ok; return ok; },
    size(w, h, d) { W = w; H = h; dpr = d; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } },
    frame(f) { // f: cam, rot, gal, c, k, sun, moon, moonLight, milky, lim, dim, zoom, balls
      if (!ok || gl.isContextLost()) return; gl.viewport(0, 0, cv.width, cv.height); const view = { uRes: [W, H], uC: f.c, uK: f.k, uCam: f.cam, uSun: f.sun, uMoon: f.moon, uMoonLight: f.moonLight };
      gl.disable(gl.BLEND); let P = use('sky', { ...view, uGal: f.gal, uMilkyOn: f.milky && tex.milky.ready ? 1 : 0 }); bind(P, 'uMilky', tex.milky, 0); tri();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use('star', { ...view, uRot: f.rot, uLim: f.lim, uDim: f.dim, uZoom: f.zoom, uDpr: dpr }); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.drawArrays(gl.POINTS, 0, nStars);
      for (const b of f.balls) ball(b, [W, H]);
      P = use('land', view); bind(P, 'uLand', tex.land, 0); tri();
    },
    globe(ctx, px, b) { // one lit globe, copied to a small canvas. The caller redraws the sky afterwards.
      if (!ok || gl.isContextLost()) return false; const t = tex[b.name === 'Star' ? 'sun' : b.name.toLowerCase()]; if (!t.ready) return false; px = Math.min(px, cv.width, cv.height); ctx.canvas.width = ctx.canvas.height = px;
      gl.viewport(0, cv.height - px, px, px); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - px, px, px); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); ball({ ...b, at: [px / 2, px / 2], r: px / 2 / (KIND[b.name] > 1 ? 2.3 : 1.06) }, [px, px]); gl.disable(gl.SCISSOR_TEST);
      ctx.drawImage(cv, 0, 0, px, px, 0, 0, px, px); return true;
    }
  };
})();
