// ESTADO: jugador (P), nave (S), mundo activo, balizas y lugares.
// obj: 0 ir a la nave, 1 despegar, 2 llegar al espacio, 3 explorar · vis mundos explorados (un bit por mundo) · dest destino · cru crucero · hyp hiperturbo a un destino · libre hiperturbo libre
const P = { p: V(), f: V(), pit: -0.12, v: V(), vr: 0, gnd: true, fuel: 1, walk: 0 },
  S = {
    ref: null,
    st: { x: 0, y: 0 },
    warn: false,
    p: V(),
    q: new T.Quaternion(),
    v: V(),
    av: V(),
    thr: 0,
    land: true,
    auto: false,
    hp: 1,
    safe: null,
    gear: 1,
  };
let mode = 'pie',
  first = false,
  obj = 0,
  beacon = V(),
  play = false,
  ready = false,
  vis = 0,
  dest = 1,
  cru = false,
  hyp = 0,
  libre = 0,
  libreDe = -1,
  sites = [],
  safeB = 0,
  shake = 0,
  toastT = 0,
  key = {},
  ax = { x: 0, y: 0 },
  look = { x: 0, y: 0 },
  sound = true,
  heatV = 0;
const up = p => p.clone().normalize(),
  gh = u => hei(u.x, u.y, u.z, 0),
  gr0 = u => Math.max(0, gh(u));
const tang = (u, t) => t.addScaledVector(u, -t.dot(u)).normalize(),
  nrm = u => {
    const a = tang(u, V(0.3, 0.8, 0.5)),
      b = V().crossVectors(u, a),
      e = 3,
      h = (x, y) => {
        const d = u
          .clone()
          .addScaledVector(a, x / R)
          .addScaledVector(b, y / R)
          .normalize();
        return d.multiplyScalar(R + gr0(d));
      };
    return V()
      .crossVectors(h(e, 0).sub(h(-e, 0)), h(0, e).sub(h(0, -e)))
      .normalize();
  };
// Agua bajo la nave, en metros. Con más de CALADO flota; con menos, apoya las patas en el fondo
const CALADO = 1.6,
  hondo = u => Math.max(0, -gh(u)),
  flota = u => hondo(u) > CALADO;
const level = (u, f) => {
  const z = tang(u, f.clone()).negate(),
    x = V().crossVectors(u, z);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, u, z));
};
const spot = (o, dist, seed, n0 = 5000) => {
  let best = null,
    bq = -1e9;
  for (let i = 0; i < (o ? 260 : n0); i++) {
    const r = n => hash(i, n, seed, 900) / 4294967296;
    let u;
    if (o) {
      const a = tang(o, V(r(0) - 0.5, r(1) - 0.5, r(2) - 0.5));
      u = o
        .clone()
        .multiplyScalar(Math.cos(dist / R))
        .addScaledVector(a, Math.sin(dist / R))
        .normalize();
    } else u = V(r(0) - 0.5, r(1) - 0.5, r(2) - 0.5).normalize();
    const e = u.dot(sun);
    const eb = (!o && BD[act_].luzBaliza) || [0.35, o ? 2 : 0.85];
    if (e < eb[0] || e > eb[1]) continue;
    const h = gh(u);
    if (h < 25 || (BD[act_].sea && h > 1100)) continue;
    const n = nrm(u).dot(u);
    if (n < 0.985) continue;
    let far = 0,
      sea = 0;
    if (!o) {
      const a = tang(u, V(0.2, 0.9, 0.1)),
        b = V().crossVectors(u, a);
      for (let k = 0; k < 8; k++)
        for (const s of [2500, 7000, 14000]) {
          const d = u
              .clone()
              .addScaledVector(a, (Math.cos(k * 0.785) * s) / R)
              .addScaledVector(b, (Math.sin(k * 0.785) * s) / R)
              .normalize(),
            q = gh(d);
          far = Math.max(far, (q - h) / s);
          if (q < 0) sea = 1;
        }
    }
    const q = n * 8 + Math.min(far, 0.22) * 9 + sea * 0.7;
    if (q > bq) {
      bq = q;
      best = u;
    }
  }
  return best || (o ? spot(o, dist * 1.7, seed + 1) : sun.clone());
};
const nextB = () => {
  const u = spot(up(S.p), 45000, 3);
  sites = [];
  beacon = sites[0] = u.clone().multiplyScalar(R + gr0(u));
};
const site = b => {
  if (!sites[b]) {
    const a = act_;
    act_ = b;
    use(b);
    const u = spot(null, 0, b + 20, BD[b].luzBaliza ? 4500 : 900);
    sites[b] = u.multiplyScalar(R + gr0(u));
    act_ = a;
    use(a);
  }
  return sites[b];
};
// Siguiente mundo del mismo sistema
const otroMundo = b => {
  const s = BD[act_].sis;
  for (let i = 1; i <= BD.length; i++) {
    const n = (b + i) % BD.length;
    if (BD[n].sis == s && n != act_) return n;
  }
  return act_;
};
const setBody = (b, move) => {
  if (b != act_) {
    if (move) for (const p of [S.p, P.p, CO]) p.add(BP[act_]).sub(BP[b]);
    // Al dejar un sistema (agujero de gusano, nave destruida, partida nueva) se libera la malla de sus mundos
    if (BD[b].sis != BD[act_].sis)
      BD.forEach((m, i) => {
        if (m.sis == BD[act_].sis)
          for (const n of roots[i]) {
            n.kids?.forEach(drop);
            n.kids = null;
          }
      });
    act_ = b;
    use(b);
    cells.clear();
    vk = '';
    for (const k of ['R', 'ar', 'bR', 'wat']) U[k].value = tms[b].uniforms[k].value;
    U.cl.value = BD[b].cl;
  }
  if (BD[dest].sis != BD[b].sis || (dest == b && !cru)) dest = otroMundo(b);
  beacon = site(b);
};
const seen = b => (vis >> b) & 1,
  open = () => obj >= 3 && !seen(act_);
const setLand = () => {
  const u = up(S.p),
    n = nrm(u);
  S.q.copy(level(n, V(0, 0, -1).applyQuaternion(S.q)));
  S.p
    .copy(u)
    .multiplyScalar(R + gr0(u))
    .addScaledVector(n, 2);
  S.v.set(0, 0, 0);
  S.av.set(0, 0, 0);
  S.thr = 0;
  S.land = true;
  S.auto = false;
  S.gear = flota(u) ? 0 : 1;
  S.safe = S.p.clone();
  safeB = act_;
  cru = false;
  libre = 0;
  vk = '';
};
const start = () => {
  avisar('reiniciar');
  sites = [V(1, 0, 0)];
  setBody(0);
  vis = 0;
  dest = 1;
  const u = spot(null, 0, 1);
  S.p.copy(u).multiplyScalar(R);
  S.q.copy(level(u, V(0.4, 0.2, -0.8)));
  setLand();
  S.hp = 1;
  obj = 0;
  mode = 'pie';
  nextB();
  const r = V(1, 0, 0).applyQuaternion(S.q),
    b = V(0, 0, 1).applyQuaternion(S.q);
  P.p.copy(S.p).addScaledVector(r, 11).addScaledVector(b, 13);
  const v = up(P.p);
  P.p.copy(v).multiplyScalar(R + gr0(v));
  P.f = tang(v, S.p.clone().sub(P.p));
  P.f.applyAxisAngle(v, -0.25);
  P.pit = -0.08;
  P.v.set(0, 0, 0);
  P.vr = 0;
  P.fuel = 1;
};
