// CLIMA: tormentas de polvo (mundos con tormentas:true) y luz de las auroras (auroras:true). WX.s intensidad, WX.g viento, WX.d dirección.
const WX = { s: 0, t: 22, on: false, d: V(1, 0, 0), g: 0 };
const weather = dt => {
  const p = mode == 'pie' ? P.p : S.p,
    u = up(p),
    h = p.length() - R - gr0(u);
  if (!BD[act_].tormentas || h > 9000) {
    WX.on = false;
    WX.s = Math.max(0, WX.s - dt / 3);
    if (!BD[act_].tormentas) WX.s = 0;
    if (WX.t < 15) WX.t = 15;
  } else {
    WX.t -= dt;
    if (!WX.on && WX.t < 8 && WX.t + dt >= 8) toast('Se acerca una tormenta de polvo: refúgiate en la nave', 6);
    if (WX.t <= 0) {
      WX.on = !WX.on;
      WX.t = WX.on ? 45 + Math.random() * 20 : 80 + Math.random() * 60;
      if (!WX.on) toast('La tormenta se aleja', 4);
    }
    WX.s += Math.max(-dt / 6, Math.min(dt / 6, (WX.on ? 1 : 0) - WX.s));
  }
  WX.g = WX.s * (0.75 + 0.25 * Math.sin(performance.now() / 900) * Math.sin(performance.now() / 2300));
  WX.d = tang(u, V(0.7, 0.1, -0.7));
};
scene.fog = new T.FogExp2(0, 0);
const NW = 420,
  wB = new Float32Array(NW * 6),
  wP = [...Array(NW)].map(() => V(Math.random(), Math.random(), Math.random()).multiplyScalar(44)),
  wG = new T.BufferGeometry();
wG.setAttribute('position', new T.BufferAttribute(wB, 3));
const wl = new T.LineSegments(
  wG,
  new T.LineBasicMaterial({ color: '#e3b07a', transparent: true, depthWrite: false, fog: false, toneMapped: false }),
);
wl.frustumCulled = false;
wl.renderOrder = 8;
scene.add(wl);
const sky = (dt, t) => {
  const u = up(C),
    h = C.length() - R - gr0(u),
    k = WX.s * Math.exp(-Math.max(0, h) / 1500),
    day = 1 - U.lamp.value,
    f = 0.08 + 0.92 * day;
  U.tm.value = calm ? 0 : t % 4000;
  U.ds.value.set(0.4 * f, 0.17 * f, 0.055 * f, k * k * (1 / 60));
  U.sk.value = ss(0, 0.75, k);
  scene.fog.color.setRGB(0.4 * f, 0.17 * f, 0.055 * f, T.LinearSRGBColorSpace);
  scene.fog.density = U.ds.value.w;
  const e = u.dot(sun);
  aurora.visible = !!BD[act_].auroras && h < 5e7 && (h > 8e4 || e < 0.05);
  aurora.renderOrder = h < 9e4 ? -6 : 4; // vista desde abajo, las nubes la tapan
  U.au.value = BD[act_].auroras ? 1 - ss(-0.1, 0, e) : 0;
  wl.visible = k > 0.05 && !calm;
  if (wl.visible) {
    const v = WX.d,
      sp = 26 + 20 * WX.g,
      len = 0.5 + 1.3 * k;
    for (let i = 0; i < NW; i++) {
      const p = wP[i];
      p.addScaledVector(v, sp * dt * (0.7 + (i % 7) * 0.1));
      p.addScaledVector(u, Math.sin(t * 3 + i) * dt * 2);
      for (const q of ['x', 'y', 'z']) p[q] = ((p[q] % 44) + 44) % 44;
      const o = i * 6,
        x = p.x - 22,
        y = p.y - 22,
        z = p.z - 22;
      wB[o] = x;
      wB[o + 1] = y;
      wB[o + 2] = z;
      wB[o + 3] = x + v.x * len;
      wB[o + 4] = y + v.y * len;
      wB[o + 5] = z + v.z * len;
    }
    wG.attributes.position.needsUpdate = true;
    wl.material.opacity = 0.5 * k * f;
  }
};
modulo({ simular: weather, dibujar: sky });
