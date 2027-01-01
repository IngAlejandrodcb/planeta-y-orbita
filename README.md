# Planeta y órbita

Juego 3D en el navegador: camina por tres planetas y una luna de tamaño casi real, súbete a la nave y viaja de uno a otro sin cortes. Todo se genera con fórmulas.

Para jugar, descarga el proyecto y abre `index.html`. Necesita conexión a internet para cargar Three.js. Los controles aparecen en el menú del juego.

## Cómo está organizado

Sin compilación: `index.html` carga los archivos en orden y comparten variables. Cada archivo empieza explicando qué contiene.

| Quiero cambiar… | Archivo |
|---|---|
| Teclas, ayuda del menú y nombres en los avisos | `js/config/controles.js` |
| Añadir un mundo, o su gravedad, cielo, mar o nubes | `js/config/mundos.js` |
| Montañas, cráteres, dunas y color del suelo | `js/mundo/relieve.js` |
| Árboles, rocas, cactus, cristales y cápsulas | `js/mundo/flora.js` |
| Cielo, nubes y auroras | `js/mundo/cielo.js`, `js/nucleo/atmosfera.js` |
| Cómo vuela la nave | `js/nave/vuelo.js` |
| Caminar, saltar y jetpack | `js/juego/astronauta.js` |
| Oxígeno | `js/juego/oxigeno.js` |
| Tormentas | `js/juego/clima.js` |
| Minerales, mejoras, sus costes y efectos | `js/config/mejoras.js` |
| Extracción e inventario | `js/juego/recursos.js` |
| Daño, vida, oleadas y puesto enemigo | `js/config/combate.js` |
| Láser y misiles | `js/juego/armas.js` |
| Drones, torretas y salud | `js/juego/enemigos.js` |
| Explosiones | `js/juego/explosiones.js` |
| Terreno destruible | `js/mundo/crateres.js` |
| Panel del taller | `js/interfaz/taller.js` |
| Forma de la nave y del astronauta | `js/modelos/modelos.js` |
| Datos en pantalla | `js/interfaz/hud.js`, `css/estilo.css` |
| Cámara | `js/nucleo/camara.js` |

## Añadir una función nueva

1. Crea un archivo, por ejemplo `js/juego/combustible.js`.
2. Registra lo que necesite:

```js
let combustible = 1;
modulo({
  enNave(dt) { combustible = Math.max(0, combustible - S.thr * dt * 0.01); },
  guardar: () => ({ combustible }),
  cargar(d) { combustible = d.combustible ?? 1; },
  reiniciar() { combustible = 1; },
});
```

3. Añade su `<script>` en `index.html`, antes de `js/nucleo/bucle.js`.

Los ganchos disponibles están descritos en `js/nucleo/base.js`.
