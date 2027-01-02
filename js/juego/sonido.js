// SONIDO: todo se genera con Web Audio, sin archivos. Motor por capas, viento, explosiones con retraso, pasos, respiración y naturaleza.
// Caminos del sonido: "fuera" viaja por el aire (en el vacío no llega) · "casco" se oye por la estructura de la nave o del traje ·
// "avisos" son los pitidos del tablero. Los tres acaban en un compresor y un limitador, para que nunca sature.
// Otros archivos usan: audio, beep, barrido, ruidoLaser, ruidoMisil, ruidoExplosion, ruidoGusano, ruidoPasada y ruidoEstampido.
let ac = null,
  SO = null; // nodos del montaje: caminos, capas continuas y grabaciones
const audio = () => {
  if (ac) {
    ac.resume?.();
    return;
  }
  try {
    ac = new (window.AudioContext || webkitAudioContext)();
    SO = montarSonido(ac);
    precargar([...PRIMERAS]);
  } catch (e) {
    ac = SO = null;
  }
};
// ---- Grabaciones sintéticas: cada una se calcula una vez, la primera que hace falta ----
const SINTESIS = (() => {
  const az = () => Math.random() * 2 - 1,
    entre = (a, b) => a + Math.random() * (b - a),
    // Filtro de estado variable: devuelve grave, banda y agudo de la misma señal
    filtro = sr => {
      let g = 0,
        b = 0;
      const o = { g: 0, b: 0, a: 0 };
      return (x, f, q) => {
        const k = 2 * Math.sin(Math.PI * Math.min(0.16, f / sr));
        g += k * b;
        const a = x - g - b / q;
        b += k * a;
        o.g = g;
        o.b = b;
        o.a = a;
        return o;
      };
    },
    // dur segundos a sr muestras; f(t, i) da cada muestra. Se normaliza y se suavizan los extremos
    hacer = (dur, sr, f, pico = 0.95) => {
      const d = new Float32Array(Math.round(dur * sr));
      let m = 1e-6;
      for (let i = 0; i < d.length; i++) {
        d[i] = f(i / sr, i) || 0;
        m = Math.max(m, Math.abs(d[i]));
      }
      const e = Math.min(d.length >> 1, Math.round(sr * 0.004));
      for (let i = 0; i < d.length; i++) d[i] *= (pico / m) * Math.min(1, i / 8, (d.length - 1 - i) / e);
      return { d, sr };
    },
    // Ruido sin costura al repetirse. color: 0 blanco, 1 rosa, 2 marrón
    ruido = (dur, sr, color) => {
      const n = Math.round(dur * sr),
        c = Math.round(sr * 0.25),
        t = new Float32Array(n + c),
        p = [0, 0, 0, 0];
      let m = 0;
      for (let i = 0; i < n + c; i++) {
        const w = az();
        if (color == 1) {
          p[0] = 0.99765 * p[0] + w * 0.099046;
          p[1] = 0.963 * p[1] + w * 0.2965164;
          p[2] = 0.57 * p[2] + w * 1.0526913;
          t[i] = p[0] + p[1] + p[2] + w * 0.1848;
        } else if (color == 2) t[i] = p[3] = p[3] * 0.995 + w * 0.08;
        else t[i] = w;
      }
      const d = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const k = Math.min(1, i / c);
        d[i] = t[i] * Math.sqrt(k) + (i < c ? t[n + i] * Math.sqrt(1 - k) : 0);
        m = Math.max(m, Math.abs(d[i]));
      }
      for (let i = 0; i < n; i++) d[i] /= m;
      return { d, sr };
    },
    // Modos que suenan y se apagan: golpes de metal, piedra o madera. [frecuencia, fuerza, segundos]
    modos = (l, t) => l.reduce((s, [f, a, d]) => s + a * Math.exp(-t / d) * Math.sin(6.2832 * f * t), 0),
    explosion = () => {
      const sr = 22050,
        f = filtro(sr),
        h = filtro(sr),
        golpes = [...Array(26)].map(() => [0.25 + Math.random() ** 2 * 2.2, entre(0.1, 0.5), entre(300, 1900)]);
      let fa = 0,
        r = 0;
      return hacer(3, sr, t => {
        const ruido_ = az(),
          cuerpo = f(ruido_, 3400 * Math.exp(-t * 4.2) + 120 + 340 * Math.exp(-t * 1.1), 0.9).g;
        fa += (6.2832 * (26 + 74 * Math.exp(-t * 5))) / sr;
        r = r * 0.992 + ruido_ * 0.05;
        let x = cuerpo * 1.5 * Math.exp(-t * 2.1) + Math.sin(fa) * 1.1 * Math.exp(-t * 2.6) + r * 1.5 * Math.exp(-t * 1.25);
        x += t < 0.02 ? ruido_ * 1.6 * (1 - t / 0.02) : 0;
        // Cascotes que caen después
        for (const [t0, a, fr] of golpes)
          if (t > t0 && t < t0 + 0.07) x += h(ruido_, fr, 2).b * a * Math.exp(-(t - t0) * 60) * Math.exp(-t * 0.9);
        return Math.tanh(x * 1.5);
      });
    },
    paso = {
      hierba: () => {
        const sr = 22050,
          f = filtro(sr),
          g = filtro(sr),
          k = entre(0.85, 1.2);
        let c = 0;
        return hacer(0.3, sr, t => {
          // Roce a ráfagas: briznas que se doblan, y el talón debajo
          c = c * 0.9965 + (Math.random() < 0.012 ? Math.random() : 0);
          const e = ss(0, 0.02, t) * Math.exp(-t * 15) + 0.35 * ss(0.07, 0.11, t) * Math.exp(-(t - 0.07) * 22);
          return f(az(), 2600 * k, 0.9).b * e * (0.35 + c) + g(az(), 170, 1).g * 2.6 * Math.exp(-t * 32);
        });
      },
      arena: () => {
        const sr = 22050,
          f = filtro(sr),
          k = entre(0.85, 1.2);
        return hacer(0.34, sr, t => {
          const e = ss(0, 0.035, t) * Math.exp(-t * 11);
          return f(az(), (1500 - 1900 * t) * k + 300, 0.7).b * e * (0.7 + 0.5 * Math.random());
        });
      },
      nieve: () => {
        const sr = 22050,
          f = filtro(sr),
          g = filtro(sr);
        let c = 0;
        return hacer(0.36, sr, t => {
          // Crujido: muchos granos que se rompen seguidos
          c = Math.random() < 0.05 * Math.exp(-t * 5) ? az() * 3 : c * 0.55;
          const e = ss(0, 0.03, t) * (1 - ss(0.2, 0.34, t));
          return f(c, 1900 + 500 * Math.sin(t * 40), 1.3).b * e + g(az(), 420, 0.8).g * 0.5 * e;
        });
      },
      roca: () => {
        const sr = 22050,
          f = filtro(sr),
          l = [
            [entre(160, 210), 1, 0.018],
            [entre(700, 1000), 0.35, 0.009],
            [entre(2100, 3000), 0.16, 0.006],
          ];
        return hacer(0.24, sr, t => modos(l, t) + f(az(), 3100, 0.8).b * (0.5 * Math.exp(-t * 90) + 0.16 * Math.exp(-t * 17)));
      },
      agua: () => {
        const sr = 22050,
          f = filtro(sr),
          gotas = [...Array(7)].map(() => [entre(0.04, 0.34), entre(500, 1500), entre(0.2, 0.6)]);
        return hacer(0.55, sr, t => {
          let x = f(az(), 900 + 1400 * Math.exp(-t * 9), 0.7).b * ss(0, 0.015, t) * Math.exp(-t * 7.5);
          // Burbujas: silbidos cortos que suben
          for (const [t0, fr, a] of gotas)
            if (t > t0) x += a * 0.4 * Math.exp(-(t - t0) * 48) * Math.sin(6.2832 * (fr + 2600 * (t - t0)) * (t - t0));
          return x;
        });
      },
      traje: () =>
        hacer(0.16, 11025, t =>
          modos(
            [
              [62, 1, 0.03],
              [118, 0.4, 0.02],
            ],
            t,
          ),
        ),
    },
    R_ = {
      blanco: () => ruido(3.1, 32000, 0),
      rosa: () => ruido(5.3, 32000, 1),
      marron: () => ruido(7.1, 16000, 2),
      explosion,
      // Retumbo que queda rodando entre los montes
      trueno: () => {
        const sr = 11025,
          f = filtro(sr),
          o = [...Array(7)].map((_, i) => [i * entre(0.5, 0.95), entre(0.4, 1)]);
        return hacer(8, sr, t => {
          let e = 0;
          for (const [t0, a] of o) if (t > t0) e += a * ss(0, 0.12, t - t0) * Math.exp(-(t - t0) * 1.15);
          return Math.tanh(f(az(), 150 + 260 * Math.exp(-t * 0.8), 0.8).g * e * 3);
        });
      },
      laser: () => {
        const sr = 32000,
          f = filtro(sr);
        let a = 0,
          b = 0;
        return hacer(0.2, sr, t => {
          const fr = 240 + 2500 * Math.exp(-t * 34);
          a += fr / sr;
          b += (fr * 1.51) / sr;
          const x = Math.sin(6.2832 * a + 2.6 * Math.exp(-t * 22) * Math.sin(6.2832 * b));
          return (
            x * Math.exp(-t * 21) * 0.8 +
            f(az(), 3800, 0.8).b * 0.5 * Math.exp(-t * 65) +
            Math.sin(6.2832 * 78 * t) * 0.7 * Math.exp(-t * 32)
          );
        });
      },
      misil: () => {
        const sr = 22050,
          f = filtro(sr),
          g = filtro(sr);
        return hacer(1.5, sr, t => {
          const e = ss(0, 0.05, t) * Math.exp(-t * 2.3);
          return Math.tanh(
            (f(az(), 500 + 1500 * Math.exp(-t * 1.6), 0.7).b * e + g(az(), 130, 1).g * 2.2 * Math.exp(-t * 4)) * 1.8,
          );
        });
      },
      servo: () => {
        const sr = 22050,
          f = filtro(sr);
        let a = 0;
        return hacer(1, sr, t => {
          const e = ss(0, 0.06, t) * (1 - ss(0.86, 0.98, t)),
            fr = 300 + 130 * ss(0, 0.25, t) + 5 * Math.sin(t * 60);
          a += fr / sr;
          const s = a % 1;
          return f((s * 2 - 1) * 0.6 + az() * 0.35, 950, 1.5).b * e;
        });
      },
      golpe: () =>
        hacer(
          0.5,
          22050,
          t =>
            modos(
              [
                [71, 1.2, 0.07],
                [143, 0.7, 0.05],
                [412, 0.3, 0.035],
                [887, 0.16, 0.05],
                [1630, 0.08, 0.03],
              ],
              t,
            ) +
            az() * 0.3 * Math.exp(-t * 120),
        ),
      // La estructura se queja: metal que resbala a tirones
      crujido: () => {
        const sr = 22050,
          f0 = entre(85, 170),
          l = [...Array(5)].map((_, i) => [f0 * (1 + i * entre(0.75, 1.25)), 0.9 / (1 + i), entre(0.02, 0.06)]),
          tir = [0];
        for (let i = 1; i < 16; i++) tir.push(tir[i - 1] + entre(0.018, 0.065));
        return hacer(0.95, sr, t => {
          let x = 0;
          tir.forEach((t0, i) => {
            if (t > t0 && t < t0 + 0.16) x += modos(l, t - t0) * Math.sin(((i + 1) / 17) * Math.PI);
          });
          return Math.tanh(x);
        });
      },
      inhala: () => {
        const sr = 22050,
          f = filtro(sr),
          g = filtro(sr);
        return hacer(1.25, sr, t => {
          const e = Math.sin(Math.PI * Math.min(1, t / 1.2)) ** 0.8,
            x = az();
          return (f(x, 1150 + 500 * t, 1.6).b + g(x, 3900, 1.2).b * 0.35) * e * (0.93 + 0.07 * Math.sin(t * 170));
        });
      },
      exhala: () => {
        const sr = 22050,
          f = filtro(sr),
          g = filtro(sr);
        return hacer(1.5, sr, t => {
          const e = ss(0, 0.09, t) * Math.exp(-t * 2.1) * (1 - ss(1.3, 1.5, t)),
            x = az();
          return (f(x, 760 - 260 * t, 1.5).b + g(x, 330, 1).g * 0.5) * e;
        });
      },
      pasada: () => {
        const sr = 32000,
          f = filtro(sr),
          g = filtro(sr);
        let a = 0;
        return hacer(1.5, sr, t => {
          // El tono cae al cruzarse (efecto Doppler)
          const d = (t - 0.5) / 0.14,
            k = 1 - 0.38 * (0.5 + Math.atan(d) / Math.PI),
            e = 1 / (1 + d * d * 0.5),
            x = az();
          a += (820 * k) / sr;
          return (f(x, 2300 * k, 0.8).b * 1.2 + g(x, 260 * k, 0.8).g * 1.4 + 0.25 * Math.sin(6.2832 * a)) * e;
        });
      },
      estampido: () => {
        const sr = 16000,
          f = filtro(sr),
          g = filtro(sr);
        return hacer(2.4, sr, t => {
          // Dos golpes seguidos, el del morro y el de la cola, y luego el retumbo
          const o = q => (t > q ? Math.exp(-(t - q) * 34) * Math.cos(6.2832 * 46 * (t - q)) : 0);
          return Math.tanh(
            1.6 * o(0) +
              1.3 * o(0.085) +
              f(az(), 700 * Math.exp(-t * 9) + 90, 0.8).g * 2 * Math.exp(-t * 7) +
              g(az(), 110, 0.8).g * Math.exp(-t * 1.9),
          );
        });
      },
      descarga: () => {
        const sr = 32000,
          f = filtro(sr);
        let c = 0;
        return hacer(0.5, sr, t => {
          c = Math.random() < 0.02 * Math.exp(-t * 6) ? az() * 4 : c * 0.7;
          return Math.tanh(f(c + az() * 0.3 * Math.exp(-t * 14), 2400, 0.8).b + c * 0.2) * Math.exp(-t * 5);
        });
      },
      // Cantos: cada especie es una lista de sílabas [inicio, duración, tono al empezar, tono al acabar, trino]
      ave: (n = (Math.random() * 5) | 0) => {
        const sr = 22050,
          b = entre(0.9, 1.12),
          L = [
            () => [...Array(5)].map((_, i) => [i * 0.13, 0.08, 4300 + 240 * i, 3300 + 240 * i, 0]),
            () => [
              [0, 0.2, 2900, 3500, 0],
              [0.27, 0.34, 3300, 2450, 0],
            ],
            () => [
              [0, 0.5, 4700, 4900, 34],
              [0.6, 0.12, 3900, 5200, 0],
              [0.78, 0.12, 5200, 3700, 0],
            ],
            () => [...Array(9)].map((_, i) => [i * 0.075, 0.045, 5600 - 90 * i, 4400, 0]),
            () => [
              [0, 0.16, 1850, 2050, 0],
              [0.24, 0.16, 1850, 2050, 0],
              [0.48, 0.42, 1750, 1500, 11],
            ],
          ][n]();
        let a = 0;
        return hacer(1.15, sr, t => {
          let x = 0;
          for (const [t0, d, f0, f1, v] of L) {
            const k = (t - t0) / d;
            if (k < 0 || k > 1) continue;
            const fr = (f0 + (f1 - f0) * k) * b * (1 + (v ? 0.05 * Math.sin(6.2832 * v * t) : 0));
            a += fr / sr;
            x += Math.sin(Math.PI * k) ** 0.7 * (Math.sin(6.2832 * a) + 0.18 * Math.sin(12.5664 * a));
          }
          return x;
        });
      },
      grillo: () => {
        const sr = 22050,
          f = entre(4100, 4700);
        return hacer(0.3, sr, t => {
          const k = (t * 26) % 1;
          return t < 0.155 ? Math.sin(6.2832 * f * t) * Math.sin(Math.PI * Math.min(1, k * 1.5)) ** 2 : 0;
        });
      },
    };
  for (const s in paso) R_['paso_' + s] = paso[s];
  // Cuántas versiones distintas se guardan de cada una, para que no canse
  const VAR = {
    explosion: 3,
    laser: 3,
    crujido: 3,
    ave: 5,
    grillo: 2,
    paso_hierba: 4,
    paso_arena: 4,
    paso_nieve: 4,
    paso_roca: 4,
    paso_agua: 3,
  };
  // Eco del aire libre: primeras reflexiones sueltas y una cola que se apaga antes en los agudos
  const eco = ctx => {
    const sr = ctx.sampleRate,
      n = Math.round(sr * 1.9),
      b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let g = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        g += (az() - g) * Math.max(0.03, 0.55 * Math.exp(-t * 2.4));
        d[i] = t < 0.018 ? 0 : g * Math.exp(-t * 3.1);
      }
      for (let i = 0; i < 9; i++) d[Math.round(sr * entre(0.02, 0.19))] += az() * 0.5;
      let e = 0;
      for (let i = 0; i < n; i++) e += d[i] * d[i];
      for (let i = 0; i < n; i++) d[i] *= 1 / Math.sqrt(e);
    }
    return b;
  };
  return { R: R_, VAR, eco };
})();
// Coge una versión de una grabación. Se calculan la primera vez que se piden
const grabacion = (k, v) => {
  const n = SINTESIS.VAR[k] || 1,
    i = v ?? (Math.random() * n) | 0,
    l = (SO.grab[k] ||= []);
  if (!l[i]) {
    const { d, sr } = SINTESIS.R[k](k == 'ave' ? i : undefined),
      b = ac.createBuffer(1, d.length, sr);
    b.copyToChannel(d, 0);
    l[i] = b;
  }
  return l[i];
};
// Las más usadas se calculan en los ratos libres, una a una, para que la primera explosión no dé un tirón
const PRIMERAS = [
    'laser',
    'explosion',
    'trueno',
    'misil',
    'pasada',
    'estampido',
    'servo',
    'golpe',
    'inhala',
    'exhala',
    'crujido',
    'ave',
  ],
  precargar = l => {
    const k = l[0];
    if (!k || !SO) return;
    const n = SINTESIS.VAR[k] || 1,
      i = (SO.grab[k] || []).filter(Boolean).length;
    grabacion(k, Math.min(i, n - 1));
    if (i >= n - 1) l.shift();
    (window.requestIdleCallback || (f => setTimeout(f, 80)))(() => precargar(l));
  };
