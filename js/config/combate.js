// COMBATE: números de armas y enemigos. vida en puntos, distancias en metros, tiempos en segundos.
// El daño al jugador es una fracción: 0.1 quita el 10 % de la salud o del casco.
const COMBATE = {
  laser: { cadencia: 0.12, pie: { dano: 1, alcance: 350, ayuda: 0.045 }, nave: { dano: 2, alcance: 3000, ayuda: 0.12 } },
  // radio es el del cráter; la onda expansiva llega al doble
  misil: { cadencia: 0.7, maximo: 6, recarga: 4, pie: { dano: 12, radio: 7, vel: 90 }, nave: { dano: 14, radio: 13, vel: 420 } },
  dron: { vida: 4, premio: 3, danoPie: 0.1, danoNave: 0.05 },
  oleada: { primera: 40, minimo: 35, maximo: 65, dronesMax: 5 },
  // Construcciones del puesto enemigo: posición respecto a su centro, vida, tamaño y cráter al explotar
  puesto: [
    { tipo: 'radar', x: 0, z: 0, vida: 14, r: 5, alto: 4, crater: 9, premio: 10 },
    { tipo: 'cupula', x: -24, z: 6, vida: 12, r: 5, alto: 2, crater: 9, premio: 8 },
    { tipo: 'cupula', x: 20, z: 20, vida: 12, r: 5, alto: 2, crater: 9, premio: 8 },
    { tipo: 'tanque', x: -12, z: -16, vida: 3, r: 2.4, alto: 2, crater: 11, premio: 4 },
    { tipo: 'tanque', x: -7, z: -19, vida: 3, r: 2.4, alto: 2, crater: 11, premio: 4 },
    { tipo: 'tanque', x: 13, z: 4, vida: 3, r: 2.4, alto: 2, crater: 11, premio: 4 },
    { tipo: 'torreta', x: 28, z: -18, vida: 9, r: 2.2, alto: 2, crater: 6, premio: 6 },
    { tipo: 'torreta', x: -30, z: -14, vida: 9, r: 2.2, alto: 2, crater: 6, premio: 6 },
  ],
  torreta: { alcancePie: 220, alcanceNave: 800, espera: 1.4 },
  premioPuesto: 30,
  crateresMax: 60,
};
