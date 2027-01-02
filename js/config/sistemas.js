// SISTEMAS: estrellas a las que se viaja por agujero de gusano. Cada mundo indica la suya con "sis" (config/mundos.js).
//   luz: color con el que ilumina · sol: radio de la estrella en el cielo, en radianes (el Sol real visto desde la Tierra: 0.0047) · color: en el mapa y en el agujero de gusano · agujero: en vez de estrella hay un agujero negro (ver nave/agujeronegro.js) · x y: posición en el mapa de estrellas (0 a 100)
const SISTEMAS = [
  { n: 'Hogar', tipo: 'Enana amarilla', color: '#ffe2a8', luz: [1, 1, 1], sol: 0.0047, x: 20, y: 62 },
  { n: 'Ígnea', tipo: 'Enana roja', color: '#ff6b45', luz: [1.15, 0.62, 0.42], sol: 0.009, x: 43, y: 26 },
  { n: 'Zafiro', tipo: 'Gigante azul', color: '#74a8ff', luz: [0.72, 0.9, 1.35], sol: 0.0062, x: 66, y: 68 },
  { n: 'Áurea', tipo: 'Gigante naranja', color: '#ffb02e', luz: [1.25, 0.92, 0.55], sol: 0.0135, x: 86, y: 30 },
  { n: 'Abismo', tipo: 'Agujero negro', color: '#ff9a3c', luz: [1.15, 0.78, 0.5], x: 90, y: 74, agujero: { rs: 2e7, dist: 46 } },
];