// ---- Montaje: caminos de salida y capas que suenan siempre, con el volumen a cero hasta que hacen falta ----
const montarSonido = x => {
  const so = { grab: {}, voces: 0, vals: new Map(), capas: {} },
    gan = (v, d) => {
      const g = x.createGain();
      g.gain.value = v;
      if (d) g.connect(d);
      return g;
    },
    fil = (tipo, f, q, d) => {
      const b = x.createBiquadFilter();
      b.type = tipo;
      b.frequency.value = f;
      b.Q.value = q;
      if (d) b.connect(d);
      return b;
    },
    bucle = k => {
      const { d, sr } = SINTESIS.R[k](),
        b = x.createBuffer(1, d.length, sr),
        s = x.createBufferSource();
      b.copyToChannel(d, 0);
      s.buffer = b;
      s.loop = true;
      s.start();
      return s;
    },
    osc = (tipo, f, d) => {
      const o = x.createOscillator();
      if (typeof tipo == 'string') o.type = tipo;
      else o.setPeriodicWave(tipo);
      o.frequency.value = f;
      o.connect(d);
      o.start();
      return o;
    };
  // Limitador: recto hasta 0,75 y de ahí en adelante se dobla sin llegar nunca a 1
  const lim = x.createWaveShaper(),
    cu = new Float32Array(2049);
  for (let i = 0; i < cu.length; i++) {
    const v = (i / 1024 - 1) * 2,
      m = Math.abs(v);
    cu[i] = Math.sign(v) * (m < 0.75 ? m : 0.75 + 0.22 * Math.tanh((m - 0.75) / 0.22));
  }
  lim.curve = cu;
  lim.connect(x.destination);
  const antes = gan(0.5, lim), // la curva cubre de -2 a 2
    comp = x.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 12;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.22;
  comp.connect(antes);
  // Lo que no llega a oírse solo mueve el altavoz
  const sub = fil('highpass', 30, 0.7, comp);
  so.total = gan(0, sub); // se cierra en pausa
  so.avisos = gan(1, comp);
  so.casco = fil('lowpass', 20000, 0.5, so.total);
  so.fueraG = gan(1, so.total);
  so.fuera = fil('lowpass', 20000, 0.5, so.fueraG);
  // Eco
  so.eco = x.createConvolver();
  so.eco.normalize = false;
  so.eco.buffer = SINTESIS.eco(x);
  so.ecoG = gan(0.3, so.fueraG);
  so.eco.connect(so.ecoG);
  so.ecoE = gan(1, so.eco);
  // Ruidos de base, compartidos por todas las capas
  const bl = bucle('blanco'),
    ro = bucle('rosa'),
    ma = bucle('marron'),
    c = so.capas,
    capa = (n, fuente, tipo, f, q, destino) => {
      const g = gan(0, destino),
        b = fil(tipo, f, q, g);
      fuente.connect(b);
      c[n] = { g: g.gain, f: b.frequency };
      return b;
    };
  // Motor: combustión, escape grave y posquemador
  capa('rugido', ro, 'bandpass', 240, 0.55, so.casco);
  capa('escape', ma, 'lowpass', 90, 0.8, so.casco);
  capa('siseo', bl, 'bandpass', 2400, 0.5, so.casco);
  capa('quemador', ro, 'bandpass', 620, 0.4, so.casco);
  // Turbina: dos ejes con sus armónicos, un poco desafinados para que no suene a órgano
  const onda_ = l => {
      const re = new Float32Array(l.length + 1),
        im = new Float32Array([0, ...l]);
      return x.createPeriodicWave(re, im);
    },
    tg = gan(0, so.casco),
    tf = fil('lowpass', 5200, 0.6, tg),
    o1 = osc(onda_([1, 0.32, 0.5, 0.12, 0.2, 0, 0.1]), 180, tf),
    o2 = osc(onda_([0.5, 0.1, 0.22, 0.04, 0.08]), 484, tf),
    o3g = gan(0.16, tf),
    o3 = osc('sine', 1300, o3g),
    vib = gan(0),
    oido = fil('lowpass', 6, 0.5, vib);
  ma.connect(oido);
  for (const o of [o1, o2, o3]) vib.connect(o.detune);
  vib.gain.value = 40;
  c.turbina = { g: tg.gain, f: tf.frequency, o: [o1.frequency, o2.frequency, o3.frequency] };
  // Aire contra el casco
  capa('viento', ro, 'bandpass', 420, 0.6, so.casco);
  capa('silbido', bl, 'bandpass', 2600, 0.7, so.casco);
  const sac = gan(0, so.casco),
    am = gan(0.5, sac),
    sf = fil('lowpass', 62, 1.1, am);
  ma.connect(sf);
  const amL = gan(0.5, am.gain);
  osc('sine', 13.3, amL);
  c.sacudida = { g: sac.gain, f: sf.frequency };
  // Cabina: ventilación y electricidad
  capa('cabina', ro, 'lowpass', 520, 0.5, so.casco);
  const zg = gan(0, so.casco);
  osc('triangle', 118, zg);
  c.zumbido = { g: zg.gain };
  // Hiperturbo
  const wg = gan(0, so.casco),
    wf = fil('lowpass', 300, 2, wg),
    w1 = osc('sawtooth', 55, wf),
    w2 = osc('sawtooth', 55.6, wf),
    w3 = osc('sawtooth', 82.8, wf);
  c.hiper = { g: wg.gain, f: wf.frequency, o: [w1.frequency, w2.frequency, w3.frequency] };
  // A pie
  capa('mochila', bl, 'bandpass', 900, 0.45, so.casco);
  capa('mochilaG', ma, 'lowpass', 150, 0.9, so.casco);
  // Naturaleza
  capa('brisa', ro, 'bandpass', 330, 0.5, so.fuera);
  capa('hojas', bl, 'bandpass', 4200, 0.45, so.fuera);
  capa('mar', ro, 'lowpass', 700, 0.5, so.fuera);
  capa('espuma', bl, 'bandpass', 3300, 0.5, so.fuera);
  capa('polvo', bl, 'bandpass', 1500, 0.5, so.fuera);
  // Hasta tres naves o misiles cercanos, cada uno en su sitio
  so.naves = [0, 1, 2].map(() => {
    const p = x.createStereoPanner ? x.createStereoPanner() : gan(1),
      g = gan(0, p),
      b = fil('bandpass', 500, 0.6, g),
      t = gan(0.16, b),
      o = osc('sawtooth', 160, t);
    ro.connect(b);
    p.connect(so.fuera);
    p.connect(so.ecoE);
    return { g: g.gain, f: b.frequency, o: o.frequency, p: p.pan, de: null };
  });
  return so;
};
// Cambia un valor con suavidad, solo si de verdad cambia
const ajustar = (p, v, tc = 0.08) => {
  if (!p) return;
  const a = SO.vals.get(p);
  if (a !== undefined && Math.abs(v - a) <= 1e-4 + Math.abs(a) * 0.008) return;
  SO.vals.set(p, v);
  p.setTargetAtTime(v, ac.currentTime, tc);
};
// Lo que deja pasar el aire: 1 a ras de suelo, 0 en el vacío
const aireSuena = () => Math.min(1, Math.pow(Math.max(0, BD[act_].air * Math.exp(-(C.length() - R) / 8500) - 0.002), 0.4) * 1.05),
  paneo = p => {
    const v = oidoV.copy(p).sub(C),
      l = v.length() || 1;
    return l < 3 ? 0 : Math.max(-0.85, Math.min(0.85, v.dot(oidoX.set(1, 0, 0).applyQuaternion(cq)) / l));
  },
  oidoV = V(),
  oidoX = V(),
  MAXV = 26;
