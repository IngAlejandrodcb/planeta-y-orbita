// EFECTOS: estelas de velocidad y polvo de aterrizaje.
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
const ND = 70,
  dG = new T.BufferGeometry(),
  dA = new Float32Array(ND * 3),
  dS = [...Array(ND)].map((_, i) => ({ a: i * 2.4, t: i / ND, k: 0.6 + Math.random() * 0.8 }));
dG.setAttribute('position', new T.BufferAttribute(dA, 3));
const dust = new T.Points(
  dG,
  new T.PointsMaterial({ map: new T.CanvasTexture(cvs), size: 4.5, transparent: true, depthWrite: false }),
);
dust.frustumCulled = false;
dust.renderOrder = 6;
scene.add(dust);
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
    lines.material.opacity = ss(70, 600, sp) * (hyp || libre ? 0.95 : cru ? 0.55 : 0.28);
  }
  const u = up(S.p),
    g = gr0(u),
    ag = S.p.length() - R - g;
  dust.visible = fly && ag < 34 && hei(u.x, u.y, u.z, 0) > 0;
  if (dust.visible) {
    const a = tang(u, V(0.3, 0.8, 0.5)),
      b = V().crossVectors(u, a),
      k = 1 - ag / 34;
    for (let i = 0; i < ND; i++) {
      const q = dS[i];
      q.t += dt * 0.8 * q.k;
      if (q.t > 1) {
        q.t %= 1;
        q.a += 1.7;
      }
      const e = 2 + q.t * 17 * q.k,
        p = u
          .clone()
          .multiplyScalar(R + g + 0.4 + q.t * 2.2)
          .addScaledVector(a, Math.cos(q.a) * e)
          .addScaledVector(b, Math.sin(q.a) * e)
          .sub(C);
      p.toArray(dA, i * 3);
    }
    dG.attributes.position.needsUpdate = true;
    dust.material.opacity = 0.6 * k * (1 - U.lamp.value * 0.8);
    dust.material.color.set(BD[act_].polvo);
  }
};
modulo({ dibujar: fx });
