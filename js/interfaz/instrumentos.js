// INSTRUMENTOS: pantallas de la cabina con datos reales de la nave, testigos de aviso y visor de cristal alineado con el mundo.
// Como mucho se repinta un lienzo por fotograma: el visor unas 20 veces por segundo y cada pantalla unas 10. Fuera de la cabina no se hace nada.
const instrumentos = (() => {
  const VERDE = '#46f08a',
    CIAN = '#4fd6ff',
    CLARO = '#eaf1ef',
    AMBAR = '#ffb62e',
    ROJO = '#ff4a38',
    ROSA = '#ff6ad5',
    APAG = '#86959b',
    FONDO = '#03070a',
    G = 180 / Math.PI,
    LETRA = cabina.LETRA;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)),
    lienzoP = (w, h, k) => {
      const c = document.createElement('canvas');
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
      const x = c.getContext('2d'),
        t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy());
      return { x, w, h, k, t };
    };
  // ---- Dibujo ----
  const txt = (x, s, a, b, t = 24, c = CLARO, al = 'left', max) => {
      x.font = `600 ${t}px ${LETRA}`;
      x.textAlign = al;
      x.textBaseline = 'middle';
      x.fillStyle = c;
      x.fillText(s, a, b, max);
    },
    raya = (x, c, g, ...p) => {
      x.strokeStyle = c;
      x.lineWidth = g;
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]);
      x.stroke();
    },
    marcoR = (x, a, b, w, h, c, relleno, g = 2) => {
      if (relleno) {
        x.fillStyle = relleno;
        x.fillRect(a, b, w, h);
      }
      x.strokeStyle = c;
      x.lineWidth = g;
      x.strokeRect(a, b, w, h);
    },
    recorte = (x, a, b, w, h, f) => {
      x.save();
      x.beginPath();
      x.rect(a, b, w, h);
      x.clip();
      f();
      x.restore();
    },
    // m: margen, para que el marco del monitor no tape los bordes al moverse la cabeza
    pagina = (p, titulo, f, m = 0.045) => {
      const { x, w, h, k } = p;
      x.setTransform(k, 0, 0, k, 0, 0);
      x.globalAlpha = 1;
      x.fillStyle = FONDO;
      x.fillRect(0, 0, w, h);
      x.transform(1 - 2 * m, 0, 0, 1 - 2 * m, w * m, h * m);
      f(x, w, h);
      if (titulo) {
        txt(x, titulo, w / 2, 17, 21, CIAN, 'center');
        raya(x, '#1f4a5a', 2, 8, 32, w - 8, 32);
      }
      p.t.needsUpdate = true;
    };
  const dist = m => (m < 1000 ? [nf(m), 'm'] : m < 1e9 ? [nf(m / 1000, m < 1e5 ? 1 : 0), 'km'] : [nf(m / 1e9, 1), 'Mkm']),
    veloz = v => (v < 2800 ? [nf(v * 3.6), 'km/h'] : [nf(v / 1000, v < 1e5 ? 1 : 0), 'km/s']);
  // ---- Medidas de la nave ----
  const D = {
    g: 1,
    n1: [0, 0],
    egt: [300, 300],
    piel: 15,
    rumbo: 0,
    cab: 0,
    rol: 0,
    alt: 0,
    agl: 0,
    v: 0,
    vs: 0,
    rho: 0,
    u: V(0, 1, 0),
  };
  const medir = dt => {
    const u = up(S.p),
      f = V(0, 0, -1).applyQuaternion(S.q),
      r = V(1, 0, 0).applyQuaternion(S.q),
      t = V(0, 1, 0).applyQuaternion(S.q),
      { n, e } = mmBase(u);
    D.u.copy(u);
    D.alt = S.p.length() - R;
    D.agl = Math.max(0, D.alt - gr0(u) - 2);
    D.v = S.v.length();
    D.vs = S.v.dot(u);
    D.cab = Math.asin(lim(f.dot(u), -1, 1));
    D.rol = Math.atan2(r.dot(u), t.dot(u));
    D.rumbo = (Math.atan2(f.dot(e), f.dot(n)) * G + 360) % 360;
    D.rho = BD[act_].air * Math.exp(-Math.max(0, D.alt) / 8500);
    D.g = cabeza.g;
    const turbo = !S.land && (hyp || libre || cru || ((key.ShiftLeft || key.ShiftRight) && S.thr > 0.05)),
      meta = S.land ? 0.18 : turbo ? 1.06 : 0.24 + 0.74 * S.thr,
      k = 1 - Math.exp(-2.4 * dt);
    D.turbo = turbo;
    [0, 1].forEach(i => {
      D.n1[i] += (meta + (i ? 0.004 : -0.003) + (calm ? 0 : Math.sin(performance.now() / (310 + 90 * i)) * 0.003) - D.n1[i]) * k;
      D.egt[i] += (260 + 610 * D.n1[i] ** 1.5 + (turbo ? 130 : 0) + i * 7 - D.egt[i]) * k * 0.5;
    });
    D.piel += ((D.rho > 0.001 ? 15 - Math.min(70, D.alt / 155) : -120) + 1650 * heatV - D.piel) * k;
  };
  const colorCasco = () => (S.hp < 0.35 ? ROJO : S.hp < 0.65 ? AMBAR : VERDE);
  const terreno = () => S.warn && !S.land;
  const peligroMisil = () => cohetes.some(c => !c.perdido && c.p.distanceTo(S.p) < 1100);
  // ---- Pantalla principal de vuelo ----
  const cinta = (x, a, b, w, h, val, paso, px, izq, color, num) => {
    recorte(x, a, b, w, h, () => {
      x.fillStyle = '#0b151a';
      x.fillRect(a, b, w, h);
      const m = b + h / 2;
      for (let i = Math.floor((val - (h / 2 / px) * paso) / paso); i <= Math.ceil((val + (h / 2 / px) * paso) / paso); i++) {
        const y = m - ((i * paso - val) / paso) * px,
          lar = i % 5 ? 8 : 15;
        raya(x, '#b9c6c8', 2, izq ? a + w : a, y, izq ? a + w - lar : a + lar, y);
        if (i % 5 == 0 && (i >= 0 || !izq))
          txt(x, nf(i * paso), izq ? a + w - 19 : a + 19, y, 19, '#c9d6d6', izq ? 'right' : 'left', w - 22);
      }
    });
    marcoR(x, a - 2, b + h / 2 - 19, w + 4, 38, color, '#000', 2.5);
    txt(x, num, izq ? a + w - 7 : a + 7, b + h / 2 + 1, 28, CLARO, izq ? 'right' : 'left', w - 10);
  };
  const vuelo = p =>
    pagina(p, '', (x, w) => {
      const a = 100,
        b = 38,
        aw = 300,
        ah = 296,
        cx = a + aw / 2,
        cy = b + ah / 2,
        px = 6.2;
      recorte(x, a, b, aw, ah, () => {
        x.save();
        x.translate(cx, cy);
        x.rotate(D.rol);
        const y0 = D.cab * G * px;
        x.translate(0, y0);
        const cielo_ = x.createLinearGradient(0, -240, 0, 0);
        cielo_.addColorStop(0, D.rho > 0.02 ? '#0b3f9e' : '#070b1c');
        cielo_.addColorStop(1, D.rho > 0.02 ? '#3f93e6' : '#1a2b55');
        x.fillStyle = cielo_;
        x.fillRect(-700, -1400, 1400, 1400);
        const suelo_ = x.createLinearGradient(0, 0, 0, 240);
        suelo_.addColorStop(0, '#8d5f28');
        suelo_.addColorStop(1, '#46300f');
        x.fillStyle = suelo_;
        x.fillRect(-700, 0, 1400, 1400);
        raya(x, '#fff', 3, -700, 0, 700, 0);
        const c = Math.round(D.cab * G);
        for (let i = Math.ceil((c - 24) / 5); i <= (c + 24) / 5; i++) {
          if (!i || Math.abs(i) > 18) continue;
          const y = -i * 5 * px,
            l = i % 2 ? 22 : 48;
          raya(x, '#fff', 2, -l, y, l, y);
          if (i % 2 == 0) {
            txt(x, '' + Math.abs(i * 5), -l - 6, y, 18, '#fff', 'right');
            txt(x, '' + Math.abs(i * 5), l + 6, y, 18, '#fff');
          }
        }
        x.restore();
        // Arco de inclinación
        x.save();
        x.translate(cx, cy);
        for (const q of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
          x.save();
          x.rotate(q / G + D.rol);
          raya(x, '#fff', 2, 0, -126, 0, q % 30 ? -134 : -141);
          x.restore();
        }
        x.fillStyle = AMBAR;
        x.beginPath();
        x.moveTo(0, -125);
        x.lineTo(-9, -110);
        x.lineTo(9, -110);
        x.fill();
        // Símbolo de la nave
        for (const s of [1, -1]) {
          raya(x, '#000', 8, s * 92, 0, s * 38, 0, s * 38, 13);
          raya(x, AMBAR, 5, s * 91, 0, s * 38, 0, s * 38, 12);
        }
        x.fillStyle = AMBAR;
        x.fillRect(-4, -4, 8, 8);
        x.restore();
        if (terreno()) {
          marcoR(x, cx - 84, cy + 52, 168, 38, ROJO, '#3a0500');
          txt(x, 'SUBE EL MORRO', cx, cy + 72, 24, ROJO, 'center', 160);
        }
      });
      const lento = D.v < 2800,
        v = lento ? D.v * 3.6 : D.v / 1000,
        pv = lento ? (v < 1500 ? 20 : 100) : v < 50 ? 1 : 10 ** Math.ceil(Math.log10(v / 20)),
        lejos = D.alt > 20000,
        h = lejos ? D.alt / 1000 : D.alt,
        ph = lejos ? (h < 1000 ? 5 : 10 ** Math.ceil(Math.log10(h / 60))) : 50;
      cinta(x, 6, b, 88, ah, v, pv, 17, true, CIAN, nf(v, lento || v > 99 ? 0 : 1));
      cinta(x, w - 94, b, 88, ah, h, ph, 17, false, CIAN, nf(h, lejos && h < 100 ? 1 : 0));
      txt(x, lento ? 'km/h' : 'km/s', 50, 21, 20, CIAN, 'center');
      txt(x, lejos ? 'km' : 'm', w - 50, 21, 20, CIAN, 'center');
      // Modo de vuelo
      const modo = gus
        ? 'AGUJERO DE GUSANO'
        : libre
          ? 'HIPERTURBO LIBRE'
          : hyp
            ? 'HIPERTURBO'
            : cru
              ? 'CRUCERO'
              : S.land
                ? 'EN TIERRA'
                : S.auto
                  ? 'ATERRIZAJE'
                  : 'MANUAL';
      txt(x, modo, cx, 20, 23, modo == 'MANUAL' || S.land ? CLARO : VERDE, 'center', 220);
      // Variómetro, en el borde derecho del horizonte
      const vy = lim(Math.sign(D.vs) * Math.log10(1 + Math.abs(D.vs)) * 46, -130, 130);
      x.fillStyle = '#0009';
      x.fillRect(a + aw - 13, b, 13, ah);
      x.fillStyle = vy > 0 ? VERDE : AMBAR;
      x.fillRect(a + aw - 11, cy, 9, -vy);
      // Rumbo
      recorte(x, a, 340, aw, 54, () => {
        x.fillStyle = '#0b151a';
        x.fillRect(a, 340, aw, 54);
        for (let i = Math.floor((D.rumbo - 32) / 5); i <= (D.rumbo + 32) / 5; i++) {
          const q = cx + (i * 5 - D.rumbo) * 5.2,
            n = (((i * 5) % 360) + 360) % 360;
          raya(x, '#b9c6c8', 2, q, 340, q, i % 2 ? 347 : 353);
          if (n % 30 == 0)
            txt(
              x,
              { 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[n] || '' + n,
              q,
              367,
              n % 90 ? 21 : 26,
              n % 90 ? '#c9d6d6' : AMBAR,
              'center',
            );
        }
      });
      marcoR(x, cx - 31, 360, 62, 34, CIAN, '#000', 2);
      txt(x, String(Math.round(D.rumbo) % 360).padStart(3, '0') + '°', cx + 3, 378, 27, CLARO, 'center');
      const [q, uq] = dist(D.agl);
      txt(x, 'SUELO', 6, 352, 18, APAG);
      txt(x, q + ' ' + uq, 6, 378, 25, D.agl < 150 && !S.land ? AMBAR : VERDE, 'left', 90);
      txt(x, 'VERT.', w - 6, 352, 18, APAG, 'right');
      const vz = Math.abs(D.vs) < 1000 ? nf(D.vs) + ' m/s' : nf(D.vs / 1000, 1) + ' km/s';
      txt(x, (D.vs > 0.5 ? '+' : '') + vz, w - 6, 378, 24, CLARO, 'right', 92);
    });
  // ---- Motor ----
  const reloj = (x, cx, cy, r, f, lim1, lim2, t, num, uni) => {
    const a0 = 2.36,
      a1 = 6.9,
      a = a0 + (a1 - a0) * lim(f, 0, 1),
      arco_ = (d, h, c, g) => {
        x.strokeStyle = c;
        x.lineWidth = g;
        x.beginPath();
        x.arc(cx, cy, r, a0 + (a1 - a0) * d, a0 + (a1 - a0) * h);
        x.stroke();
      },
      c = f > lim2 ? ROJO : f > lim1 ? AMBAR : VERDE;
    arco_(0, 1, '#22333a', 10);
    arco_(lim1, lim2, '#6b4d14', 10);
    arco_(lim2, 1, '#6e1c14', 10);
    x.strokeStyle = c;
    x.lineWidth = 10;
    x.beginPath();
    x.arc(cx, cy, r, a0, Math.max(a0 + 0.01, a));
    x.stroke();
    for (let i = 0; i <= 10; i++) {
      const q = a0 + ((a1 - a0) * i) / 10;
      raya(
        x,
        '#9fb0b4',
        2,
        cx + Math.cos(q) * (r - 8),
        cy + Math.sin(q) * (r - 8),
        cx + Math.cos(q) * (r - 15),
        cy + Math.sin(q) * (r - 15),
      );
    }
    raya(x, CLARO, 4, cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
    txt(x, num, cx + 20, cy + r * 0.62, 31, c, 'center');
    txt(x, uni, cx + 22, cy + r * 0.62 + 23, 17, APAG, 'center');
    if (t) txt(x, t, cx, cy - r - 16, 18, APAG, 'center');
  };
  const barra = (x, a, b, w, h, f, c) => {
    x.fillStyle = '#16242a';
    x.fillRect(a, b, w, h);
    x.fillStyle = c;
    x.fillRect(a, b, w * lim(f, 0, 1), h);
    for (let i = 1; i < 10; i++) {
      x.fillStyle = FONDO;
      x.fillRect(a + (w * i) / 10 - 1, b, 2, h);
    }
  };
  const motor = p =>
    pagina(p, 'MOTOR', (x, w) => {
      ['IZQ.', 'DER.'].forEach((t, i) => {
        const cx = 76 + i * 138;
        reloj(x, cx, 116, 50, D.n1[i] / 1.1, 0.9, 0.98, '', nf(D.n1[i] * 100), '% ' + t);
        reloj(x, cx, 262, 50, D.egt[i] / 1100, 0.82, 0.93, '', nf(D.egt[i]), '°C');
      });
      txt(x, 'EMPUJE', 145, 51, 18, CIAN, 'center');
      txt(x, 'ESCAPE', 145, 197, 18, CIAN, 'center');
      raya(x, '#1f4a5a', 2, 290, 40, 290, 340);
      const fila = (y, t, v, u, c = CLARO) => {
        txt(x, t, 304, y, 19, APAG);
        txt(x, v, w - 48, y, 27, c, 'right', 110);
        txt(x, u, w - 42, y + 1, 17, APAG);
      };
      fila(60, 'CARGA', nf(D.g, 1), 'g', D.g > 7 ? ROJO : D.g > 5 ? AMBAR : CLARO);
      fila(98, 'AIRE', nf(D.rho * 1.225, D.rho < 0.08 ? 3 : 2), 'kg/m³');
      fila(136, 'PRESIÓN', nf(D.rho * 101.3, D.rho < 0.1 ? 1 : 0), 'kPa');
      fila(174, 'PIEL', nf(D.piel), '°C', heatV > 0.5 ? ROJO : heatV > 0.2 ? AMBAR : CLARO);
      fila(212, 'GRAVEDAD', nf(BD[act_].g, 1), 'm/s²');
      txt(x, 'TREN', 304, 254, 19, APAG);
      const tr = S.gear > 0.95 ? ['ABAJO', VERDE] : S.gear < 0.05 ? ['ARRIBA', CLARO] : ['EN CURSO', AMBAR];
      txt(x, tr[0], w - 12, 254, 23, tr[1], 'right');
      const fu = enFuria() ? furia.t / LOCO.furia.dura : furia.v;
      txt(x, enFuria() ? 'FURIA' : 'SOBRECARGA', 304, 290, 19, APAG);
      barra(x, 304, 304, w - 316, 13, fu, enFuria() ? AMBAR : CIAN);
      raya(x, '#1f4a5a', 2, 8, 342, w - 8, 342);
      const c = colorCasco();
      txt(x, 'CASCO', 14, 371, 22, APAG);
      barra(x, 84, 358, 300, 26, S.hp, c);
      txt(x, nf(S.hp * 100) + ' %', w - 12, 371, 31, c, 'right');
    });
  // ---- Armamento ----
  const armas = p =>
    pagina(p, 'ARMAMENTO', (x, w) => {
      barra(x, 14, 390, w - 28, 8, enFuria() ? furia.t / LOCO.furia.dura : furia.v, enFuria() ? AMBAR : CIAN);
      const sel = elegida();
      ARMAS.forEach(([k, n], i) => {
        const y = 58 + i * 36,
          on = k == sel;
        if (on) marcoR(x, 10, y - 16, 262, 33, VERDE, '#0b2c1a', 2);
        txt(x, '' + (i + 1), 20, y + 1, 21, on ? VERDE : APAG);
        txt(x, n.toUpperCase(), 44, y + 1, 24, on ? VERDE : CLARO, 'left', 222);
      });
      const [, nn] = ARSENAL[0],
        bl = armada && (calm || performance.now() % 600 < 380);
      marcoR(x, 10, 276, 262, 56, armada ? AMBAR : '#4d4220', armada ? (bl ? '#4a2c00' : '#241600') : '#0d0c06', 2);
      txt(x, 'INVENTARIO NUCLEAR', 20, 290, 16, AMBAR);
      txt(x, nn.toUpperCase(), 20, 314, 23, armada ? AMBAR : APAG, 'left', 160);
      txt(x, armada ? 'ARMADA' : 'SEGURO', 264, 314, 21, armada ? ROJO : VERDE, 'right');
      // Silueta de la nave con sus puntos de armas
      const cx = 388,
        cy = 122;
      x.fillStyle = '#12242c';
      x.strokeStyle = '#6f8f99';
      x.lineWidth = 2;
      x.beginPath();
      for (const [a, b] of [
        [0, -78],
        [12, -40],
        [15, -5],
        [92, 38],
        [92, 58],
        [18, 52],
        [14, 66],
      ])
        x.lineTo(cx + a, cy + b);
      for (const [a, b] of [
        [14, 66],
        [18, 52],
        [92, 58],
        [92, 38],
        [15, -5],
        [12, -40],
      ])
        x.lineTo(cx - a, cy + b);
      x.closePath();
      x.fill();
      x.stroke();
      const punto = (a, b, on, c) => {
        x.fillStyle = on ? c : '#2b4049';
        x.beginPath();
        x.arc(cx + a, cy + b, 7, 0, 7);
        x.fill();
      };
      for (const s of [1, -1]) {
        punto(s * 92, 32, sel == 'laser', ROSA);
        punto(s * 58, 40, sel == 'enjambre', VERDE);
        punto(s * 34, 30, sel == 'misil' || sel == 'enjambre', VERDE);
      }
      punto(0, 20, armada || sel == 'gravedad', armada ? AMBAR : CIAN);
      punto(0, -30, sel == 'orbital' || sel == 'meteoros', CIAN);
      const listo = espF <= 0.02 && puedeDisparar();
      txt(x, listo ? 'LISTA' : puedeDisparar() ? 'CARGANDO' : 'SEGURO', cx, 212, 25, listo ? VERDE : AMBAR, 'center');
      raya(x, '#1f4a5a', 2, 286, 232, w - 8, 232);
      txt(x, 'BLANCO', 292, 250, 18, CIAN);
      if (fijo) {
        const d = fijo.p.distanceTo(S.p),
          f = fijo.hp / (fijo.max_ || fijo.hp || 1);
        txt(x, String(fijo.n || (fijo.nave ? 'CAZA' : 'OBJETIVO')).toUpperCase(), w - 12, 250, 21, ROJO, 'right', 130);
        txt(x, dist(d).join(' '), 292, 282, 27, CLARO);
        txt(x, nf(f * 100) + ' %', w - 12, 282, 25, CLARO, 'right');
        barra(x, 292, 303, w - 304, 15, f, ROJO);
      } else txt(x, 'SIN FIJAR', 292, 284, 24, APAG);
      raya(x, '#1f4a5a', 2, 8, 342, w - 8, 342);
      txt(x, 'CASCO', 14, 371, 20, APAG);
      txt(x, nf(S.hp * 100) + ' %', 80, 371, 29, colorCasco());
      txt(x, 'CERCA', 190, 371, 20, APAG);
      txt(x, nf(drones.length), 258, 371, 29, drones.length ? ROJO : CLARO);
      txt(
        x,
        peligroMisil() ? '¡MISIL!' : enFuria() ? 'FURIA' : 'RADAR LIMPIO',
        w - 12,
        371,
        24,
        peligroMisil() ? ROJO : enFuria() ? AMBAR : VERDE,
        'right',
      );
    });
  // ---- Mapa: relieve calculado fila a fila, con aviso de alturas ----
  const NR = 96,
    relieveC = document.createElement('canvas');
  relieveC.width = relieveC.height = NR;
  const relX = relieveC.getContext('2d'),
    relD = relX.createImageData(NR, NR);
  let relV = null,
    relN = null,
    relH = -1;
  const filasRelieve = n => {
    const m = relN;
    for (; n-- && m.fila < NR; m.fila++) {
      for (let i = 0; i < NR; i++) {
        const u = m.u
          .clone()
          .addScaledVector(m.e, ((((i + 0.5) / NR) * 2 - 1) * m.r) / R)
          .addScaledVector(m.n, ((1 - ((m.fila + 0.5) / NR) * 2) * m.r) / R)
          .normalize();
        m.h[m.fila * NR + i] = hei(u.x, u.y, u.z, m.r / NR);
      }
    }
    if (m.fila < NR) return;
    relV = m;
    relN = null;
    relH = -1;
  };
  // Verde oscuro si queda muy por debajo, ámbar cerca de la altura de la nave y rojo por encima
  const colorear = () => {
    const { h, r } = relV,
      d = relD.data,
      p = (2 * r) / NR;
    // El sombreado se adapta: en llanuras realza las lomas y en montañas no se quema
    let q2 = 0;
    for (let i = NR + 1; i < NR * NR; i += 7) q2 += (h[i] - h[i - 1]) ** 2 + (h[i] - h[i - NR]) ** 2;
    const gan = lim((0.24 * p) / Math.sqrt((q2 * 7) / (NR * NR) + 1e-3), 0.5, 14);
    for (let y = 0; y < NR; y++)
      for (let x = 0; x < NR; x++) {
        const i = y * NR + x,
          a = h[i],
          q = D.alt - Math.max(0, a),
          luz = lim(
            0.85 + (((a - h[y * NR + Math.max(0, x - 1)]) / p) * 1.4 + ((a - h[Math.max(0, y - 1) * NR + x]) / p) * 1) * gan,
            0.3,
            1.7,
          );
        let c = a <= 0 ? [14, 52, 96] : [38 + Math.min(70, a * 0.03), 92 + Math.min(20, a * 0.01), 44 + Math.min(40, a * 0.02)];
        if (a > 0 && !S.land) c = q < 0 ? [205, 40, 24] : q < 150 ? [214, 138, 20] : c;
        const l = a <= 0 ? 1 : luz;
        d[i * 4] = c[0] * l;
        d[i * 4 + 1] = c[1] * l;
        d[i * 4 + 2] = c[2] * l;
        d[i * 4 + 3] = 255;
      }
    relX.putImageData(relD, 0, 0);
    relH = D.alt;
  };
  const alcances = [1000, 2000, 3000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1e6, 2e6, 5e6];
  // Con enemigos cerca se acerca a ellos. Solo cambia de escalón cuando sobra mucho, para no ir saltando
  let alcance = 5000;
  const radioMapa = () => {
    let m = 3500;
    if (drones.length && D.agl < 9000) m = lim(Math.max(...drones.map(d => d.p.distanceTo(S.p))) * 1.25, 900, 5000);
    m = Math.max(m, D.agl * 1.7) * ZOOMS[mmZ];
    if (alcance < m || alcance > m * 2.4) alcance = alcances.find(a => a >= m) || 5e6;
    return alcance;
  };
  const mapaP = p =>
    pagina(p, '', (x, w) => {
      const espacio = D.alt > R * 1.2,
        cx = 176,
        cy = 210,
        rp = 168,
        radio = radioMapa(),
        k = rp / radio,
        { n, e } = mmBase(D.u),
        giro = D.rumbo / G;
      const coche = (a, b, c, t, forma, ang = 0) => {
        x.save();
        x.translate(a, b);
        x.rotate(ang);
        x.fillStyle = c;
        x.strokeStyle = '#000';
        x.lineWidth = 2;
        x.beginPath();
        if (forma == 'flecha') {
          x.moveTo(0, -t * 1.3);
          x.lineTo(t, t);
          x.lineTo(0, t * 0.5);
          x.lineTo(-t, t);
        } else if (forma == 'rombo') {
          x.moveTo(0, -t);
          x.lineTo(t, 0);
          x.lineTo(0, t);
          x.lineTo(-t, 0);
        } else x.arc(0, 0, t, 0, 7);
        x.closePath();
        x.stroke();
        x.fill();
        x.restore();
      };
      recorte(x, 0, 36, 352, 364, () => {
        if (!espacio) {
          x.save();
          x.translate(cx, cy);
          x.rotate(-giro);
          if (relV?.b == act_) {
            if (Math.abs(relH - D.alt) > 12) colorear();
            const d = relV.p.clone().sub(S.p),
              s = relV.r * k;
            x.imageSmoothingEnabled = true;
            x.drawImage(relieveC, d.dot(e) * k - s, -d.dot(n) * k - s, s * 2, s * 2);
          }
          const pon = (q, c, t, forma, borde, v) => {
            const d = q.clone().sub(S.p);
            let a = d.dot(e) * k,
              b = -d.dot(n) * k;
            const l = Math.hypot(a, b);
            if (l > rp - 8) {
              if (!borde) return;
              a *= (rp - 8) / l;
              b *= (rp - 8) / l;
            }
            coche(a, b, c, t, forma, v ? Math.atan2(v.dot(e), v.dot(n)) : giro);
          };
          if (puesto.lista.length && puesto.mundo == act_) pon(puesto.c, ROJO, 8, 'rombo');
          if (open()) pon(beacon, ROSA, 8, 'rombo', true);
          for (const a of aliados) pon(a.p, CIAN, 7, 'flecha', true, a.h);
          for (const d of drones)
            pon(d.p, ROJO, d.pesado ? 11 : 8, d.nave ? 'flecha' : 'punto', true, d.h?.isVector3 ? d.h : null);
          if (nodriza) pon(nodriza.p, ROJO, 15, 'rombo', true);
          for (const c of cohetes) pon(c.p, performance.now() % 300 < 150 || calm ? '#fff' : ROJO, 5, 'punto', true);
          x.restore();
        } else {
          // En el espacio: los mundos vistos desde la nave, con la distancia comprimida
          const q = S.q.clone().invert();
          x.fillStyle = '#060c18';
          x.fillRect(0, 36, 352, 364);
          BD.forEach((b, i) => {
            if (b.sis != BD[act_].sis) return;
            const d = BP[i].clone().sub(BP[act_]).sub(S.p),
              l = d.length();
            d.applyQuaternion(q);
            const s = lim((Math.log10(Math.max(1, l - b.R) + 1) - 5) / 4.6, 0.12, 1) * (rp - 26),
              m = Math.hypot(d.x, d.z) || 1,
              a = cx + (d.x / m) * s,
              c = cy + (d.z / m) * s;
            x.fillStyle = b.punto;
            x.beginPath();
            x.arc(a, c, i == act_ ? 13 : 9, 0, 7);
            x.fill();
            if (i == dest) marcoR(x, a - 17, c - 17, 34, 34, ROSA, null, 2.5);
            txt(x, b.n.toUpperCase(), a, c + 27, 18, i == dest ? ROSA : CLARO, 'center');
          });
        }
        x.strokeStyle = '#cfe9ee66';
        x.lineWidth = 2;
        for (const q of [1, 0.5]) {
          x.beginPath();
          x.arc(cx, cy, rp * q, 0, 7);
          x.stroke();
        }
        if (!espacio)
          for (let i = 0; i < 12; i++) {
            const a = i * 30 - D.rumbo,
              q = (a - 90) / G;
            raya(
              x,
              '#dff',
              2,
              cx + Math.cos(q) * rp,
              cy + Math.sin(q) * rp,
              cx + Math.cos(q) * (rp - 10),
              cy + Math.sin(q) * (rp - 10),
            );
            if (i % 3 == 0) {
              x.lineWidth = 5;
              x.strokeStyle = '#000';
              x.font = `600 25px ${LETRA}`;
              x.textAlign = 'center';
              x.textBaseline = 'middle';
              const X = cx + Math.cos(q) * (rp - 24),
                Y = cy + Math.sin(q) * (rp - 24);
              x.strokeText('NESO'[i / 3], X, Y);
              txt(x, 'NESO'[i / 3], X, Y, 25, i ? CLARO : AMBAR, 'center');
            }
          }
        // Campo de visión y nave
        raya(x, '#fff8', 2, cx - 110, cy - 190, cx, cy, cx + 110, cy - 190);
        coche(cx, cy, '#fff', 10, 'flecha');
        if (!espacio) txt(x, dist(radio / 2).join(' '), cx + rp * 0.36, cy + rp * 0.36, 17, CLARO);
      });
      x.fillStyle = FONDO;
      x.fillRect(0, 0, w, 36);
      txt(
        x,
        espacio ? 'SISTEMA ' + SISTEMAS[BD[act_].sis].n.toUpperCase() : 'MAPA · ' + BD[act_].n.toUpperCase(),
        176,
        18,
        22,
        CIAN,
        'center',
        330,
      );
      raya(x, '#1f4a5a', 2, 352, 6, 352, 394);
      const dato = (y, t, v, c = CLARO) => {
        txt(x, t, 362, y, 17, APAG);
        txt(x, v, 362, y + 26, 26, c, 'left', 132);
      };
      const meta = site(dest).clone().add(BP[dest]).sub(BP[act_]).sub(S.p),
        dm = meta.length(),
        acerca = S.v.dot(meta) / (dm || 1),
        seg = acerca > 5 ? dm / acerca : 1e9;
      dato(20, 'DESTINO', BD[dest].n.toUpperCase(), ROSA);
      dato(78, 'DISTANCIA', dist(dm).join(' '));
      dato(
        136,
        'LLEGADA',
        seg < 3600
          ? Math.floor(seg / 60) + ' min ' + String(Math.floor(seg % 60)).padStart(2, '0')
          : seg < 360000
            ? nf(seg / 3600, 1) + ' h'
            : '– –',
      );
      if (open() && !espacio) {
        const b = beacon.clone().sub(S.p);
        dato(194, 'BALIZA', dist(b.length()).join(' '), ROSA);
        dato(
          252,
          'RUMBO BAL.',
          String(Math.round((Math.atan2(b.dot(e), b.dot(n)) * G + 360) % 360)).padStart(3, '0') + '°',
          ROSA,
        );
      } else {
        dato(194, 'MUNDO', BD[act_].n.toUpperCase());
        dato(252, 'EXPLORADOS', BD.filter((_, b) => seen(b)).length + ' / ' + BD.length);
      }
      const [ve, uv] = veloz(D.v);
      dato(310, 'VELOCIDAD', ve + ' ' + uv);
      txt(
        x,
        drones.length ? drones.length + ' ENEMIGOS' : 'SIN AMENAZAS',
        362,
        378,
        21,
        drones.length ? ROJO : VERDE,
        'left',
        116,
      );
    });
  // ---- Navegación, en el pedestal ----
  const navega = p =>
    pagina(p, 'NAVEGACIÓN', (x, w) => {
      const fila = (i, t, v, c = CLARO) => {
        txt(x, t, 14, 62 + i * 41, 22, APAG);
        txt(x, v, w - 14, 62 + i * 41, 28, c, 'right', 300);
      };
      const b = BD[act_];
      fila(0, 'SISTEMA', SISTEMAS[b.sis].n.toUpperCase());
      fila(1, 'MUNDO', b.n.toUpperCase());
      fila(2, 'GRAVEDAD', nf(b.g, 1) + ' m/s²');
      fila(3, 'ATMÓSFERA', b.air ? nf(b.air * 101.3) + ' kPa' : 'NINGUNA');
      fila(4, 'RADIO', nf(b.R / 1000) + ' km');
      fila(5, 'DESTINO', BD[dest].n.toUpperCase(), ROSA);
      fila(6, 'EXPLORADOS', BD.filter((_, q) => seen(q)).length + ' DE ' + BD.length);
      fila(7, 'ALTITUD', dist(Math.max(0, D.alt)).join(' '), CIAN);
    });
  // ---- Pantalla estrecha: arma y destino, siempre a la vista ----
  const ceja = p =>
    pagina(
      p,
      '',
      (x, w, h) => {
        const listo = espF <= 0.02 && puedeDisparar(),
          c = armada ? AMBAR : VERDE;
        txt(x, nombreArma(elegida()).toUpperCase(), 16, 40, 56, c, 'left', 460);
        txt(
          x,
          armada ? 'ARMADA' : listo ? 'LISTA' : puedeDisparar() ? 'CARGANDO' : 'SEGURO',
          16,
          98,
          42,
          listo && !armada ? VERDE : AMBAR,
        );
        if (fijo) txt(x, 'BLANCO ' + dist(fijo.p.distanceTo(S.p)).join(' '), 478, 98, 42, ROJO, 'right', 270);
        raya(x, '#2c6a50', 4, 500, 10, 500, h - 10);
        const meta = site(dest).clone().add(BP[dest]).sub(BP[act_]).sub(S.p).length(),
          bal = open();
        txt(x, bal ? 'BALIZA' : BD[dest].n.toUpperCase(), 524, 40, 56, bal ? ROSA : CIAN, 'left', 460);
        txt(x, dist(bal ? beacon.distanceTo(S.p) : meta).join(' '), 524, 98, 42, CLARO);
        // La carga ya sale en el visor; aquí va lo que decide si se sigue vivo
        txt(
          x,
          cfg.dios ? 'MODO DIOS' : 'CASCO ' + nf(S.hp * 100) + ' %',
          w - 16,
          98,
          42,
          cfg.dios ? APAG : colorCasco(),
          'right',
          250,
        );
      },
      0,
    );
  // ---- Visor: cristal con las líneas proyectadas al infinito ----
  // Lo que gira con el horizonte se calcula en el shader, nítido y sin retraso; los números van en un lienzo
  const VIS = { x: 0.27, y0: -0.205, y1: 0.275 }, // campo que cubre el lienzo, en tangentes de ángulo
    UV = {
      tex: { value: null },
      num: { value: null },
      hz: { value: new T.Matrix3() }, // ejes del horizonte vistos desde la cabina: derecha, arriba, delante
      vec: { value: new T.Vector3() }, // dirección de vuelo (tangentes) y si se ve
      obj: { value: new T.Vector4() }, // blanco fijado: tangentes, tamaño y vida
      pal: { value: new T.Vector3() }, // palanca y golpe acertado
      bri: { value: 1 },
      ver: { value: 1 },
    };
  const visorM = new T.ShaderMaterial({
    uniforms: { ...UV, ojo: cabina.UC.ojo, solC: cabina.UC.solC, rebote: cabina.UC.rebote, aran: cabina.aran, luzS: cabina.luzS },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    vertexShader:
      'uniform float logDepthBufFC;varying vec3 vC;varying vec2 vQ;void main(){vC=position;vQ=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' +
      cabina.PROF_V +
      '}',
    fragmentShader: `uniform sampler2D tex,num,aran;uniform mat3 hz;uniform vec3 vec,pal,ojo,solC,rebote,luzS;uniform vec4 obj;uniform float bri,ver;varying vec3 vC;varying vec2 vQ;
const float GR=57.29578;float pxg;
float lin(float d,float g){return 1.-smoothstep(g,g+pxg*1.25,abs(d));}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return lin(length(p-a-d*t),.035);}
void main(){
vec2 m=vec2(.15,.16),r=abs(vQ)-m+.018;float bo=length(max(r,0.))+min(max(r.x,r.y),0.)-.018;float ap=fwidth(bo);if(bo>0.)discard;
vec3 v=vC-ojo,d=normalize(v);vec2 t=v.xy/-v.z,g=t*GR;pxg=length(fwidth(g))*.62;
float k=0.,so=0.;
if(ver>0.){
vec3 h=d*hz;float e=asin(clamp(h.y,-1.,1.))*GR,az=atan(h.x,h.z);vec3 fv=normalize(vec3(vec.xy,-1.))*hz;float da=az-atan(fv.x,fv.z);da-=6.2831853*floor(da/6.2831853+.5);
float x=da*cos(e/GR)*GR,ax_=abs(x),q=floor(e/5.+.5),y=e-q*5.;
if(abs(e)<88.&&abs(x)<14.){
if(q==0.)k=max(k,lin(y,.03)*step(2.,ax_)*step(ax_,9.5));
else if(abs(q)<18.){float ra=q<0.?step(.38,fract(ax_*1.15)):1.;k=max(k,lin(y,.028)*step(1.9,ax_)*step(ax_,4.5)*ra);
k=max(k,lin(ax_-4.5,.028)*step(0.,-y*sign(q))*step(-y*sign(q),.55));
vec2 c=vec2((ax_-4.65)/1.6,y/1.35+.5);if(x<0.)c.x=1.-c.x;if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.)k=max(k,texture(num,vec2((abs(q)-1.+c.x)/18.,c.y),-.8).a);}}
// Zona de los números fijos: allí la escala se apaga
float li=smoothstep(6.9,6.5,abs(g.x))*smoothstep(12.,11.2,g.y)*smoothstep(-9.,-8.2,g.y);k*=li;
// Vector de velocidad
if(vec.z>0.){vec2 p=g-vec.xy*GR;float l=length(p);k=max(k,lin(l-.62,.035));k=max(k,max(seg(p,vec2(.62,0),vec2(1.7,0)),max(seg(p,vec2(-.62,0),vec2(-1.7,0)),seg(p,vec2(0,.62),vec2(0,1.2)))));}
// Morro y palanca
k=max(k,max(seg(vec2(abs(g.x),g.y),vec2(.35,0),vec2(.95,0)),seg(vec2(g.x,abs(g.y)),vec2(0,.35),vec2(0,.8))));
float rl=length(g);k=max(k,lin(rl-3.1,.018)*.45*step(.5,fract(atan(g.y,g.x)*5.73)));
vec2 pp=g-pal.xy*3.1;k=max(k,(1.-smoothstep(.16,.16+pxg,length(pp)))*.9);
if(length(pal.xy)>.06)k=max(k,seg(g,pal.xy*.3,pal.xy*3.1)*.5);
if(pal.z>0.){vec2 a=abs(g);k=max(k,seg(a,vec2(.9),vec2(1.9))*pal.z*1.6);}
// Blanco fijado: recuadro, rombo y vida
if(obj.z>0.){vec2 p=g-obj.xy*GR,a=abs(p);float s=obj.z;k=max(k,max(lin(a.x-s,.045)*step(a.y,s)*step(s*.45,a.y),lin(a.y-s,.045)*step(a.x,s)*step(s*.45,a.x)));k=max(k,lin(a.x+a.y-s*.62,.03));
vec2 b=p-vec2(0,-s-.5);if(abs(b.y)<.16&&abs(b.x)<s)k=max(k,b.x<s*(2.*obj.w-1.)?1.:.25);}
vec2 uv=vec2(t.x/${(VIS.x * 2).toFixed(3)}+.5,(t.y+${(-VIS.y0).toFixed(3)})/${(VIS.y1 - VIS.y0).toFixed(3)});if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){k=max(k,texture(tex,uv,-.8).a);so=texture(tex,uv,2.6).a;}}
vec3 c=vec3(.05,1.,.2)*k*bri;
// Cristal: canto luminoso, reflejo del tablero y polvo al sol
float ca=smoothstep(-.0032,-.0008,bo),cn=abs(d.z);vec4 a=texture(aran,vQ*2.9);vec3 dd=solC-d;float l=length(dd),an=atan(a.g*2.-1.,a.r*2.-1.)*.5,o=dot(normalize(dd.xy),vec2(cos(an),-sin(an)));
c+=luzS*(a.b*exp(-o*o*26.)*(exp(-l*2.6)*.3+.006)+a.a*(.008+.25*exp(-l*3.5))*.12)+(rebote*.16+vec3(.0015,.004,.003))*(.35+vec3(.7,1.5,1.1)*ca*3.);
// Con mucha luz fuera, el cristal se oscurece un poco y más alrededor de las cifras
gl_FragColor=vec4(c,min(.95,.1+(bri-.28)*(.08+.34*so)+ca*.45+k*.7));}`,
  });
  const visorT = p =>
    pagina(
      p,
      '',
      (x, w, h) => {
        // Transparente: solo cuenta la opacidad
        x.clearRect(0, 0, w, h);
        const X = g => w / 2 + ((g / G) * w) / (2 * VIS.x),
          Y = g => ((VIS.y1 - g / G) * h) / (VIS.y1 - VIS.y0),
          c = '#fff',
          cj = (a, b, aw, ah, t, tam, al = 'right') => {
            marcoR(x, a, b, aw, ah, c, null, 2.5);
            txt(x, t, al == 'right' ? a + aw - 6 : a + 7, b + ah / 2 + 1, tam, c, al, aw - 10);
          };
        const [v, uv] = veloz(D.v),
          lejos = D.alt > 20000,
          y0 = Y(1.2);
        cj(X(-12.4), y0 - 18, 92, 36, v, 30);
        txt(x, uv, X(-12.4) + 2, y0 - 32, 18, c);
        cj(X(12.4) - 92, y0 - 18, 92, 36, lejos ? nf(D.alt / 1000, D.alt < 1e6 ? 1 : 0) : nf(D.alt), 30);
        txt(x, lejos ? 'km' : 'm', X(12.4) - 2, y0 - 32, 18, c, 'right');
        // Escalas laterales
        const escalaV = (a, val, paso, s) =>
          recorte(x, s > 0 ? a : a - 24, Y(8.5), 24, Y(-1.9) - Y(8.5), () => {
            for (let i = Math.floor(val / paso) - 12; i < val / paso + 12; i++) {
              const y = y0 - (i - val / paso) * 13;
              if (Math.abs(y - y0) > 22) raya(x, c, 2, a, y, a + s * (i % 5 ? 8 : 16), y);
            }
          });
        escalaV(X(-12.4) + 92, D.v < 2800 ? D.v * 3.6 : D.v / 1000, D.v < 2800 ? 20 : 1, -1);
        escalaV(X(12.4) - 92, lejos ? D.alt / 1000 : D.alt, lejos ? 5 : 20, 1);
        // Rumbo
        const yr = Y(13.6),
          gr = (X(1) - X(0)) * 0.55;
        recorte(x, X(-7), yr - 24, X(7) - X(-7), 50, () => {
          for (let i = Math.floor((D.rumbo - 14) / 5); i <= (D.rumbo + 14) / 5; i++) {
            const a = X(0) + (i * 5 - D.rumbo) * gr,
              n = (((i * 5) % 360) + 360) % 360;
            raya(x, c, 2, a, yr + 14, a, yr + (i % 2 ? 20 : 25));
            // Un número cortado por el borde se leería mal
            if (i % 2 == 0 && Math.abs(a - X(0)) < X(7) - X(0) - 14)
              txt(x, { 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[n] || String(n / 10).padStart(2, '0'), a, yr, 22, c, 'center');
          }
        });
        raya(x, c, 2.5, X(0) - 7, yr + 38, X(0), yr + 28, X(0) + 7, yr + 38);
        txt(x, 'G ' + nf(D.g, 1), X(-12.4), Y(-3), 23, c);
        txt(x, 'POT ' + nf(D.n1[0] * 100), X(-12.4), Y(-4.9), 23, c);
        txt(x, nombreArma(elegida()).toUpperCase(), X(-12.4), Y(-6.8), 23, c, 'left', 112);
        const [al, ua] = dist(D.agl);
        txt(x, 'S ' + al + ' ' + ua, X(12.4), Y(-3), 23, c, 'right');
        txt(
          x,
          (D.vs > 0.5 ? '+' : '') + (Math.abs(D.vs) < 1000 ? nf(D.vs) + ' m/s' : nf(D.vs / 1000, 1) + ' km/s'),
          X(12.4),
          Y(-4.9),
          23,
          c,
          'right',
        );
        txt(
          x,
          dist(open() ? beacon.distanceTo(S.p) : site(dest).clone().add(BP[dest]).sub(BP[act_]).sub(S.p).length()).join(' '),
          X(12.4),
          Y(-6.8),
          23,
          c,
          'right',
          150,
        );
        const av = terreno()
          ? '¡TERRENO!'
          : peligroMisil()
            ? '¡MISIL!'
            : S.hp < 0.2
              ? 'CASCO CRÍTICO'
              : armada
                ? 'BOMBA ARMADA'
                : S.auto
                  ? 'ATERRIZAJE'
                  : '';
        if (av && (calm || S.auto || performance.now() % 500 < 330)) {
          txt(x, av, X(0), Y(-5.6), 34, c, 'center');
          if (terreno()) {
            raya(x, c, 5, X(-4), Y(4), X(4), Y(-4));
            raya(x, c, 5, X(-4), Y(-4), X(4), Y(4));
          }
        }
      },
      0,
    );
  const cifras = () => {
    const p = lienzoP(18 * 74, 64, 1);
    for (let i = 0; i < 18; i++) txt(p.x, '' + (i + 1) * 5, i * 74 + 37, 34, 52, '#fff', 'center');
    return p.t;
  };
  // ---- Montaje ----
  let P = null,
    vez = 0,
    turno = 0,
    ult = 0,
    verArmas = 0,
    antesA = '';
  const LUCES = ['', ROJO, ROJO, ROJO, AMBAR, AMBAR, VERDE, VERDE, ROJO].map(c => new T.Color(c || '#000'));
  const montar = () => {
    const k = lim((innerHeight * ratio * 0.5) / 500, 0.9, 1.7);
    P = {
      cen: lienzoP(500, 400, k),
      izq: lienzoP(500, 400, k),
      der: lienzoP(500, 400, k),
      ped: lienzoP(500, 400, 0.9),
      ced: lienzoP(1000, 130, lim(k * 0.8, 0.7, 1.2)),
      vis: lienzoP(560, 498, lim(k * 1.2, 1.1, 2)),
    };
    const { vis, ...resto } = P;
    cabina.construir(Object.fromEntries(Object.entries(resto).map(([q, p]) => [q, p.t])));
    UV.tex.value = vis.t;
    UV.num.value = cifras();
    const g = new T.BufferGeometry(),
      pt = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
    // Cristal inclinado hacia el piloto
    const A = V(0, -0.14, -0.705),
      B = V(0, 0.15, -0.57),
      c = A.clone().lerp(B, 0.5),
      y = B.clone().sub(A).normalize();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        pt.flatMap(([a, b]) =>
          c
            .clone()
            .addScaledVector(y, b * 0.16)
            .add(V(a * 0.15, 0, 0))
            .toArray(),
        ),
        3,
      ),
    );
    g.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        pt.flatMap(([a, b]) => [a * 0.15, b * 0.16]),
        2,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.Mesh(g, visorM);
    m.frustumCulled = false;
    m.renderOrder = 61;
    cabina.grupo.add(m);
  };
  const testigos = () => {
    const bl = calm || performance.now() % 500 < 300,
      e = [
        0,
        terreno() && bl,
        peligroMisil() && bl,
        S.hp < 0.35 && (S.hp > 0.15 || bl),
        heatV > 0.25,
        armada && bl,
        S.auto || cru || libre,
        S.gear > 0.5,
        drones.length > 0 || !!nodriza,
      ],
      b = 0.9 + 1.5 * (1 - U.lamp.value);
    cabina.UC.luz.value.forEach((v, i) => (e[i] ? v.set(LUCES[i].r, LUCES[i].g, LUCES[i].b).multiplyScalar(b) : v.set(0, 0, 0)));
  };
  // Lo que se mueve con el mundo, en cada fotograma
  const alinear = () => {
    const q = cabQ.clone().invert(),
      u = up(S.p).applyQuaternion(q),
      f = V(0, 0, -1),
      F = f.clone().addScaledVector(u, -f.dot(u)).normalize(),
      r = V().crossVectors(F, u);
    UV.hz.value.set(r.x, u.x, F.x, r.y, u.y, F.y, r.z, u.z, F.z);
    const v = S.v.clone().applyQuaternion(q),
      vale = v.length() > 8 && v.z < -0.3 * v.length();
    if (vale) UV.vec.value.set(lim(v.x / -v.z, -0.2, 0.2), lim(v.y / -v.z, -0.15, 0.2), 1);
    else UV.vec.value.set(0, 0, 0);
    UV.pal.value.set(-S.st.x, S.st.y * (cfg.inv ? -1 : 1), tocado);
    let dentro = false;
    if (fijo) {
      const o = fijo.p.clone().sub(C).applyQuaternion(q),
        l = o.length();
      if (o.z < 0) {
        UV.obj.value.set(
          o.x / -o.z,
          o.y / -o.z,
          lim((fijo.r / l) * G * 1.1, 0.75, 3),
          lim(fijo.hp / (fijo.max_ || fijo.hp || 1), 0, 1),
        );
        dentro = Math.abs(UV.obj.value.x) < 0.2 && UV.obj.value.y > -0.17 && UV.obj.value.y < 0.22;
      }
    }
    if (!dentro) UV.obj.value.z = 0;
    document.body.classList.toggle('envisor', dentro);
    const luz = cabina.UC.noche.value.z;
    UV.bri.value = 0.28 + 1.5 * lim((luz - 0.34) / 0.66, 0, 1) ** 1.3;
    UV.ver.value = gus ? 0 : 1;
  };
  const pintar = (k, t) => {
    if (k == 'vis') return visorT(P.vis);
    if (k == 'cen') return vuelo(P.cen);
    if (k == 'der') return mapaP(P.der);
    if (k == 'ced') return ceja(P.ced);
    if (k == 'ped') return navega(P.ped);
    // La pantalla izquierda enseña las armas al cambiarlas, con enemigos cerca o con la bomba armada; si no, el motor
    const a = elegida() + armada;
    if (a != antesA) {
      if (antesA) verArmas = t + 6;
      antesA = a;
    }
    (t < verArmas || armada || drones.length || nodriza) && heatV < 0.3 ? armas(P.izq) : motor(P.izq);
  };
  const actualizar = (dt, t) => {
    if (!P) montar();
    medir(Math.min(0.1, dt));
    testigos();
    alinear();
    if (relN && relN.b != act_) relN = null;
    const radio = radioMapa();
    if (
      !relN &&
      D.alt < R * 1.2 &&
      !(relV?.b == act_ && relV.p.distanceTo(S.p) < relV.r * 0.28 && relV.r > radio * 1.3 && relV.r < radio * 4)
    )
      relN = {
        b: act_,
        u: D.u.clone(),
        ...mmBase(D.u),
        r: Math.min(R * 0.9, radio * 1.9),
        p: S.p.clone(),
        h: new Float32Array(NR * NR),
        fila: 0,
      };
    if (relN) filasRelieve(relV?.b == act_ && relV.p.distanceTo(S.p) < relV.r ? 1 : 4);
    // Turnos: un lienzo por fotograma, dos si el juego va por debajo de 40
    const baja = calidad().detalle < 1;
    if (t - ult < (baja ? 0.033 : 0.0155)) return;
    ult = t;
    for (let n = dt > 0.025 && !baja ? 2 : 1; n--;) {
      const l = ['cen', 'izq', 'der', 'ced'];
      if (cabeza.pit < -0.15) l.push('ped');
      pintar(vez++ % 3 ? l[turno++ % l.length] : 'vis', t);
    }
    const br = cabina.UC.brilloP.value;
    br[0].set(0.05, 0.12, 0.11);
    br[1].set(0.1, 0.16, 0.26);
    br[2].set(0.06, 0.15, 0.1);
  };
  // Todas las pantallas al día de golpe, al entrar
  const todo = (dt, t) => {
    if (!P) montar();
    medir(5);
    if (D.alt < R * 1.2 && relV?.b != act_) {
      relN = {
        b: act_,
        u: D.u.clone(),
        ...mmBase(D.u),
        r: radioMapa() * 1.9,
        p: S.p.clone(),
        h: new Float32Array(NR * NR),
        fila: 0,
      };
      filasRelieve(NR);
    }
    for (const k in P) pintar(k, t);
  };
  return { actualizar, todo, D };
})();
// La cabina se ve en primera persona dentro de la nave. Sustituye a los datos de pantalla (ver css, clase cab)
const enCabina = () => mode == 'nave' && first;
let cabAntes = false;
modulo({
  dibujar(dt, t) {
    const on = ready && enCabina();
    // Se prepara nada más cargar, con el menú delante, para que no dé un tirón al cambiar de cámara
    if (ready && !cabina.lista) instrumentos.todo(dt, t);
    if (on != cabAntes) {
      cabAntes = on;
      document.body.classList.toggle('en-cabina', on);
      if (on) instrumentos.todo(dt, t);
      else document.body.classList.remove('envisor');
    }
    cabina.grupo.visible = on;
    if (!on) return;
    // Las estelas de velocidad son para verse desde fuera; dentro solo quedan en los viajes
    if (!hyp && !libre && !cru) lines.visible = false;
    cabina.mover(dt, cabQ, cabeza.p);
    instrumentos.actualizar(dt, t);
  },
});
