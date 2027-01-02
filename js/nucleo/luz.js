// LUZ: sombras del sol en varias zonas (nítidas cerca, anchas lejos), lámpara del casco y reflejo del cielo sobre los objetos.
const CASC = [16, 80, 420], // mitad del lado de cada zona con sombras, en metros
  FONDO = 1300, // metros que abarca la sombra en la dirección del sol
  COLUMNA = [1, 0, 2], // sitio de cada zona en el mapa: la cercana en medio, para poder repintarla junto a una de las otras
  ladoX = V(0, 1, 0).cross(sun).normalize(),
  ladoY = V().crossVectors(sun, ladoX),
  zonas = CASC.map(() => V()), // centro de cada zona respecto al mundo
  ventana = new T.Vector4(0, 0, 1, 1);
let turno = [0], // zonas que se pintan en este fotograma
  cuentaS = 0;
// Color del sol tras cruzar el aire, igual que lightT en atmosfera.js. a: altura en km · mu: seno de la altura del sol
const luzSol = (a, mu, o = V()) => {
  const b = BD[act_],
    gr = (Math.acos(Math.max(-1, Math.min(1, mu))) * 180) / Math.PI,
    m = Math.min(60, 1 / Math.max(mu + 0.15 * Math.max(93.885 - gr, 0.4) ** -1.253, 0.02)),
    f = k => Math.exp(-b.air * (k * 8.5 * Math.exp(-a / 8.5) + 0.0054 * Math.exp(-a / 1.2)) * m);
  return o.set(f(b.bR[0]), f(b.bR[1]), f(b.bR[2])).multiply(U.solc.value);
};
dl.castShadow = true;
dl.shadow.bias = 0;
dl.shadow.normalBias = 0.03;
dl.shadow.camera.near = 1;
dl.shadow.camera.far = FONDO;
// El mapa guarda las zonas en fila. Cada fotograma se repinta la cercana y, por turnos, una de las demás
Object.assign(dl.shadow, {
  getViewportCount: () => turno.length,
  getViewport: i => ventana.setX(COLUMNA[turno[i]]),
  updateMatrices(luz, i) {
    const k = turno[i],
      c = this.camera;
    c.left = c.bottom = -CASC[k];
    c.right = c.top = CASC[k];
    c.updateProjectionMatrix();
    c.position.subVectors(zonas[k], C);
    c.up.set(0, 1, 0);
    c.lookAt(co3.subVectors(c.position, sun));
    c.position.addScaledVector(sun, 600);
    c.updateMatrixWorld();
    this._frustum.setFromProjectionMatrix(mS.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    // En primera persona el astronauta está oculto: aquí aparece solo para dar sombra (dibujo.js lo vuelve a ocultar)
    if (mode == 'pie') man.visible = true;
  },
});
const co3 = V(),
  mS = new T.Matrix4();
ren.shadowMap.type = T.BasicShadowMap;
ren.shadowMap.enabled = true;
// Todos los materiales de Three.js usan las mismas zonas de sombra que el suelo y reciben de noche la lámpara del casco
{
  const t = T.ShaderChunk,
    s = t.shadowmap_pars_fragment,
    i = s.indexOf('float getShadow('),
    j = s.indexOf('vec2 cubeToUV(');
  t.lights_pars_begin = 'uniform vec4 scas[4];\n' + t.lights_pars_begin;
  t.shadowmap_pars_fragment =
    s.slice(0, i) +
    glCascada +
    'float getShadow(sampler2D m,vec2 l,float b,float r,vec4 c){return cascada(m,c.xyz/c.w);}\n' +
    s.slice(j);
  t.lights_fragment_begin = t.lights_fragment_begin.replace(
    '#if defined( RE_IndirectDiffuse )',
    `#ifdef RE_Direct
if(scas[3].w>0.){directLight.direction=geometryViewDir;directLight.visible=true;directLight.color=scas[3].rgb*exp(-length(vViewPosition)/45.);
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
#if defined( RE_IndirectDiffuse )`,
  );
  for (const k in T.ShaderLib) if (T.ShaderLib[k].uniforms.directionalLights) T.ShaderLib[k].uniforms.scas = U.scas;
}
const proyecta = o =>
  o.traverse(m => {
    if (m.isMesh && m.material.blending != T.AdditiveBlending) m.castShadow = m.receiveShadow = true;
  });
[ship, man, ...veg].forEach(proyecta);
const sinSombra = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
sinSombra.needsUpdate = true;
U.smap.value = sinSombra;
U.smat.value = dl.shadow.matrix;
const frenteS = V(),
  centroS = V();
const moverSombras = () => {
  const q = calidad().sombras,
    pie = mode == 'pie',
    j = pie ? P.p : S.p,
    on = !!q && j.length() - R < 60000 && BD[act_].R < 1e9,
    sh = dl.shadow,
    // Lado de cada zona en píxeles y cuántas hay
    lado = Math.min(q, 512 + q / 2),
    n = q > 1024 ? 3 : 2;
  if (q && (!sh.map || sh.mapSize.x != lado || sh.getFrameExtents().x != n)) {
    sh.mapSize.set(lado, lado);
    sh.getFrameExtents().set(n, 1);
    sh.map?.dispose();
    sh.map = new T.WebGLRenderTarget(lado * n, lado, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    sh.map.scissorTest = true;
    CASC[1] = n > 2 ? 80 : 180; // con dos zonas, la segunda abarca más
    cuentaS = 0;
  } else if (!q && sh.map) {
    sh.map.dispose();
    sh.map = null;
  }
  // Muy arriba o en calidad baja no se pintan, pero la luz sigue marcada con sombra: quitarle la marca obligaría a rehacer todos los
  // materiales en plena partida
  ren.shadowMap.autoUpdate = on;
  U.cal.value = q ? 1 : 0;
  // Las primeras veces se pintan todas; después, la segunda uno de cada dos fotogramas y la tercera uno de cada cuatro
  const k = cuentaS < n - 1 ? n - 1 - cuentaS : cuentaS & 1 ? (n > 2 && cuentaS & 2 ? 2 : 0) : 1;
  cuentaS++;
  turno = k == 1 ? [1, 0] : k ? [0, 2] : [0];
  sh.map?.scissor.set(k == 1 ? 0 : lado, 0, k ? lado * 2 : lado, lado);
  // Cada zona va por delante de la vista y se mueve a saltos de un píxel de sombra, para que los bordes no tiemblen
  tang(up(j), frenteS.set(0, 0, -1).applyQuaternion(cq));
  for (const i of turno) {
    const c = centroS.copy(j).addScaledVector(frenteS, (pie ? 0.75 : i ? 0.6 : 0.15) * CASC[i]),
      paso = (2 * CASC[i]) / (lado || 1);
    for (const e of [ladoX, ladoY]) {
      const d = c.dot(e);
      c.addScaledVector(e, Math.round(d / paso) * paso - d);
    }
    zonas[i].copy(c);
  }
  dl.target.position.subVectors(zonas[0], C);
  dl.position.copy(dl.target.position).addScaledVector(sun, 600);
  dl.target.updateMatrixWorld();
  // Matriz de la primera zona y paso de esta a las demás
  const a = CASC[0],
    t = dl.target.position;
  sh.matrix.set(
    ...[ladoX, ladoY].flatMap(e => [e.x / (2 * a), e.y / (2 * a), e.z / (2 * a), 0.5 - e.dot(t) / (2 * a)]),
    ...[-sun.x / (FONDO - 1), -sun.y / (FONDO - 1), -sun.z / (FONDO - 1), (599 + sun.dot(t)) / (FONDO - 1)],
    ...[0, 0, 0, 1],
  );
  const z = U.scas.value;
  z[0].set(on ? n : 0, a, FONDO - 1, q > 2048 ? 16 : q > 1024 ? 10 : 8);
  for (let i = 1; i < 3; i++) {
    const b = CASC[i],
      d = centroS.subVectors(zonas[0], zonas[i]);
    z[i].set(
      a / b,
      0.5 - (0.5 * a) / b + d.dot(ladoX) / (2 * b),
      0.5 - (0.5 * a) / b + d.dot(ladoY) / (2 * b),
      -d.dot(sun) / (FONDO - 1),
    );
  }
  // Lámpara del casco, como la que alumbra el suelo de noche. Desde la nave apenas llega
  const l = U.lamp.value * (pie ? 3.8 : 0.3);
  z[3].set(l, l * 0.93, l * 0.8, l);
  U.son.value = on && sh.map ? 1 : 0;
  U.smap.value = on && sh.map ? sh.map.texture : sinSombra;
};
// El cielo de verdad, visto en todas direcciones, ilumina los objetos
const pm = new T.PMREMGenerator(ren),
  cieloE = new T.Scene(),
  sueloE = { value: V(0.1, 0.1, 0.08) };
cieloE.add(
  new T.Mesh(
    new T.SphereGeometry(10, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...U, sueloE },
      vertexShader: 'varying vec3 d_;void main(){d_=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        '#include <common>\n' +
        atm +
        `uniform vec3 sueloE;varying vec3 d_;void main(){vec3 d=normalize(d_);float c=dot(d,Up),b=(R+H)*c,s=(R+H)*length(d-Up*c);vec3 o=vec3(.006,.008,.014),e;
if(ar*af>0.){vec3 h=normalize(d-Up*min(c-.02,0.));float c2=dot(h,Up);b=(R+H)*c2;s=(R+H)*length(h-Up*c2);vec2 k=shell(b,s,90.);if(k.y>0.)o+=tone(scat(h,b,max(k.x,0.),k.y,10,e));}
float nb=clamp(sk,0.,1.);o=mix(o,ds.rgb,nb); // con tormenta, el cielo es gris
// El suelo devuelve menos luz de la que recibe: la propia nave y la hierba se hacen sombra
float mu=dot(Up,sun);vec3 q=mix(vec3(dot(sueloE,vec3(.3,.59,.11))),sueloE,.7)*.5,g=q*(tone(lightT(max(H,0.),mu)*20./3.14)*max(mu,0.)*(1.-.85*nb)+o);gl_FragColor=vec4(min(mix(g,o*.8,smoothstep(-.06,.03,c)),vec3(6.)),1.);}`,
    }),
  ),
);
let envRT = null,
  envF = null;
const reflejoCielo = t => {
  const h = Math.max(1, C.length() - R),
    u = up(C);
  if (
    envF &&
    envF.b == act_ &&
    Math.abs(t - envF.t) < (Math.abs(Math.log(h / envF.h)) > 0.5 || u.dot(envF.u) < 0.9995 ? 1.5 : 1e9) &&
    Math.abs(envF.au - U.au.value) < 0.3
  )
    return;
  envF = { b: act_, t, h, u, au: U.au.value };
  // Lo que se refleja desde abajo es el suelo que hay de verdad
  const c = new T.Color(BD[act_].polvo),
    g = gh(u);
  sueloE.value.set(...(h > 2e4 ? [c.r, c.g, c.b] : g > 0 || !BD[act_].sea ? colorSuelo(u.x, u.y, u.z, g, 0) : BD[act_].wat));
  const n = pm.fromScene(cieloE, 0, 0.1, 100);
  envRT?.dispose();
  envRT = n;
  scene.environment = n.texture;
};
