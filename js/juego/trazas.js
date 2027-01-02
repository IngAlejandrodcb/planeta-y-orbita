// TRAZAS: proyectiles luminosos que viajan del cañón al blanco. Solo son el dibujo: el daño lo calcula quien dispara.
const MAXT = 90,
  trazas = [...Array(MAXT)].map(() => ({ t: 9, dur: 1, a: V(), d: V(), v: V(), l: 1, largo: 1, g: 1, c: new T.Color() })),
  rayasT = trazos(MAXT),
  COLT = { jugador: [1.2, 9, 4.2], aliado: [1.4, 4.6, 12], enemigo: [13, 2.6, 0.9], furia: [14, 5.6, 0.9] },
  pT = V();
let iTr = 0;
// De a hasta b. base: velocidad del que dispara, para que la traza lo acompañe
const trazar = (a, b, base, de, grosor = 0.13, vel = 2600) => {
  const q = trazas[iTr++ % MAXT];
  q.d.subVectors(b, a);
  q.l = q.d.length() || 1;
  q.d.divideScalar(q.l);
  q.a.copy(a);
  q.v.copy(base);
  q.t = 0;
  q.largo = Math.min(46, q.l * 0.5);
  q.dur = q.l / vel;
  q.g = grosor;
  q.c.setRGB(...COLT[de]);
};
modulo({
  dibujar(dt) {
    const d = play ? dt : 0;
    for (const q of trazas) {
      if (q.t >= q.dur) continue;
      q.a.addScaledVector(q.v, d);
      pT.copy(q.a)
        .addScaledVector(q.d, q.largo + (q.l - q.largo) * Math.min(1, q.t / q.dur))
        .sub(C);
      rayasT.pon(pT.x, pT.y, pT.z, -q.d.x * q.largo, -q.d.y * q.largo, -q.d.z * q.largo, q.g * 1.3, q.c.r, q.c.g, q.c.b);
      q.t += d;
    }
    rayasT.fin();
  },
});
