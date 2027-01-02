// LOCURA: lo que hace vivo el combate. Racha y furia, rayos que saltan de un enemigo a otro, refuerzos y una sorpresa por oleada.
// Números en config/combate.js (locura). aereo.js avisa con celebrar() y sorpresa().
const LOCO = COMBATE.locura,
  furia = { v: 0, t: 0 }, // v: barra de 0 a 1 · t: segundos de furia que quedan
  evento = { k: '', t: 0, refuerzos: 0, esp: 0 },
  saltos = []; // descargas pendientes: { a desde, v, d enemigo, t }
let golpeo = 0; // sacudida de color de la imagen final
// ---- Rayos eléctricos ----
const SEG = 20,
  MAXR = 26,
  arcos = [...Array(MAXR)].map(() => ({
    t: 9,
    dur: 1,
    a: V(),
    b: V(),
    v: V(),
    g: 1,
    q: [...Array(SEG + 1)].map(V), // cuánto se aparta cada quiebro de la línea recta
    h: 0,
    c: new T.Color(),
  })),
  rayasA = trazos(SEG * MAXR * 2, 'PAREJO'),
  pA = V(),
  pB = V();
let iA = 0;
const arco = (a, b, v, g = 0.5, dur = 0.28, color = '#5aa8ff') => {
  const r = arcos[iA++ % MAXR];
  Object.assign(r, { t: 0, dur, g, h: 0 });
  r.a.copy(a);
  r.b.copy(b);
  r.v.copy(v || V());
  r.c.set(color).multiplyScalar(6);
};
// ---- Textos que saltan donde cae cada enemigo ----
const pums = [...Array(10)].map(() => {
  const e = document.createElement('div');
  e.className = 'pum';
  e.hidden = true;
  $('marcas').append(e);
  return { e, t: 9, p: V(), v: V() };
});
let iP = 0;
const pum = (p, v, texto, grande) => {
  const q = pums[iP++ % pums.length];
  q.t = 0;
  q.p.copy(p);
  q.v.copy(v || V());
  q.e.textContent = texto;
  q.e.classList.toggle('g', !!grande);
};
const gritar = texto => {
  const e = $('combo');
  e.textContent = texto;
  e.hidden = false;
  e.style.animation = 'none';
  e.offsetWidth; // reinicia la animación
  e.style.animation = '';
};
// ---- Furia ----
const enFuria = () => mode == 'nave' && furia.t > 0;
const cargarFuria = n => {
  if (furia.t > 0) {
    furia.t = Math.min(LOCO.furia.dura, furia.t + n * 2);
    return;
  }
  furia.v += n;
  if (furia.v < 1 || mode != 'nave') return (furia.v = Math.min(1, furia.v));
  furia.v = 0;
  furia.t = LOCO.furia.dura;
  gritar('¡FURIA!');
  golpeo = 1;
  onda(S.p, 260, 0.7, S.v);
  barrido('sawtooth', 90, 1400, 0.9, 0.12);
  camaraLenta();
};
// El enemigo más cercano a otro
const vecino = (d, max, no = []) => {
  let b = null;
  for (const o of drones) {
    const l = o.p.distanceTo(d.p);
    if (o != d && !no.includes(o) && o.vivo() && l < max) ((b = o), (max = l));
  }
  return b;
};
// Lo que hace de más el láser cuando da a un enemigo en furia
const chispazo = d => {
  if (Math.random() > 0.3) return;
  const o = vecino(d, LOCO.rayo.alcance);
  if (!o) return;
  arco(d.p, o.p, d.v, 0.35);
  o.herir(LOCO.rayo.furia);
};
const GRITOS = { 3: '¡TRIPLE!', 5: '¡MASACRE!', 8: '¡IMPARABLE!', 12: '¡LOCURA TOTAL!', 18: '¡LEYENDA DEL AIRE!' };
// Cada derribo del jugador: lluvia de metal al rojo, descarga al siguiente enemigo, puntos y barra de furia
const celebrar = (d, g, x) => {
  const grande = d.pesado || d.as;
  pum(d.p, d.v, '+' + g + (x > 1 ? '  ×' + x : ''), grande || x >= 5);
  for (const c of grande ? ['#fff0d0', '#ffb35c', '#ff7a2a'] : [una(['#ffd9a0', '#ffb35c', '#ff8a3a'])])
    esquirlas(d.p, calm ? 4 : 18, grande ? 90 : 60, 0.7, c, d.v);
  golpeo = Math.max(golpeo, grande ? 0.9 : 0.45);
  shake = Math.max(shake, grande ? 0.6 : 0.25);
  if (!calm) kick += grande ? 0.5 : 0.2;
  cargarFuria(grande ? LOCO.furia.grande : LOCO.furia.derribo);
  if (GRITOS[racha]) {
    gritar(GRITOS[racha]);
    barrido('triangle', 330, 1320, 0.4, 0.08);
  }
  // La descarga salta a los más cercanos
  const no = [];
  for (let i = 0; i < (grande ? 4 : 1); i++) {
    const o = vecino(d, LOCO.rayo.alcance, no);
    if (!o) break;
    no.push(o);
    saltos.push({ a: d.p.clone(), v: d.v.clone(), d: o, t: 0.16 + i * 0.05 });
  }
};
// ---- Una sorpresa por oleada ----
const SORPRESAS = {
  kamikazes(n) {
    escuadrilla('kamikaze', Math.min(12, 4 + n), 0, 260, 1700);
    return '¡Kamikazes! Esquívalos';
  },
  tormenta: () => '¡Tormenta eléctrica!',
  jefe(n) {
    const d = crearCaza('as', [0, 160, 1500]);
    d.hp = d.max_ = LOCO.jefe.vida + n * 20;
    d.m.scale.multiplyScalar(2.4);
    d.r *= 2.2;
    d.jefe = true;
    d.n = d.nom = 'El Rey Rojo';
    return '¡El Rey Rojo viene a por ti!';
  },
  furia() {
    cargarFuria(1);
    return '¡Furia desatada! Arrasa con todo';
  },
};
const sorpresa = n => {
  const k = LOCO.sorpresas[(n - 1) % LOCO.sorpresas.length];
  evento.k = k;
  evento.esp = 2;
  evento.t = 0;
  evento.refuerzos = Math.min(LOCO.refuerzosMax, 1 + Math.floor(n / 3));
  return SORPRESAS[k](n);
};
const pararLocura = () => {
  evento.k = '';
  evento.refuerzos = 0;
  saltos.length = 0;
};
const tormentaE = (dt, j) => {
  if ((evento.esp -= dt) > 0) return;
  evento.esp = azar(...LOCO.tormenta.cada);
  const d = Math.random() < 0.6 && una(drones.filter(o => o.nave)),
    e = ejesJ(j),
    b = d ? d.p.clone() : j.p.clone().add(enEjes(e, [azar(60, 260) * signo(), azar(-60, 60), azar(150, 600)])),
    v = d ? d.v : j.v;
  arco(b.clone().add(enEjes(e, [azar(-250, 250), 1100, azar(-100, 300)])), b, v, 2.2, 0.4, '#a48aff');
  estallido(b, 7, v);
  golpeo = Math.max(golpeo, 0.35);
  destello = Math.max(destello, 0.12);
  barrido('square', 160, 30, 0.5, 0.07);
  if (d) d.herir(LOCO.tormenta.dano);
};
modulo({
  simular(dt) {
    furia.t = Math.max(0, furia.t - dt);
    for (let i = saltos.length - 1; i >= 0; i--) {
      const s = saltos[i];
      s.a.addScaledVector(s.v, dt);
      if ((s.t -= dt) > 0) continue;
      saltos.splice(i, 1);
      if (!s.d.vivo()) continue;
      arco(s.a, s.d.p, s.d.v, 0.9);
      esquirlas(s.d.p, calm ? 2 : 8, 30, 0.4, '#8ac8ff', s.d.v);
      barrido('square', 1900, 240, 0.12, 0.03);
      s.d.herir(LOCO.rayo.dano);
    }
    if (mode != 'nave' || S.land || !evento.k) return;
    const j = jugador();
    evento.t += dt;
    if (evento.k == 'tormenta' && (drones.length || nodriza)) tormentaE(dt, j);
    // Antes de que acabe la oleada entran refuerzos, a veces por detrás
    if (evento.refuerzos > 0 && evento.t > 4 && drones.length <= LOCO.refuerzosCon && !nodriza) {
      evento.refuerzos--;
      evento.t = 0;
      const detras = Math.random() < 0.4;
      escuadrilla('caza', 4, azar(-300, 300), 160, detras ? -900 : 1300);
      toast(detras ? '¡Refuerzos por detrás!' : '¡Refuerzos!', 2);
      beep(330, 0.3);
    }
  },
  dibujar(dt) {
    const d = play ? dt : 0;
    for (const r of arcos) {
      if ((r.t += d) >= r.dur) continue;
      r.a.addScaledVector(r.v, d);
      r.b.addScaledVector(r.v, d);
      const l = r.a.distanceTo(r.b);
      // Cambia de forma varias veces mientras dura
      if ((r.h -= d) <= 0) {
        r.h = 0.05;
        r.q.forEach((q, i) => {
          // Quiebros grandes cada cinco tramos y pequeños en medio
          const k = i % SEG ? l * (i % 5 ? 0.035 : 0.14) : 0;
          q.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
        });
        r.q.forEach((q, i) => {
          const j = i - (i % 5);
          if (i % 5) q.addScaledVector(r.q[j], 1 - (i % 5) / 5).addScaledVector(r.q[j + 5], (i % 5) / 5);
        });
      }
      const f = (1 - r.t / r.dur) * (0.55 + 0.45 * Math.random()),
        { r: R_, g: G_, b: B_ } = r.c;
      pA.copy(r.a).sub(C);
      for (let i = 1; i <= SEG; i++) {
        pB.lerpVectors(r.a, r.b, i / SEG)
          .add(r.q[i])
          .sub(C);
        const x = pA.x - pB.x,
          y = pA.y - pB.y,
          z = pA.z - pB.z;
        // Núcleo blanco y halo azul
        rayasA.pon(pB.x, pB.y, pB.z, x, y, z, r.g * 0.35, f * 9, f * 9.5, f * 11);
        rayasA.pon(pB.x, pB.y, pB.z, x, y, z, r.g * 3.2, f * R_ * 0.22, f * G_ * 0.22, f * B_ * 0.22);
        pA.copy(pB);
      }
    }
    rayasA.fin();
    for (const q of pums) {
      q.t += d;
      q.p.addScaledVector(q.v, d);
      const s = q.t < 1.1 && pj(q.p.clone().sub(C));
      q.e.hidden = !s;
      if (!s) continue;
      q.e.style.transform = `translate(${s[0]}px,${s[1] - 30 - q.t * 50}px) translate(-50%,-50%) scale(${1 + 0.9 * Math.exp(-q.t * 9)})`;
      q.e.style.opacity = Math.min(1, (1.1 - q.t) * 3);
    }
    golpeo = Math.max(0, golpeo - d * 2.2);
    final.u.ab.value = calm ? 0 : golpeo * 0.006 + (enFuria() ? 0.0008 : 0);
    const f = $('furia');
    f.hidden = mode != 'nave' || S.land || !cfg.enem;
    f.classList.toggle('on', furia.t > 0);
    $('furiab').style.width = (furia.t > 0 ? furia.t / LOCO.furia.dura : furia.v) * 100 + '%';
    $('calor').style.opacity = enFuria() ? 0.6 : 0;
  },
  reiniciar() {
    furia.v = furia.t = 0;
    pararLocura();
  },
});
