// FÍSICA: cuerpos rígidos con masa, giro, rebote y rozamiento, que caen con la gravedad y el aire de cada mundo.
// soltar() crea un cuerpo · empujar() es una onda que mueve todo lo que alcanza · los números están en config/combate.js (fisica).
// El suelo se trata como el plano que hay bajo cada cuerpo; entre ellos chocan como esferas. Los que se paran se duermen y no gastan.
const FIS = COMBATE.fisica,
  cuerpos = [],
  TMAX = 700;
const GEOF = {
    roca: new T.IcosahedronGeometry(1.15, 1),
    bloque: bx(2, 2, 2),
    chapa: new T.CylinderGeometry(1, 1.25, 2, 5, 1).rotateX(Math.PI / 2),
  },
  // Los árboles y las plantas enteros usan su propio modelo
  PLANTA = [0, 1, 3, 4],
  mallasF = {};
// Rocas irregulares: cada vértice se hunde o sale un poco, igual para los que comparten sitio
{
  const a = GEOF.roca.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)],
      s = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7) * 43758.5,
      k = 0.72 + 0.34 * (s - Math.floor(s));
    a.setXYZ(i, x * k, y * k, z * k);
  }
  GEOF.roca.computeVertexNormals();
}
const mallaF = (k, g, m, n) => {
  const q = new T.InstancedMesh(g, m, n);
  q.frustumCulled = false;
  q.castShadow = q.receiveShadow = true;
  q.count = 0;
  scene.add(q);
  return (mallasF[k] = q);
};
for (const k in GEOF) {
  const q = mallaF(
    k,
    GEOF[k],
    new T.MeshStandardMaterial({ roughness: k == 'chapa' ? 0.45 : 0.95, metalness: k == 'chapa' ? 0.6 : 0, flatShading: true }),
    TMAX,
  );
  q.setColorAt(0, new T.Color('#fff'));
}
const altoP = {};
for (const t of PLANTA)
  for (const e of FORMAS[t]) {
    const { geometry, material } = mallaDe(t, e),
      k = 'p' + t + '_' + e;
    mallaF(k, geometry, material, 40);
    geometry.computeBoundingBox();
    altoP[k] = geometry.boundingBox.max.y / 2;
  }
// Material de cada tipo: densidad respecto al agua, rebote y rozamiento
const MATF = {
  roca: [2.6, 0.5, 0.75],
  bloque: [2.3, 0.4, 0.7],
  chapa: [0.9, 0.55, 0.45],
  planta: [0.6, 0.18, 0.8],
  resto: [0.8, 0.45, 0.35],
};
const tope = () => FIS.cuerpos[['ultra', 'alta', 'media', 'baja'].find(k => CALIDAD[k] == calidad())];
// op: tipo, p, v, h medio tamaño [x, y, z], y opcionales w giro, q orientación, c color, dura, planta [tipo, escala], m objeto propio
const soltar = op => {
  while (cuerpos.length >= tope()) quitarCuerpo(cuerpos.find(c => !c.m) || cuerpos[0]);
  const [x, y, z] = op.h,
    [den, reb, roz] = MATF[op.planta ? 'planta' : op.tipo] || MATF.resto,
    masa = den * 8 * x * y * z,
    c = {
      tipo: op.tipo,
      planta: op.planta,
      m: op.m,
      p: op.p.clone(),
      v: op.v.clone(),
      w: op.w?.clone() || azar3().multiplyScalar(6 / Math.max(0.5, Math.sqrt(y))),
      q: op.q?.clone() || new T.Quaternion().setFromEuler(new T.Euler(azar(0, 6), azar(0, 6), azar(0, 6))),
      h: V(x, y, z),
      r: (x + y + z) / 3,
      R: Math.hypot(x, y, z),
      den,
      reb,
      roz,
      im: 1 / masa,
      // Inversa de la inercia de una caja, en sus ejes
      ii: V(3 / (masa * (y * y + z * z)), 3 / (masa * (x * x + z * z)), 3 / (masa * (x * x + y * y))),
      col: new T.Color(op.c || '#fff'),
      t: 0,
      dura: op.dura || azar(...FIS.dura),
      n: null, // suelo: normal, un punto y dónde se miró
      g: V(),
      visto: V(),
      quieto: 0,
      duerme: false,
      humo: op.humo || 0,
      hum: 0,
    };
  cuerpos.push(c);
  return c;
};
const quitarCuerpo = c => {
  if (c.m) scene.remove(c.m);
  const i = cuerpos.indexOf(c);
  if (i >= 0) cuerpos.splice(i, 1);
};
const despertar = c => {
  c.duerme = false;
  c.quieto = 0;
};
// Un golpe en un punto del cuerpo: lo mueve y lo hace girar
const _r = V(),
  _t = V(),
  _qi = new T.Quaternion(),
  girar = (c, r, j) => {
    // w += I⁻¹ (r × j)
    _t.crossVectors(r, j).applyQuaternion(_qi.copy(c.q).invert()).multiply(c.ii).applyQuaternion(c.q);
    c.w.add(_t);
    const l = c.w.length();
    if (l > 30) c.w.multiplyScalar(30 / l);
  },
  golpear = (c, punto, impulso) => {
    despertar(c);
    c.v.addScaledVector(impulso, c.im);
    girar(c, _r.subVectors(punto, c.p), impulso);
  };
