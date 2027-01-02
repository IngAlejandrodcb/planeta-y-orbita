// COMBATE: números de armas y enemigos. vida en puntos, distancias en metros, tiempos en segundos.
// El daño al jugador es una fracción: 0.1 quita el 10 % de la salud o del casco.
// Armas en el orden del teclado numérico. El nombre corto sale en pantalla.
const ARMAS = [
  ['laser', 'Láser'],
  ['misil', 'Misil'],
  ['enjambre', 'Enjambre'],
  ['nuclear10', 'Atómica ×10'],
  ['nuclear100', 'Atómica ×100'],
  ['nuclear10000', 'Atómica ×10000'],
  ['meteoros', 'Meteoros ×1000'],
  ['orbital', 'Rayo orbital'],
  ['gravedad', 'Agujero negro'],
];
const COMBATE = {
  laser: { cadencia: 0.12, pie: { dano: 1, alcance: 350, ayuda: 0.045 }, nave: { dano: 2, alcance: 3000, ayuda: 0.12 } },
  // radio es el del cráter; la onda expansiva llega al doble
  misil: { cadencia: 0.4, pie: { dano: 12, radio: 7, vel: 90 }, nave: { dano: 14, radio: 13, vel: 420 } },
  // Salva de misiles pequeños: cada uno busca un enemigo distinto
  enjambre: { cadencia: 0.9, cantidad: 8, pie: { dano: 8, radio: 4, vel: 80 }, nave: { dano: 7, radio: 9, vel: 380 } },
  // Armas apocalípticas (js/juego/apocalipsis.js). cadencia: tiempo entre disparos · radio: cráter · caida: lo que tarda en llegar
  //   onda: hasta dónde llega la onda expansiva y velOnda su velocidad · zona: radio en el que caen los meteoros
  finales: {
    // La potencia es respecto a una bomba de 90 m de cráter: el tamaño crece con la raíz cúbica (2,15 y 4,64 veces).
    // A la ×10000 le tocarían 21,5 veces; tiene 33 para que impresione. alcance: desde dónde se puede lanzar en la nave
    nuclear10: { cadencia: 1.5, caida: 3, dano: 999, radio: 194, onda: 1400, velOnda: 400 },
    nuclear100: { cadencia: 2.5, caida: 4, dano: 999, radio: 418, onda: 3000, velOnda: 550 },
    nuclear10000: { cadencia: 5, caida: 6, dano: 999, radio: 3000, onda: 25000, velOnda: 2200, alcance: 40000 },
    // tasa: meteoros por segundo · grandes: uno de cada tantos es enorme y abre cráter
    meteoros: {
      cadencia: 1,
      caida: 2.2,
      dano: 40,
      radio: 14,
      cantidad: 16000,
      tasa: 800,
      grandes: 260,
      radioG: [50, 150],
      zona: 1800,
      // Si se señala a un enemigo: ayuda es el margen al apuntar (radianes), guiados uno de cada tantos va a por él,
      // caidaGuiado lo que tarda y salta hasta dónde pasa al siguiente enemigo
      ayuda: 0.15,
      guiados: 30,
      caidaGuiado: 1.1,
      salta: 1800,
    },
    orbital: { cadencia: 0.3, dano: 5, radio: 13 },
  },
  alcanceFinal: { pie: 2500, nave: 8000 },
  dron: { vida: 4, premio: 3, danoPie: 0.1, danoNave: 0.05 },
  // Combate aéreo (js/juego/aereo.js). espera: segundos entre oleadas · nodrizaCada: cuántas oleadas entre naves nodriza
  //   arrastre: velocidad del jugador hasta la que los cazas compiten con sus propios motores; lo que pase de ahí los lleva consigo
  //   colaMax y presasMax: cuántos te persiguen y cuántos huyen delante a la vez · giro: lo que pueden virar, en radianes por segundo
  aire: {
    espera: [2.5, 4.5],
    cazasMax: 14,
    nodrizaCada: 3,
    arrastre: 330,
    colaMax: 3,
    presasMax: 5,
    caza: { vida: 16, vel: 330, giro: 1.45, dano: 0.008, bala: 430, premio: 4 },
    // Vuela directo hacia ti y estalla
    kamikaze: { vida: 6, vel: 430, giro: 1.3, dano: 0.06, bala: 0, premio: 3 },
    as: { vida: 70, vel: 340, giro: 1.7, dano: 0.012, bala: 480, premio: 15 },
    bombardero: { vida: 190, vel: 260, giro: 0.5, dano: 0.016, bala: 420, premio: 30 },
    cohete: { vida: 1, vel: 170, giro: 1.5, dano: 0.12, dura: 9 },
    // canon: cada cuánto dispara el cañón principal y cuánto avisa antes
    nodriza: {
      motor: 60,
      puente: 260,
      torreta: 1.6,
      dano: 0.014,
      premio: 60,
      canon: { espera: [11, 16], carga: 2.4, dano: 0.25 },
    },
    // Compañeros. apuro: cada cuánto pide ayuda uno · aguanta: segundos para salvarlo
    aliados: { cuantos: 2, dano: 0.7, alcance: 650, giro: 2.2, apuro: [14, 24], aguanta: 13, premio: 10 },
    // Tonel evasivo. toque: margen del doble toque en milisegundos · engana: hasta dónde despista a los misiles
    tonel: { dura: 0.6, empuje: 700, toque: 280, engana: 1000 },
    lenta: { ritmo: 0.3, dura: 0.7 },
  },
  // Cuerpos rígidos (js/juego/fisica.js). cuerpos: máximo a la vez por calidad gráfica · cantidad: multiplica los escombros
  // dura: segundos antes de desaparecer · hombre y nave: velocidad máxima que les da una explosión · masas en toneladas
  fisica: {
    cuerpos: { alta: 520, media: 340, baja: 160 },
    cantidad: 1,
    dura: [28, 50],
    hombre: 16,
    nave: 45,
    masaHombre: 0.25,
    masaNave: 60,
  },
  // Agujero negro. radio: hasta dónde atrae · fuerza: aceleración · suelta: velocidad con la que escupe todo al final
  gravedad: {
    cadencia: 1,
    dura: 4.5,
    dano: 16,
    final: 60,
    pie: { alcance: 300, radio: 45, fuerza: 34, suelta: 45 },
    nave: { alcance: 2600, radio: 420, fuerza: 170, suelta: 190 },
  },
  // Lo que anima el combate (js/juego/locura.js). furia: cuánto llena la barra cada derribo, segundos que dura y cuánto multiplica el láser
  // rayo: descarga que salta al enemigo más cercano · refuerzosCon: con cuántos enemigos vivos entran los refuerzos
  locura: {
    furia: { derribo: 0.12, grande: 0.35, dura: 9, laser: 3 },
    rayo: { alcance: 420, dano: 9, furia: 4 },
    sorpresas: ['kamikazes', 'tormenta', 'furia', 'jefe', 'kamikazes', 'tormenta'],
    jefe: { vida: 320 },
    tormenta: { cada: [0.5, 1.3], dano: 14 },
    refuerzosMax: 3,
    refuerzosCon: 3,
  },
  // vuelo: segundos como mucho hasta la primera oleada volando; los demás números son para ir a pie
  oleada: { primera: 40, vuelo: 7, minimo: 18, maximo: 30, dronesMax: 7 },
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
