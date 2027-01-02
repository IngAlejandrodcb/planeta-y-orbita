// GRÁFICOS: qué se activa en cada calidad. El jugador la elige en el menú; "auto" usa alta en ordenador y media en móvil.
//   sombras: lado del mapa de sombras (0 = sin sombras) · msaa: suavizado de bordes · brillo: resplandor de lo muy luminoso
//   hierba: matas alrededor del jugador, por lado · flora: radio en celdas · pixeles: resolución máxima por píxel de pantalla
//   nubes: 0 = planas, 1 a 3 = con volumen, de menos a más detalle · ao: sombras de contacto · rayos: rayos de sol y destellos de la lente
//   detalle: 0 a 3, detalle general de suelo, agua, fuego y humo
const CALIDAD = {
  ultra: {
    sombras: 4096,
    msaa: 4,
    brillo: true,
    hierba: 140,
    flora: 28,
    pixeles: 2,
    nubes: 3,
    ao: true,
    rayos: true,
    detalle: 3,
  },
  alta: {
    sombras: 2048,
    msaa: 4,
    brillo: true,
    hierba: 110,
    flora: 22,
    pixeles: 1.5,
    nubes: 2,
    ao: true,
    rayos: true,
    detalle: 2,
  },
  media: {
    sombras: 1024,
    msaa: 2,
    brillo: true,
    hierba: 64,
    flora: 18,
    pixeles: 1.25,
    nubes: 1,
    ao: false,
    rayos: true,
    detalle: 1,
  },
  baja: { sombras: 0, msaa: 0, brillo: false, hierba: 0, flora: 13, pixeles: 1, nubes: 0, ao: false, rayos: false, detalle: 0 },
};
// En automático, si el juego va lento baja un nivel (ver nucleo/bucle.js)
let nivelAuto = matchMedia('(pointer:coarse)').matches ? 1 : 0;
const calidad = () => CALIDAD[cfg.graf] || CALIDAD[['alta', 'media', 'baja'][nivelAuto]];