// Plano del suelo bajo el cuerpo. Solo se vuelve a mirar si se ha movido lo bastante para que cambie.
const mirarSuelo = c => {
  const lejos = c.n ? Math.max(0.6, c.r * 0.8, (c.p.distanceTo(c.g) - c.R) * 0.4) : -1;
  if (c.n && c.p.distanceToSquared(c.visto) < lejos * lejos) return;
  c.visto.copy(c.p);
  const u = up(c.p),
    a = tang(u, V(0.3, 0.8, 0.5)),
    b = V().crossVectors(u, a),
    e = Math.max(1, c.r * 1.5),
    h = gh(u),
    // Lo que flota se apoya en el agua; lo demás se hunde hasta el fondo
    agua = h < 0,
    alto = k =>
      gh(
        u
          .clone()
          .addScaledVector(k, e / R)
          .normalize(),
      );
  c.agua = agua;
  c.g.copy(u).multiplyScalar(R + h);
  c.n ||= V();
  // Muy arriba basta con la vertical
  if (c.p.length() - R - h > 60 + c.R * 4) c.n.copy(u);
  else
    c.n
      .copy(u)
      .multiplyScalar(e)
      .addScaledVector(a, h - alto(a))
      .addScaledVector(b, h - alto(b))
      .normalize();
};
const ESQ = [...Array(8)].map((_, i) => V(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1)),
  _e = V(),
  _vc = V(),
  _j = V(),
  _x = V();
// Masa que se nota al empujar en r en la dirección n
const freno = (c, r, n) => {
  _x.crossVectors(r, n).applyQuaternion(_qi.copy(c.q).invert());
  return c.im + _x.x * _x.x * c.ii.x + _x.y * _x.y * c.ii.y + _x.z * _x.z * c.ii.z;
};
const tocarSuelo = c => {
  const d0 = _e.subVectors(c.p, c.g).dot(c.n);
  if (d0 > c.R) return false;
  let hondo_ = 0,
    golpe = 0;
  for (const s of ESQ) {
    _e.copy(s).multiply(c.h).applyQuaternion(c.q);
    const fuera = d0 + _e.dot(c.n);
    if (fuera > 0) continue;
    hondo_ = Math.max(hondo_, -fuera);
    _vc.crossVectors(c.w, _e).add(c.v);
    const vn = _vc.dot(c.n);
    if (vn >= 0) continue;
    golpe = Math.max(golpe, -vn);
    const jn = (-(1 + (vn < -1.5 ? c.reb : 0)) * vn) / freno(c, _e, c.n);
    _j.copy(c.n).multiplyScalar(jn);
    c.v.addScaledVector(_j, c.im);
    girar(c, _e, _j);
    // Rozamiento de Coulomb: como mucho, una parte de lo que aprieta contra el suelo
    _vc.crossVectors(c.w, _e).add(c.v).addScaledVector(c.n, -_vc.dot(c.n));
    const vt = _vc.length();
    if (vt < 1e-4) continue;
    _vc.divideScalar(vt);
    _j.copy(_vc).multiplyScalar(-Math.min(vt / freno(c, _e, _vc), c.roz * jn));
    c.v.addScaledVector(_j, c.im);
    girar(c, _e, _j);
  }
  if (hondo_ > 0.01) c.p.addScaledVector(c.n, (hondo_ - 0.01) * 0.7);
  if (golpe > 7 && c.r > 0.35) {
    // Cae con fuerza: polvo y ruido según el tamaño
    if (!c.agua) humo(c.p, c.R * 1.3, 0.9, BD[act_].polvo, V().copy(c.n).multiplyScalar(2));
    const d = c.p.distanceTo(C);
    if (ruidoF <= 0 && d < 400) {
      ruidoF = 0.07;
      ruidoExplosion(d + 30, Math.min(6, c.r), c.p);
    }
  }
  return hondo_ > 0;
};
let ruidoF = 0;
// Choque entre dos cuerpos: rebote, rozamiento que los hace girar y separación
const _n = V(),
  _va = V(),
  _vb = V();
