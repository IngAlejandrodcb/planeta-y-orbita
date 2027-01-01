// EXPLOSIONES: bolas de fuego, humo, escombros y chispas. explotar() además hace daño y abre cráteres.
const matFuego = () =>
  new T.ShaderMaterial({
    uniforms: { k: { value: 0 }, sem: { value: 0 } },
    vertexShader:
      ld +
      `varying vec3 q,n,w;void main(){q=position;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*m;
#include <logdepthbuf_vertex>
}`,
    // El ruido rompe la bola en llamas: amarilla al nacer, roja y oscura al apagarse
    fragmentShader:
      lf +
      atm +
      `varying vec3 q,n,w;uniform float k,sem;void main(){
#include <logdepthbuf_fragment>
float b=abs(dot(normalize(n),normalize(w))),f=vn(q*2.6+sem+k*2.,0.)*.6+vn(q*6.+sem-k*3.,0.)*.4,c=f*1.5-k*1.25+b*.35;float a=smoothstep(.05,.45,c)*smoothstep(.05,.6,b)*(1.-k*k);if(a<.01)discard;
gl_FragColor=vec4(mix(mix(vec3(.12,.01,0.),vec3(1.5,.26,.02),smoothstep(.15,.6,c)),vec3(4.2,1.9,.45),smoothstep(.65,1.15,c)),a);}`,
    transparent: true,
    depthWrite: false,
  });
const bolas = [...Array(14)].map(() => {
    const m = new T.Mesh(sp(1, 20, 14), matFuego());
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return { m, t: 9, dur: 1, r: 1, p: V() };
  }),
  texHumo = new T.CanvasTexture(cvs),
  humos = [...Array(70)].map(() => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return { m, t: 9, dur: 1, r: 1, p: V(), v: V() };
  }),
  MAXE = 260,
  trozos = [...Array(MAXE)].map(() => ({ t: 9, dur: 1, s: 1, p: V(), v: V(), c: new T.Color() })),
  mallaTrozos = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshBasicMaterial({ toneMapped: false }), MAXE);
mallaTrozos.frustumCulled = false;
mallaTrozos.count = 0;
mallaTrozos.setColorAt(0, new T.Color('#fff'));
scene.add(mallaTrozos);
let iB = 0,
  iH = 0,
  iT = 0;
const azar3 = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
const humo = (p, r, dur, color, v) => {
  const h = humos[iH++ % humos.length];
  h.t = 0;
  h.dur = dur;
  h.r = r;
  h.p.copy(p);
  h.v.copy(v || V());
  h.m.material.color.set(color);
};
const esquirlas = (p, n, vel, tam, color, base) => {
  const u = up(p);
  for (let i = 0; i < n; i++) {
    const q = trozos[iT++ % MAXE];
    q.t = 0;
    q.dur = 0.4 + Math.random() * 0.9;
    q.s = tam * (0.4 + Math.random());
    q.p.copy(p);
    q.v.copy(azar3().multiplyScalar(vel * 2)).addScaledVector(u, vel * 0.6);
    if (base) q.v.add(base);
    q.c.set(color);
  }
};
const estallido = (p, r, base) => {
  const b = bolas[iB++ % bolas.length];
  b.t = 0;
  b.dur = 0.55 + r * 0.03;
  b.m.material.uniforms.sem.value = Math.random() * 50 + 10;
  b.r = r;
  b.p.copy(p);
  b.v = base ? base.clone() : V();
  esquirlas(p, calm ? 8 : 26, 5 + r * 1.2, 0.12 + r * 0.02, '#ffb35c', base);
  for (let i = 0; i < (calm ? 2 : 6); i++)
    humo(
      p.clone().add(azar3().multiplyScalar(r)),
      r * (0.9 + Math.random()),
      1.3 + Math.random(),
      '#4a4542',
      b.v.clone().addScaledVector(up(p), 3),
    );
  const d = p.distanceTo(mode == 'pie' ? P.p : S.p);
  if (d < r * 14) shake = Math.max(shake, Math.min(1, (r * 2) / (d + 4)));
  ruidoExplosion(d, r);
};
// r es el radio del cráter. La onda expansiva llega al doble y pierde fuerza con la distancia.
const explotar = (p, r, dano, conCrater, deEnemigo) => {
  estallido(p, r);
  for (const o of objetivos()) {
    const d = o.p.distanceTo(p) - o.r;
    if (d < r * 2) o.herir(dano * (1 - (Math.max(0, d) / (r * 2)) * 0.7));
  }
  const j = jugador(),
    d = j.p.distanceTo(p) - j.r;
  if (d < r * 1.5) herirJugador((deEnemigo ? 0.25 : 0.4) * (1 - Math.max(0, d) / (r * 1.5)));
  if (conCrater && p.length() - R - gr0(up(p)) < r * 0.9) crater(p, r);
  else if (p.length() - R - gr0(up(p)) < r) arrasar(p, r * 0.7);
};
modulo({
  dibujar(dt) {
    const d = play ? dt : 0,
      m4 = new T.Matrix4(),
      q4 = new T.Quaternion();
    for (const b of bolas) {
      b.t += d;
      const k = b.t / b.dur;
      b.m.visible = k < 1;
      if (k >= 1) continue;
      b.p.addScaledVector(b.v || V(), d);
      b.m.position.subVectors(b.p, C);
      b.m.scale.setScalar(b.r * (0.35 + 1.1 * Math.sqrt(k)));
      b.m.material.uniforms.k.value = k;
    }
    for (const h of humos) {
      h.t += d;
      const k = h.t / h.dur;
      h.m.visible = k < 1;
      if (k >= 1) continue;
      h.p.addScaledVector(h.v, d);
      h.m.position.subVectors(h.p, C);
      h.m.scale.setScalar(h.r * (1 + 1.6 * k));
      h.m.material.opacity = 0.7 * (1 - k) * Math.min(1, k * 8);
    }
    let n = 0;
    const g = BD[act_].g;
    for (const q of trozos) {
      if ((q.t += d) >= q.dur) continue;
      q.v.addScaledVector(q.p, (-g * d) / q.p.length());
      q.p.addScaledVector(q.v, d);
      q4.setFromEuler(new T.Euler(q.t * 9, q.s * 40 + q.t * 7, 0));
      mallaTrozos.setMatrixAt(n, m4.compose(q.p.clone().sub(C), q4, V(1, 1, 1).multiplyScalar(q.s * (1 - q.t / q.dur))));
      mallaTrozos.setColorAt(n++, q.c);
    }
    mallaTrozos.count = n;
    mallaTrozos.instanceMatrix.needsUpdate = mallaTrozos.instanceColor.needsUpdate = true;
  },
});