// Toca una grabación. vol volumen · ritmo velocidad · corte agudos máximos en Hz · pan -1 a 1 · tarda segundos · eco cuánto · por camino
const tocar = (k, { vol = 0.3, ritmo = 1, corte = 0, pan = 0, tarda = 0, eco = 0, por = 'fuera', v } = {}) => {
  // Con muchas explosiones a la vez se callan las flojas, nunca lo propio: disparos, pasos y golpes de la nave
  if (!SO || !sound || vol < 0.004 || (por == 'fuera' && SO.voces >= MAXV && vol < 0.3) || SO.voces > MAXV * 1.6) return;
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = grabacion(k, v);
  s.playbackRate.value = ritmo;
  g.gain.value = vol;
  let u = s;
  if (corte && corte < 16000) {
    const f = ac.createBiquadFilter();
    f.frequency.value = corte;
    f.Q.value = 0.4;
    u = u.connect(f);
  }
  u.connect(g);
  let fin = g;
  if (pan && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    fin = g.connect(p);
  }
  fin.connect(SO[por]);
  if (eco && SO.conEco) {
    const e = ac.createGain();
    e.gain.value = eco;
    fin.connect(e).connect(SO.ecoE);
  }
  SO.voces++;
  s.onended = () => {
    SO.voces--;
    fin.disconnect();
  };
  s.start(ac.currentTime + tarda);
};
// ---- Pitidos y barridos ----
const beep = (f, d = 0.12) => {
  if (!SO || !sound) return;
  despertarAudio();
  const t = ac.currentTime,
    g = ac.createGain(),
    o = ac.createOscillator(),
    h = ac.createOscillator(),
    hg = ac.createGain();
  o.frequency.value = f;
  h.frequency.value = f * 2.01;
  hg.gain.value = 0.22;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.055, t + 0.005);
  g.gain.setValueAtTime(0.055, t + d * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.03);
  o.connect(g);
  h.connect(hg).connect(g);
  g.connect(SO.avisos);
  for (const q of [o, h]) {
    q.start(t);
    q.stop(t + d + 0.04);
  }
  o.onended = () => g.disconnect();
};
// Tono que se desliza de f0 a f1. Dos osciladores casi iguales y un filtro que baja con ellos, para que suene a máquina y no a juguete
const barrido = (tipo, f0, f1, d, vol) => {
  if (!SO || !sound || SO.voces > MAXV) return;
  const t = ac.currentTime,
    g = ac.createGain(),
    f = ac.createBiquadFilter(),
    q = v => Math.min(7000, Math.max(160, v * (tipo == 'sine' ? 4 : 2.6)));
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(q(f0), t);
  f.frequency.exponentialRampToValueAtTime(q(f1), t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * 0.62, t + Math.min(0.015, d * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  f.connect(g).connect(SO.casco);
  if (SO.conEco) g.connect(SO.ecoE);
  SO.voces++;
  for (const k of [1, 1.006]) {
    const o = ac.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f0 * k, t);
    o.frequency.exponentialRampToValueAtTime(f1 * k, t + d);
    o.connect(f);
    o.start(t);
    o.stop(t + d + 0.02);
    if (k == 1)
      o.onended = () => {
        SO.voces--;
        g.disconnect();
      };
  }
};
// ---- Combate ----
const ruidoLaser = () =>
    tocar('laser', { vol: mode == 'pie' ? 0.16 : 0.13, ritmo: 0.92 + Math.random() * 0.16, por: 'casco', eco: 0.12 }),
  ruidoMisil = () => tocar('misil', { vol: 0.3, ritmo: 0.9 + Math.random() * 0.2, por: 'casco', eco: 0.2 }),
  ruidoGusano = () => {
    barrido('sine', 60, 900, 1.1, 0.12);
    barrido('sawtooth', 40, 260, 3.6, 0.05);
    tocar('trueno', { vol: 0.3, ritmo: 1.3, por: 'casco' });
  },
  // Una nave que pasa rozando
  ruidoPasada = p => tocar('pasada', { vol: 0.34, ritmo: 0.9 + Math.random() * 0.25, pan: p ? paneo(p) : 0, eco: 0.25 }),
  // Dentro de la nave la barrera del sonido se nota más que se oye
  ruidoEstampido = () => {
    tocar('estampido', { vol: 0.4, por: 'casco', corte: 900 });
    tocar('crujido', { vol: 0.07, por: 'casco', tarda: 0.12 });
  };
// d distancia en metros · r radio de la explosión · p dónde, para oírla en su lado. El sonido tarda lo que le toca: 340 m/s,
// salvo que llego diga que la onda ya está aquí
const ruidoExplosion = (d, r, p, llego) => {
  const vol = Math.min(0.85, (r * 3.2) / (d + 22)),
    aire = aireSuena();
  if (!SO || !sound || vol < 0.012) return;
  const pan = p ? paneo(p) * ss(4, 40, d) : 0,
    tarda = llego || aire < 0.05 ? 0 : Math.min(20, d / AERO.son),
    ritmo = Math.max(0.34, Math.min(1.5, 1.55 - 0.27 * Math.log2(Math.max(1, r / 1.5)))) * (0.92 + Math.random() * 0.16),
    // El aire se come los agudos con la distancia
    corte = 260 + 15000 * Math.exp(-d / 420);
  if (aire < 0.05) {
    // En el vacío solo llega lo que empuja al casco o al suelo
    if (d < r * 9) tocar('explosion', { vol: vol * 0.45, ritmo, corte: 170, por: 'casco' });
    return;
  }
  tocar('explosion', { vol, ritmo, corte, pan, tarda, eco: 0.22 + Math.min(0.5, d / 1600) });
  // Las grandes y las lejanas dejan un retumbo que rueda por el valle
  const ya = ac.currentTime;
  if (r < 9 || vol < 0.05 || (r < 40 && ya - oreja.trueno < 1.4)) return;
  oreja.trueno = ya;
  tocar('trueno', {
    vol: Math.min(0.7, vol * 0.8),
    ritmo: Math.max(0.55, 1.25 - r / 300),
    pan: pan * 0.5,
    tarda: tarda + 0.15,
    corte: 900,
  });
};
// ---- Lo que suena siempre: se ajusta 20 veces por segundo ----
const oreja = {
  t: 0,
  giro: 0, // revoluciones del motor, de 0 a 1: tardan en subir y en bajar
  quema: 0,
  tren: 1,
  posada: true,
  camino: 0,
  paso: 0,
  enAire: false,
  resp: 1,
  toma: true, // toca inspirar
  esfuerzo: 0,
  crujeT: 0,
  aveT: 2,
  grilloT: 1,
  costa: new Float32Array(16).fill(1e5),
  iC: 0,
  calla: 0,
  trueno: -9, // cuándo sonó el último retumbo
};
// Con el juego en pausa el audio se duerme para no gastar; un pitido lo despierta
const despertarAudio = () => {
  oreja.calla = 0;
  if (ac.state == 'suspended') ac.resume?.();
};
const sueloSuena = u => {
  const h = gh(u),
    s = BD[act_].suelo;
  if (aireSuena() < 0.05) return 'traje';
  if (h < -0.25) return 'agua';
  if (s != 'pradera') return s == 'nieve' ? (h < 3 ? 'roca' : 'nieve') : s == 'arena' ? 'arena' : 'roca';
  return h < 5 ? 'arena' : h > 2500 ? 'nieve' : h > 1700 || nrm(u).dot(u) < 0.86 ? 'roca' : 'hierba';
};
// Distancia al mar: mira una dirección cada vez, a cuatro distancias
const mirarCosta = u => {
  const o = oreja,
    i = o.iC++ % 16,
    g = (i / 16) * 6.2832,
    a = tang(u, V(0.3, 0.8, 0.5)),
    b = V().crossVectors(u, a).multiplyScalar(Math.sin(g)).addScaledVector(a, Math.cos(g));
  let d = 1e5;
  for (const m of [40, 130, 330, 800])
    if (
      gh(
        a
          .copy(u)
          .addScaledVector(b, m / R)
          .normalize(),
      ) < 0
    ) {
      d = m;
      break;
    }
  o.costa[i] = d;
};
const aPieSuena = (dt, u) => {
  const o = oreja,
    v = P.v.length(),
    flot = Math.min(1.5, Math.sqrt(9.81 / BD[act_].g) ** 0.5), // en gravedad baja se dan zancadas largas
    zancada = Math.min(4.3, 1 + 0.27 * v) * flot,
    corre = ss(5, 10, v),
    anda = Math.max(0, P.walk - o.camino);
  o.camino = P.walk;
  const pisa = (vol, r = 1) => {
    const s = sueloSuena(u);
    tocar('paso_' + s, {
      vol: vol * { hierba: 0.2, arena: 0.2, nieve: 0.24, roca: 0.2, agua: 0.3, traje: 0.34 }[s],
      ritmo: r * (0.9 + Math.random() * 0.2),
      pan: (o.pie = -(o.pie || 0.12)),
      por: s == 'traje' ? 'casco' : 'fuera',
      eco: 0.05,
    });
  };
  if (P.gnd) {
    if (o.enAire) pisa(1.7, 0.8);
    if (v > 0.4 && anda < 3 && (o.paso += anda) > zancada / 2) {
      o.paso = 0;
      pisa(0.65 + 0.6 * corre, 1 + 0.12 * corre);
    }
  }
  o.enAire = !P.gnd && P.vr < -1.5;
  // Respiración dentro del casco
  const meta = Math.min(1, corre * 0.9 + (P.jet ? 0.25 : 0) + (falta() && ox < 0.25 ? 0.7 : 0));
  o.esfuerzo += (meta - o.esfuerzo) * (1 - Math.exp(-dt / (meta > o.esfuerzo ? 5 : 9)));
  if ((o.resp -= dt) < 0) {
    const e = o.esfuerzo,
      casco = falta() ? 1 : ss(0.35, 0.9, e) * 0.45;
    tocar(o.toma ? 'inhala' : 'exhala', { vol: casco * (0.035 + 0.075 * e), ritmo: 0.85 + 0.75 * e, por: 'casco' });
    o.resp = (o.toma ? 1.35 : 2.1 - 0.6 * e) / (0.85 + 0.75 * e);
    o.toma = !o.toma;
  }
};
const aBordoSuena = (dt, quieto) => {
  const o = oreja,
    casi = Math.abs(S.gear - o.tren) > 0.004;
  // Tren de aterrizaje: motor eléctrico y golpe al quedar fijo
  if (casi && !o.mueve) tocar('servo', { vol: 0.1, por: 'casco', ritmo: 0.95 + Math.random() * 0.1 });
  if (!casi && o.mueve) tocar('golpe', { vol: 0.16, por: 'casco', ritmo: 1.1 });
  o.mueve = casi;
  o.tren = S.gear;
  if (S.land && !o.posada) {
    tocar('golpe', { vol: 0.42, por: 'casco', ritmo: 0.7 });
    tocar('servo', { vol: 0.05, por: 'casco', ritmo: 0.6, tarda: 0.25 });
  }
  if (quieto) return;
  // La estructura cruje con la carga, y más cuanto más rápido cambia
  const carga = ss(4.2, 9, Math.abs(AERO.g)) + AERO.transonico * 0.3;
  if ((o.crujeT -= dt * (0.15 + carga * 2.2)) < 0 && carga > 0.08) {
    o.crujeT = 0.5 + Math.random() * 1.6;
    tocar('crujido', {
      vol: 0.03 + 0.1 * Math.min(1, carga),
      ritmo: 0.7 + Math.random() * 0.6,
      por: 'casco',
      pan: Math.random() - 0.5,
    });
  }
  // Con mucha carga el piloto respira a golpes
  if ((o.resp -= dt) < 0 && AERO.g > 5.5) {
    tocar(o.toma ? 'inhala' : 'exhala', { vol: 0.06, ritmo: 1.9, por: 'casco' });
    o.resp = o.toma ? 0.5 : 1.1;
    o.toma = !o.toma;
  }
};
const naturaleza = (dt, t, aire, cerca, u) => {
  const c = SO.capas,
    o = oreja,
    w = BD[act_],
    vivo = w.flora == 'bosque' || w.flora == 'eden' || (w.respirable && w.suelo == 'pradera'),
    dia = 1 - U.lamp.value,
    // Rachas lentas
    r = 0.6 + 0.25 * Math.sin(t * 0.31) + 0.2 * Math.sin(t * 0.83 + 2) * Math.sin(t * 0.17),
    fuera = aire * cerca;
  ajustar(c.brisa.g, fuera * (0.05 * r + WX.g * 0.42), 0.35);
  ajustar(c.brisa.f, 260 + 220 * r + 420 * WX.g, 0.4);
  ajustar(c.hojas.g, vivo ? fuera * 0.011 * r * r * 1.6 : 0, 0.3);
  ajustar(c.polvo.g, fuera * WX.g * 0.13, 0.3);
  if (w.sea && cerca > 0) {
    mirarCosta(u);
    const d = Math.min(...o.costa),
      k = fuera * (gh(u) < 0 ? 0.8 : d < 1e4 ? 1 / (1 + (d / 130) ** 1.4) : 0),
      // Olas que llegan, rompen y se retiran
      ola = Math.max(0, Math.sin(t * 0.68) * 0.6 + Math.sin(t * 0.41 + 1.3) * 0.4),
      rompe = Math.max(0, Math.sin(t * 0.68 - 0.7)) ** 3;
    ajustar(c.mar.g, k * (0.07 + 0.16 * ola), 0.25);
    ajustar(c.mar.f, 420 + 700 * ola, 0.3);
    ajustar(c.espuma.g, k * (0.004 + 0.035 * rompe), 0.3);
  } else {
    ajustar(c.mar.g, 0, 0.4);
    ajustar(c.espuma.g, 0, 0.4);
  }
  if (!vivo || fuera < 0.3) return;
  const alto = gh(u);
  if (dia > 0.5 && alto < 1800 && (o.aveT -= dt) < 0) {
    o.aveT = 0.8 + Math.random() ** 2 * 7;
    tocar('ave', {
      vol: fuera * (0.012 + 0.05 * Math.random() ** 2),
      ritmo: 0.88 + Math.random() * 0.24,
      pan: Math.random() * 1.6 - 0.8,
      eco: 0.5,
      corte: 5200 + Math.random() * 6000,
    });
  }
  if (dia < 0.35 && alto < 1500 && (o.grilloT -= dt) < 0) {
    o.grilloT = 0.28 + Math.random() * 0.25;
    const i = Math.random() < 0.6 ? 0 : 1;
    tocar('grillo', { vol: fuera * (i ? 0.012 : 0.02), v: i, pan: i ? 0.55 : -0.4 });
  }
};
// Las tres fuentes más cercanas: cazas, compañeros, drones, la nodriza y los misiles
const navesCerca = aire => {
  const l = [];
  for (const g of [drones, aliados, cohetes]) for (const d of g) l.push([d.p.distanceTo(C), d]);
  if (nodriza) l.push([nodriza.p.distanceTo(C) / 4, nodriza]);
  l.sort((a, b) => a[0] - b[0]);
  const yo = mode == 'nave' ? S.v : P.v;
  SO.naves.forEach((n, i) => {
    const q = l[i];
    if (!q || aire < 0.03 || q[0] > 1400) return ajustar(n.g, 0, 0.15);
    const [d, o] = q,
      dron = o.nave === false,
      misil = o.vr && o.t !== undefined,
      // Efecto Doppler con la velocidad a la que se acerca
      ve = o.v ? -oidoV.copy(o.v).sub(yo).dot(oidoX.copy(o.p).sub(C).normalize()) : 0,
      k = Math.max(0.55, Math.min(1.7, AERO.son / (AERO.son - Math.max(-260, Math.min(140, ve)))));
    ajustar(n.g, aire * (dron ? 0.13 / (1 + (d / 14) ** 1.3) : (misil ? 0.2 : 0.3) / (1 + (d / 70) ** 1.35)), 0.07);
    ajustar(n.f, (dron ? 900 : misil ? 1500 : o == nodriza ? 120 : 420) * k * (0.5 + 0.5 * Math.exp(-d / 500)), 0.06);
    ajustar(n.o, (dron ? 210 : misil ? 420 : o == nodriza ? 38 : o.pesado ? 92 : 150) * k, 0.06);
    ajustar(n.p, paneo(o.p), 0.05);
  });
};
const hum = (dt = 0.016) => {
  if (!SO) return;
  const o = oreja,
    on = sound && play;
  if (!on) {
    ajustar(SO.total.gain, 0, 0.06);
    if (ac.state == 'running' && (o.calla += dt) > 1.5) ac.suspend?.();
    return;
  }
  if (o.calla) despertarAudio();
  if ((o.t += dt) < 0.05) return;
  dt = o.t;
  o.t = 0;
  o.reloj = (o.reloj || 0) + dt;
  const nave = mode == 'nave',
    t = o.reloj,
    u = up(C),
    alt = C.length() - R,
    agl = alt - gr0(u),
    aire = aireSuena(),
    denso = Math.min(1, AERO.rho),
    c = SO.capas,
    dentro = nave && first,
    turbo = nave && !S.land && (key.ShiftLeft || key.ShiftRight) && S.thr > 0.1,
    viaja = nave && (cru || libre || !!gus);
  // El eco se quita en calidad baja
  const ce = calidad().detalle > 0;
  if (ce != SO.conEco) {
    SO.conEco = ce;
    ce ? SO.ecoE.connect(SO.eco) : SO.ecoE.disconnect();
  }
  ajustar(SO.total.gain, 1, 0.1);
  ajustar(SO.fueraG.gain, aire * (dentro ? 0.55 : 1), 0.15);
  ajustar(SO.fuera.frequency, (dentro ? 2600 : 18000) * (0.05 + 0.95 * aire) + 120, 0.15);
  // En el vacío el motor solo se oye por la estructura: grave y apagado
  ajustar(SO.casco.frequency, dentro ? 1400 + 6500 * aire : 480 + 17500 * aire, 0.15);
  ajustar(SO.ecoG.gain, 0.3 * (agl < 400 ? 1 : 0.4), 0.3);
  // ---- Motor ----
  // Al bajar de la nave el motor se apaga poco a poco y se oye desde donde esté
  const lejos = nave ? 1 : aire / (1 + (S.p.distanceTo(C) / 9) ** 1.4),
    metaG = nave ? (S.land ? 0.16 : 0.3 + 0.7 * Math.max(S.thr, S.auto || key.Space ? 0.3 : 0)) : 0,
    sube = metaG > o.giro;
  o.giro += (metaG - o.giro) * (1 - Math.exp(-dt / (nave ? (sube ? 0.55 : 0.85) : 2.4)));
  o.quema += ((turbo ? 1 : 0) - o.quema) * (1 - Math.exp(-dt / (turbo ? 0.18 : 0.35)));
  const g = o.giro * (viaja ? 0.5 : 1),
    em = Math.max(0, (g - 0.1) / 0.9),
    q = o.quema;
  ajustar(c.rugido.g, lejos * (0.016 * ss(0, 0.15, g) + 0.13 * em ** 1.5 + 0.13 * q));
  ajustar(c.rugido.f, 150 + 260 * em + 120 * q);
  ajustar(c.escape.g, lejos * (0.08 * ss(0, 0.15, g) + 0.28 * em ** 1.2 + 0.36 * q));
  ajustar(c.escape.f, 62 + 50 * em + 36 * q);
  ajustar(c.siseo.g, lejos * (0.004 * ss(0, 0.1, g) + 0.028 * em ** 2 + 0.02 * q) * (dentro ? 0.4 : 1));
  ajustar(c.siseo.f, 1700 + 2200 * em);
  // El posquemador petardea
  ajustar(c.quemador.g, lejos * q * (0.16 + 0.1 * Math.random()), 0.03);
  ajustar(c.turbina.g, lejos * (0.014 * ss(0.01, 0.2, g) + 0.016 * em) * (dentro ? 0.7 : 1), 0.1);
  ajustar(c.turbina.f, 1500 + 4200 * em, 0.1);
  const f1 = 52 + 235 * g;
  ajustar(c.turbina.o[0], f1, 0.06);
  ajustar(c.turbina.o[1], f1 * 2.69, 0.06);
  ajustar(c.turbina.o[2], f1 * 7.13, 0.06);
  // ---- Aire ----
  const pq = nave && !S.land && !viaja ? Math.min(1, Math.sqrt(AERO.q / 90)) : 0,
    M = AERO.mach;
  ajustar(c.viento.g, pq * 0.15 * (dentro ? 0.75 : 1) + (nave && !viaja ? heatV * 0.3 : 0));
  ajustar(c.viento.f, 240 + 620 * pq + 160 * Math.min(2, M));
  ajustar(c.silbido.g, pq * pq * 0.034 * (1 + 0.8 * ss(8, 20, Math.abs(AERO.aoa))));
  ajustar(c.silbido.f, 1700 + 1500 * pq);
  ajustar(c.sacudida.g, nave ? AERO.sacudida * 0.85 * Math.max(denso, heatV) : 0, 0.05);
  ajustar(c.cabina.g, nave ? 0.05 + (1 - aire) * 0.05 : 0, 0.3);
  ajustar(c.zumbido.g, nave ? 0.0035 + (1 - aire) * 0.004 : 0, 0.3);
  // ---- Hiperturbo ----
  const hi = nave ? (hyp ? 1 : libre ? 0.9 : cru ? 0.35 : gus ? 0.8 : 0) : 0,
    hv = ss(3, 10, Math.log10(1 + S.v.length()));
  ajustar(c.hiper.g, hi * 0.075, 0.25);
  ajustar(c.hiper.f, 170 + 900 * hi * hv, 0.3);
  const hf = 38 + 44 * hv * hi;
  ajustar(c.hiper.o[0], hf, 0.4);
  ajustar(c.hiper.o[1], hf * 1.011, 0.4);
  ajustar(c.hiper.o[2], hf * 1.505, 0.4);
  // ---- A pie ----
  const jet = !nave && P.jet;
  ajustar(c.mochila.g, jet ? 0.085 * (0.35 + 0.65 * aire) : 0, jet ? 0.04 : 0.12);
  ajustar(c.mochila.f, jet ? 760 + 300 * Math.random() : 500, 0.06);
  ajustar(c.mochilaG.g, jet ? 0.42 : 0, jet ? 0.04 : 0.15);
  if (nave) {
    aBordoSuena(dt, S.land);
    o.camino = P.walk;
  } else aPieSuena(dt, up(P.p));
  o.posada = S.land;
  // En la nave la naturaleza solo se oye posada o casi parada cerca del suelo
  naturaleza(dt, t, aire, (1 - ss(40, 320, agl)) * (nave ? (S.land ? 0.5 : 0) : 1), u);
  navesCerca(aire);
};
modulo({ dibujar: hum });