const chocar = (a, b) => {
  _n.subVectors(b.p, a.p);
  const d = _n.length(),
    s = a.r + b.r;
  if (d >= s || d < 1e-5) return;
  _n.divideScalar(d);
  const im = a.im + b.im,
    sep = ((s - d) * 0.5) / im;
  a.p.addScaledVector(_n, -sep * a.im);
  b.p.addScaledVector(_n, sep * b.im);
  const ra = _va.copy(_n).multiplyScalar(a.r).clone(),
    rb = _vb.copy(_n).multiplyScalar(-b.r).clone(),
    rel = V().crossVectors(b.w, rb).add(b.v).sub(V().crossVectors(a.w, ra)).sub(a.v),
    vn = rel.dot(_n);
  if (vn >= 0) return;
  if (vn < -0.6) {
    despertar(a);
    despertar(b);
  }
  const jn = (-(1 + (vn < -1.5 ? Math.min(a.reb, b.reb) : 0)) * vn) / im,
    t = rel.addScaledVector(_n, -vn),
    vt = t.length(),
    j = _n.clone().multiplyScalar(jn);
  if (vt > 1e-4) j.addScaledVector(t, -Math.min((vt / im) * 0.3, 0.5 * jn) / vt);
  b.v.addScaledVector(j, b.im);
  girar(b, rb, j);
  j.negate();
  a.v.addScaledVector(j, a.im);
  girar(a, ra, j);
};
const _g = V(),
  _dq = new T.Quaternion();
