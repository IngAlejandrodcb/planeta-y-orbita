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
const brilla = (c, k) => fm(new T.Color(c).multiplyScalar(k)),
  // Llama o cola que sale hacia atrás (+Z)
  // La forma y el material se guardan para no crearlos en cada disparo
  hechas = {},
  cola = (r, l, c, k) => {
    const q = (hechas[[r, l, c, k]] ||= [
      new T.ConeGeometry(r, l, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, l / 2),
      brilla(c, k),
    ]);
    return new T.Mesh(...q);
  };
// Ondas expansivas: cúpulas de las que solo se ve el borde
const ondas = [...Array(8)].map(() => {
  const m = new T.Mesh(
    sp(1, 48, 32),
    new T.ShaderMaterial({
      uniforms: { k: { value: 0 } },
      vertexShader:
        ld +
        `varying vec3 n,w;void main(){n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*m;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        `varying vec3 n,w;uniform float k;void main(){
#include <logdepthbuf_fragment>
float a=pow(1.-abs(dot(normalize(n),normalize(w))),3.)*(1.-k);gl_FragColor=vec4(vec3(1.3,1.,.75)*a,a);}`,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  m.visible = m.frustumCulled = false;
  scene.add(m);
  return { m, t: 9, dur: 1, r: 1, p: V(), v: V() };
});
let iO = 0;
const onda = (p, r, dur, v) => {
  const o = ondas[iO++ % ondas.length];
  o.t = 0;
  o.r = r;
  o.dur = dur;
  o.p.copy(p);
  o.v.copy(v || V());
};
// Estelas: cintas de luz que dejan cazas y misiles. Siguen a su dueño con seguir() y se apagan solas.
const MAXS = 84,
  TRAMOS = 30,
  estelas = [],
  gE = new T.BufferGeometry(),
  posE = new Float32Array(MAXS * TRAMOS * 12),
  colE = new Float32Array(MAXS * TRAMOS * 12);
gE.setAttribute('position', new T.BufferAttribute(posE, 3));
gE.setAttribute('color', new T.BufferAttribute(colE, 3));
gE.setIndex([...Array(MAXS * TRAMOS)].flatMap((_, i) => [0, 1, 2, 2, 1, 3].map(k => i * 4 + k)));
const mallaE = new T.Mesh(gE, fm('#fff'));
mallaE.material.vertexColors = true;
mallaE.material.opacity = 1;
mallaE.material.side = T.DoubleSide;
mallaE.frustumCulled = false;
scene.add(mallaE);
const estela = (color, brillo, ancho, vida = 0.8) => {
    const e = { c: new T.Color(color).multiplyScalar(brillo), ancho, vida, pts: [], h: 0 };
    estelas.push(e);
    if (estelas.length > MAXS) estelas.shift();
    return e;
  },
  // base: velocidad del combate; la cinta la acompaña en parte para que se vea la curva
  seguir = (e, p, dt, base) => {
    if ((e.h -= dt) <= 0) {
      e.h = e.vida / (TRAMOS - 3);
      e.pts.unshift({ p: p.clone(), t: 0, v: base ? base.clone().multiplyScalar(0.8) : V() });
      if (e.pts.length > TRAMOS) e.pts.pop();
    } else if (e.pts[0]) e.pts[0].p.copy(p);
  },
  moverEstelas = dt => {
    for (let i = estelas.length - 1; i >= 0; i--) {
      const e = estelas[i];
      for (const q of e.pts) {
        q.t += dt;
        q.p.addScaledVector(q.v, dt);
      }
      while (e.pts.length && e.pts.at(-1).t > e.vida) e.pts.pop();
      e.sin = e.pts.length ? 0 : (e.sin || 0) + dt;
      if (e.sin > 1) estelas.splice(i, 1);
    }
  },
  dibujarEstelas = () => {
    let n = 0;
    for (const e of estelas)
      for (let i = 0; i < e.pts.length - 1; i++) {
        const a = e.pts[i],
          b = e.pts[i + 1],
          lado = a.p.clone().sub(C).cross(a.p.clone().sub(b.p)).normalize();
        [a, b].forEach((q, j) => {
          const k = Math.max(0, 1 - q.t / e.vida);
          for (const s of [1, -1]) {
            const o = (n * 4 + j * 2 + (s < 0 ? 1 : 0)) * 3,
              // Cerca de la cámara se afina para no tapar la vista
              w = Math.min(e.ancho, a.p.distanceTo(C) * 0.006) * (0.35 + 0.65 * k) * s;
            posE[o] = q.p.x - C.x + lado.x * w;
            posE[o + 1] = q.p.y - C.y + lado.y * w;
            posE[o + 2] = q.p.z - C.z + lado.z * w;
            colE[o] = e.c.r * k * k;
            colE[o + 1] = e.c.g * k * k;
            colE[o + 2] = e.c.b * k * k;
          }
        });
        n++;
      }
    gE.setDrawRange(0, n * 6);
    mallaE.visible = n > 0;
    if (n) gE.attributes.position.needsUpdate = gE.attributes.color.needsUpdate = true;
  };
const bolas = [...Array(24)].map(() => {
    const m = new T.Mesh(sp(1, 20, 14), matFuego());
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return { m, t: 9, dur: 1, r: 1, p: V() };
  }),
  texHumo = new T.CanvasTexture(cvs),
  humos = [...Array(110)].map(() => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: texHumo, transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return { m, t: 9, dur: 1, r: 1, p: V(), v: V() };
  }),
  MAXE = 520,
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
const estallido = (p, r, base, humos_ = 6) => {
  const b = bolas[iB++ % bolas.length];
  b.t = 0;
  b.dur = Math.min(r > 1000 ? 14 : 5, 0.55 + r * 0.03);
  b.m.material.uniforms.sem.value = Math.random() * 50 + 10;
  b.r = r;
  b.p.copy(p);
  b.v = base ? base.clone() : V();
  esquirlas(p, calm ? 8 : 26, 5 + r * 1.2, 0.12 + r * 0.02, '#ffb35c', base);
  for (let i = 0; i < (calm ? Math.min(2, humos_) : humos_); i++)
    humo(
      p.clone().add(azar3().multiplyScalar(r)),
      r * (0.9 + Math.random()),
      1.3 + Math.random(),
      '#4a4542',
      b.v.clone().addScaledVector(up(p), 3),
    );
  const d = p.distanceTo(mode == 'pie' ? P.p : S.p);
  if (d < r * 14) shake = Math.max(shake, Math.min(1, (r * 2) / (d + 4)));
  ruidoExplosion(d, r, p);
};
// r es el radio del cráter. La onda expansiva llega al doble y pierde fuerza con la distancia.
const explotar = (p, r, dano, conCrater, deEnemigo, base, humos_) => {
  estallido(p, r, base, humos_);
  empujar(p, r * 4, 9 * Math.sqrt(r));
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
  simular: moverEstelas,
  dibujar(dt) {
    dibujarEstelas();
    for (const o of ondas) {
      const k = (o.t += play ? dt : 0) / o.dur;
      o.m.visible = k < 1;
      if (k >= 1) continue;
      o.p.addScaledVector(o.v, play ? dt : 0);
      o.m.position.subVectors(o.p, C);
      o.m.scale.setScalar(Math.max(1, o.r * k));
      o.m.material.uniforms.k.value = k;
    }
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
