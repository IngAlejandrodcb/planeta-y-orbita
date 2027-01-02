# Planeta y órbita

Juego 3D en el navegador: camina por doce mundos de tamaño casi real repartidos en cinco sistemas, combate contra drones y viaja de uno a otro sin cortes. Todo se genera con fórmulas.

Para jugar, descarga el proyecto y abre `index.html`. Necesita conexión a internet para cargar Three.js. Los controles aparecen en el menú del juego.

## Cómo está organizado

Sin compilación: `index.html` carga los archivos en orden y comparten variables. Cada archivo empieza explicando qué contiene.

| Quiero cambiar… | Archivo |
|---|---|
| Configuración predeterminada: ajustes y teclas de fábrica | `js/config/predeterminado.js` |
| Acciones, ayuda del menú y nombres de las teclas | `js/config/controles.js` |
| Panel para cambiar las teclas | `js/interfaz/teclas.js` |
| Añadir un mundo, o su gravedad, cielo, mar o nubes | `js/config/mundos.js` |
| Montañas, cráteres, dunas y color del suelo | `js/mundo/relieve.js` |
| Árboles, rocas, cactus, cristales y cápsulas | `js/mundo/flora.js` |
| Cielo, nubes y auroras | `js/mundo/cielo.js`, `js/nucleo/atmosfera.js` |
| Cómo vuela la nave | `js/nave/vuelo.js` |
| Caminar, saltar y jetpack | `js/juego/astronauta.js` |
| Movimiento del cuerpo del astronauta | `js/juego/animacion.js` |
| Estrellas y su luz | `js/config/sistemas.js` |
| Agujero de gusano | `js/nave/gusano.js` |
| Calidad gráfica: sombras, hierba, resplandor | `js/config/graficos.js` |
| Luz, sombras y reflejos | `js/nucleo/luz.js` |
| Resplandor y paso final a pantalla | `js/nucleo/imagen.js` |
| Hierba y piedras | `js/mundo/hierba.js` |
| Agujero negro | `js/nave/agujeronegro.js` |
| Mapa espacial | `js/interfaz/mapa.js` |
| Mapa local | `js/interfaz/minimapa.js` |
| Oxígeno | `js/juego/oxigeno.js` |
| Tormentas | `js/juego/clima.js` |
| Minerales, mejoras, sus costes y efectos | `js/config/mejoras.js` |
| Extracción e inventario | `js/juego/recursos.js` |
| Daño, vida, oleadas y puesto enemigo | `js/config/combate.js` |
| Selección de armas, láser y misiles | `js/juego/armas.js` |
| Cuerpos rígidos, empujes y agujero negro | `js/juego/fisica.js` |
| Furia, rachas, refuerzos y sorpresas de cada oleada | `js/juego/locura.js` |
| Cazas, bombarderos, nave nodriza y misiles enemigos | `js/juego/aereo.js` |
| Compañeros de escuadrón y radio | `js/juego/escuadron.js` |
| Tonel evasivo y bengalas | `js/nave/tonel.js` |
| Forma de las naves de combate | `js/modelos/cazas.js` |
| Bomba nuclear, meteoros y rayo orbital | `js/juego/apocalipsis.js` |
| Drones, torretas y salud | `js/juego/enemigos.js` |
| Explosiones, ondas y estelas | `js/juego/explosiones.js` |
| Terreno destruible | `js/mundo/crateres.js` |
| Panel del taller | `js/interfaz/taller.js` |
| Forma de la nave | `js/modelos/modelos.js` |
| Traje y lanzador del astronauta | `js/modelos/traje.js` |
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

## Créditos

Fotos del suelo y la corteza: [Poly Haven](https://polyhaven.com), licencia CC0.