const pasoF = dt => {
  const gr = BD[act_].g,
    aire = BD[act_].air;
  for (const c of cuerpos) {
    if (c.duerme) continue;
    mirarSuelo(c);
    const l = c.p.length(),
      bajoAgua = c.agua ? Math.max(0, Math.min(1, (R - l + c.r) / (2 * c.r))) : 0;
    // Gravedad, menos lo que empuja el agua
    _g.copy(c.p).multiplyScalar((-gr * (R / l) ** 2 * (1 - bajoAgua / c.den)) / l);
    c.v.addScaledVector(_g, dt);
    // El aire frena más lo ligero; el agua, todo
    const v = c.v.length(),
      k = (0.0006 * aire * v) / (c.den * c.r) + bajoAgua * (1.5 + 0.1 * v);
    c.v.multiplyScalar(1 / (1 + k * dt));
    c.w.multiplyScalar(1 / (1 + (0.05 + bajoAgua * 2) * dt));
    c.p.addScaledVector(c.v, dt);
    const w = c.w.length();
    if (w > 1e-4) c.q.premultiply(_dq.setFromAxisAngle(_x.copy(c.w).divideScalar(w), w * dt)).normalize();
    if (bajoAgua > 0 && !c.mojado) {
      c.mojado = true;
      if (v > 6) humo(c.p, c.R * 2, 1, '#e2f1f8', up(c.p).multiplyScalar(5));
    }
    c.toca = tocarSuelo(c);
  }
  // Choques: ordenados por un eje, solo se comparan los que se solapan en él
  cuerpos.sort((a, b) => a.p.x - a.r - (b.p.x - b.r));
  for (let i = 0; i < cuerpos.length; i++) {
    const a = cuerpos[i],
      fin = a.p.x + a.r;
    for (let j = i + 1; j < cuerpos.length; j++) {
      const b = cuerpos[j];
      if (b.p.x - b.r > fin) break;
      if (a.duerme && b.duerme) continue;
      const s = a.r + b.r;
      if (Math.abs(a.p.y - b.p.y) < s && Math.abs(a.p.z - b.p.z) < s) chocar(a, b);
    }
  }
  for (const c of cuerpos) {
    if (c.duerme) continue;
    const e = c.v.length() + c.w.length() * c.r;
    c.quieto = (c.toca || c.mojado) && e < 0.35 + gr * 0.03 + c.r * 0.05 ? c.quieto + dt : 0;
    if (c.quieto > 0.5) {
      c.duerme = true;
      c.v.set(0, 0, 0);
      c.w.set(0, 0, 0);
    }
  }
};
// ---- Lo que empuja ----
// Onda desde p hasta r: vel es la velocidad que da de cerca a algo pequeño. Mueve cuerpos, enemigos y al jugador.
const empujar = (p, r, vel, soloCuerpos) => {
  const u = up(p);
  for (const c of cuerpos) {
    const d = c.p.distanceTo(p);
    if (d > r + c.R) continue;
    const f = (vel * (1 - Math.min(1, d / r)) ** 1.2) / (1 + c.r * 0.5);
    if (f < 0.3) continue;
    const dir = c.p
      .clone()
      .sub(p)
      .divideScalar(d || 1)
      .addScaledVector(u, 0.45)
      .normalize();
    golpear(c, c.p.clone().add(azar3().multiplyScalar(c.r)), dir.multiplyScalar(f / c.im));
  }
  if (soloCuerpos) return;
  for (const d of drones) empujarNave(d, p, r, vel);
  for (const a of aliados) empujarNave(a, p, r, vel);
  const j = jugador(),
    d = j.p.distanceTo(p);
  if (d >= r || d < 0.01) return;
  const k = 1 - d / r,
    dir = j.p.clone().sub(p).divideScalar(d);
  if (mode == 'pie') lanzarHombre(dir.addScaledVector(up(j.p), 0.6), Math.min(FIS.hombre, vel * k));
  else if (!S.land && !S.auto && !cru && !libre && !gus) {
    const f = Math.min(FIS.nave, vel * k * 0.8);
    S.v.addScaledVector(dir, f);
    S.av.add(azar3().multiplyScalar(f * 0.05));
  }
};
// Cazas y compañeros: el golpe los saca de su rumbo y se recuperan poco a poco
const empujarNave = (n, p, r, vel) => {
  const d = n.p.distanceTo(p);
  if (d >= r || d < 0.01) return;
  const f = vel * (1 - d / r);
  (n.emp ||= V()).add(
    n.p
      .clone()
      .sub(p)
      .multiplyScalar(f / d),
  );
  if (n.emp.length() > 160) n.emp.setLength(160);
  if (f > 15) n.giro = (n.giro || 0) + signo() * Math.min(7, f * 0.08);
};
const llevarEmpuje = (n, dt) => {
  if (!n.emp) return;
  n.p.addScaledVector(n.emp, dt);
  n.emp.multiplyScalar(Math.exp(-1.6 * dt));
};
const lanzarHombre = (dir, vel) => {
  if (vel < 1) return;
  const u = up(P.p),
    s = dir.dot(u);
  P.v.addScaledVector(dir, vel).addScaledVector(u, -s * vel);
  P.vr = Math.max(P.vr, 0) + Math.max(0, s) * vel;
  P.gnd = false;
  P.hold = 0;
};
// ---- De dónde salen los cuerpos ----
// Tierra y rocas que escupe un cráter. La velocidad crece con el tamaño para que el vuelo se vea a escala.
const escupir = (p, r) => {
  const u = up(p),
    a = tang(u, V(0.3, 0.8, 0.5)),
    b = V().crossVectors(u, a),
    n = Math.round(Math.min(36, 12 + r * 0.6) * FIS.cantidad * (calm ? 0.4 : 1)),
    g = Math.sqrt(Math.max(1, BD[act_].g) * r),
    color = new T.Color(BD[act_].polvo);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * 6.28,
      s = r * Math.sqrt(Math.random()) * 0.8,
      dir = a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b, Math.sin(ang)),
      t = r * (0.018 + 0.075 * Math.random() ** 3) + 0.08;
    soltar({
      tipo: 'roca',
      p: p
        .clone()
        .addScaledVector(dir, s)
        .addScaledVector(u, r * 0.12 + t),
      v: dir
        .clone()
        .multiplyScalar(g * azar(0.3, 1))
        .addScaledVector(u, g * azar(0.7, 1.9)),
      h: [t * azar(0.7, 1.2), t * azar(0.6, 1), t * azar(0.7, 1.2)],
      c: color.clone().multiplyScalar(azar(0.35, 0.8)),
    });
  }
};
// Una planta o roca arrancada de cuajo. de: desde dónde la empujan
const arrancar = (c, de, vel) => {
  const [t, p, q, e] = c,
    u = up(p),
    dir = p.clone().sub(de);
  dir.addScaledVector(u, -dir.dot(u)).normalize();
  if (!isFinite(dir.x)) return;
  const v = dir.multiplyScalar(vel * azar(0.6, 1)).addScaledVector(u, vel * azar(0.3, 0.8));
  if (t == 2) {
    const s = e * 0.7;
    return soltar({
      tipo: 'roca',
      p: p.clone().addScaledVector(u, s),
      v,
      h: [s, s * 0.8, s],
      c: new T.Color(BD[act_].polvo).multiplyScalar(0.7),
    });
  }
  if (!PLANTA.includes(t) || cuerpos.filter(o => o.planta?.[0] == t).length >= 40) return;
  const k = 'p' + t + '_' + (c.e || 0),
    alto = altoP[k] * e,
    b = soltar({
      tipo: k,
      planta: [t, e],
      p: p.clone().addScaledVector(u, alto),
      v,
      q,
      w: V().crossVectors(u, v.clone().normalize()).multiplyScalar(azar(0.5, 1.4)),
      h: [Math.min(0.5, alto * 0.16) * 1.2, alto, Math.min(0.5, alto * 0.16) * 1.2],
    });
  return b;
};
// Trozos de metal u hormigón. disp: cuánto se separan del centro
const romper = (p, v, n, tam, vel, tipo, colores, disp = tam * 2) => {
  for (let i = 0; i < n * FIS.cantidad * (calm ? 0.4 : 1); i++) {
    const d = azar3().multiplyScalar(2),
      t = tam * azar(0.35, 1);
    soltar({
      tipo,
      p: p.clone().addScaledVector(d, disp),
      v: v
        .clone()
        .addScaledVector(d, vel)
        .addScaledVector(up(p), vel * 0.5 * Math.random()),
      h: tipo == 'chapa' ? [t, t * azar(0.5, 1), t * azar(0.12, 0.3)] : [t * azar(0.5, 1), t * azar(0.4, 0.8), t * azar(0.5, 1)],
      c: una(colores),
      humo: Math.random() < 0.25 ? 3 : 0,
    });
  }
};
const METAL = ['#3b414c', '#23272f', '#7a2019', '#555c68'],
  HORMIGON = ['#7d838f', '#5a606c', '#8b1d18', '#9a9d9f'];
