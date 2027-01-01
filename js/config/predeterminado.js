// CONFIGURACIÓN PREDETERMINADA: con lo que empieza un jugador nuevo y a lo que vuelve el botón "Configuración predeterminada".
// Cada acción admite hasta dos teclas; la primera es la que sale en los avisos. Una tecla solo puede estar en una acción de su esquema.
// Códigos: los de KeyboardEvent.code, y Mouse0 (clic), Mouse1 (central) y Mouse2 (derecho).
const PREDETERMINADO = {
  sens: 1, // sensibilidad, de 0.3 a 2.5
  inv: false, // invertir arriba y abajo
  safe: true, // ayuda antichoque
  left: true, // esquema de teclas: true = flechas, false = wasd
  arc: true, // vuelo arcade ágil
  dios: true, // modo dios
  enem: true, // enemigos
  graf: 'auto', // gráficos: auto, alta, media o baja (ver config/graficos.js)
  arma: 'misil', // arma elegida al empezar (ver ARMAS en config/combate.js)
  teclas: {
    // Flechas con la mano derecha, ratón con la izquierda
    flechas: {
      avanzar: ['ArrowUp'],
      atras: ['ArrowDown'],
      izquierda: ['ArrowLeft'],
      derecha: ['ArrowRight'],
      mirarArriba: ['KeyW'],
      mirarAbajo: ['KeyS'],
      mirarIzq: ['KeyA'],
      mirarDer: ['KeyD'],
      subir: ['Space', 'PageUp'],
      bajar: ['PageDown'],
      correr: ['ShiftLeft', 'ShiftRight'],
      entrar: ['Enter', 'NumpadEnter'],
      camara: ['KeyN'],
      frenar: ['KeyK'],
      aterrizar: ['Numpad0'],
      destino: ['KeyO'],
      hiper: ['End'],
      ir: ['Home'],
      viajar: ['KeyI'],
      gusano: ['KeyB'],
      disparar: ['Mouse0', 'KeyZ'],
      misil: ['KeyQ'],
      fuego: ['Mouse2'],
      cambiar: ['NumpadAdd'],
      arma1: ['Numpad1', 'Digit1'],
      arma2: ['Numpad2', 'Digit2'],
      arma3: ['Numpad3', 'Digit3'],
      arma4: ['Numpad4', 'Digit4'],
      arma5: ['Numpad5', 'Digit5'],
      arma6: ['Numpad6', 'Digit6'],
      arma7: ['Numpad7', 'Digit7'],
      arma8: ['Numpad8', 'Digit8'],
      dios: ['KeyG'],
      taller: ['KeyU'],
      mapa: ['KeyM'],
      zoom: ['KeyJ'],
    },
    // WASD con la mano izquierda, ratón con la derecha
    wasd: {
      avanzar: ['KeyW'],
      atras: ['KeyS'],
      izquierda: ['KeyA'],
      derecha: ['KeyD'],
      mirarArriba: ['ArrowUp'],
      mirarAbajo: ['ArrowDown'],
      mirarIzq: ['ArrowLeft'],
      mirarDer: ['ArrowRight'],
      subir: ['Space'],
      bajar: ['KeyC'],
      correr: ['ShiftLeft', 'ShiftRight'],
      entrar: ['KeyE'],
      camara: ['KeyV'],
      frenar: ['KeyX'],
      aterrizar: ['KeyL', 'Numpad0'],
      destino: ['KeyT'],
      hiper: ['KeyF', 'End'],
      ir: ['KeyH', 'Home'],
      viajar: ['KeyR'],
      gusano: ['KeyB'],
      disparar: ['Mouse0', 'KeyZ'],
      misil: ['KeyQ'],
      fuego: ['Mouse2'],
      cambiar: ['NumpadAdd'],
      arma1: ['Numpad1', 'Digit1'],
      arma2: ['Numpad2', 'Digit2'],
      arma3: ['Numpad3', 'Digit3'],
      arma4: ['Numpad4', 'Digit4'],
      arma5: ['Numpad5', 'Digit5'],
      arma6: ['Numpad6', 'Digit6'],
      arma7: ['Numpad7', 'Digit7'],
      arma8: ['Numpad8', 'Digit8'],
      dios: ['KeyG'],
      taller: ['KeyU'],
      mapa: ['KeyM'],
      zoom: ['KeyJ'],
    },
  },
};
