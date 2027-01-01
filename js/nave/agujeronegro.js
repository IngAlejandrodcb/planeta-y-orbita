// AGUJERO NEGRO: la luz se curva a su alrededor (se calcula rayo a rayo en mundo/cielo.js), el tiempo se frena cerca y se puede caer dentro.
// Un sistema lo tiene si en config/sistemas.js lleva  agujero: { rs: radio del horizonte en metros, dist: cuántos radios lo separan de su mundo }
const agujeroDe = () => SISTEMAS[BD[act_].sis].agujero,
  // Desde el centro del mundo activo. Ocupa el lugar del sol, así que su disco es el que ilumina
  posAgujero = () => {
    const a = agujeroDe(),
      b = BD.findIndex(m => m.sis == BD[act_].sis);
    return (
      a &&
      sun
        .clone()
        .multiplyScalar(a.rs * a.dist)
        .add(BP[b])
        .sub(BP[act_])
    );
  },
  // Distancia de la nave al centro, en radios del horizonte
  cercaAgujero = () => (agujeroDe() ? (mode == 'pie' ? P.p : S.p).distanceTo(posAgujero()) / agujeroDe().rs : 1e9),
  // Cuánto más rápido pasa el tiempo lejos
  ritmo = r => 1 / Math.sqrt(Math.max(1e-4, 1 - 1.02 / r));
const ejeDisco = tang(sun, V(0.25, 1, 0.1))
  .multiplyScalar(Math.cos(0.17))
  .addScaledVector(sun, Math.sin(0.17))
  .normalize();
U.bn.value.copy(ejeDisco);
let fuera = 0, // segundos que han pasado en el resto del universo
  avisoA = 0,
  salto = 0;
const marcaA = document.createElement('div');
marcaA.className = 'mk';
marcaA.hidden = true;
$('marcas').after(marcaA);
modulo({
  enNave(dt) {
    salto = Math.max(0, salto - dt);
    if (!agujeroDe() || gus) return;
    const r = cercaAgujero(),
      d = posAgujero().sub(S.p).normalize();
    if (r > 14) {
      avisoA = 0;
      return;
    }
    fuera += dt * ritmo(r) * 3e5;
    if (!S.land && r < 9) {
      // La caída: cerca del horizonte ya no hay motor que pueda
      S.v.addScaledVector(d, (agujeroDe().rs * 0.9 * dt) / (r * r));
      shake = Math.max(shake, calm ? 0 : (1 - r / 9) * 0.8);
    }
    if (r < 9 && avisoA < 1) {
      avisoA = 1;
      toast('El tiempo se frena a tu alrededor. Da la vuelta… o déjate caer', 6);
    }
    if (r < 1.25) {
      cru = S.auto = false;
      libre = 0;
      S.v.set(0, 0, 0);
      const otros = SISTEMAS.map((_, i) => i).filter(i => i != BD[act_].sis),
        s = otros[(Math.random() * otros.length) | 0],
        a = Math.max(1, Math.round(fuera / 86400));
      fuera = 0;
      // Mismo túnel que el agujero de gusano, pero sin elegir la salida
      gus = { s, t: 0.9, cruzado: false, fin: 0 };
      U.gc.value.set(1, 0.55, 0.2);
      ruidoGusano();
      toast('Cruzaste el horizonte de sucesos. En el resto del universo han pasado ' + a + (a == 1 ? ' día' : ' días'), 9);
    }
  },
  dibujar() {
    const p = posAgujero();
    U.bh.value.w = p ? 1 : 0;
    if (p) U.bh.value.set(...p.clone().sub(C).divideScalar(agujeroDe().rs).toArray(), 1);
    if (p && play && !gus && mode == 'nave' && !S.land) mark(marcaA, p.sub(C), 'Agujero negro');
    else marcaA.hidden = true;
  },
  datos() {
    const r = cercaAgujero();
    return r < 30 ? [['Tiempo fuera', '× ' + ritmo(r).toFixed(2).replace('.', ',')]] : [];
  },
  reiniciar() {
    fuera = avisoA = 0;
  },
});
