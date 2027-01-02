// GUÍAS DE VUELO: simbología de la pantalla en tercera persona. Mira, vector de velocidad, horizonte con escalera de cabeceo
// (coinciden con el mundo real), cintas de velocidad, altitud y rumbo, y aviso de terreno.
const pj = d => {
  const v = d.applyQuaternion(cq.clone().invert());
  if (v.z > -0.01) return null;
  const k = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360);
  return [innerWidth / 2 + (v.x / -v.z) * k, innerHeight / 2 - (v.y / -v.z) * k];
};
// Las cintas solo caben en pantallas anchas. En el móvil y en la cabina esos datos salen en otro sitio
const conCintas = () =>
  mode == 'nave' &&
  !S.land &&
  !gus &&
  innerWidth >= 900 &&
  innerHeight >= 500 &&
  !esTactil() &&
  !document.body.classList.contains('en-cabina');
const guide = (() => {
  const VERDE = '#c6ffe2',
    TENUE = '#c6ffe2d0',
    NARANJA = '#ff8a5c',
    AMBAR = '#ffc84a';
  // Cada trazo lleva debajo una sombra fina para leerse igual sobre el cielo que sobre la nieve
  const doble = d => `<path class="so" d="${d}"/><path d="${d}"/>`,
    oct = (r, a0, a1) => {
      const p = a => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      return `M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}`;
    },
    G = Math.PI / 180;
  $('hor').innerHTML = doble('M-250 0H-74M74 0H250M-74 0v6M74 0v6');
  {
    const c = $('nose').querySelector('circle'),
      m = $('nose').querySelector('path');
    c.outerHTML = `<g class="aro_">${[0, 90, 180, 270].map(a => doble(oct(30, (a + 14) * G, (a + 76) * G))).join('')}</g>`;
    m.outerHTML = doble('M-16 0H-6M6 0H16M0-16V-6M0 6V16');
    $('dot').setAttribute('r', 3);
  }
  $('vec').innerHTML =
    doble('M7 0A7 7 0 1 1-7 0A7 7 0 1 1 7 0M-22 0H-7M7 0H22M0-7V-15') + '<path id="ener" d="M-34-5L-27 0L-34 5"/>';
  // Un peldaño cada 10 grados; los de bajo el horizonte van a trazos
  const esc = document.createElementNS('http://www.w3.org/2000/svg', 'g'),
    peldanos = [];
  esc.id = 'escalera';
  for (let p = -80; p <= 80; p += 10) {
    if (!p) continue;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'),
      v = p > 0 ? 7 : -7,
      n = Math.abs(p),
      raya = p > 0 ? 'M-132 0H-74M74 0H132' : 'M-132 0h15m7 0h15m7 0h14M132 0h-15m-7 0h-15m-7 0h-14';
    g.innerHTML =
      doble(`${raya}M-132 0v${v}M132 0v${v}`) +
      `<text x="-139" y="4" text-anchor="end">${n}</text><text x="139" y="4">${n}</text>`;
    g.style.display = 'none';
    esc.append(g);
    peldanos.push({ g, p: p * G, ve: false });
  }
  $('hor').after(esc);

  // ---- Cintas ----
  const caja = document.createElement('div');
  caja.id = 'cintas';
  caja.setAttribute('aria-hidden', 'true');
  caja.innerHTML = '<canvas id="cinV"></canvas><canvas id="cinA"></canvas><canvas id="cinR"></canvas>';
  $('fly').before(caja);
  const MED = { cinV: [112, 318], cinA: [128, 318], cinR: [400, 50] },
    lienzos = {};
  const medirCintas = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    for (const k in MED) {
      const c = $(k),
        [w, h] = MED[k];
      c.width = w * d;
      c.height = h * d;
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      const x = c.getContext('2d');
      x.setTransform(d, 0, 0, d, 0, 0);
      x.lineJoin = 'round';
      lienzos[k] = { x, w, h, f: '' };
    }
  };
  medirCintas();
  addEventListener('resize', medirCintas);
  const LETRA = '"Saira Semi Condensed", system-ui, sans-serif',
    fuente = (x, t, g = 600) => (x.font = `${g} ${t}px ${LETRA}`),
    // Texto y líneas con la misma sombra que los trazos
    letra = (x, t, a, b, c = VERDE) => {
      x.strokeStyle = '#04100a9e';
      x.lineWidth = 2.6;
      x.strokeText(t, a, b);
      x.fillStyle = c;
      x.fillText(t, a, b);
    },
    trazo = (x, c = VERDE, g = 1.3) => {
      x.strokeStyle = '#04100a6e';
      x.lineWidth = g + 1.8;
      x.stroke();
      x.strokeStyle = c;
      x.lineWidth = g;
      x.stroke();
    };
  // Paso entre rayas y cada cuántas va un número, según lo rápido o alto que se vaya
  const paso = v => {
      const e = 10 ** Math.floor(Math.log10(Math.max(1, v)) - 1);
      return v / e > 50 ? [e * 2, 5] : v / e > 20 ? [e, 5] : [e / 2, 4];
    },
    // Cinta vertical. s: 1 las rayas salen hacia la izquierda (velocidad), -1 hacia la derecha (altitud)
    vertical = (q, v, [p, cada], s, texto, rayas) => {
      const { x, w } = q,
        alto = 210,
        cy_ = alto / 2 + 8,
        eje = s > 0 ? w - 14 : 14,
        px = 9,
        n = alto / 2 / px;
      x.clearRect(0, 0, w, q.h);
      x.textBaseline = 'middle';
      x.save();
      x.beginPath();
      x.rect(0, 8, w, alto);
      x.clip();
      x.beginPath();
      x.moveTo(eje, 8);
      x.lineTo(eje, 8 + alto);
      const base = Math.floor(v / p);
      if (rayas)
        for (let i = Math.ceil(-n); i <= n + 1; i++) {
          const k = base + i,
            y = cy_ - (k - v / p) * px;
          if (k < 0) continue;
          x.moveTo(eje, y);
          x.lineTo(eje - s * (k % cada ? 5 : 11), y);
        }
      trazo(x, TENUE);
      if (rayas) {
        fuente(x, 12);
        x.textAlign = s > 0 ? 'right' : 'left';
        for (let i = Math.ceil(-n); i <= n + 1; i++) {
          const k = base + i,
            y = cy_ - (k - v / p) * px;
          if (k < 0 || k % cada || Math.abs(y - cy_) < 20) continue;
          x.globalAlpha = Math.min(1, (alto / 2 - Math.abs(y - cy_)) / 24);
          letra(x, texto(k * p), eje - s * 15, y, TENUE);
        }
        x.globalAlpha = 1;
      }
      x.restore();
      return [cy_, eje];
    },
    // Casilla con el valor actual y su punta hacia la cinta
    casilla = (x, a, b, w, h, punta) => {
      x.beginPath();
      const d = Math.sign(punta),
        x0 = d > 0 ? a : a + w,
        x1 = d > 0 ? a + w : a;
      x.moveTo(x0, b - h / 2);
      x.lineTo(x1, b - h / 2);
      x.lineTo(x1, b - 5);
      x.lineTo(x1 + punta, b);
      x.lineTo(x1, b + 5);
      x.lineTo(x1, b + h / 2);
      x.lineTo(x0, b + h / 2);
      x.closePath();
      x.fillStyle = '#04100ac8';
      x.fill();
      x.strokeStyle = VERDE;
      x.lineWidth = 1.3;
      x.stroke();
    },
    fila = (x, n, v, a, b, c) => {
      x.textAlign = 'left';
      fuente(x, 12);
      letra(x, n, a, b, TENUE);
      fuente(x, 15);
      letra(x, v, a + 20, b, c);
    };
  const cintas = (rumbo, marcas) => {
    const sp = S.v.length(),
      alt = S.p.length() - R,
      agl = Math.max(0, alt - gr0(up(S.p)) - 2),
      vs = S.v.dot(up(S.p)),
      // ---- Velocidad ----
      kmh = sp < 2800,
      v = kmh ? sp * 3.6 : sp / 1000,
      M = AERO.mach,
      fV = [v.toFixed(kmh ? 1 : 2), M.toFixed(2), AERO.g.toFixed(1), AERO.aoa.toFixed(0), S.thr].join();
    let q = lienzos.cinV;
    if (q.f != fV) {
      q.f = fV;
      const x = q.x,
        fijo_ = kmh && v < 2600 ? [20, 5] : paso(v),
        [y, eje] = vertical(q, v, fijo_, 1, t => nf(t, t < 10 && !kmh ? 1 : 0), sp < 3e5);
      casilla(x, 12, y, eje - 27, 27, 7);
      fuente(x, 19);
      x.textAlign = 'right';
      x.fillStyle = VERDE;
      x.fillText(kmh ? nf(v) : v < 1e5 ? nf(v, v < 100 ? 1 : 0) : nf(v / 1000), eje - 21, y + 1);
      fuente(x, 11);
      x.textAlign = 'right';
      letra(x, kmh ? 'km/h' : v < 1e5 ? 'km/s' : 'mil km/s', eje - 2, 232, TENUE);
      fila(x, 'M', M > 0 ? nf(M, M < 10 ? 2 : 1) : '—', 36, 254, M > 0.96 && M < 1.06 ? AMBAR : VERDE);
      fila(x, 'G', nf(AERO.g, 1), 36, 276, AERO.g > 7.5 ? NARANJA : AERO.g > 5.5 ? AMBAR : VERDE);
      fila(x, 'α', nf(Math.round(AERO.aoa) || 0) + '°', 36, 298, Math.abs(AERO.aoa) > 15 ? AMBAR : VERDE);
      // Potencia: barra a la izquierda de la cinta
      x.beginPath();
      x.rect(3, 8, 4, 210);
      x.fillStyle = '#04100a90';
      x.fill();
      x.fillStyle = S.thr > 0.98 ? AMBAR : VERDE;
      x.fillRect(4, 217 - 208 * S.thr, 2, 208 * S.thr);
    }
    // ---- Altitud ----
    const m = alt < 2e4,
      a = m ? alt : alt / 1000,
      fA = [a.toFixed(m ? 0 : 2), agl.toFixed(0), vs.toFixed(1)].join();
    q = lienzos.cinA;
    if (q.f != fA) {
      q.f = fA;
      const x = q.x,
        [y, eje] = vertical(q, Math.max(0, a), m ? [50, 5] : paso(a), -1, t => nf(t, t < 10 && !m ? 1 : 0), alt < 1e9);
      casilla(x, eje + 11, y, 76, 27, -7);
      fuente(x, 19);
      x.textAlign = 'right';
      x.fillStyle = VERDE;
      x.fillText(a < 1e6 ? nf(Math.max(0, a), !m && a < 1000 ? 1 : 0) : nf(a / 1e6, 2), eje + 81, y + 1);
      fuente(x, 11);
      x.textAlign = 'left';
      letra(x, m ? 'm' : a < 1e6 ? 'km' : 'millones de km', eje + 2, 232, TENUE);
      fila(
        x,
        '↕',
        (vs > 0.5 ? '+' : '') + (Math.abs(vs) < 1000 ? nf(Math.round(vs) || 0) + ' m/s' : nf(vs / 1000, 1) + ' km/s'),
        eje,
        254,
        VERDE,
      );
      // Radar: distancia real hasta el suelo
      fila(x, 'R', km(agl), eje, 276, agl < 60 && vs < -4 ? NARANJA : VERDE);
      // Variómetro
      const t = Math.sign(vs) * Math.min(1, Math.sqrt(Math.abs(vs) / 200)) * 100;
      x.beginPath();
      x.moveTo(3, y);
      x.lineTo(3, y - t);
      trazo(x, Math.abs(vs) < 200 ? VERDE : AMBAR, 2.4);
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(7, y);
      trazo(x, TENUE);
    }
    // ---- Rumbo ----
    const fR = rumbo.toFixed(1) + marcas.map(t => t[0].toFixed(0) + t[1]).join();
    q = lienzos.cinR;
    if (q.f == fR) return;
    q.f = fR;
    const { x, w, h } = q,
      px = 5.2,
      n = w / 2 / px;
    x.clearRect(0, 0, w, h);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const alfa = d => Math.min(1, (n - Math.abs(d)) / 10);
    for (let g = Math.ceil((rumbo - n) / 5) * 5; g <= rumbo + n; g += 5) {
      const d = g - rumbo,
        y = w / 2 + d * px,
        k = ((g % 360) + 360) % 360;
      x.globalAlpha = Math.max(0, alfa(d));
      x.beginPath();
      x.moveTo(y, 30);
      x.lineTo(y, k % 10 ? 26 : 22);
      trazo(x, TENUE);
      if (k % 30) continue;
      const c = { 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[k];
      fuente(x, c ? 14 : 12);
      if (Math.abs(d) > 7) letra(x, c || String(k).padStart(3, '0'), y, 11, c ? VERDE : TENUE);
    }
    x.globalAlpha = 1;
    casilla(x, w / 2 - 21, 11, 42, 20, 0);
    fuente(x, 15);
    x.fillStyle = VERDE;
    x.fillText(String(Math.round(rumbo) % 360).padStart(3, '0'), w / 2, 12);
    x.beginPath();
    x.moveTo(w / 2, 31);
    x.lineTo(w / 2 - 4, 37);
    x.lineTo(w / 2 + 4, 37);
    x.closePath();
    x.fillStyle = VERDE;
    x.fill();
    // Baliza y blancos: rombos sobre la cinta, o en el borde si quedan fuera
    for (const [g, c] of marcas) {
      const d = ((g - rumbo + 540) % 360) - 180,
        y = w / 2 + Math.max(-n + 3, Math.min(n - 3, d)) * px;
      x.beginPath();
      x.moveTo(y, 33);
      x.lineTo(y + 5, 38);
      x.lineTo(y, 43);
      x.lineTo(y - 5, 38);
      x.closePath();
      x.strokeStyle = '#04100a80';
      x.lineWidth = 3;
      x.stroke();
      x.fillStyle = c;
      x.fill();
    }
  };

  const o = V(),
    f = V(),
    d = V(),
    qi = new T.Quaternion(),
    sitioPx = [0, 0];
  // Como pj, pero con la cámara ya invertida y sin crear nada
  const punto = (v, k) => {
    v.applyQuaternion(qi);
    if (v.z > -0.01) return null;
    sitioPx[0] = innerWidth / 2 + (v.x / -v.z) * k;
    sitioPx[1] = innerHeight / 2 - (v.y / -v.z) * k;
    return sitioPx;
  };
  const poner = (e, p, giro) => {
    e.style.display = p ? '' : 'none';
    if (p)
      e.setAttribute(
        'transform',
        `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` + (giro === undefined ? '' : ` rotate(${giro.toFixed(2)})`),
      );
  };
  return () => {
    const on = mode == 'nave' && !S.land && !gus;
    $('fly').style.display = on ? '' : 'none';
    caja.hidden = !conCintas();
    $('warn').hidden = !(on && S.warn);
    if (!on) return;
    const k = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360),
      sp = S.v.length();
    qi.copy(cq).invert();
    o.subVectors(S.p, C);
    f.set(0, 0, -1).applyQuaternion(S.q);
    poner($('nose'), punto(d.copy(o).addScaledVector(f, 900), k));
    poner($('vec'), sp > 8 ? punto(d.copy(o).addScaledVector(S.v, 900 / sp), k) : null);
    // La flecha junto al vector sube si la nave gana velocidad y baja si la pierde
    $('ener').setAttribute('transform', `translate(0,${Math.max(-46, Math.min(46, -AERO.acel * 0.35)).toFixed(1)})`);
    const px = (-S.st.x * 44).toFixed(1),
      py = (-S.st.y * 44 * (cfg.inv ? -1 : 1)).toFixed(1);
    $('stk').setAttribute('x2', px);
    $('stk').setAttribute('y2', py);
    $('dot').setAttribute('cx', px);
    $('dot').setAttribute('cy', py);
    $('dot').style.display = $('stk').style.display = Math.hypot(px, py) < 1.5 ? 'none' : '';
    // ---- Horizonte y escalera ----
    const u = up(C),
      alto = S.p.length() - R > 1e5,
      h = tang(u, f.clone()),
      r = d.set(1, 0, 0).applyQuaternion(cq).dot(u),
      t = d.set(0, 1, 0).applyQuaternion(cq).dot(u),
      giro = (Math.atan2(r, t) * 180) / Math.PI,
      cab = Math.asin(Math.max(-1, Math.min(1, f.dot(u))));
    poner($('hor'), alto ? null : punto(d.copy(h), k), giro);
    for (const q of peldanos) {
      const ve = !alto && Math.abs(q.p - cab) < 0.42;
      if (!ve && !q.ve) continue;
      q.ve = ve;
      const p = ve ? punto(d.copy(h).multiplyScalar(Math.cos(q.p)).addScaledVector(u, Math.sin(q.p)), k) : null;
      poner(q.g, p, giro);
      // Se apaga antes de llegar a la cinta de rumbo y a los datos de abajo
      if (p)
        q.g.style.opacity = (
          0.75 *
          ss(0.42, 0.24, Math.abs(q.p - cab)) *
          ss(0.44, 0.34, Math.abs(p[1] / innerHeight - 0.5) + 0.13 * Math.abs(Math.sin(giro / 57.3)))
        ).toFixed(2);
    }
    if (caja.hidden) return;
    // Rumbo respecto al norte del mapa local
    const { n, e } = mmBase(u),
      hacia = v => ((Math.atan2(v.dot(e), v.dot(n)) * 180) / Math.PI + 360) % 360,
      marcas = [];
    if (open()) marcas.push([hacia(o.subVectors(beacon, S.p)), '#ff6a3d']);
    if (fijo) marcas.push([hacia(o.subVectors(fijo.p, S.p)), '#ff4a3a']);
    cintas(hacia(h), marcas);
  };
})();
modulo({
  dibujar() {
    if (ready) guide();
  },
});
