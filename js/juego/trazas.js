// TRAZAS: proyectiles luminosos que viajan del cañón al blanco. Solo son el dibujo: el daño lo calcula quien dispara.
const MAXT = 90,
  trazas = [...Array(MAXT)].map(() => ({ t: 9, dur: 1, a: V(), d: V(), v: V(), l: 1, largo: 1, g: 1, c: new T.Color() })),
  mallaT = new T.InstancedMesh(new T.CapsuleGeometry(1, 1, 2, 6).rotateX(Math.PI / 2), fm('#fff'), MAXT),
  COLT = { jugador: [0.5, 5, 2.4], aliado: [0.7, 2.6, 7], enemigo: [7, 1.1, 0.5], furia: [8, 3.2, 0.4] };
mallaT.frustumCulled = false;
mallaT.material.opacity = 1;
mallaT.count = 0;
mallaT.setColorAt(0, new T.Color('#fff'));
scene.add(mallaT);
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
  q.largo = Math.min(38, q.l * 0.5);
  q.dur = q.l / vel;
  q.g = grosor;
  q.c.setRGB(...COLT[de]);
};
modulo({
  dibujar(dt) {
    let n = 0;
    const d = play ? dt : 0,
      m = new T.Matrix4(),
      z = V(0, 0, 1),
      giro = new T.Quaternion();
    for (const q of trazas) {
      if (q.t >= q.dur) continue;
      q.a.addScaledVector(q.v, d);
      const p = q.a
          .clone()
          .addScaledVector(q.d, q.largo / 2 + (q.l - q.largo) * Math.min(1, q.t / q.dur))
          .sub(C),
        // Lejos se engorda para que se siga viendo
        g = Math.max(q.g, p.length() * 0.0011);
      mallaT.setMatrixAt(n, m.compose(p, giro.setFromUnitVectors(z, q.d), V(g, g, q.largo / 3)));
      mallaT.setColorAt(n++, q.c);
      q.t += d;
    }
    mallaT.count = n;
    mallaT.instanceMatrix.needsUpdate = mallaT.instanceColor.needsUpdate = true;
  },
});
