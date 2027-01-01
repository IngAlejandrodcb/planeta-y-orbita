// MEJORAS: minerales y lo que se puede fabricar con ellos en el taller de la nave.
// Cada mundo indica su mineral en config/mundos.js.
const MINERALES = {
  hierro: { n: 'Hierro', color: '#ff8a5c' },
  titanio: { n: 'Titanio', color: '#b9c7ff' },
  cobre: { n: 'Cobre', color: '#ffc02e' },
  criolita: { n: 'Criolita', color: '#5ce9ff' },
};
//   valores: el primero es sin mejorar y después uno por nivel · costes: uno por nivel · dato(valor): texto del taller
// Referencia para los costes: corriendo se saca una veta cada 11 s. Cada mejora de nivel 1 pide 1-2 vetas, de nivel 2 unas 5-7 y de nivel 3 unas 8-11,
// si el extractor se mejora primero (por eso es barato); si se deja para el final, hasta 14.
// En el juego se consulta con mejora('oxigeno'), que devuelve el valor del nivel actual.
const porMas = (que, v) => que + (v == 1 ? ' normal' : ' +' + Math.round((v - 1) * 100) + ' %');
const alcance = v => 100 + v * 20; // metros a los que se detecta una veta
const MEJORAS = {
  oxigeno: {
    grupo: 'Traje',
    n: 'Tanque de oxígeno',
    valores: [180, 270, 360, 480],
    costes: [{ hierro: 10 }, { hierro: 20, titanio: 35 }, { cobre: 60, criolita: 70 }],
    dato: v => (v / 60).toLocaleString('es') + ' min de aire',
  },
  jetpack: {
    grupo: 'Traje',
    n: 'Jetpack',
    valores: [1, 1.5, 2.2, 3],
    costes: [{ hierro: 15 }, { titanio: 35, cobre: 25 }, { cobre: 60, criolita: 80 }],
    dato: v => porMas('Duración', v),
  },
  botas: {
    grupo: 'Traje',
    n: 'Botas',
    valores: [1, 1.2, 1.4, 1.65],
    costes: [{ hierro: 10 }, { hierro: 25, cobre: 35 }, { titanio: 70, criolita: 60 }],
    dato: v => porMas('Velocidad a pie', v),
  },
  motor: {
    grupo: 'Nave',
    n: 'Motor',
    valores: [1, 1.25, 1.5, 1.8],
    costes: [{ hierro: 20 }, { hierro: 25, titanio: 45 }, { titanio: 80, criolita: 90 }],
    dato: v => porMas('Velocidad de vuelo', v),
  },
  blindaje: {
    grupo: 'Nave',
    n: 'Blindaje',
    valores: [1, 1.5, 2.2, 3.5],
    costes: [{ hierro: 15 }, { titanio: 60 }, { titanio: 80, cobre: 80 }],
    dato: v => (v == 1 ? 'Daño normal' : '−' + Math.round((1 - 1 / v) * 100) + ' % de daño'),
  },
  extractor: {
    grupo: 'Nave',
    n: 'Extractor y escáner',
    valores: [5, 8, 12, 16],
    costes: [{ hierro: 10 }, { hierro: 20, cobre: 25 }, { titanio: 40, criolita: 50 }],
    dato: v => v + ' por veta, las detecta a ' + alcance(v) + ' m',
  },
};
