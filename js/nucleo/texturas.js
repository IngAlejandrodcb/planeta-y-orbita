// TEXTURAS: prepara las fotos de datos/texturas.js y el ruido en 3D para el shader del terreno. Hasta que cargan, el suelo se ve liso.
const ladoSuelo = calidad().detalle > 1 ? 1024 : 512, // se decide al abrir el juego, como el filtrado de lado
  filtroSuelo = [1, 2, 4, 8][calidad().detalle],
  opcionesTex = t => {
    t.format = T.RGBAFormat;
    t.type = T.UnsignedByteType;
    t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  },
  capasTex = (lado, datos) => {
    const t = opcionesTex(new T.DataArrayTexture(datos, lado, lado, TEXTURAS.capas.length));
    t.anisotropy = Math.min(filtroSuelo, ren.capabilities.getMaxAnisotropy());
    return t;
  },
  capaLisa = () => capasTex(1, new Uint8Array(TEXTURAS.capas.length * 4).fill(171));
// Color: variación del color, en raíz cuadrada (rgb) · Forma: inclinación a lo ancho y a lo alto (r, g), altura (b), claridad de la foto (a)
const texColor = { value: capaLisa() },
  texForma = {
    value: capasTex(
      1,
      new Uint8Array(TEXTURAS.capas.length * 4).fill(128).map((v, i) => (i % 4 == 3 ? 171 : v)),
    ),
  },
  alCargar = []; // funciones que reciben un lienzo con las fotos de color, una bajo otra (1 roca, 5 corteza), cuando están listas
{
  const L = ladoSuelo,
    n = TEXTURAS.capas.length,
    color = new Uint8Array(L * L * 4 * n),
    forma = new Uint8Array(L * L * 4 * n),
    pixeles = (src, fin) => {
      const i = new Image();
      i.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = L;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(i, 0, 0, L, L);
        fin(x.getImageData(0, 0, L, L).data, i);
      };
      i.src = src;
    };
  let faltan = n * 2;
  const listo = () => {
    if (--faltan) return;
    for (let i = 0; i < forma.length; i += 4) forma[i + 3] = color[i] * 0.3 + color[i + 1] * 0.5 + color[i + 2] * 0.2;
    texColor.value = capasTex(L, color);
    texForma.value = capasTex(L, forma);
  };
  TEXTURAS.capas.forEach((k, z) => {
    const o = z * L * L * 4;
    pixeles(k.color, (d, foto) => {
      color.set(d, o);
      if (k.nombre == 'roca') fotosFlora(foto);
      listo();
    });
    // La inclinación sale de la diferencia de altura entre píxeles vecinos
    pixeles(k.alto, d => {
      const s = (k.rel * (L / 1024) * 90) / 510;
      for (let y = 0; y < L; y++) {
        const a = ((y + L - 1) % L) * L,
          b = ((y + 1) % L) * L;
        for (let x = 0; x < L; x++) {
          const p = y * L + x,
            q = o + p * 4;
          forma[q] = Math.max(0, Math.min(255, 128 - (d[(y * L + ((x + 1) % L)) * 4] - d[(y * L + ((x + L - 1) % L)) * 4]) * s));
          forma[q + 1] = Math.max(0, Math.min(255, 128 - (d[(b + x) * 4] - d[(a + x) * 4]) * s));
          forma[q + 2] = d[p * 4];
        }
      }
      listo();
    });
  });
  const fotosFlora = roca => {
    const l = TEXTURAS.lado,
      c = document.createElement('canvas'),
      x = c.getContext('2d'),
      i = new Image();
    c.width = l;
    c.height = l * 6;
    x.drawImage(roca, 0, l, l, l);
    i.onload = () => {
      x.drawImage(i, 0, 5 * l, l, l);
      alCargar.forEach(f => f(c));
    };
    i.src = TEXTURAS.corteza;
  };
}
// Ruido en 3D que se repite sin costuras: hacia dónde sube un relieve con crestas (rgb) y un valor suave (a).
// Una sola lectura da tres tamaños de detalle; el shader del terreno lo usa a escalas de metros a miles de kilómetros.
const texRuido = (() => {
  const L = 64,
    d = new Float32Array(L * L * L * 4),
    g = [];
  let s = 20011;
  const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [C, am] of [
    [4, 1],
    [8, 0.5],
    [16, 0.25],
  ]) {
    for (let i = 0; i < C * C * C * 3; i += 3) {
      const z = az() * 2 - 1,
        a = az() * 6.2832,
        r = Math.sqrt(1 - z * z);
      g[i] = r * Math.cos(a) * 1.5;
      g[i + 1] = r * Math.sin(a) * 1.5;
      g[i + 2] = z * 1.5;
    }
    const eje = Array.from({ length: L }, (_, i) => {
      const p = ((i + 0.5) * C) / L,
        c = Math.floor(p),
        t = p - c;
      return [c, (c + 1) % C, t, t * t * t * (t * (t * 6 - 15) + 10), 30 * t * t * (t - 1) * (t - 1)];
    });
    for (let z = 0, o = 0; z < L; z++)
      for (let y = 0; y < L; y++)
        for (let x = 0; x < L; x++, o += 4) {
          let v = 0,
            vx = 0,
            vy = 0,
            vz = 0;
          const X = eje[x],
            Y = eje[y],
            Z = eje[z];
          for (let c = 0; c < 8; c++) {
            const a = c & 1,
              b = (c >> 1) & 1,
              e = c >> 2,
              q = (X[a] + C * (Y[b] + C * Z[e])) * 3,
              wx = a ? X[3] : 1 - X[3],
              wy = b ? Y[3] : 1 - Y[3],
              wz = e ? Z[3] : 1 - Z[3],
              n = g[q] * (X[2] - a) + g[q + 1] * (Y[2] - b) + g[q + 2] * (Z[2] - e);
            v += wx * wy * wz * n;
            vx += wx * wy * wz * g[q] + (a ? X[4] : -X[4]) * wy * wz * n;
            vy += wx * wy * wz * g[q + 1] + (b ? Y[4] : -Y[4]) * wx * wz * n;
            vz += wx * wy * wz * g[q + 2] + (e ? Z[4] : -Z[4]) * wx * wy * n;
          }
          // Cresta donde el ruido pasa por cero
          const k = (-v / Math.sqrt(v * v + 0.004)) * (1 - Math.min(1, Math.abs(v))) * am * C * 0.25;
          d[o] += vx * k;
          d[o + 1] += vy * k;
          d[o + 2] += vz * k;
          d[o + 3] += v * am;
        }
  }
  const u = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i++) u[i] = Math.max(0, Math.min(255, 127.5 + d[i] * (i % 4 == 3 ? 150 : 62)));
  return opcionesTex(new T.Data3DTexture(u, L, L, L));
})();
