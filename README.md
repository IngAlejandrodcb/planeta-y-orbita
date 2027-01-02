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
| Forma del terreno: montañas, ríos, cráteres y dunas | `js/mundo/relieve.js` |
| Aspecto del suelo: materiales, charcos y luz | `js/mundo/superficie.js`, `js/nucleo/texturas.js` |
| Mar: oleaje, espuma, orilla y reflejos | `js/mundo/agua.js` |
| Lluvia, nieve y rayos | `js/juego/lluvia.js` |
| Árboles, rocas, cactus, cristales y cápsulas | `js/mundo/flora.js` |
| Cielo, estrellas y auroras | `js/mundo/cielo.js`, `js/nucleo/atmosfera.js` |
| Nubes con volumen y su sombra | `js/mundo/nubes.js` |
| Cómo vuela la nave | `js/nave/vuelo.js` |
| Caminar, saltar y jetpack | `js/juego/astronauta.js` |
| Movimiento del cuerpo del astronauta | `js/juego/animacion.js` |
| Estrellas, su luz y su tamaño en el cielo | `js/config/sistemas.js` |
| Agujero de gusano | `js/nave/gusano.js` |
| Calidad gráfica: ultra, alta, media y baja | `js/config/graficos.js` |
| Luz, sombras y reflejos | `js/nucleo/luz.js` |
| Imagen de cámara: exposición, resplandor, rayos de sol y película | `js/nucleo/imagen.js` |
| Bruma sobre los objetos lejanos | `js/nucleo/aire.js` |
| Hierba y piedras | `js/mundo/hierba.js` |
| Agujero negro | `js/nave/agujeronegro.js` |
| Mapa espacial | `js/interfaz/mapa.js` |
| Mapa local | `js/interfaz/minimapa.js` |
| Oxígeno | `js/juego/oxigeno.js` |
| Tormentas | `js/juego/clima.js` |
| Minerales, mejoras, sus costes y efectos | `js/config/mejoras.js` |
| Extracción e inventario | `js/juego/recursos.js` |
| Armas, inventario nuclear, daño, vida y oleadas | `js/config/combate.js` |
| Selección de armas, láser y misiles | `js/juego/armas.js` |
| Cuerpos rígidos, empujes y agujero negro | `js/juego/fisica.js` |
| Furia, rachas, refuerzos y sorpresas de cada oleada | `js/juego/locura.js` |
| Cazas, bombarderos, nave nodriza y misiles enemigos | `js/juego/aereo.js` |
| Compañeros de escuadrón y radio | `js/juego/escuadron.js` |
| Tonel evasivo y bengalas | `js/nave/tonel.js` |
| Forma de las naves de combate | `js/modelos/cazas.js` |
| Bomba nuclear, meteoros y rayo orbital | `js/juego/apocalipsis.js` |
| Drones, torretas y salud | `js/juego/enemigos.js` |
| Explosiones, trozos y huellas | `js/juego/explosiones.js` |
| Fuego, humo y la luz que dan | `js/juego/fuego.js` |
| Terreno destruible | `js/mundo/crateres.js` |
| Panel del taller | `js/interfaz/taller.js` |
| Forma de la nave | `js/modelos/modelos.js` |
| Traje y lanzador del astronauta | `js/modelos/traje.js` |
| Datos en pantalla | `js/interfaz/hud.js`, `css/estilo.css` |
| Marcas de enemigos, baliza y mundos, para que no se pisen | `js/interfaz/marcas.js` |
| Cámara | `js/nucleo/camara.js` |
| Interior de la cabina | `js/modelos/cabina.js` |
| Pantallas y visor de la cabina | `js/interfaz/instrumentos.js` |
| Horizonte, cintas de vuelo y marcas del objetivo | `js/interfaz/guias.js` |
| Fuerzas G, vapor, estelas y barrera del sonido | `js/nave/aerodinamica.js` |
| Sonido | `js/juego/sonido.js` |
| Fotos y mallas, guardadas como texto | `js/datos/` |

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

Fotos y mallas del suelo, la vegetación, las rocas y los materiales de las naves: [Poly Haven](https://polyhaven.com), licencia CC0. Las explosiones, las nubes, el oleaje y los sonidos están calculados para este juego.
