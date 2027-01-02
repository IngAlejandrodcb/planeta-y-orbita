// EFECTOS: líneas de velocidad y mancha suave para el humo. El polvo del aterrizaje está en nave/aerodinamica.js.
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
const cvs = document.createElement('canvas');
cvs.width = cvs.height = 64;
{
  const x = cvs.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fffc');
  g.addColorStop(1, '#fff0');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
}
const fx = dt => {
  const fly = mode == 'nave' && !S.land,
    sp = S.v.length();
  lines.visible = fly && !calm && sp > 70;
  if (lines.visible) {
    const d = S.v.clone().divideScalar(sp),
      v = Math.min(sp, cru || libre ? 420 : 90 + sp * 0.4, 420),
      len = Math.min(hyp || libre ? 75 : cru ? 26 : 9, v * 0.03);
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
    lines.material.opacity = ss(70, 600, sp) * (hyp || libre ? 0.95 : cru ? 0.55 : AERO.rho > 0.05 ? 0.06 : 0.28);
  }
};
modulo({ dibujar: fx });
