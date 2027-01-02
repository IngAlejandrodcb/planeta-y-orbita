// TONEL EVASIVO: doble toque a izquierda o derecha (o su tecla). La nave gira sobre sí misma, se aparta y suelta bengalas.
// Mientras dura no le dan las balas y los misiles pierden el blanco. Números en config/combate.js (aire.tonel).
const TONEL = COMBATE.aire.tonel,
  tonel = { t: 0, lado: 1 }, // t: segundos que faltan
  bengalas = [],
  FULGOR = new T.Color('#ffdc9a').multiplyScalar(5);
let toqueT = 0,
  toqueC = '';
const enTonel = () => mode == 'nave' && tonel.t > 0;
const esquivar = lado => {
  if (mode != 'nave' || S.land || S.auto || cru || libre || gus || tonel.t > 0) return;
  tonel.t = TONEL.dura;
  tonel.lado = lado;
  const l = V(lado, 0, 0).applyQuaternion(S.q);
  for (let i = 0; i < (calm ? 3 : 8); i++)
    bengalas.push({
      p: S.p.clone().add(V(0, -1, 2).applyQuaternion(S.q)),
      v: S.v.clone().multiplyScalar(0.97).addScaledVector(l, azar(-70, 20)).add(azar3().multiplyScalar(210)),
      t: azar(0.7, 1.3),
      h: 0,
      e: estela('#ffd890', 9, 0.5, 0.3, 2.6, 0.75),
    });
  esquirlas(S.p, calm ? 4 : 16, 45, 0.3, '#fff0b0', S.v.clone().multiplyScalar(0.97));
  barrido('sine', 260, 900, 0.3, 0.06);
  despistar();
};
modulo({
  enNave(dt) {
    if (tonel.t <= 0) return;
    tonel.t -= dt;
    S.v.addScaledVector(V(tonel.lado, 0, 0).applyQuaternion(S.q), TONEL.empuje * dt);
  },
  simular(dt) {
    for (let i = bengalas.length - 1; i >= 0; i--) {
      const b = bengalas[i];
      b.v.addScaledVector(up(b.p), -45 * dt);
      b.p.addScaledVector(b.v, dt);
      seguir(b.e, b.p, dt, b.v);
      if ((b.h -= dt) <= 0) {
        b.h = 0.05;
        humo(b.p, 1.3, 0.3, FULGOR, b.v);
      }
      if ((b.t -= dt) <= 0) bengalas.splice(i, 1);
    }
  },
  dibujar() {
    if (!enTonel()) return;
    const k = 1 - tonel.t / TONEL.dura;
    ship.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -tonel.lado * 2 * Math.PI * k * k * (3 - 2 * k)));
  },
  accion(c) {
    if (mode != 'nave') return;
    if (c == ACCION.esquivar)
      esquivar(key[ACCION.izquierda] || ax.x < -0.3 ? -1 : key[ACCION.derecha] || ax.x > 0.3 ? 1 : -tonel.lado);
    if (c != ACCION.izquierda && c != ACCION.derecha) return;
    const t = performance.now();
    if (c == toqueC && t - toqueT < TONEL.toque) {
      esquivar(c == ACCION.derecha ? 1 : -1);
      toqueC = '';
    } else toqueC = c;
    toqueT = t;
  },
});
