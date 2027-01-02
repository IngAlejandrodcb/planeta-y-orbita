// EFECTOS: rayas del hiperturbo y motas en vuelo rasante. El polvo del aterrizaje está en nave/aerodinamica.js.
const NS = 170,
  sB = new Float32Array(NS * 6),
  sP = [...Array(NS)].map(() => V(Math.random(), Math.random(), Math.random()).multiplyScalar(140)),
  sg = new T.BufferGeometry();
sg.setAttribute('position', new T.BufferAttribute(sB, 3));
const lines = new T.LineSegments(
  sg,
  new T.LineBasicMaterial({
    color: '#dcecff',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  }),
);
lines.frustumCulled = false;
lines.renderOrder = 7;
scene.add(lines);
const fx = dt => {
  const fly = mode == 'nave' && !S.land,
    sp = S.v.length(),
    u = up(S.p),
    g = gr0(u),
    ag = S.p.length() - R - g,
    viaje = cru || libre,
    // Volando normal no hay rayas: solo unas motas tenues a ras de suelo y con aire
    motas = viaje ? 0 : (1 - ss(25, 90, ag)) * ss(60, 160, sp) * Math.min(1, BD[act_].air);
  lines.visible = fly && !calm && sp > 60 && (viaje || motas > 0.02);
  if (lines.visible) {
    const d = S.v.clone().divideScalar(sp),
      v = Math.min(sp, viaje ? 420 : 200),
      len = hyp || libre ? 75 : cru ? 26 : 1.1;
    for (let i = 0; i < NS; i++) {
      const p = sP[i];
      p.addScaledVector(d, -v * dt);
      for (const k of ['x', 'y', 'z']) p[k] = ((p[k] % 140) + 140) % 140;
      const x = p.x - 70,
        y = p.y - 70,
        z = p.z - 70,
        o = i * 6;
      sB[o] = x;
      sB[o + 1] = y;
      sB[o + 2] = z;
      sB[o + 3] = x + d.x * len;
      sB[o + 4] = y + d.y * len;
      sB[o + 5] = z + d.z * len;
    }
    sg.attributes.position.needsUpdate = true;
    lines.material.opacity = viaje ? ss(70, 600, sp) * (hyp || libre ? 0.95 : 0.55) : 0.1 * motas;
  }
};
modulo({ dibujar: fx });