// El láser empuja lo que toca. Devuelve la distancia si da en algo antes de max
const darCuerpo = (o, d, max) => {
  let mejor = null;
  for (const c of cuerpos) {
    const r = _e.subVectors(c.p, o),
      t = r.dot(d);
    if (t < 1 || t > max || r.addScaledVector(d, -t).length() > c.r * 1.2) continue;
    max = t;
    mejor = c;
  }
  if (mejor)
    golpear(
      mejor,
      o.clone().addScaledVector(d, max - mejor.r),
      d.clone().multiplyScalar(Math.min(14, 60 * mejor.im + 2) / mejor.im),
    );
  return mejor ? max : 0;
};
// ---- Choques del jugador ----
let roceT = 0;
const chocarHombre = () => {
  const u = up(P.p),
    centro = P.p.clone().addScaledVector(u, 0.9);
  for (const c of cuerpos) {
    const d = centro.clone().sub(c.p),
      l = d.length(),
      s = c.r + 0.55;
    if (l > s || l < 1e-3) continue;
    d.divideScalar(l);
    const vp = P.v.clone().addScaledVector(u, P.vr),
      rel = vp.sub(c.v).dot(d),
      masa = 1 / c.im;
    // Lo ligero sale rodando; lo pesado no se mueve y frena
    if (rel < 0)
      golpear(c, c.p.clone().addScaledVector(d, c.r), d.clone().multiplyScalar((rel * 1.3) / (c.im + 1 / FIS.masaHombre)));
    const k = Math.min(1, masa / FIS.masaHombre),
      h = d.addScaledVector(u, -d.dot(u));
    P.p.addScaledVector(h, (s - l) * k);
    // Algo grande que llega rápido lo lanza y le hace daño
    if (rel < -9 && masa > 1) {
      lanzarHombre(h.clone().addScaledVector(u, 0.5), Math.min(FIS.hombre, -rel * 0.5 * k));
      herirJugador(Math.min(0.3, -rel * 0.006 * k));
    }
  }
};
const chocarNave = dt => {
  roceT -= dt;
  const u = up(S.p),
    agl = S.p.length() - R - gr0(u);
  for (const c of cuerpos) {
    const d = c.p.clone().sub(S.p),
      l = d.length();
    // El chorro de los motores barre lo que haya debajo al despegar o aterrizar
    if (agl < 45 && !S.land && l < 45 && d.dot(u) < 0) {
      const f = (26 * (1 - l / 45) * dt) / (0.3 + c.r);
      if (f > 0.05) {
        despertar(c);
        c.v.addScaledVector(d.clone().addScaledVector(u, -d.dot(u)).normalize(), f * 3).addScaledVector(u, f);
      }
    }
    if (l > c.r + 4.5 || l < 1e-3) continue;
    d.divideScalar(l);
    const vn = S.v.clone().sub(c.v).dot(d);
    if (vn <= 0) continue;
    golpear(c, c.p.clone().addScaledVector(d, -c.r), d.clone().multiplyScalar((vn * 1.5) / (c.im + 1 / FIS.masaNave)));
    if (S.land) continue;
    const k = Math.min(1, 1 / c.im / FIS.masaNave);
    S.v.addScaledVector(d, -vn * 0.5 * k);
    shake = Math.max(shake, 0.2 + 0.6 * k);
    esquirlas(c.p, 5, 14, 0.3, '#ffd08a', S.v);
    if (k > 0.3 && roceT <= 0) {
      roceT = 0.5;
      herirJugador(0.08 * k);
    }
  }
  if (S.land || cru || libre || gus) return;
  // Contra otras naves: las dos salen rebotadas
  for (const o of [...drones]) {
    if (!o.nave || o.modo == 'suicida') continue;
    const d = o.p.clone().sub(S.p),
      l = d.length(),
      s = o.r * 0.6 + 5;
    if (l > s || l < 0.01) continue;
    d.divideScalar(l);
    const vn = Math.max(12, S.v.clone().sub(o.v).dot(d)),
      k = o.pesado || o.jefe ? 0.3 : 1;
    o.p.addScaledVector(d, s - l);
    (o.emp ||= V()).addScaledVector(d, Math.min(140, vn * 0.9) * k);
    o.giro += signo() * 6 * k;
    S.v.addScaledVector(d, -Math.min(70, vn * 0.35) * (k < 1 ? 1.5 : 1));
    S.av.add(azar3().multiplyScalar(4));
    shake = Math.max(shake, 0.7);
    golpeo = Math.max(golpeo, 0.7);
    esquirlas(S.p.clone().addScaledVector(d, 5), 24, 30, 0.35, '#ffd08a', S.v);
    barrido('square', 180, 50, 0.25, 0.1);
    if (roceT <= 0) {
      roceT = 0.6;
      herirJugador(0.05);
      o.herir(8 + vn * 0.1);
    }
  }
};
// ---- Agujero negro de bolsillo: atrae todo lo que pueda moverse y al final lo escupe ----
let pozo = null;
const POZO = COMBATE.gravedad,
  // La luz se curva al pasar cerca: por eso el disco de gas caliente se ve también por encima y por debajo del agujero
  mPozo = new T.Mesh(
    sp(5, 40, 30),
    new T.ShaderMaterial({
      uniforms: { ...uVol, tm: U.tm, M: { value: new T.Matrix4() } },
      vertexShader:
        ld +
        `uniform mat4 M;varying vec3 q_;flat varying vec3 o_;varying vec3 w_;void main(){q_=position;o_=(M*vec4(0.,0.,0.,1.)).xyz;vec4 w=modelMatrix*vec4(position,1.);w_=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        glBrasa +
        `precision highp sampler3D;uniform sampler3D ruido;uniform float tm;varying vec3 q_,w_;flat varying vec3 o_;void main(){
vec3 d=normalize(q_-o_),p=o_;float ni_=max(log2(length(fwidth(q_))*45.),0.);float b=dot(p,d),h=b*b-dot(p,p)+25.;if(h<0.)discard;p+=d*max(-b-sqrt(h),0.);vec3 c=vec3(0);float al=0.,m=9.,L=dot(cross(p,d),cross(p,d));
for(int i=0;i<64;i++){float r=length(p);m=min(m,r);if(r<1.){al=1.;break;}if(r>5.05&&dot(p,d)>0.)break;
float s=.045+.13*(r-1.);vec3 n=p+d*s;
if(p.y*n.y<0.){vec3 x=mix(p,n,p.y/(p.y-n.y));float e=length(x.xz);if(e>1.45&&e<4.2){float g=atan(x.z,x.x)+tm*7./pow(e,1.5),k=textureLod(ruido,vec3(cos(g)*e*.16,sin(g)*e*.16,e*1.3),ni_).g*.6+textureLod(ruido,vec3(e*.9,g*.16,.3),ni_).a*.7;
float v=smoothstep(1.45,1.8,e)*smoothstep(4.2,2.,e),do_=1.+.55*dot(normalize(vec3(-x.z,0.,x.x)),-d)/sqrt(e),a=v*clamp(k*1.5-.25,0.,1.);
c+=(1.-al)*a*brasa(.3+.5*v*k)*do_*do_*do_*.9;al+=(1.-al)*a*.75;}}
d=normalize(d-1.5*L*p/pow(r,5.)*s);p=n;}
c+=(1.-al)*vec3(.75,.85,1.)*exp(-abs(m-1.5)*26.)*1.6*step(1.,m);
gl_FragDepth=log2(1.+length(w_)*clamp(length(o_)/length(q_-o_),0.,1.))*logDepthBufFC*.5;gl_FragColor=vec4(c,al);}`,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
    }),
  );
mPozo.visible = mPozo.frustumCulled = false;
mPozo.renderOrder = 6.55;
scene.add(mPozo);
const lanzarPozo = () => {
  if (pozo) return;
  const a = apuntar(),
    k = POZO[a.clase],
    o = fijar(a, 0.3, k.alcance),
    vuela = o && o.p.length() - R - gr0(up(o.p)) > 40,
    t = o ? 0 : alSuelo(a.o, a.d, a.t0, k.alcance),
    p = o ? o.p.clone() : a.o.clone().addScaledVector(a.d, t);
  if (!vuela) p.copy(alPiso(p)).addScaledVector(up(p), k.radio * 0.16);
  pozo = { p, k, aire: !!vuela || t >= k.alcance, t: 0, h: 0, r: 0, v: vuela || t >= k.alcance ? a.base.clone() : V() };
  disparoPie(1);
  barrido('sine', 400, 40, 1.4, 0.16);
  toast('Agujero negro: aléjate', 2);
};
const moverPozo = dt => {
  const z = pozo;
  if (!z) return;
  if ((mode == 'pie') != (z.k == POZO.pie) || cru || gus) return (pozo = null);
  z.t += dt;
  // En el aire viaja con el combate
  if (z.aire) z.p.addScaledVector(z.v.lerp(jugador().v, 1 - Math.exp(-5 * dt)), dt);
  const { radio, fuerza } = z.k,
    f = Math.min(1, z.t / 0.6);
  z.r = radio * 0.06 * f * (1 + 0.06 * Math.sin(z.t * 30));
  const u = up(z.p),
    tira = (p, k = 1) => {
      const d = z.p.clone().sub(p),
        l = d.length();
      if (l > radio || l < 0.01) return null;
      // Más fuerte cerca, con un remolino de lado
      return d
        .divideScalar(l)
        .addScaledVector(V().crossVectors(u, d), 0.45)
        .multiplyScalar(fuerza * k * f * (0.35 + 1 - l / radio));
    };
  for (const c of cuerpos) {
    const a = tira(c.p);
    if (!a) continue;
    despertar(c);
    c.v.addScaledVector(a, dt).multiplyScalar(Math.exp(-0.9 * dt));
    c.w.addScaledVector(u, dt * 3);
    c.t = Math.min(c.t, c.dura * 0.5);
  }
  for (const d of [...drones, ...aliados]) {
    const a = tira(d.p, aliados.includes(d) ? 0.2 : 1.6);
    if (!a) continue;
    if (d.nave === false) d.v.addScaledVector(a, dt);
    else {
      (d.emp ||= V()).addScaledVector(a, dt * 2);
      if (d.emp.length() > 420) d.emp.setLength(420);
    }
    if (d.herir && d.p.distanceTo(z.p) < radio * 0.22) d.herir(POZO.dano * dt);
  }
  const j = jugador(),
    aj = tira(j.p, 0.3);
  if (aj && mode == 'pie') {
    P.v.addScaledVector(aj, dt);
    P.vr += Math.max(0, aj.dot(up(j.p))) * dt;
  } else if (aj && !S.land) S.v.addScaledVector(aj, dt * 0.6);
  shake = Math.max(shake, 0.35 * Math.max(0, 1 - j.p.distanceTo(z.p) / radio));
  if ((z.h -= dt) <= 0) {
    z.h = 0.22;
    // Arranca suelo, plantas y rocas
    if (z.p.length() - R - gr0(up(z.p)) < radio * 0.5) {
      arrasar(z.p, radio * 0.45 * Math.min(1, z.t / 2));
      for (let i = 0; i < 3; i++) {
        const q = alPiso(z.p.clone().add(azar3().multiplyScalar(radio * 1.1))),
          t = radio * azar(0.006, 0.02);
        soltar({
          tipo: 'roca',
          p: q.addScaledVector(up(q), t),
          v: up(q).multiplyScalar(4),
          h: [t, t * 0.8, t],
          c: BD[act_].polvo,
        });
        humo(q, radio * 0.05, 0.8, BD[act_].polvo, z.p.clone().sub(q).multiplyScalar(0.6));
      }
    }
    const b = azar3().setLength(radio * azar(0.25, 0.5));
    arco(z.p, z.p.clone().add(b), z.v, radio * 0.0035, 0.2, '#ffb36a');
    for (const e of [...puesto.lista]) if (e.p.distanceTo(z.p) < radio * 0.5) e.herir(4);
  }
  if (z.t < POZO.dura) return;
  pozo = null;
  // Al cerrarse devuelve todo de golpe
  const v = z.v;
  estallido(z.p, radio * 0.16, v);
  onda(z.p, radio * 1.6, 0.9, v);
  onda(z.p, radio * 0.8, 0.5, v);
  golpeo = 1;
  empujar(z.p, radio * 1.3, z.k.suelta);
  for (const o of objetivos()) if (o.p.distanceTo(z.p) < radio * 0.45) o.herir(POZO.final);
  barrido('sine', 90, 22, 1.8, 0.3);
};
const limpiarCuerpos = () => {
  while (cuerpos.length) quitarCuerpo(cuerpos[0]);
  pozo = null;
};
let mundoC = -1;
modulo({
  simular(dt) {
    if (mundoC != act_) {
      limpiarCuerpos();
      mundoC = act_;
    }
    ruidoF -= dt;
    moverPozo(dt);
    if (!cuerpos.length) return;
    const n = Math.min(4, Math.max(1, Math.ceil(dt * 60)));
    for (let i = 0; i < n; i++) pasoF(dt / n);
    const ref = jugador().p;
    for (const c of [...cuerpos]) {
      c.t += dt;
      if (c.humo > 0 && (c.hum -= dt) <= 0) {
        c.humo -= 0.14;
        c.hum = 0.14;
        humo(c.p, c.r * 1.3, 1.1, c.humo > 1.5 && Math.random() < 0.4 ? '#ff7a2a' : '#2b2725', c.v.clone().multiplyScalar(0.5));
      }
      if (c.t > c.dura || c.p.distanceTo(ref) > 2500 + c.r * 1500 || !isFinite(c.p.x)) quitarCuerpo(c);
    }
    if (mode == 'pie') chocarHombre();
  },
  enNave: dt => chocarNave(dt),
  dibujar(dt, t) {
    const n = {},
      m4 = new T.Matrix4(),
      e = V(),
      p = V();
    for (const c of cuerpos) {
      // Encoge al final de su vida
      const k = Math.min(1, (c.dura - c.t) * 0.7);
      if (c.m) {
        c.m.position.subVectors(c.p, C);
        c.m.quaternion.copy(c.q);
        continue;
      }
      const q = mallasF[c.tipo],
        i = (n[c.tipo] = (n[c.tipo] || 0) + 1) - 1;
      if (c.planta) {
        p.set(0, -c.h.y, 0).applyQuaternion(c.q).add(c.p).sub(C);
        q.setMatrixAt(i, m4.compose(p, c.q, e.setScalar(c.planta[1] * Math.max(0.01, k))));
      } else {
        q.setMatrixAt(i, m4.compose(p.subVectors(c.p, C), c.q, e.copy(c.h).multiplyScalar(Math.max(0.01, k))));
        q.setColorAt(i, c.col);
      }
    }
    for (const k in mallasF) {
      const q = mallasF[k];
      q.count = n[k] || 0;
      q.visible = q.count > 0;
      if (!q.count) continue;
      q.instanceMatrix.needsUpdate = true;
      if (q.instanceColor) q.instanceColor.needsUpdate = true;
    }
    mPozo.visible = !!pozo;
    if (!pozo) return;
    mPozo.position.subVectors(pozo.p, C);
    mPozo.scale.setScalar(Math.max(0.01, pozo.r));
    mPozo.quaternion.setFromUnitVectors(V(0, 1, 0), up(pozo.p));
    mPozo.rotateX(0.35);
    mPozo.updateMatrixWorld();
    mPozo.material.uniforms.M.value.copy(mPozo.matrixWorld).invert();
  },
  reiniciar: limpiarCuerpos,
});
