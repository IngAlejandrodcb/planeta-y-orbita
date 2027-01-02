// BASE: motor 3D, escena, uniformes compartidos y registro de módulos.
// Glosario: T Three.js · V vector · U uniformes de los shaders · BD lista de mundos · act_ mundo activo · R su radio
// C cámara (respecto al centro del mundo activo) · BP posición de cada mundo · use(i) prepara las fórmulas del mundo i
const $ = i => document.getElementById(i),
  T = window.THREE;
if (!T) {
  $('msg').textContent = 'No se pudo cargar el motor 3D. Revisa la conexión y recarga la página.';
  throw Error('three');
}
// Una función nueva del juego se registra con modulo({...}). Todos los ganchos son opcionales:
//   simular(dt) cada paso · aPie(dt) / enNave(dt) según el modo · dibujar(dt,t) cada fotograma · interfaz(aPie) 10 veces por segundo
//   camara(dt) con la cámara ya colocada (C y cq), para sumarle vibraciones
//   accion(tecla) al pulsar una tecla de ACCION o un botón táctil
//   datos(aPie) filas extra para el marcador: [[nombre, valor]]
//   guardar() devuelve datos para la partida · cargar(datos) · reiniciar() al empezar de nuevo
const MODULOS = [],
  modulo = m => MODULOS.push(m),
  avisar = (gancho, ...x) => {
    for (const m of MODULOS) m[gancho]?.(...x);
  };
const BD = MUNDOS,
  { setHoyos, colorSuelo, setB, N, hei, dirOf, build, pn, ss, hash, PALETA, ribera, arbolado: arboladoDe } = crearRelieve(MUNDOS);
let R = BD[0].R;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let ren;
try {
  ren = new T.WebGLRenderer({ canvas: $('c'), antialias: false, logarithmicDepthBuffer: true });
} catch (e) {
  $('msg').textContent = 'Este navegador no tiene WebGL 2, necesario para jugar.';
  throw e;
}
ren.toneMapping = T.NoToneMapping; // el brillo se ajusta al final, en nucleo/imagen.js
let ratio = Math.min(devicePixelRatio || 1, calidad().pixeles);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.1, 1e12),
  sun = V(0.35, 0.55, 0.76).normalize();
const own = i => {
  const b = BD[i];
  return {
    H: { value: 0 },
    Up: { value: V(0, 1, 0) },
    R: { value: b.R / 1000 },
    ar: { value: b.air },
    af: { value: 1 },
    bR: { value: V(...b.bR) },
    wat: { value: V(...b.wat) },
    fa: { value: 1 },
  };
};
let act_ = 0;
const BP = BD.map(b => V(...b.p)),
  use = i => {
    setB(i);
    R = BD[i].R;
  };
const U = {
  ds: { value: new T.Vector4() },
  sk: { value: 0 },
  au: { value: 0 },
  tm: { value: 0 },
  cf: { value: 1 },
  ...own(0),
  cl: { value: 1 },
  sun: { value: sun },
  sh: { value: [new T.Vector4(), new T.Vector4()] },
  lamp: { value: 0 },
  smap: { value: null }, // mapa de sombras, su matriz y si está activo (nucleo/luz.js)
  smat: { value: new T.Matrix4() },
  son: { value: 0 },
  scas: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, // zonas de sombra y luz del casco (nucleo/luz.js)
  cal: { value: 1 }, // 0 = suelo y agua simplificados (calidad baja)
  bh: { value: new T.Vector4() }, // agujero negro: posición en radios y si existe
  bn: { value: V(0, 1, 0) }, // eje de su disco
  ip: { value: new T.Matrix4() },
  cp: { value: V() },
  cz: { value: V() },
  solc: { value: V(1, 1, 1) }, // color de la estrella
  solz: { value: V(1, 1, 1) }, // luz directa del sol ahora mismo: 1 al mediodía, roja al ponerse, 0 de noche (nucleo/dibujo.js)
  cie: { value: 0 }, // cambia las estrellas del fondo según el sistema
  gu: { value: 0 }, // agujero de gusano: radio de entrada, radio de salida, velocidad y color
  gv: { value: 0 },
  gm: { value: 5 },
  gc: { value: V(1, 1, 1) },
  nub: { value: new T.Vector4(1.5, 5, 1, 0) }, // nubes (mundo/nubes.js): base, techo, cantidad y si hay
  hue: { value: new T.Vector4() }, // claro que abre en las nubes la bomba atómica: centro y radio en km (juego/apocalipsis.js)
  mapaN: { value: null }, // mapa de su sombra, y dónde está
  lugN: { value: new T.Vector4(0, 0, 0, 4) },
  moj: { value: new T.Vector2() }, // suelo y plantas: cuánto están mojados, de 0 a 1, y luz del relámpago (juego/lluvia.js)
  fuP: { value: [...Array(4)].map(() => new T.Vector4()) }, // explosiones que alumbran: posición y tamaño, color y cuántas hay (juego/fuego.js)
  fuC: { value: [...Array(4)].map(() => V()) },
  fuN: { value: 0 },
};
const ld = '#include <common>\n#include <logdepthbuf_pars_vertex>\n',
  lf = '#include <common>\n#include <logdepthbuf_pars_fragment>\n',
  // Luz de las explosiones que llega a un punto p (metros respecto a la cámara) con normal n
  glLuces =
    'uniform vec4 fuP[4];uniform vec3 fuC[4];uniform float fuN;vec3 luzF(vec3 p,vec3 n){vec3 o=vec3(0);for(int i=0;i<4;i++){if(float(i)>=fuN)break;vec3 q=fuP[i].xyz-p;float d=dot(q,q)+.01;o+=fuC[i]*max(dot(n,q)/sqrt(d)*.9+.1,0.)/(d+fuP[i].w);}return o;}\n';
