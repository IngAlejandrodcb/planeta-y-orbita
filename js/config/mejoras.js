// MEJORAS: minerales y lo que se puede fabricar con ellos en el taller de la nave.
// Cada mundo indica su mineral en config/mundos.js.
const MINERALES = {
  hierro: { n: 'Hierro', color: '#ff8a5c' },
  titanio: { n: 'Titanio', color: '#b9c7ff' },
  cobre: { n: 'Cobre', color: '#ffc02e' },
  criolita: { n: 'Criolita', color: '#5ce9ff' },
};
//   valores: el primero es sin mejorar y después uno por nivel · costes: uno por nivel · dato(valor): texto del taller
// En el juego se consulta con mejora('oxigeno'), que devuelve el valor del nivel actual.
const porMas = (que, v) => que + (v == 1 ? ' normal' : ' +' + Math.round((v - 1) * 100) + ' %');
const alcance = v => 100 + v * 20; // metros a los que se detecta una veta
const MEJORAS = {
  oxigeno: {
    grupo: 'Traje',
    n: 'Tanque de oxígeno',
    valores: [180, 270, 360, 480],
    costes: [{ hierro: 10 }, { hierro: 15, titanio: 15 }, { cobre: 25, criolita: 20 }],
    dato: v => (v / 60).toLocaleString('es') + ' min de aire',
  },
  jetpack: {
    grupo: 'Traje',
    n: 'Jetpack',
    valores: [1, 1.5, 2.2, 3],
    costes: [{ hierro: 15 }, { titanio: 20, cobre: 10 }, { cobre: 20, criolita: 25 }],
    dato: v => porMas('Duración', v),
  },
  botas: {
    grupo: 'Traje',
    n: 'Botas',
    valores: [1, 1.2, 1.4, 1.65],
    costes: [{ hierro: 10 }, { hierro: 20, cobre: 15 }, { titanio: 25, criolita: 15 }],
    dato: v => porMas('Velocidad a pie', v),
  },
  motor: {
    grupo: 'Nave',
    n: 'Motor',
    valores: [1, 1.25, 1.5, 1.8],
    costes: [{ hierro: 20 }, { hierro: 20, titanio: 25 }, { titanio: 30, criolita: 30 }],
    dato: v => porMas('Velocidad de vuelo', v),
  },
  blindaje: {
    grupo: 'Nave',
    n: 'Blindaje',
    valores: [1, 1.5, 2.2, 3.5],
    costes: [{ hierro: 15 }, { titanio: 25 }, { titanio: 30, cobre: 30 }],
    dato: v => (v == 1 ? 'Daño normal' : '−' + Math.round((1 - 1 / v) * 100) + ' % de daño'),
  },
  extractor: {
    grupo: 'Nave',
    n: 'Extractor y escáner',
    valores: [5, 8, 12, 16],
    costes: [{ hierro: 10 }, { hierro: 15, cobre: 15 }, { titanio: 20, criolita: 20 }],
    dato: v => v + ' por veta, las detecta a ' + alcance(v) + ' m',
  },
};
