// SUPERFICIE: malla del terreno con niveles de detalle (quadtree por mundo, generado en workers).
const tms = BD.map(
  (_, i) =>
    new T.ShaderMaterial({
      uniforms: { ...U, ...own(i), off: { value: V() } },
      side: T.DoubleSide,
      vertexShader:
        ld +
        atm +
        `attribute vec4 col;uniform vec3 off;varying vec4 vc;varying vec3 vn_,vp,vo,ex,ins;
void main(){vec4 w=modelMatrix*vec4(position,1.);vp=w.xyz;vo=position+off;vn_=normal;vc=col;vec3 k=w.xyz*.001;float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up));vec2 q=shell(b,s,90.);
ex=vec3(1);ins=q.y>0.&&ar*af>0.?scat(d,b,max(q.x,0.),min(t,q.y),10,ex):vec3(0);gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        `uniform vec4 sh[2];uniform float lamp,fa;varying vec4 vc;varying vec3 vn_,vp,vo,ex,ins;
void main(){
#include <logdepthbuf_fragment>
float t=length(vp);vec3 d=vp/t,up=normalize(vp*.001+Up*(R+H)),n=normalize(vn_);vec3 a=vc.rgb;float mu=dot(up,sun),ao=1.;
vec3 li=lightT(max(vc.a*.001,0.),mu)*20.*smoothstep(-.05,.06,mu),am=vec3(.35,.5,.8)*1.5*smoothstep(-.2,.3,mu)*mix(.04,1.,min(ar*1.3,1.))+vec3(.012,.016,.028)+vec3(.02,.1,.06)*au;
float sd=1.;for(int i=0;i<2;i++){vec3 q=sh[i].xyz-vp;float al=dot(q,sun);if(al>-.5&&al<60.)sd*=1.-.8*smoothstep(sh[i].w,sh[i].w*.55,length(q-sun*al));}
if(vc.a>0.){if(t<900.){float f=1.-smoothstep(200.,900.,t);float g=vn(vo/8.,128.)*.5+vn(vo,1024.)*.3*(1.-smoothstep(60.,200.,t))+vn(vo*8.,8192.)*.35*(1.-smoothstep(8.,30.,t));a*=1.+f*(g*1.3-.62);}
a*=mix(.62,1.,smoothstep(0.,2.5,vc.a));vec3 c=a*(li*max(dot(n,sun),0.)*sd+am+vec3(1.,.93,.8)*lamp*9.*exp(-t/45.))/3.14;gl_FragColor=vec4(dst(tone(c*ex+ins),t,fa),1.);}
else{float f=1.-smoothstep(300.,6000.,t);n=normalize(up+f*.09*(vec3(vn(vo/8.,128.),vn(vo/8.+37.,128.),vn(vo/8.+71.,128.))-.5)+f*.06*(vec3(vn(vo,1024.),vn(vo+37.,1024.),vn(vo+71.,1024.))-.5));
float fr=.03+.97*pow(1.-max(dot(-d,n),0.),5.);vec3 w=mix(vec3(.05,.16,.17),wat,smoothstep(0.,40.,-vc.a));vec3 c=w*(li*max(mu,0.)*sd+am)/3.14+fr*am*.7+li*.35*pow(max(dot(reflect(d,n),sun),0.),160.);gl_FragColor=vec4(dst(tone(c*ex+ins),t,fa),1.);}}`,
    }),
);
const M = N + 3,
  ix = [];
for (let y = 0; y < M - 1; y++)
  for (let x = 0; x < M - 1; x++) {
    const a = y * M + x;
    ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M);
  }
const IDX = new T.BufferAttribute(new Uint16Array(ix), 1);
let ws = [],
  fly = 0,
  sucios = [], // trozos que hay que volver a generar porque un cráter los cambió
  jobs = new Map(),
  jid = 0;
const got = (n, r) => {
  const g = new T.BufferGeometry();
  g.setIndex(IDX);
  g.setAttribute('position', new T.BufferAttribute(r.pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(r.nor, 3));
  g.setAttribute('col', new T.BufferAttribute(r.col, 4));
  g.computeBoundingSphere();
  const tm = tms[n.b],
    m = new T.Mesh(g, tm);
  m.matrixAutoUpdate = true;
  m.visible = false;
  const o = V(...n.c.toArray().map(v => ((v % 1024) + 1024) % 1024));
  m.onBeforeRender = () => {
    tm.uniforms.off.value.copy(o);
    tm.uniformsNeedUpdate = true;
  };
  if (n.mesh) {
    scene.remove(n.mesh);
    n.mesh.geometry.dispose();
  }
  n.mesh = m;
  n.wait = false;
  scene.add(m);
};
try {
  const u = URL.createObjectURL(
    new Blob([
      'const BD=' +
        JSON.stringify(MUNDOS) +
        ',{setHoyos,setB,build}=(' +
        crearRelieve +
        ')(BD);onmessage=e=>{const[d,f,l,i,j,c,b,h]=e.data;setHoyos(b,h);setB(b);const r=build(f,l,i,j,c);postMessage([d,r],[r.pos.buffer,r.nor.buffer,r.col.buffer])}',
    ]),
  );
  for (let i = 0; i < Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 1)); i++) {
    const w = new Worker(u);
    w.n = 0;
    w.onmessage = e => {
      w.n--;
      const n = jobs.get(e.data[0]);
      jobs.delete(e.data[0]);
      if (n) got(n, e.data[1]);
    };
    w.onerror = () => {
      ws = [];
      for (const n of jobs.values()) n.wait = false;
      jobs.clear();
    };
    ws.push(w);
  }
} catch (e) {
  ws = [];
}
const node = (b, f, l, i, j) => {
  const s = 2 / 2 ** l,
    d = dirOf(f, -1 + (i + 0.5) * s, -1 + (j + 0.5) * s),
    h = Math.max(0, hei(...d, (R * 1.57) / 2 ** l / 8));
  return {
    b,
    f,
    l,
    i,
    j,
    c: V(...d).multiplyScalar(R + h),
    d: V(...d),
    size: (R * Math.PI) / 2 / 2 ** l,
    mesh: null,
    wait: false,
    kids: null,
    used: 0,
  };
};
const roots = BD.map((_, b) => {
    use(b);
    return [0, 1, 2, 3, 4, 5].map(f => node(b, f, 0, 0, 0));
  }),
  CO = V();
let C = CO;
use(0);
let want = [],
  shown = [],
  tick = 0;
const dots = BD.map(({ punto: c }) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3));
  const m = new T.Points(
    g,
    new T.PointsMaterial({ color: c, size: 4, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
});
const drop = n => {
  if (n.kids) {
    n.kids.forEach(drop);
    n.kids = null;
  }
  if (n.mesh) {
    scene.remove(n.mesh);
    n.mesh.geometry.dispose();
    n.mesh = null;
  }
  n.dead = true;
};
const visit = (n, hz) => {
  const D = n.c.distanceTo(C),
    dist = Math.max(0, D - n.size * 0.72);
  n.used = tick;
  if (!n.mesh) {
    want.push([n, dist / n.size]);
    return;
  }
  const hid = dist > hz;
  if (!hid && n.l < 18 && dist < n.size * 1.5) {
    if (!n.kids) {
      const q = n.l + 1,
        a = n.i * 2,
        b = n.j * 2;
      n.kids = [
        node(n.b, n.f, q, a, b),
        node(n.b, n.f, q, a + 1, b),
        node(n.b, n.f, q, a, b + 1),
        node(n.b, n.f, q, a + 1, b + 1),
      ];
    }
    if (n.kids.every(k => k.mesh)) {
      n.kids.forEach(k => visit(k, hz));
      return;
    }
    n.kids.forEach(k => {
      k.used = tick;
      if (!k.mesh) want.push([k, dist / n.size]);
    });
  } else if (n.kids && n.kids.every(k => tick - k.used > 400)) {
    n.kids.forEach(drop);
    n.kids = null;
  }
  if (!hid) shown.push(n);
};
const terrain = () => {
  tick++;
  for (const n of shown) n.mesh && (n.mesh.visible = false);
  want = [];
  shown = [];
  const near = BD[act_].air * Math.exp(-(CO.length() - R) / 8500) > 0.02;
  for (let b = 0; b < BD.length; b++) {
    if (BD[b].sis != BD[act_].sis) {
      dots[b].visible = false;
      continue;
    }
    use(b);
    C = b == act_ ? CO : CO.clone().add(BP[act_]).sub(BP[b]);
    const D = C.length(),
      h = Math.max(2, D - R),
      hz = Math.sqrt(2 * R * h + h * h) + 290000,
      k = shown.length,
      u = tms[b].uniforms;
    u.H.value = Math.max(0.0005, h / 1000);
    u.Up.value.copy(C).divideScalar(D);
    u.af.value = 1 - ss(1.5e8, 4e8, h);
    u.fa.value = b == act_ ? 1 : 0;
    tms[b].transparent = b != act_ && near;
    tms[b].blending = b != act_ && near ? T.AdditiveBlending : T.NormalBlending;
    if (h < R * 400) roots[b].forEach(n => visit(n, hz));
    else
      roots[b].forEach(n => {
        if (!n.mesh) want.push([n, 1]);
      });
    for (let i = k; i < shown.length; i++) {
      const n = shown[i];
      n.mesh.visible = true;
      n.mesh.position.subVectors(n.c, C);
    }
    const p = dots[b];
    p.visible = b != act_ && h > R * 150;
    if (p.visible) (p.position.copy(C).multiplyScalar(-1e8 / D), (p.material.opacity = near ? 0.25 : 1));
  }
  C = CO;
  use(act_);
  want.sort((a, b) => a[0].l - b[0].l || a[1] - b[1]);
  let left = ws.length ? 99 : 2;
  // Solo los cráteres que tocan el trozo
  const cerca = n =>
    hoyos[n.b].filter(h => Math.hypot(n.d.x - h[0], n.d.y - h[1], n.d.z - h[2]) * BD[n.b].R < n.size * 0.75 + h[3] * 2);
  const listos = sucios.filter(n => !n.dead && !n.wait);
  sucios = sucios.filter(n => !n.dead && n.wait);
  for (const [n] of [...listos.map(n => [n]), ...want]) {
    if (n.wait) continue;
    const rep = listos.includes(n);
    if (!ws.length) {
      if (left-- <= 0) {
        if (rep) sucios.push(n);
        continue;
      }
      use(n.b);
      got(n, build(n.f, n.l, n.i, n.j, n.c.toArray()));
      use(act_);
      continue;
    }
    const w = ws.reduce((a, b) => (b.n < a.n ? b : a));
    if (w.n >= (rep ? 12 : 5)) {
      if (rep) sucios.push(n);
      continue;
    }
    w.n++;
    n.wait = true;
    jobs.set(++jid, n);
    w.postMessage([jid, n.f, n.l, n.i, n.j, n.c.toArray(), n.b, cerca(n)]);
  }
  for (const [k, n] of jobs) if (n.dead) jobs.delete(k);
};
