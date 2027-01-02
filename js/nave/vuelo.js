// VUELO: física de la nave, aterrizaje automático, antichoque, crucero e hiperturbo.
// HX: cuántas veces más rápido es el hiperturbo que el crucero
const HX = 17;
// Hiperturbo libre: se dirige con el morro. Corre más cuanto más lejos está todo y frena solo al acercarse a un mundo.
const finLibre = t => {
  libre = 0;
  S.v.setLength(Math.min(S.v.length(), 400));
  toast(t, 5);
};
const vueloLibre = (tv, f, u, alt, agl, dt) => {
  let cerca = 1e99,
    cual = act_,
    iman = null,
    ang = 0.14;
  BD.forEach((b, i) => {
    if (b.sis != BD[act_].sis) return;
    const d = BP[i].clone().sub(BP[act_]).sub(S.p),
      l = d.length();
    if (l - b.R < cerca) {
      cerca = l - b.R;
      cual = i;
    }
    // Si el morro apunta casi a un mundo, se centra solo
    const a = Math.acos(Math.max(-1, Math.min(1, d.dot(f) / l)));
    if (l > b.R * 3 && a < ang) {
      ang = a;
      iman = d;
    }
  });
  if (agujeroDe() && posAgujero().sub(S.p).normalize().dot(f) > 0.9) iman = posAgujero().sub(S.p);
  if (iman && Math.hypot(S.st.x, S.st.y) < 0.15) {
    const m = new T.Matrix4().lookAt(V(), iman, V(0, 1, 0).applyQuaternion(S.q));
    S.q.slerp(new T.Quaternion().setFromRotationMatrix(m), 1 - Math.exp(-2.5 * dt));
  }
  if (libreDe >= 0 && (cual != libreDe || cerca > BD[libreDe].R * 3)) libreDe = -1;
  if (libreDe < 0 && cerca < BD[cual].R * 0.8) return finLibre('Llegaste a: ' + BD[cual].n + '. {Pulsa} {aterrizar} para bajar');
  if (alt > 4e10 && f.dot(u) > 0) return finLibre('Aquí acaba el sistema. {Pulsa} {gusano} para ir a otra estrella');
  let d = agujeroDe() ? Math.min(cerca, Math.max(agujeroDe().rs * 0.25, (cercaAgujero() - 1) * agujeroDe().rs * 0.5)) : cerca;
  if (alt < 2e5) {
    d = agl;
    // Mira el terreno por delante para frenar antes de una montaña
    for (const k of [0.4, 0.9]) {
      const q = S.p.clone().addScaledVector(S.v, k);
      d = Math.min(d, q.length() - R - gr0(up(q)));
    }
    if (agl < 250 && f.dot(u) < -0.25) return finLibre('Demasiado cerca del suelo para el hiperturbo');
    if (d < 500) tv.addScaledVector(u, 2 * (500 - Math.max(-900, d)));
  }
  tv.addScaledVector(f, libre * Math.min(1.5e10, 300 + 2.6 * Math.max(60, d)));
};
const destruirNave = () => {
  gus = null; // si caía justo al entrar en un agujero de gusano, aparecía posada en el vacío de otro sistema
  setBody(safeB);
  S.p.copy(S.safe);
  setLand();
  S.hp = 1;
  toast('Nave destruida: vuelves al último aterrizaje', 5);
};
// El aterrizaje automático busca cerca un sitio llano y fuera del río si debajo no lo hay. Devuelve null si debajo ya vale
const sitioLlano = (u, agl) => {
  const mala = v => {
      const h = gh(v);
      return h < 0 ? 0 : Math.acos(Math.min(1, nrm(v).dot(v))) + (BD[act_].suelo == 'pradera' && ribera(h) < 9 ? 0.6 : 0);
    },
    aqui = mala(u),
    a = tang(u, V(0.3, 0.8, 0.5)),
    b = V().crossVectors(u, a),
    lejos = Math.min(110, 15 + agl * 0.45);
  if (aqui < 0.24) return null;
  let m = aqui,
    mejor = null;
  for (let i = 1; i <= 36; i++) {
    const r = lejos * Math.sqrt(i / 36),
      v = u
        .clone()
        .addScaledVector(a, (Math.cos(i * 2.4) * r) / R)
        .addScaledVector(b, (Math.sin(i * 2.4) * r) / R)
        .normalize(),
      q = mala(v) + 0.1 * (r / 110);
    if (q < m) {
      m = q;
      mejor = v;
    }
  }
  return mejor;
};
// Altura que hay que ganar para salvar lo que hay en los primeros 600 m por delante
const cimaDelante = (u, f) => {
  const h = tang(u, f.clone());
  let c = -1e9;
  for (const k of [25, 50, 90, 140, 200, 280, 380, 480, 600])
    c = Math.max(
      c,
      gr0(
        u
          .clone()
          .addScaledVector(h, k / R)
          .normalize(),
      ) +
        6 -
        k * 0.1,
    );
  return c > gr0(u) + 14 ? c + 20 : c;
};
const stepShip = dt => {
  avisar('enNave', dt);
  if (gus) return;
  let u = up(S.p);
  const alt = S.p.length() - R,
    g = gr0(u),
    agl = alt - g,
    vm = (cfg.arc ? 320 + 0.09 * Math.max(0, agl) : 200 + 0.05 * Math.max(0, agl)) * mejora('motor'),
    tb = key.ShiftLeft || key.ShiftRight ? (alt > 1e5 ? 6 : 2.5) : 1,
    f = V(0, 0, -1).applyQuaternion(S.q);
  if (!cru) hyp = 0;
  if (cru || S.auto || libre) S.sale = false;
  if (!S.auto) S.sitio = undefined; // dónde posarse: se busca una vez en cada aterrizaje
  if (cru || S.auto || S.land || key.KeyX) libre = 0;
  const w_ = (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0) - (Math.abs(ax.y) > 0.3 ? ax.y : 0),
    nud = S.auto && agl < 500 ? w_ : 0,
    w = nud ? 0 : w_,
    ro_ = S.auto && agl < 500 ? (key.KeyA ? 1 : 0) - (key.KeyD ? 1 : 0) - ax.x : 0;
  if (w) cru = false;
  if (w) {
    S.thr = Math.min(1, Math.max(0, S.thr + w * dt * (cfg.arc ? 1.4 : 0.6)));
    S.auto = false;
  }
  if (key.KeyX) {
    S.thr = 0;
    cru = false;
    S.auto = false;
  }
  if (S.land) {
    S.ref = null;
    S.st.x = S.st.y = 0;
    look.x = look.y = 0;
    S.warn = false;
    if (w > 0 || key.Space) {
      S.land = false;
      S.sale = cfg.safe;
      S.v.copy(u).multiplyScalar(6);
      vk = '';
      if (obj < 2) obj = 2;
    } else {
      S.thr = 0;
      S.hp = Math.min(1, S.hp + dt * 0.15);
      return;
    }
  }
  if (key.Space || key.KeyC) S.auto = cru = false;
  const tv = V();
  let rate = 1.3;
  if (cru) {
    S.thr = 0;
    const tb_ = site(dest),
      goal = tb_
        .clone()
        .multiplyScalar(1 + (0.8 * BD[dest].R) / tb_.length())
        .add(BP[dest])
        .sub(BP[act_]),
      d = goal.clone().sub(S.p),
      D = d.length();
    d.divideScalar(D);
    // Si el planeta está en medio, se rodea
    const tc = -S.p.dot(d),
      q = S.p.clone().addScaledVector(d, tc);
    if (tc > 0 && tc < D && q.length() < R * 1.25) {
      if (q.length() < R * 0.02) q.copy(tang(u, V(0.3, 0.8, 0.5)));
      d.copy(
        q
          .normalize()
          .multiplyScalar(R * 1.7)
          .sub(S.p),
      ).normalize();
    }
    if (hyp && alt < 8e4) d.copy(u);
    if (D < BD[dest].R * 0.05) {
      cru = false;
      toast('Llegaste a: ' + BD[dest].n + '. {Pulsa} {aterrizar} para bajar', 7);
      if (dest == act_) dest = otroMundo(dest);
    } else {
      if (hyp) hyp = Math.min(1, hyp + dt * 2.5);
      tv.copy(d).multiplyScalar(0.32 * (hyp ? 1 + HX * hyp : 1) * Math.min(alt + 3e4, D));
      rate = hyp ? 45 : 3;
      const m = new T.Matrix4().lookAt(V(), d, V(0, 1, 0).applyQuaternion(S.q));
      S.q.slerp(new T.Quaternion().setFromRotationMatrix(m), 1 - Math.exp(-(hyp ? 9 : 2) * dt));
    }
  } else if (libre) {
    libre = Math.min(1, libre + dt * 1.5);
    S.thr = 0;
    rate = 10;
    vueloLibre(tv, f, u, alt, agl, dt);
  } else if (S.auto) {
    S.thr = 0;
    tv.copy(u).multiplyScalar(-Math.max(cfg.arc ? 2.5 : 0.9, (tb > 1 && agl > 400 ? 0.9 : cfg.arc ? 0.55 : 0.3) * (agl - 2)));
    rate = tb > 1 ? 6 : cfg.arc ? 4.5 : 2.2;
    if (nud || ro_) {
      S.nud = true;
      const h = tang(u, f.clone()),
        q = V().crossVectors(h, u),
        m = Math.min(45, 8 + agl * 0.25);
      tv.addScaledVector(h, nud * m).addScaledVector(q, -ro_ * m);
    }
    const aBaliza = open() && S.p.distanceTo(beacon) < agl * 0.6 + 1700;
    if (!S.nud && !aBaliza && agl < 260) {
      if (S.sitio === undefined) S.sitio = sitioLlano(u, agl);
      if (S.sitio) {
        const q = S.sitio.clone().multiplyScalar(S.p.length()).sub(S.p),
          l = q.length();
        tv.addScaledVector(q.normalize(), Math.min(18, 0.9 * l));
        // Hasta llegar no baja: entre medias puede haber una pared
        if (l > 9 && agl < 45) tv.addScaledVector(u, 0.55 * agl + (45 - agl) * 1.5);
      }
    }
    if (!S.nud && open() && agl > 8) {
      const q = beacon.clone().sub(S.p);
      q.addScaledVector(u, -q.dot(u));
      const l = q.length() - 90;
      if (l > 0 && l < agl * 0.6 + 1500)
        tv.addScaledVector(q.normalize(), Math.min((tb > 1 ? 1.6 : 0.45) * l, (tb > 1 ? 1.5 : 0.4) * agl + 4));
    }
  } else {
    tv.copy(f).multiplyScalar(S.thr * vm * tb);
    if (S.thr > 0.02 && agl < 30 && !key.KeyC) tv.addScaledVector(u, 9);
    // Al despegar con una ladera delante, primero sube hasta salvarla y luego avanza
    if (S.sale && (S.sale = alt < cimaDelante(u, f) && !key.KeyC && !key.KeyX)) {
      tv.multiplyScalar(Math.min(1, 12 / Math.max(1, tv.length())));
      if (!key.Space) tv.addScaledVector(u, 30 + 0.3 * vm);
    }
    if (key.Space)
      tv.addScaledVector(
        u,
        cfg.arc ? 35 + 0.32 * vm * Math.min(4, 1 + alt / 5000) : 12 + 0.25 * vm * Math.min(4, 1 + alt / 5000),
      );
    if (key.KeyC)
      tv.addScaledVector(u, -(cfg.arc ? Math.min(25 + 0.25 * vm, 0.9 * agl + 2) : Math.min(12 + 0.1 * vm, 0.4 * agl + 2)));
    if (alt > 3e10 && tv.dot(u) > 0) tv.addScaledVector(u, -tv.dot(u));
  }
  const kx = (key.ArrowRight ? 1 : 0) - (key.ArrowLeft ? 1 : 0),
    ky = (key.ArrowUp ? 1 : 0) - (key.ArrowDown ? 1 : 0),
    ro = (key.KeyA ? 1 : 0) - (key.KeyD ? 1 : 0) - ax.x;
  const st = S.st,
    A = cfg.arc,
    hs = (A ? 0.0062 : 0.0042) * cfg.sens;
  st.x += look.x * hs;
  st.y += look.y * hs * (cfg.inv ? -1 : 1);
  look.x = look.y = 0;
  const kl = 1 - Math.exp(-(A ? 11 : 5) * dt);
  if (kx) st.x += (-kx - st.x) * kl;
  if (ky) st.y += (ky * (cfg.inv ? -1 : 1) - st.y) * kl;
  const sl = Math.hypot(st.x, st.y);
  if (sl > 1) {
    st.x /= sl;
    st.y /= sl;
  }
  if (S.auto && agl < 500 && (st.x || look.x)) S.q.premultiply(new T.Quaternion().setFromAxisAngle(u, st.x * 1.6 * dt));
  else if (S.auto || cru) st.x = 0;
  if (S.auto || cru) st.y = 0;
  const cv = v => v * (A ? 0.62 + 0.38 * Math.abs(v) : 0.45 + 0.55 * Math.abs(v)),
    ass = alt < 1e5 ? 1 - ss(6e4, 1e5, alt) : 0,
    rt = V(1, 0, 0).applyQuaternion(S.q),
    tp = V(0, 1, 0).applyQuaternion(S.q),
    ver = 1 - ss(0.8, 0.97, Math.abs(f.dot(u))),
    phi = Math.atan2(rt.dot(u), tp.dot(u)),
    as = ass * ver;
  const spd = S.v.length(),
    turn = cv(st.x) * (A ? 1.55 : 0.95),
    bank = Math.sin(phi) * (A ? 0.85 : 0.55) * ss(15, 80, spd) * (Math.cos(phi) > 0 ? 1 : 0);
  S.warn = false;
  let pull = 0;
  if (!S.auto && !cru && WX.g > 0.05) tv.addScaledVector(WX.d, WX.g * 22 * (1 - ss(1500, 5000, agl)));
  // Antichoque: mira el terreno por delante y levanta el vuelo
  if (cfg.safe && !S.auto && !cru && !libre && !key.KeyC && !key.KeyX && alt < 3e5 && (spd > 45 || S.thr > 0.25)) {
    let need = 0;
    // Con mejor motor se mira más lejos y se deja más margen
    const lejos = mejora('motor');
    for (const k_ of [0.7, 1.5, 2.6, 4.2, ...(lejos > 1 ? [6] : [])]) {
      const k = k_ < 1 ? k_ : k_ * lejos;
      const q = S.p.clone().addScaledVector(S.v, k),
        d = gr0(up(q)) + 18 + spd * 0.07 * lejos - (q.length() - R);
      need = Math.max(need, d / k);
    }
    if (need > 0) {
      tv.addScaledVector(u, need * 1.6);
      pull = Math.min(1.1, (need / Math.max(60, spd)) * 2.2) * (f.dot(u) < 0.75 ? 1 : 0);
      S.warn = need > spd * 0.12;
    }
  }
  const ta = [cv(st.y) * (A ? 1.8 : 1.25) + pull * Math.max(0, Math.cos(phi)), turn * (1 - as), ro * (A ? 3.4 : 2.4)];
  const pch = Math.asin(Math.max(-1, Math.min(1, f.dot(u))));
  if (pull > 0) {
    if (S.ref == null) S.ref = Math.max(-0.03, pch);
  } else if (S.ref != null) {
    const e = S.ref - pch;
    if (S.auto || cru || key.KeyC || Math.abs(st.y) > 0.08 || Math.abs(e) < 0.02 || alt > 1e5) S.ref = null;
    else ta[0] += Math.max(-0.7, Math.min(0.7, e * 1.6));
  }
  if (A && ro && !S.auto && !cru)
    ta[2] = ro * 3.4 * (1 - as) + (Math.max(-1.15, Math.min(1.15, ro * 1.15 + st.x * 0.5)) - phi) * 5 * as;
  if (!S.auto && !cru && !ro) ta[2] += (st.x * 0.95 - phi) * (A ? 4.5 : 2.6) * as;
  S.av.x += (ta[0] - S.av.x) * (1 - Math.exp(-(A ? 15 : 7) * dt));
  S.av.y += (ta[1] - S.av.y) * (1 - Math.exp(-(A ? 15 : 7) * dt));
  S.av.z += (ta[2] - S.av.z) * (1 - Math.exp(-(A ? 12 : 6) * dt));
  if (S.auto || cru) S.av.set(0, 0, 0);
  else if (as > 0) S.q.premultiply(new T.Quaternion().setFromAxisAngle(u, (turn + bank) * as * dt));
  S.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(S.av.x * dt, S.av.y * dt, S.av.z * dt)));
  if (!kx) st.x *= Math.exp(-(A ? 4.2 : 2) * dt);
  if (!ky) st.y *= Math.exp(-(A ? 4.8 : 2.6) * dt);
  // Inercia: el empuje va por el morro y el derrape se corrige antes en el aire que en el vacío
  if (S.auto || cru || libre) S.v.lerp(tv, 1 - Math.exp(-rate * dt));
  else {
    const rho = BD[act_].air * Math.exp(-alt / 8500),
      dv = tv.clone().sub(S.v),
      a = dv.dot(f),
      side = dv.addScaledVector(f, -a);
    S.v
      .addScaledVector(
        f,
        a * (1 - Math.exp(-(key.KeyX ? (A ? 5 : 2.6) : A ? (a > 0 ? 2.4 : 2.8) : a > 0 ? 0.95 : 0.6 + 0.7 * rho) * dt)),
      )
      .addScaledVector(
        side,
        1 - Math.exp(-(key.KeyX ? (A ? 5 : 2.6) : (A ? 4 : 0.95) + 1.5 * rho + (pull || key.Space || key.KeyC ? 1 : 0)) * dt),
      );
  }
  S.p.addScaledVector(S.v, dt);
  const nu = up(S.p);
  if (alt < 4e5) S.q.premultiply(new T.Quaternion().setFromUnitVectors(u, nu));
  u = nu;
  {
    let b = act_,
      m = (S.p.length() - R) / R;
    for (let i = 0; i < BD.length; i++)
      if (i != act_ && BD[i].sis == BD[act_].sis) {
        const q = S.p.clone().add(BP[act_]).sub(BP[i]).length() / BD[i].R - 1;
        if (q < m * 0.9) {
          m = q;
          b = i;
        }
      }
    if (b != act_) {
      setBody(b, true);
      return;
    }
  }
  if (S.auto && agl < 6e4) S.q.slerp(level(agl < 20 ? nrm(u) : u, f), 1 - Math.exp(-1.6 * dt));
  else if (S.sale && !S.land) S.q.slerp(level(u, f), 1 - Math.exp(-6 * dt)); // sale de la ladera ya nivelada
  S.q.normalize();
  S.gear += ((agl < 60 && S.v.length() < 60 && !flota(u) ? 1 : 0) - S.gear) * Math.min(1, dt * 3);
  const ng = gr0(u),
    na = S.p.length() - R - ng;
  if (na < 2) {
    const n = nrm(u),
      imp = Math.max(0, -S.v.dot(n)),
      tan = S.v.length();
    if (tan < 22) {
      setLand();
      if (hondo(u) > 0) salpicar();
      toast((flota(u) ? 'La nave flota en el agua' : 'Nave posada') + '. {Pulsa} {entrar} para salir', 4);
      landed();
    } else {
      if (!cfg.dios) S.hp -= (Math.max(0, imp - 8) * 0.0035 + 0.04) / mejora('blindaje');
      S.p.addScaledVector(u, 2.05 - na);
      S.v.addScaledVector(n, imp * 1.4 + 4);
      S.v.multiplyScalar(0.6);
      S.thr *= 0.5;
      shake = 1;
      toast('¡Impacto!', 1.5);
      if (S.hp <= 0) {
        destruirNave();
      }
    }
  }
  if (obj == 2 && alt > 1e5) {
    obj = 3;
    toast('Estás en el espacio. Busca la baliza, o {pulsa} {mapa} para ver el mapa', 7);
  }
  const rho = BD[act_].air * Math.exp(-alt / 8500);
  heatV += (Math.min(1, (Math.pow(rho, 0.35) * Math.max(0, S.v.length() - 900)) / 1500) - heatV) * Math.min(1, dt * 3);
};
// Agua que levanta la nave al amerizar
const salpicar = () => {
  const u = up(S.p),
    a = tang(u, V(0.3, 0.8, 0.5)),
    b = V().crossVectors(u, a),
    color = U.lamp.value > 0.5 ? '#3c4a58' : '#e2f1f8',
    n = calm ? 4 : 12;
  for (let i = 0; i < n; i++) {
    const g = (i / n) * 2 * Math.PI,
      d = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)),
      p = S.p.clone().addScaledVector(u, -1.8).addScaledVector(d, 3.5);
    humo(p, 1.3, 1.1, color, d.clone().multiplyScalar(4).addScaledVector(u, 1.5));
    if (!calm) esquirlas(p, 4, 4, 0.1, color);
  }
};
const landed = () => {
  if (open() && S.p.distanceTo(beacon) < 600) {
    toast('Baliza alcanzada. Sal y pisa el suelo', 6);
  }
  save();
};
