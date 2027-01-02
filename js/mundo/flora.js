// FLORA: bosques, arbustos, rocas, cactus, cristales y cápsulas, repartidos por celdas alrededor del jugador.
// Cerca se ven árboles enteros (tronco y racimos de hojas fotografiadas); a partir de unos 60 m, láminas que miran a la cámara,
// dibujadas al empezar desde esos mismos árboles; y más allá, láminas calculadas en un worker hasta varios kilómetros.
// Las fotos y las formas están en datos/follaje.js. La hierba, en hierba.js.

// ---- Reparto: qué crece en cada celda ----
// Va dentro de una función porque se ejecuta igual en la página y en el worker: aquí dentro no se usa nada de otros archivos.
function crearFlora({ pn, ss, hash, hei, dirOf, colorSuelo, ribera, arbolado }, BD) {
  // Especies: 0 abeto, 1 abeto joven, 2 pino, 3 roble, 4 abedul, 5 arbusto · en rocas y cactus, la forma
  const CELDA = BD.map(b => Math.round((2 ** 19 * b.R) / 6371000)),
    PLANTAS = 7; // como mucho, plantas por celda (la 0 es la principal)
  // ¿Está nevado el suelo en los mundos con pradera?
  const nevado = (b, d, a) => BD[b].suelo == 'pradera' && colorSuelo(d[0], d[1], d[2], a, 0)[2] > 0.42;
  const tam = q => 0.75 + 1.15 * q ** 1.4;
  // Reglas por mundo: devuelven [tipo, especie, tamaño] o nada. q(n) azar fijo, a altura, sl pendiente, w fertilidad, m bosque, n número de planta
  const REGLAS = {
    bosque(q, a, sl, w, m, n, x, y, z) {
      const p = m * (1 - ss(0.5, 0.85, sl)),
        borde = 4 * p * (1 - p);
      if (q(16) < (n ? p * 0.84 : p * 0.95 + (sl < 0.5 && a < 1600 ? 0.022 : 0))) {
        // Abajo y en lo húmedo hay más frondosas; arriba, coníferas
        const c = pn(x / 1100, y / 1100, z / 1100, 505) * 1.5 + pn(x / 90, y / 90, z / 90, 506) * 0.5 + a / 1300 - 0.12,
          joven = q(3) < 0.2 + 0.5 * borde + 0.4 * ss(900, 1600, a),
          alto = (1 - 0.45 * ss(900, 1700, a)) * (joven ? 0.62 : 1) * (0.85 + 0.25 * p);
        if (q(20) < ss(-0.3, 0.3, c))
          return pn(x / 700, y / 700, z / 700, 507) > 0.12
            ? [0, 2, tam(q(24)) * alto]
            : [0, joven ? 1 : 0, tam(q(24)) * alto * 1.12];
        return pn(x / 500, y / 500, z / 500, 508) + q(11) * 0.5 > 0.3
          ? [1, 4, tam(q(24)) * alto * 0.9]
          : [1, 3, tam(q(24)) * alto * 1.05];
      }
      if (q(7) < (0.03 + 0.34 * borde + 0.05 * p) * (1 - ss(0.5, 0.9, sl)) * ss(5, 14, a) * (1 - ss(1500, 2000, a)))
        return [1, 5, 0.14 + 0.24 * q(24)];
      if (q(16) > (n ? 0.995 : 0.965) - 0.1 * ss(0.3, 0.7, sl)) return [2, h4(q), piedra(q)];
    },
    rocas: (q, a, sl, w, m, n) => (q(16) > (n ? 0.97 : 0.9) ? [2, h4(q), piedra(q) * (n ? 0.5 : 1)] : 0),
    cactus(q, a, sl, w, m, n) {
      if (sl < 0.25 && q(16) < (ss(0, 0.8, w) * 0.12 + 0.006) * (n ? 0.5 : 1))
        return [3, q(7) < 0.6 ? 0 : q(7) < 0.85 ? 1 : 2, 0.7 + q(24) * 0.9];
      if (q(16) > (n ? 0.985 : 0.955)) return [2, h4(q), piedra(q) * (n ? 0.6 : 1)];
    },
    cristales(q, a, sl, w, m, n) {
      if (sl < 0.4 && q(16) < (ss(0.1, 0.8, w) * 0.35 + 0.012) * (n ? 0.45 : 1))
        return [4, 0, (0.7 + q(24) * 0.9) * (n ? 0.6 : 1)];
      if (q(16) > (n ? 0.985 : 0.955)) return [2, h4(q), piedra(q) * (n ? 0.6 : 1)];
    },
  };
  const h4 = q => (q(5) * 4) | 0,
    piedra = q => 0.4 + q(24) * q(24) * 2.4;
  // Planta n de la celda: null, o { t tipo, e especie, s tamaño, d dirección, a altura, g giro, c tono, az lado de la lámina }.
  // HO: cráteres, donde no crece nada · inc: inclinación del suelo, si ya se sabe
  const planta = (b, f, i, j, n, HO, inc) => {
    const R = BD[b].R,
      N = CELDA[b],
      h = hash(i, j, f, 500 + n * 17),
      q = k => ((h >>> k) & 255) / 255,
      // La principal va suelta; las demás se reparten en esquinas de la celda para no amontonarse
      u = n ? ((n & 1) + 0.12 + 0.76 * q(0)) / 2 : 0.15 + 0.7 * q(0),
      v = n ? (((n >> 1) & 1) + 0.12 + 0.76 * q(8)) / 2 : 0.15 + 0.7 * q(8),
      d = dirOf(f, ((i + u) / N) * 2 - 1, ((j + v) / N) * 2 - 1),
      x = d[0] * R,
      y = d[1] * R,
      z = d[2] * R;
    let orla = false; // borde de un cráter: ya solo quedan las cápsulas
    if (HO)
      for (const o of HO) {
        const k = (Math.hypot(d[0] - o[0], d[1] - o[1], d[2] - o[2]) * R) / o[3];
        if (k < 1.05) return null;
        if (k < 1.3) orla = true;
      }
    const regla = BD[b].flora;
    // Casi todo lo que no es la planta principal solo sale en el bosque
    if (n && regla == 'bosque' && q(7) > 0.03 && q(16) < 0.96 && arbolado(x, y, z, 100, 0)[1] < 0.02) return null;
    const a = hei(d[0], d[1], d[2], 0);
    const orilla = ribera(a);
    if (a <= 6 || orilla < 2) return null; // ni en el mar ni en los ríos
    const [w, m] = arbolado(x, y, z, a, orilla);
    const l = Math.hypot(d[1], d[0]) || 1,
      e = 4 / R,
      k = [d[0] + (d[1] / l) * e, d[1] - (d[0] / l) * e, d[2]],
      kl = Math.hypot(...k),
      sl = inc ?? Math.abs(hei(k[0] / kl, k[1] / kl, k[2] / kl, 0) - a) / 4;
    let r = null;
    if (!n && !BD[b].respirable && q(16) > 0.994 && sl < 0.5) r = [5, 0, 1];
    else if (!n && sl < 0.6 && (hash(i, j, f, 503) >>> 8) % 1000 < 12) r = [6, 0, 1];
    else r = REGLAS[regla](q, a, sl, w, m, n, x, y, z);
    return r && (!orla || r[0] == 5)
      ? { t: r[0], e: r[1], s: r[2], d, a, g: q(4), c: q(13), az: q(18), nv: nevado(b, d, a) }
      : null;
  };
  // Bosque lejano: un trozo de nc x nc casillas de paso celdas. paso 1, árbol a árbol; más, un grupo de árboles por casilla.
  const trozo = (b, f, i0, j0, nc, paso, HO) => {
    const R = BD[b].R,
      N = CELDA[b],
      dir = (u, v) => dirOf(f, ((i0 + u) / N) * 2 - 1, ((j0 + v) / N) * 2 - 1),
      L = nc * paso,
      c = dir(L / 2, L / 2),
      cen = c.map(v => v * R),
      P = [],
      Q = [],
      // Inclinación del suelo en una rejilla de 5 x 5, para las sombras
      G = [...Array(36)].map((_, k) => {
        const d = dir(((k % 6) * L) / 5, (((k / 6) | 0) * L) / 5),
          a = Math.max(0, hei(...d, L));
        return d.map((v, q) => v * (R + a) - cen[q]);
      }),
      normal = (u, v) => {
        const k = Math.min(4, (u / L) * 5) | 0,
          l = Math.min(4, (v / L) * 5) | 0,
          o = G[l * 6 + k],
          p = G[l * 6 + k + 1],
          r = G[l * 6 + 6 + k],
          A = p.map((t, q) => t - o[q]),
          B = r.map((t, q) => t - o[q]),
          n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]],
          s = Math.sign(n[0] * c[0] + n[1] * c[1] + n[2] * c[2]) / Math.hypot(...n);
        return n.map(t => t * s);
      },
      // El tono ocupa de 0 a 127; los nevados suman 128
      pon = (d, a, s, fila, tono, ancho, az, n, nv) => {
        for (let q = 0; q < 3; q++) P.push(d[q] * (R + a) - cen[q]);
        P.push(s);
        Q.push(fila, tono * 127 + 128 * nv, ancho * 32, az * 255, ...n.map(t => (t * 0.5 + 0.5) * 255), 0);
      };
    for (let y = 0; y < nc; y++)
      for (let x = 0; x < nc; x++) {
        if (paso == 1) {
          const n = normal(x + 0.5, y + 0.5);
          for (let k = 0; k < PLANTAS; k++) {
            const r = planta(b, f, i0 + x, j0 + y, k, HO);
            if (r && r.t < 2) pon(r.d, r.a - 0.15 * r.s, r.s, r.e, r.c, 1, r.az, n, r.nv);
          }
          continue;
        }
        const h = hash(i0 + x * paso, j0 + y * paso, f, 520 + paso),
          q = k => ((h >>> k) & 255) / 255,
          u = (x + 0.2 + 0.6 * q(0)) * paso,
          v = (y + 0.2 + 0.6 * q(8)) * paso,
          d = dir(u, v),
          a = hei(...d, 0);
        const orilla = ribera(a);
        if (a <= 6 || orilla < 4) continue;
        const X = d.map(t => t * R),
          [, m] = arbolado(...X, a, orilla);
        if (q(16) > m * 1.05) continue;
        const conif = q(20) < ss(-0.3, 0.3, pn(X[0] / 1100, X[1] / 1100, X[2] / 1100, 505) * 1.5 + a / 1300 - 0.12),
          alto = 1 - 0.45 * ss(900, 1700, a),
          n = normal(u, v),
          nv = nevado(b, d, a);
        // En el borde del bosque, árboles sueltos: así la linde queda deshilachada
        if (m < 0.5 && paso < 4) {
          for (let k = 0; k < 3; k++) {
            const t = ((h >>> (k * 7)) & 127) / 127,
              o = ((h >>> (k * 7 + 9)) & 127) / 127,
              e = dir(u + (t - 0.5) * paso * 1.3, v + (o - 0.5) * paso * 1.3),
              z = hei(...e, 0);
            if (z <= 6 || ribera(z) < 2) continue;
            pon(e, z - 0.2, tam(0.2 + 0.7 * t) * alto * 1.1, conif ? (o < 0.5 ? 0 : 2) : o < 0.7 ? 3 : 4, t, 1, o, n, nv);
          }
          continue;
        }
        // Grupos de tamaños muy distintos y a alturas algo distintas, para que no parezcan escamas
        pon(d, a - 2.5 + 4 * q(6), alto * (0.72 + 0.62 * q(24)), conif ? 6 : 7, q(13), paso / 2, q(4), n, nv);
      }
    return { c: cen, n: P.length / 4, P: new Float32Array(P), Q: new Uint8Array(Q) };
  };
  return { CELDA, PLANTAS, planta, trozo };
}
const {
  CELDA: CELLS,
  PLANTAS: NPL,
  planta: plantaDe,
  trozo: trozoDe,
} = crearFlora({ pn, ss, hash, hei, dirOf, colorSuelo, ribera, arbolado: arboladoDe }, BD);

// ---- Fotos ----
let faltanFotos = 0;
const fotoFl = (src, srgb) => {
    const t = new T.Texture(),
      i = new Image();
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(4, ren.capabilities.getMaxAnisotropy());
    faltanFotos++;
    i.onload = () => {
      t.image = i;
      t.needsUpdate = true;
      faltanFotos--;
    };
    i.src = src;
    return t;
  },
  tHojas = fotoFl(FOLLAJE.hojas, true),
  tFormas = fotoFl(FOLLAJE.formas, false),
  tHierba = fotoFl(FOLLAJE.hierba, true),
  // Cortezas de pino, de frondosa y lisa, y piedra: color y, en la mitad derecha de la foto, altura; de ella sale la inclinación
  capasFl = (lado, capas) => {
    const t = new T.DataArrayTexture(new Uint8Array(lado * lado * 4 * capas).fill(128), lado, lado, capas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = t.needsUpdate = true;
    t.anisotropy = 2;
    return t;
  },
  tCorteza = capasFl(512, 4),
  tCortezaN = capasFl(512, 4);
{
  const i = new Image();
  i.onload = () => {
    const L = 512,
      c = document.createElement('canvas');
    c.width = 2 * L;
    c.height = 4 * L;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0);
    const o = x.getImageData(0, 0, 2 * L, 4 * L).data,
      a = tCorteza.image.data,
      b = tCortezaN.image.data,
      alt = (k, u, v) => o[((k * L + ((v + L) % L)) * 2 * L + L + ((u + L) % L)) * 4];
    for (let k = 0; k < 4; k++)
      for (let v = 0; v < L; v++)
        for (let u = 0; u < L; u++) {
          // La primera fila de cada capa es la de abajo
          const d = ((k * L + (L - 1 - v)) * L + u) * 4,
            s = ((k * L + v) * 2 * L + u) * 4;
          for (let q = 0; q < 3; q++) a[d + q] = o[s + q];
          a[d + 3] = alt(k, u, v);
          b[d] = 128 + (alt(k, u - 1, v) - alt(k, u + 1, v)) * 1.5;
          b[d + 1] = 128 + (alt(k, u, v + 1) - alt(k, u, v - 1)) * 1.5;
        }
    tCorteza.needsUpdate = tCortezaN.needsUpdate = true;
  };
  i.src = FOLLAJE.cortezas;
}

// ---- Luz común de las plantas: la misma que la del suelo, con hojas que dejan pasar el sol ----
// La profundidad se calcula por vértice: sin escribirla en cada píxel, la tarjeta gráfica descarta antes lo tapado.
const glPlantaV =
    atm +
    `uniform float logDepthBufFC;uniform vec2 moj;uniform float tor;varying vec3 vL,vA,vE,vI;
void aireP(vec3 p){vec3 k=p*.001;float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),c=H*(2.*R+H);vE=vec3(1);vI=vec3(0);
if(t>.05&&ar*af>0.){vec2 q=shell(b,(R+H)*length(d-Up*dot(d,Up)),90.);if(q.y>0.)vI=scat(d,b,max(q.x,0.),min(t,q.y),5,vE);}
float mu=dot(normalize(k+Up*(R+H)),sun);vL=lightT(max(altAt(b,c,t),0.),mu)*20.*smoothstep(-.05,.06,mu)*nubeS(k);
vA=vec3(.35,.5,.8)*1.5*luzSombra(mu)*mix(.04,1.,min(ar*1.3,1.))*mix(vec3(1),solc,.5)+vec3(.026,.034,.056)+ds.rgb*tor*9.+vec3(.02,.1,.06)*au+vec3(.5,.62,1.)*moj.y;}
void fondoP(){gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*logDepthBufFC-1.)*gl_Position.w;}
vec3 arribaP(vec3 p){return normalize(p*.001+Up*(R+H));}
`,
  glPlantaF =
    '#include <common>\n' +
    atm +
    glSombra +
    glLuces +
    `
uniform vec2 moj;uniform float lamp,fa,a2c;varying vec3 vL,vA,vE,vI;
vec3 arribaP(vec3 p){return normalize(p*.001+Up*(R+H));}
float ruidoP(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));}
float sombraP(vec3 p){return son<.5?1.:sombra(p,sun);}
// Nieve posada en lo que mira hacia arriba. k: si el sitio está nevado · g: dibujo de la foto
vec3 nieveP(vec3 a,vec3 n,vec3 up,float k,float g){return k<.5?a:mix(a,vec3(.74,.79,.86),smoothstep(-.05,.65,dot(n,up)+(g-.5)*.9)*.88);}
// Recorte con bordes suaves: la transparencia decide cuántas muestras de cada píxel se pintan
float corteP(float a,float c){a=clamp((a-c)/max(fwidth(a),1e-3)+.5,0.,1.);if(a<(a2c>.5?.03:.5))discard;return a;}
// a color, n normal, d de la cámara al punto, ao cielo visible, s sol que llega, tr luz que atraviesa la hoja, br brillo
vec3 luzP(vec3 a,vec3 n,vec3 d,vec3 up,float t,float ao,float s,float tr,float br){
a*=1.-.3*moj.x;br+=.3*moj.x;float nl=dot(n,sun),mu=max(dot(up,sun),0.);vec3 li=vL*s,c=a*(luzF(d*t,n)+luzLuna(n,up)*ao+li*mix(max(nl,0.),max(nl*.55+.45,0.)*.8,min(tr*1.5,.5))+vA*ao*(.62+.38*dot(n,up))+vL*mu*a*ao*.35*(.7-.3*dot(n,up))+vec3(1.,.93,.8)*lamp*9.*exp(-t/45.)*ao);
c+=a*vec3(1.3,1.3,.5)*li*tr*(max(-nl,0.)*.5+pow(max(dot(d,sun),0.),6.)*1.3);
vec3 h=normalize(sun-d);float nh=max(dot(n,h),0.);return c/3.14+li*br*pow(nh,22.)*max(nl,0.)*(.04+.96*pow(max(1.-max(dot(h,sun),0.),0.),5.))+vA*br*ao*.05*pow(max(1.-abs(dot(n,d)),0.),4.);}
vec4 salidaP(vec3 c,float t,float a){return vec4(dst(tone(c*vE+vI),t,fa),a);}
`;
const uPl = {
  ...U,
  hojas: { value: tHojas },
  formas: { value: tFormas },
  cort: { value: tCorteza },
  cortN: { value: tCortezaN },
  a2c: { value: 4 }, // muestras por píxel: los bordes y los cambios se suavizan con ellas
  hojaC: { value: new T.Vector4(1, 1, 1, 0) }, // tinte de las hojas del mundo y cuánto se nota
  pasoL: { value: new T.Vector2(50, 64) }, // entre estas distancias el árbol entero pasa a ser lámina
  nCen: { value: V() }, // centro y radio de la zona con plantas cercanas
  nRad: { value: 0 },
  alcS: { value: 90 }, // hasta dónde llega el mapa de sombras
};
const glViento = `
// Balanceo del árbol entero y temblor de las hojas
vec3 vientoP(vec3 p,vec3 f,float y,float g){vec3 a=normalize(cross(Up,vec3(.36,.48,.8))),b=cross(Up,a);float q=dot(f,vec3(.07,.05,.06)),r=.55+.45*sin(tm*.23+q*.4),s=.0035*y*y*r;
return a*(sin(tm*1.15+q)*s+g*r*sin(tm*3.1+q*9.+p.x*1.7+p.y)*.035)+b*(cos(tm*.9+q*1.3)*s*.5+g*r*cos(tm*2.6+q*7.+p.z*1.9+p.y)*.03)+Up*g*r*sin(tm*3.7+p.x*2.3+p.z*1.3+q)*.02;}
`;
// ---- Árboles enteros ----
// dat: cielo visible, tipo (0 hoja, 1 a 3 corteza), cuánto lo mueve el viento y tono del racimo · cara: normal de la lámina
const matPlanta = new T.ShaderMaterial({
  uniforms: uPl,
  side: T.DoubleSide,
  alphaToCoverage: true,
  vertexShader:
    '#include <common>\n' +
    glPlantaV +
    glViento +
    `attribute vec4 dat;attribute vec3 cara;uniform vec2 pasoL;varying vec2 vU;varying vec3 vN,vP,vO,vM;varying vec4 vD,vT;varying float vF;
void main(){vU=uv;vD=dat;vO=position;vec4 q=vec4(position,1.);vec3 n=normal,k=cara;vM=normal;vT=vec4(.82,.82,.82,0.);vF=1.;
#ifdef USE_INSTANCING
q=instanceMatrix*q;n=mat3(instanceMatrix)*n;k=mat3(instanceMatrix)*k;
#endif
#ifdef USE_INSTANCING_COLOR
vT=vec4(instanceColor,0.);if(vT.r>5.)vT=vec4(vT.r-10.,vT.gb,1.);vF=1.-smoothstep(mix(pasoL.x,pasoL.y,.55),pasoL.y,length((modelMatrix*instanceMatrix[3]).xyz));
q.xyz+=vientoP(position,instanceMatrix[3].xyz,position.y,dat.z);
#endif
vec4 w=modelMatrix*q;vP=w.xyz;vN=normalize(mat3(modelMatrix)*n+Up*1e-3);k=normalize(mat3(modelMatrix)*k);
// Las láminas vistas de canto se desvanecen
vD.w=dat.y>.5?1.:smoothstep(.05,.3,abs(dot(k,normalize(w.xyz))));
aireP(vP);gl_Position=projectionMatrix*viewMatrix*w;fondoP();}`,
  fragmentShader:
    glPlantaF +
    `precision highp sampler2DArray;uniform sampler2D hojas,formas;uniform sampler2DArray cort,cortN;uniform vec4 hojaC;varying vec2 vU;varying vec3 vN,vP,vO,vM;varying vec4 vD,vT;varying float vF;
void main(){float t=length(vP);vec3 d=vP/t,up=arribaP(vP),n=normalize(vN+up*1e-3);if(vD.y>.5&&ruidoP()>vF)discard;
if(vD.y>.5){vec3 w=abs(normalize(vM+1e-3));w.xz=pow(w.xz,vec2(4.))+1e-4;w.xz/=w.x+w.z;float L=floor(vD.y+.5)-1.;vec3 pa=vec3(vO.zy*vec2(.9,.55),L),pb=vec3(vO.xy*vec2(.9,.55),L);
vec4 c=texture(cort,pa)*w.x+texture(cort,pb)*w.z;vec2 o=(texture(cortN,pa).rg*w.x+texture(cortN,pb).rg*w.z)*2.-1.;
vec3 a=c.rgb*c.rgb*.85*vT.g,e=normalize(cross(up,n));n=normalize(n+(e*o.x+up*o.y)*.9);
gl_FragColor=salidaP(luzP(a,n,d,up,t,vD.x*(.45+.7*c.a),sombraP(vP),0.,.25),t,1.);return;}
vec4 h=texture2D(hojas,vU,-.9);vec2 tx=vec2(textureSize(hojas,0));vec2 gx=dFdx(vU)*tx,gy=dFdy(vU)*tx;float lod=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy)))-.9);
float al=corteP(h.a*(1.+min(lod,5.)*.09)*vD.w,.42);if(vF<.999){al=min(al,vF+(ruidoP()-.5)/max(a2c,1.));if(al<(a2c>.5?.03:.5))discard;}
// Más contraste entre hojas del que trae la foto, que está tomada con luz plana
vec3 me=textureLod(hojas,vU,5.).rgb;h.rgb*=clamp(pow(dot(h.rgb,vec3(.3,.6,.1))/max(dot(me,vec3(.3,.6,.1)),.004),.7),.5,1.9);
vec3 f=texture2D(formas,vU).xyz*2.-1.;
// Ejes de la lámina, sacados de cómo cambian la posición y la foto
vec3 px=dFdx(vP),py=dFdy(vP),gn=normalize(cross(px,py));vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T_=normalize(px*uy.y-py*ux.y+1e-9),B_=normalize(py*ux.x-px*uy.x+1e-9);if(ux.x*uy.y-ux.y*uy.x<0.){T_=-T_;B_=-B_;}
if(dot(gn,d)>0.)gn=-gn;
n=normalize(n+(T_*f.x+B_*f.y)*.95+gn*max(f.z,0.)*.3);
vec3 a=h.rgb*vT.rgb;a=mix(a,dot(a,vec3(.3,.6,.1))*hojaC.rgb*2.6,hojaC.w);a=nieveP(a,n,up,vT.w,h.g*1.6);
float s=sombraP(vP);gl_FragColor=salidaP(luzP(a,n,d,up,t,vD.x,s,.55*vD.x,.5),t,al);}`,
});
// Para las sombras de los árboles que salen volando (juego/fisica.js), que usan el material de sombra de serie
matPlanta.map = tHojas;
matPlanta.alphaTest = 0.35;
// Sombra de los árboles enteros: la misma forma y el mismo viento
const matPlantaS = new T.ShaderMaterial({
  uniforms: uPl,
  side: T.DoubleSide,
  vertexShader:
    '#include <common>\nuniform float tm;uniform vec3 Up;' +
    glViento +
    `attribute vec4 dat;varying vec2 vU;varying float vC;
void main(){vU=uv;vC=dat.y;vec4 q=vec4(position,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;q.xyz+=vientoP(position,instanceMatrix[3].xyz,position.y,dat.z);
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*q;}`,
  fragmentShader: `#include <common>
#include <packing>
uniform sampler2D hojas;varying vec2 vU;varying float vC;void main(){if(vC<.5&&texture2D(hojas,vU).a<.35)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`,
});
// ---- Formas ----
const leerB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer;
// Nombres de las filas del lienzo de láminas: 6 especies y dos grupos de árboles (coníferas y frondosas)
const ESPECIES = ['abeto', 'abetojoven', 'pino', 'roble', 'abedul', 'arbusto'],
  CORTEZA = [1, 1, 1, 2, 3, 3],
  ANCHO = [1.35, 1, 1, 1, 1, 1];
// Árbol a partir de sus racimos: cada uno son tres láminas cruzadas con la foto de una rama vista por delante, de lado y de frente.
// parte: qué fracción de los racimos se usa (los demás crecen para taparlo)
const hacerPlanta = (esp, parte = 1, vistas = 3) => {
  const e = FOLLAJE.plantas[ESPECIES[esp]],
    te = FOLLAJE.teselas[e.t],
    b = leerB64(e.d),
    [nr, nv, ni] = e.n;
  let o = 0;
  const lee = (Tipo, n) => {
      const a = new Tipo(b, o, n);
      o += a.byteLength;
      return a;
    },
    C = lee(Int16Array, nr * 3),
    M = lee(Int16Array, nv * 3),
    I = lee(Uint16Array, ni * 3),
    Q = lee(Int8Array, nr * 4),
    Z = lee(Uint8Array, nr),
    W = lee(Uint8Array, nr),
    A = lee(Uint8Array, nr * 12),
    N = lee(Int8Array, nv * 3),
    AM = lee(Uint8Array, nv),
    k = e.q / 32767,
    p = [],
    n = [],
    u = [],
    d = [],
    f = [],
    // La madera viene de más a menos importante: la versión sencilla se queda con el tronco y las ramas grandes
    ix = [...I.subarray(0, Math.round(ni * (parte < 1 ? 0.35 : 1)) * 3)],
    an = ANCHO[esp], // el abeto de la foto es muy estrecho
    [rad, bajo, alto] = [e.r[0] * an, e.r[1], e.r[2]],
    v = V(),
    w = V();
  for (let i = 0; i < nv; i++) {
    p.push(M[i * 3] * k * an, M[i * 3 + 1] * k, M[i * 3 + 2] * k * an);
    n.push(N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127);
    u.push(...FOLLAJE.opaco);
    d.push(AM[i] / 255, CORTEZA[esp], 0, 0.5);
    f.push(0, 1, 0);
  }
  const m = Math.round(nr * parte),
    crece = parte < 1 ? parte ** -0.4 : 1,
    q = new T.Quaternion();
  for (let i = 0; i < m; i++) {
    const c = V(C[i * 3] * an, C[i * 3 + 1], C[i * 3 + 2] * an).multiplyScalar(k),
      s = (Z[i] / 255) * e.s * crece * an ** 0.5,
      tono = ((i * 0.618) % 1) * 0.999;
    q.set(Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]).normalize();
    const X = V(1, 0, 0).applyQuaternion(q),
      Y = V(0, 1, 0).applyQuaternion(q),
      K = V(0, 0, 1).applyQuaternion(q);
    for (let g = 0; g < vistas; g++) {
      const z = te[W[i] * 3 + g],
        ex = g == 1 ? K : g ? X.clone().negate() : X,
        ey = g == 2 ? K : Y,
        ez = V().crossVectors(ex, ey),
        o = p.length / 3;
      for (let j = 0; j < 4; j++) {
        const a = z[j & 1 ? 6 : 4] * s,
          h = z[j & 2 ? 7 : 5] * s;
        v.copy(c).addScaledVector(ex, a).addScaledVector(ey, h);
        p.push(v.x, v.y, v.z);
        // Normal: hacia fuera de la copa y hacia fuera del racimo, para que cada racimo tenga su lado de luz y su lado de sombra
        w.set(c.x / rad, (c.y - (bajo * 0.6 + alto * 0.4)) / (alto - bajo), c.z / rad).multiplyScalar(0.9);
        w.addScaledVector(ex, a / (0.75 * s * e.g)).addScaledVector(ey, h / (0.75 * s * e.g));
        w.y += 0.22;
        w.normalize();
        n.push(w.x, w.y, w.z);
        u.push(z[j & 1 ? 2 : 0], z[j & 2 ? 3 : 1]);
        d.push(A[i * 12 + g * 4 + j] / 255, 0, Math.min(1, v.distanceTo(V(0, v.y, 0)) / rad), tono);
        f.push(ez.x, ez.y, ez.z);
      }
      ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setAttribute('dat', new T.Float32BufferAttribute(d, 4));
  g.setAttribute('cara', new T.Float32BufferAttribute(f, 3));
  g.setIndex(ix);
  return g;
};
// Geometría de un bloque de datos/follaje.js con posiciones, normales y un valor por vértice (sombra propia o color)
const leerMalla = ({ n: [nv, ni], q, d }, ncol) => {
  const b = leerB64(d),
    P = new Int16Array(b, 0, nv * 3),
    I = new Uint16Array(b, nv * 6, ni * 3),
    N = new Int8Array(b, nv * 6 + ni * 6, nv * 3),
    A = new Uint8Array(b, nv * 9 + ni * 6, nv * ncol),
    g = new T.BufferGeometry();
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [...P].map(v => (v * q) / 32767),
      3,
    ),
  );
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      [...N].map(v => v / 127),
      3,
    ),
  );
  g.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      Array.from({ length: nv * 3 }, (_, i) => A[ncol == 3 ? i : (i / 3) | 0] / 255),
      3,
    ),
  );
  g.setIndex([...I]);
  return g;
};
// ---- Rocas, cactus y cristales ----
// clase 0: roca (foto de piedra por los tres ejes) · 1: planta carnosa (color por vértice) · 2: cristal; en las vetas, aTipo separa la roca del cristal
const solidoV =
    '#include <common>\n' +
    glPlantaV +
    `attribute vec3 color;varying vec3 vN,vP,vO,vM,vC;varying vec3 vT;varying float vY;
void main(){vO=position;vM=normal;vC=color;vT=vec3(-1.,1.,1.);vec4 q=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;n=mat3(instanceMatrix)*n;vO*=length(instanceMatrix[0].xyz);vO+=fract(instanceMatrix[0].xyz*7.)*9.;
#endif
#ifdef USE_INSTANCING_COLOR
vT=instanceColor;if(vT.r>5.)vT.r-=10.;else vT.r=-vT.r;
#endif
vec4 w=modelMatrix*q;vP=w.xyz;vY=position.y;vN=normalize(mat3(modelMatrix)*n+Up*1e-3);aireP(vP);gl_Position=projectionMatrix*viewMatrix*w;fondoP();}`,
  solidoF =
    glPlantaF +
    `precision highp sampler2DArray;uniform sampler2DArray cort,cortN;uniform vec3 tinte,brote;uniform vec4 cubre;uniform float clase;
varying vec3 vN,vP,vO,vM,vC,vT;varying float vY;
// Piedra: foto proyectada por los tres ejes, con musgo, nieve o polvo encima
vec3 piedraP(vec3 vT,inout vec3 n,vec3 up,float ao,out float sucio){vec3 w=pow(abs(vM),vec3(4.));w/=w.x+w.y+w.z;vec3 p=vO*.42;
vec4 c=texture(cort,vec3(p.zy,3.))*w.x+texture(cort,vec3(p.xz,3.))*w.y+texture(cort,vec3(p.xy,3.))*w.z;
vec2 ox=texture(cortN,vec3(p.zy,3.)).rg*2.-1.,oy=texture(cortN,vec3(p.xz,3.)).rg*2.-1.,oz=texture(cortN,vec3(p.xy,3.)).rg*2.-1.;
float l=dot(c.rgb,vec3(.3,.6,.1));vec3 a=mix(vec3(l),c.rgb,.55);a=a*a*(clase>1.5?vec3(1.,.95,.88):tinte)*vT*.72;n=normalize(n+(vec3(0,ox.y,ox.x)*w.x+vec3(oy.x,0,oy.y)*w.y+vec3(oz,0)*w.z)*1.1);
sucio=cubre.a*smoothstep(.35,.8,dot(n,up)+(c.a-.5)*.9);a=mix(a,cubre.rgb*(.6+.7*l),sucio);return a*(.5+.6*c.a);}
vec3 cieloP(vec3 r,vec3 up){return vA*(.45+.75*max(dot(r,up),0.))+vL*(pow(max(dot(r,sun),0.),180.)*2.5+.02);}
void main(){float t=length(vP);vec3 d=vP/t,up=arribaP(vP),n=normalize(vN+up*1e-4);float s=sombraP(vP),su,nv=step(0.,vT.r);vec3 tT=vec3(abs(vT.r),vT.gb);
if(clase<.5||(clase>1.5&&vC.g<.5)){vec3 a=piedraP(tT,n,up,vC.r,su);a=nieveP(a,n,up,nv,vC.r);gl_FragColor=salidaP(luzP(a,n,d,up,t,vC.r,s,0.,.35),t,1.);return;}
if(clase<1.5){vec3 a=vC*vC*tT;float g=vn(vO*9.,0.)*.5+vn(vO*31.,0.)*.5;n=normalize(n+(vec3(vn(vO*40.,0.),vn(vO*40.+7.,0.),vn(vO*40.+13.,0.))-.5)*.35);a*=.75+.5*g;gl_FragColor=salidaP(luzP(a,n,d,up,t,1.,s,.12,.5),t,1.);return;}
// Cristal: reflejo del cielo, luz que lo atraviesa, vetas y burbujas dentro
n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,d)>0.)n=-n;float c=clamp(-dot(n,d),0.,1.),fr=.04+.96*pow(1.-c,5.);vec3 q=refract(d,n,.76),e=reflect(q,-normalize(up*.2+n));
float nu=vn(vO*3.5+q*1.3,0.)*.6+vn(vO*11.+q*3.,0.)*.4,ve=0.;
// Fracturas internas: planos torcidos que se ven a través de las caras
for(int i=0;i<3;i++){float k=float(i),w=dot(vO+q*(.12+.1*k),normalize(vec3(sin(k*2.1+1.),.6-.5*k,cos(k*3.7))))*(1.7+k)+nu*.5;ve+=pow(max(1.-abs(fract(w)-.5)*2.,0.),14.)*smoothstep(.35,.7,vn(vO*5.+k*9.,0.))*(.9-.2*k);}
float h=vC.r;
vec3 in_=tinte*(vA*(.55+.5*dot(q,up)+.25*nu)+vL*s*(.1+.5*pow(max(dot(q,sun),0.),3.)+.35*pow(max(dot(e,sun),0.),10.)))*mix(.55,1.15,h)+tinte*ve*(vA+vL*s*.3)*.35+vec3(.9,.95,1.)*(1.-h)*(vA*.25+vL*s*max(dot(n,sun),0.)*.12);
vec3 k=mix(in_/3.14*1.6,cieloP(reflect(d,n),up)*.55,fr)+vL*s*pow(max(dot(n,normalize(sun-d)),0.),240.)*1.6+brote*(.25+.9*lamp)*(.35+.9*(1.-h)+ve);
gl_FragColor=salidaP(k,t,1.);}`,
  solido = (clase, tinte = '#fff', brote = '#000') =>
    new T.ShaderMaterial({
      uniforms: {
        ...uPl,
        clase: { value: clase },
        tinte: { value: new T.Color(tinte) },
        brote: { value: new T.Color(brote) },
        cubre: { value: new T.Vector4(0, 0, 0, 0) },
      },
      vertexShader: solidoV,
      fragmentShader: solidoF,
      side: clase == 1 ? T.DoubleSide : T.FrontSide,
    });
// Junta geometrías ya colocadas: [geometría, color por vértice (función de su posición) o valor fijo]
const juntarFl = ps => {
  const p = [],
    n = [],
    c = [];
  for (const [g0, col] of ps) {
    const g = g0.index ? g0.toNonIndexed() : g0,
      a = g.attributes;
    p.push(...a.position.array);
    n.push(...a.normal.array);
    for (let i = 0; i < a.position.count; i++) c.push(...(col.call ? col(a.position.getY(i), i) : col));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
};
// Cactus columnar: tronco y brazos con costillas a lo largo de una curva. Las costillas claras son las filas de espinas.
const hacerCactus = lados => {
  const verde = new T.Color('#55633c'),
    punta = new T.Color('#8f8a62'),
    corcho = new T.Color('#6d5b41'),
    brazo = (ps, r, co) => {
      const cv = new T.CatmullRomCurve3(ps.map(q => V(...q))),
        m = lados > 20 ? 34 : 9,
        p = [],
        n = [],
        c = [],
        ix = [],
        x = V(),
        y = V(),
        u = V();
      for (let i = 0; i <= m; i++) {
        const t = 1 - (1 - i / m) ** 1.5, // más vueltas cerca de la punta
          o = cv.getPointAt(t),
          k = cv.getTangentAt(t);
        x.set(1, 0, 0.01).addScaledVector(k, -k.x).normalize();
        y.crossVectors(k, x);
        const fin = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.9) / 0.1) ** 2)),
          ra = r * (0.82 + 0.25 * Math.sin(t * 2.6)) * fin + 0.002;
        for (let j = 0; j <= lados; j++) {
          const a = (j / lados) * 2 * Math.PI,
            on = lados > 20 ? Math.cos(a * co) : 0,
            q = ra * (1 + 0.085 * on + 0.03 * Math.sin(t * 19 + a * 3));
          u.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
          p.push(o.x + u.x * q, o.y + u.y * q, o.z + u.z * q);
          const z = V().crossVectors(k, u);
          u.addScaledVector(z, 0.75 * Math.sin(a * co) * (on ? 1 : 0))
            .addScaledVector(k, 1 - fin)
            .normalize();
          n.push(u.x, u.y, u.z);
          // Filas de espinas en el lomo de las costillas, y corcho pardo hacia la base
          const l = on > 0.9 && lados > 20 ? 0.35 + 0.5 * (i & 1) : 0.1 * Math.max(0, on),
            g = ss(0.9, -0.1, o.y + 0.35 * Math.sin(a * 2 + 1)) * 0.8;
          for (const e of ['r', 'g', 'b']) {
            const k = verde[e] + (punta[e] - verde[e]) * l;
            c.push((k + (corcho[e] - k) * g) ** 0.5 * (0.86 + 0.14 * on));
          }
        }
      }
      const w = lados + 1;
      for (let i = 0; i < m; i++)
        for (let j = 0; j < lados; j++) {
          const a = i * w + j;
          ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      g.setIndex(ix);
      return g.toNonIndexed();
    },
    gs = [
      brazo(
        [
          [0, -0.3, 0],
          [0.02, 1, 0],
          [-0.02, 2.1, 0.02],
          [0, 3.15, 0],
        ],
        0.29,
        12,
      ),
      brazo(
        [
          [0.12, 1.15, 0],
          [0.5, 1.22, 0.03],
          [0.72, 1.55, 0.05],
          [0.7, 2.45, 0.02],
        ],
        0.18,
        9,
      ),
      brazo(
        [
          [-0.1, 1.5, 0],
          [-0.42, 1.52, -0.05],
          [-0.6, 1.8, -0.06],
          [-0.6, 2.35, -0.05],
        ],
        0.16,
        9,
      ),
    ];
  return juntarFl(
    gs.map(g => [g, (_, i) => [g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)]]),
  );
};
// Un cristal: prisma de seis caras desiguales acabado en punta torcida
const prisma = (r, h, sem) => {
  const az = k => {
      const s = Math.sin(sem * 91.7 + k * 47.3) * 43758.5;
      return s - Math.floor(s);
    },
    a = [...Array(6)].map((_, i) => ((i + (az(i) - 0.5) * 0.35) / 6) * 2 * Math.PI),
    an = (y, k) =>
      a.map((g, i) => [
        Math.cos(g) * r * k * (0.8 + 0.35 * az(i + 9)),
        y + (az(i + 20) - 0.5) * r * 0.7 * (y > 0),
        Math.sin(g) * r * k * (0.8 + 0.35 * az(i + 9)),
      ]),
    A = an(0, 0.85),
    B = an(h * 0.72, 1),
    C = [(az(40) - 0.5) * r * 0.9, h, (az(41) - 0.5) * r * 0.9],
    p = [];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    p.push(...A[i], ...B[i], ...A[j], ...A[j], ...B[i], ...B[j], ...B[i], ...C, ...B[j]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
};
// Ramo de cristales. ps: [radio, alto, x, z, inclinación, giro]
const ramo = ps =>
  ps.map(([r, h, x, z, inc, gi], k) => {
    const g = prisma(r, h, k + 1);
    return [
      g.applyMatrix4(
        new T.Matrix4().compose(V(x, -0.12, z), new T.Quaternion().setFromEuler(new T.Euler(inc, gi, 0, 'YXZ')), V(1, 1, 1)),
      ),
      y => [Math.min(1, 0.15 + y / (h * 0.8)), 1, 0],
    ];
  });
const geoCristal = juntarFl(
    ramo([
      [0.3, 2.5, 0, 0, 0.06, 0],
      [0.2, 1.75, 0.34, 0.1, 0.34, 1.3],
      [0.22, 1.55, -0.3, -0.16, 0.42, 4.5],
      [0.14, 1.15, 0.05, 0.36, 0.52, 0.1],
      [0.13, 0.95, -0.12, -0.4, 0.6, 3.3],
      [0.1, 0.8, 0.42, -0.28, 0.75, 2.2],
      [0.09, 0.62, -0.48, 0.2, 0.85, 5.3],
      [0.07, 0.5, 0.3, 0.48, 0.9, 0.7],
    ]),
  ),
  PIEDRAS = FOLLAJE.piedras.map(l => l.map(p => leerMalla(p, 1))),
  geoVeta = (() => {
    const b = PIEDRAS[1][1].clone().scale(0.72, 0.5, 0.72).translate(0, 0.05, 0).toNonIndexed(),
      c = b.attributes.color;
    return juntarFl([
      [b, (_, i) => [c.getX(i), 0, 0]],
      ...ramo([
        [0.17, 1.55, 0, 0, 0.08, 0],
        [0.13, 1.1, 0.34, 0.12, 0.5, 1.2],
        [0.13, 1.0, -0.32, -0.14, 0.55, 4.6],
        [0.1, 0.85, -0.04, 0.34, 0.6, 0.1],
        [0.09, 0.7, 0.1, -0.36, 0.75, 2.9],
        [0.07, 0.6, 0.42, -0.2, 0.9, 2.0],
      ]),
    ]);
  })();
const matRoca = solido(0),
  matCarne = solido(1),
  matHielo = solido(2, '#a9dcf2', '#0a3c55'),
  matVeta = solido(2),
  glowO = conAire(
    new T.MeshStandardMaterial({
      vertexColors: true,
      emissive: '#1fbf62',
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.15,
    }),
  );
// ---- Láminas: cada especie vista desde 2 lados y 4 alturas, dibujada al empezar en un lienzo de 8 x 8 ----
const ELEV = [0, 25, 50, 80], // grados de cada altura; los shaders llevan los mismos números
  pintarFl = ren.render.bind(ren), // se guarda porque las pruebas lo anulan mientras preparan la escena
  GEOF_ = ESPECIES.map((_, e) => hacerPlanta(e)),
  GEOFB = ESPECIES.map((_, e) => hacerPlanta(e, 0.5, 2)),
  // Medidas de cada fila: alto y semiancho; las dos últimas son grupos de árboles, en metros
  MEDL = GEOF_.map(g => {
    const p = g.attributes.position;
    let r = 0,
      h = 0;
    for (let i = 0; i < p.count; i++) {
      r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
      h = Math.max(h, p.getY(i));
    }
    return new T.Vector2(h, r);
  });
MEDL.push(new T.Vector2(15, 25), new T.Vector2(14, 26));
const lienzoFl = lado =>
  new T.WebGLRenderTarget(lado, lado, {
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: false,
    depthBuffer: false,
    anisotropy: 2,
  });
let lamC = lienzoFl(8),
  lamN = lienzoFl(8),
  lamLado = 0;
Object.assign(uPl, { lamC: { value: null }, lamN: { value: null }, med: { value: MEDL }, hayL: { value: 0 } });
const matHorno = new T.ShaderMaterial({
    uniforms: { ...uPl, modo: { value: 0 }, grupo: { value: 0 } }, // grupo: alto de los grupos de árboles, o 0
    side: T.DoubleSide,
    vertexShader: `attribute vec4 dat;attribute vec3 cara;uniform float grupo;varying vec2 vU;varying vec3 vN,vO,vM;varying vec4 vD;varying vec2 vG;void main(){vU=uv;vD=dat;vO=position;vM=normal;vN=normalize(mat3(modelViewMatrix)*normal);
// En los grupos, cada árbol con su tono y menos luz cuanto más abajo, entre las copas
vG=vec2(1.);if(grupo>.5){vG.x=.62+.56*fract(modelMatrix[3].x*7.31+modelMatrix[3].z*3.7);vG.y=mix(.3,1.,smoothstep(.2,.8,(modelMatrix*vec4(position,1.)).y/grupo));}
vec3 c=normalize(mat3(modelViewMatrix)*cara);vD.w=dat.y>.5?1.:smoothstep(.05,.3,abs(c.z));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `precision highp sampler2DArray;uniform sampler2D hojas;uniform sampler2DArray cort;uniform float modo;varying vec2 vU,vG;varying vec3 vN,vO,vM;varying vec4 vD;
void main(){vec3 a;if(vD.y>.5){vec4 c=textureLod(cort,vec3(vO.zy*vec2(.9,.55),floor(vD.y+.5)-1.),3.);a=c.rgb*c.rgb*.85*(.45+.7*c.a);}else{vec4 h=texture2D(hojas,vU);vec2 tx=vec2(textureSize(hojas,0)),gx=dFdx(vU)*tx,gy=dFdy(vU)*tx;
if(h.a*(1.+min(max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy)))),5.)*.22)*vD.w<.4)discard;a=h.rgb;}
vec3 n=normalize(vN);n.z=max(n.z,.05);n=normalize(n);gl_FragColor=modo<.5?vec4(sqrt(a*vG.x*mix(.7,1.,vG.y)),1.):vec4(n.xy*.5+.5,vD.x*vG.y,1.);}`,
  }),
  // Reduce cada vista a su casilla; lo transparente toma el color medio para que los bordes no se oscurezcan
  copiaFl = pasada(
    `uniform sampler2D a;uniform float niv;void main(){vec4 c=textureLod(a,uv_,niv),m=textureLod(a,uv_,12.);c.rgb=c.a>.02?c.rgb/c.a:m.rgb/max(m.a,1e-3);gl_FragColor=c;}`,
    { a: { value: null }, niv: { value: 2 } },
  );
// Escena de cada fila: un árbol, o varios para los grupos
const filaHorno = fila => {
  const s = new T.Scene(),
    pon = (e, x, z, k, g) => {
      const m = new T.Mesh((fila < 6 ? GEOF_ : GEOFB)[e], matHorno);
      m.position.set(x, 0, z);
      m.scale.setScalar(k);
      m.rotation.y = g;
      m.frustumCulled = false;
      s.add(m);
    };
  if (fila < 6) pon(fila, 0, 0, 1, 0);
  else
    // Grupo de contorno irregular con copas de tamaños muy distintos
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4 + fila,
        r = 20.5 * Math.sqrt((i + 0.3) / 32) * (0.8 + 0.26 * Math.sin(a * 2 + 1) + 0.16 * Math.sin(a * 3 + fila)),
        q = ((i * 0.618 + 0.3) % 1) ** 1.6;
      pon(
        fila == 6 ? [0, 1, 0, 2, 0, 0, 2][i % 7] : [3, 4, 3, 3, 4, 3, 3][i % 7],
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.75 + 0.95 * q,
        a * 3,
      );
    }
  return s;
};
const hornearLaminas = () => {
  const L = calidad().detalle > 1 ? 256 : 128;
  if (faltanFotos || lamLado == L) return;
  lamLado = L;
  const cu = new T.OrthographicCamera(),
    tmp = new T.WebGLRenderTarget(L * 4, L * 4, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true }),
    dest = ren.getRenderTarget(),
    color = ren.getClearColor(new T.Color()),
    alfa = ren.getClearAlpha(),
    sombra = ren.shadowMap.enabled;
  ren.shadowMap.enabled = false;
  lamC.dispose();
  lamN.dispose();
  lamC = lienzoFl(L * 8);
  lamN = lienzoFl(L * 8);
  ren.setClearColor(0, 0);
  for (let f = 0; f < 8; f++) {
    const s = filaHorno(f),
      { x: h, y: w } = MEDL[f];
    matHorno.uniforms.grupo.value = f > 5 ? h : 0;
    for (let az = 0; az < 2; az++)
      for (let k = 0; k < 4; k++) {
        const e = (ELEV[k] * Math.PI) / 180,
          hh = ((h / 2) * Math.cos(e) + w * Math.sin(e)) * 1.04;
        cu.left = -w * 1.04;
        cu.right = w * 1.04;
        cu.top = hh;
        cu.bottom = -hh;
        cu.near = 1;
        cu.far = 200;
        cu.updateProjectionMatrix();
        cu.position.set(Math.sin(az * 1.9) * Math.cos(e), Math.sin(e), Math.cos(az * 1.9) * Math.cos(e)).multiplyScalar(90);
        cu.position.y += h / 2;
        cu.lookAt(0, h / 2, 0);
        for (const [modo, rt] of [
          [0, lamC],
          [1, lamN],
        ]) {
          matHorno.uniforms.modo.value = modo;
          ren.setRenderTarget(tmp);
          pintarFl(s, cu);
          copiaFl.u.a.value = tmp.texture;
          rt.viewport.set((az * 4 + k) * L, f * L, L, L);
          rt.scissor.copy(rt.viewport);
          rt.scissorTest = true;
          // Los niveles reducidos del lienzo se calculan con la última casilla
          rt.texture.generateMipmaps = f == 7 && az == 1 && k == 3;
          ren.setRenderTarget(rt);
          pintarFl(copiaFl.s, camP);
        }
      }
  }
  tmp.dispose();
  ren.setRenderTarget(dest);
  ren.setClearColor(color, alfa);
  ren.shadowMap.enabled = sombra;
  uPl.lamC.value = lamC.texture;
  uPl.lamN.value = lamN.texture;
  uPl.hayL.value = 1;
};
// Coloca la lámina: ve hacia quien mira (cz = 0) o hacia el sol (sombras). iP posición y tamaño · iQ fila, tono, ancho y lado · iN suelo
const glLamina = `
attribute vec4 iP,iQ,iN;uniform vec2 med[8],pasoL;uniform vec3 nCen;uniform float nRad,zona,hayL;varying vec2 vA0,vA1;varying float vK,vF;
vec3 laminaP(vec3 v,out vec3 X,out vec3 Y,out vec3 c){vec3 p=(modelMatrix*vec4(iP.xyz,1.)).xyz,u=normalize(p*.001+Up*(R+H));float f=floor(iQ.x*255.+.5),s=iP.w,an=iQ.z*255./32.;vec2 m=med[int(f)];
c=p+u*m.x*.5*s;if(v==vec3(0))v=normalize(c);float sE=clamp(-dot(v,u),0.,.985),cE=sqrt(1.-sE*sE),e=degrees(asin(sE));X=normalize(cross(v,u));Y=normalize(u-v*dot(u,v));
float hh=m.x*.5*cE+m.y*sE*an,k=e<25.?e/25.:e<50.?e/25.:2.+min((e-50.)/30.,1.);float k0=min(floor(k),2.);vK=k-k0;
vec2 q=position.xy*.475+.5;float col=floor(iQ.w*1.99)*4.+k0,es=fract(iQ.w*3.98)<.5?-1.:1.;q.x=.5+(q.x-.5)*es;vA0=(vec2(col,f)+q)/8.;vA1=(vec2(col+1.,f)+q)/8.;
float t=length(p);vF=smoothstep(pasoL.x,mix(pasoL.x,pasoL.y,.6),t);if(zona>.5&&distance(p,nCen)<nRad||hayL<.5)vF=0.;
vec3 o=c+(X*position.x*m.y*an+Y*position.y*hh)*s;X*=es;return o;} // la mitad de las láminas, en espejo
`,
  matLam = zona =>
    new T.ShaderMaterial({
      uniforms: { ...uPl, zona: { value: zona } },
      alphaToCoverage: true,
      vertexShader:
        '#include <common>\n' +
        glPlantaV +
        glLamina +
        `varying vec3 vX,vY,vP;varying vec2 vT;void main(){vec3 c,v=vec3(0);vec3 w=laminaP(v,vX,vY,c);vP=w;float tn=iQ.y*255.;vT.y=step(127.5,tn);vT.x=(tn-128.*vT.y)/127.;if(vF<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
aireP(c);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);fondoP();}`,
      fragmentShader:
        glPlantaF +
        `uniform sampler2D lamC,lamN;uniform vec4 hojaC;varying vec3 vX,vY,vP;varying vec2 vA0,vA1,vT;varying float vK,vF;
void main(){float t=length(vP);vec3 d=vP/t,up=arribaP(vP);
vec4 h=mix(texture2D(lamC,vA0),texture2D(lamC,vA1),vK);vec2 g=fwidth(vA0)*vec2(textureSize(lamC,0));float al=corteP(h.a*(1.+min(max(log2(max(g.x,g.y)),0.),4.)*.25),.42);if(vF<.999){al=min(al,vF+(ruidoP()-.5)/max(a2c,1.));if(al<(a2c>.5?.03:.5))discard;}
vec4 m=mix(texture2D(lamN,vA0),texture2D(lamN,vA1),vK);vec2 q=m.xy*2.-1.;vec3 n=normalize(vX*q.x+vY*q.y-d*sqrt(max(1.-dot(q,q),.02)));
float l=dot(h.rgb,vec3(.3,.6,.1));vec3 a=h.rgb*h.rgb*mix(vec3(1.06,1.,.86),vec3(.86,.98,.95),vT.x)*(.7+.24*fract(vT.x*7.3));a=mix(a,dot(a,vec3(.3,.6,.1))*hojaC.rgb*2.6,hojaC.w);a=nieveP(a,n,up,vT.y,h.g*2.8-.74);
// Sombra que la propia copa se da: por detrás llega poco sol
float s=sombraP(vP)*mix(.5,1.,smoothstep(-.35,.35,dot(n,sun)))*mix(.5,1.,m.b);
gl_FragColor=salidaP(luzP(a,n,d,up,t,m.b,s,.45*m.b,.12),t,al);}`,
    }),
  matLamC = matLam(0),
  matLamL = matLam(1),
  // En el mapa de sombras, la lámina mira al sol
  matLamS = new T.ShaderMaterial({
    uniforms: { ...uPl, zona: { value: 0 } },
    side: T.DoubleSide,
    vertexShader:
      '#include <common>\nuniform vec3 Up,sun;uniform float R,H;' +
      glLamina +
      `void main(){vec3 X,Y,c;vec3 w=laminaP(-sun,X,Y,c);gl_Position=vF<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `#include <common>
#include <packing>
uniform sampler2D lamC;varying vec2 vA0,vA1;varying float vK,vF;void main(){if(mix(texture2D(lamC,vA0).a,texture2D(lamC,vA1).a,vK)<.4)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`,
  }),
  // Sombra pintada en el suelo para los árboles a los que no llega el mapa de sombras
  matSue = zona =>
    new T.ShaderMaterial({
      uniforms: { ...uPl, zona: { value: zona } },
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.ZeroFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader:
        '#include <common>\n' +
        glPlantaV +
        glLamina +
        `varying float vS;uniform float alcS;void main(){vec3 X,Y,c;vec3 w=laminaP(-sun,X,Y,c),p=(modelMatrix*vec4(iP.xyz,1.)).xyz,n=normalize(iN.xyz*2.-1.);float l=dot(n,sun),t=length(p);
vS=smoothstep(alcS*.95,alcS*1.25,t)*step(.5,vF)*smoothstep(.04,.14,l)*(1.-smoothstep(2200.,3200.,t));if(vS<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
w-=sun*clamp(dot(w-p,n)/max(l,.05),-5.,90.);w+=n*.25;aireP(p);float D=dot(vL,vec3(.33)),A=dot(vA,vec3(.33));vS*=D/(D+A*.8+1e-4)*(iQ.x*255.>5.5?.62:.92)*dot(vE,vec3(.33)); // entre las copas de un grupo llega luz de otros lados

gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);float e=gl_Position.w;gl_Position.z=(log2(max(1e-6,1.+e*.985-.4))*logDepthBufFC-1.)*e;}`,
      fragmentShader: `uniform sampler2D lamC;varying vec2 vA0,vA1;varying float vK,vS;void main(){float a=mix(texture2D(lamC,vA0).a,texture2D(lamC,vA1).a,vK);if(a*vS<.01)discard;gl_FragColor=vec4(0,0,0,smoothstep(.1,.75,a)*vS);}`,
    }),
  matSueC = matSue(0),
  matSueL = matSue(1),
  cuadroFl = (() => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    return g;
  })(),
  // Malla de láminas a partir de sus datos: P (4 números por lámina) y Q (8 octetos)
  mallaLam = (P, Q, n, lejos) => {
    const g = new T.InstancedBufferGeometry();
    g.index = cuadroFl.index;
    g.attributes.position = cuadroFl.attributes.position;
    g.setAttribute('iP', new T.InstancedBufferAttribute(P, 4));
    const b = new T.InstancedInterleavedBuffer(Q, 8);
    g.setAttribute('iQ', new T.InterleavedBufferAttribute(b, 4, 0, true));
    g.setAttribute('iN', new T.InterleavedBufferAttribute(b, 4, 4, true));
    g.instanceCount = n;
    const m = new T.Mesh(g, lejos ? matLamL : matLamC),
      s = new T.Mesh(g, lejos ? matSueL : matSueC);
    m.renderOrder = 2;
    s.renderOrder = 1;
    m.add(s);
    m.frustumCulled = s.frustumCulled = lejos;
    // Los trozos lejanos son muchos: su matriz se actualiza a mano solo si se ven
    m.matrixAutoUpdate = s.matrixAutoUpdate = !lejos;
    return m;
  };
// ---- Mallas de lo cercano ----
const instFl = (g, m, n) => {
    const q = new T.InstancedMesh(g, m, n);
    q.frustumCulled = false;
    q.count = 0;
    q.castShadow = q.receiveShadow = true;
    q.setColorAt(0, new T.Color(1, 1, 1));
    scene.add(q);
    return q;
  },
  // Dos detalles por especie: entero y con la mitad de láminas
  ARBOL = GEOF_.map((g, e) =>
    [g, GEOFB[e]].map(k => {
      const q = instFl(k, matPlanta, 180);
      q.customDepthMaterial = matPlantaS;
      q.renderOrder = 2;
      return q;
    }),
  ),
  geoCapsula = geo([
    [cy(0.5, 0.62, 0.22, 24), K, 0, 0.2, 0],
    [cap(0.3, 0.75), '#59ff9c', 0, 1.05, 0],
    [cy(0.36, 0.36, 0.12, 24), W, 0, 0.62, 0],
    [cy(0.36, 0.36, 0.12, 24), W, 0, 1.5, 0],
    [cy(0.05, 0.05, 1.5, 8), W, 0.42, 0.95, 0],
    [cy(0.05, 0.05, 1.5, 8), W, -0.42, 0.95, 0],
  ]),
  // Por tipo, especie y detalle; los tipos 0 y 1 son ARBOL
  SOLIDO = {
    2: PIEDRAS.map(l => l.map(g => instFl(g, matRoca, 600))),
    3: [
      [hacerCactus(48), hacerCactus(9)].map(g => instFl(g, matCarne, 400)),
      ...FOLLAJE.aloes.map(a => [instFl(leerMalla(a, 3), matCarne, 300)]),
    ],
    4: [[instFl(geoCristal, matHielo, 900)]],
    5: [[instFl(geoCapsula, glowO, 60)]],
    6: [[instFl(geoVeta, matVeta, 120)]],
  },
  SOLIDOS = Object.values(SOLIDO).flat(2),
  // Una malla por tipo (0 a 6), para las sombras
  veg = [ARBOL[0][0], ARBOL[3][0], ...[2, 3, 4, 5, 6].map(t => SOLIDO[t][0][0])],
  // Especies de cada tipo y su malla, para las plantas que salen volando (juego/fisica.js)
  FORMAS = { 0: [0, 1, 2], 1: [3, 4, 5], 3: [0, 1, 2], 4: [0] },
  mallaDe = (t, e) => (t < 2 ? ARBOL[e] : SOLIDO[t][e] || SOLIDO[t][0])[0],
  cells = new Map(),
  esquinas = new Map();
let vk = '', // celda y calidad con las que se calculó la lista; '' obliga a rehacerla
  anchor = V(),
  caps = [],
  vetas = [],
  adornos = [], // rocas, cactus, cristales, vetas y cápsulas que se dibujan
  plantas = []; // plantas a las que se puede disparar: [tipo, posición, giro, tamaño], con k clave, e especie, c tono, az lado y n inclinación del suelo
const taken = new Set();
// Cara del cubo y coordenadas (-1 a 1) de una dirección
const cube = d => {
  const a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)],
    m = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2,
    v = d.getComponent(m),
    o = [
      [d.y, d.z],
      [d.x, d.z],
      [d.x, d.y],
    ][m];
  return [m * 2 + (v < 0 ? 1 : 0), ...o.map(t => (Math.atan(t / Math.abs(v)) * 4) / Math.PI)];
};
// Punto del suelo en la esquina de una celda. Se guarda: cada uno sirve a cuatro celdas.
const esquina = (f, i, j) => {
  const k = f + '_' + i + '_' + j;
  let v = esquinas.get(k);
  if (!v) {
    const d = dirOf(f, (i / CELLS[act_]) * 2 - 1, (j / CELLS[act_]) * 2 - 1);
    esquinas.set(k, (v = V(...d).multiplyScalar(R + hei(...d, 0))));
  }
  return v;
};
const normalCelda = (f, i, j) => {
  const o = esquina(f, i, j),
    n = V()
      .subVectors(esquina(f, i + 1, j), o)
      .cross(V().subVectors(esquina(f, i, j + 1), o))
      .normalize();
  return n.dot(o) < 0 ? n.negate() : n;
};
const cell = (f, i, j, n) => {
  const k = f + '_' + i + '_' + j + (n ? '_' + n : '');
  let r = cells.get(k);
  if (r) return r;
  r = [];
  const nc = normalCelda(f, i, j),
    c = n ? nc.dot(esquina(f, i, j)) / esquina(f, i, j).length() : 1,
    o = plantaDe(act_, f, i, j, n, hoyos[act_], n ? Math.sqrt(1 - c * c) / c : undefined);
  if (o) {
    const u = V(...o.d);
    r = [
      o.t,
      u.clone().multiplyScalar(R + o.a - 0.15 * o.s),
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), u).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), o.g * 6.3)),
      o.s,
    ];
    Object.assign(r, { e: o.e, c: o.c, az: o.az, n: nc, n_: n, nv: +o.nv });
  }
  r.k = act_ + ':' + k;
  cells.set(k, r);
  return r;
};
// ---- Lista de plantas cercanas: se calcula por partes para no parar el juego ----
const LAMC = 9000,
  lamP = new Float32Array(LAMC * 4),
  lamQ = new Uint8Array(LAMC * 8),
  mLam = mallaLam(lamP, lamQ, 0, false),
  obra = { k: '', f: 0, i: 0, j: 0, pend: [], l: [], p: V(), b: -1 }, // lista en construcción
  cerca = []; // árboles enteros: {m matriz, x, y, z, e, r, c}
mLam.castShadow = true;
mLam.customDepthMaterial = matLamS;
scene.add(mLam);
let nCerca = 0,
  puntoC = V(1e9, 0, 0), // dónde se eligieron los árboles enteros
  mundoFl = -1;
const discos = {}; // desplazamientos de las celdas de un círculo, de dentro afuera
const disco = r =>
  (discos[r] ||= (() => {
    const l = [];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) l.push([x, y]);
    return l.sort((a, b) => b[0] * b[0] + b[1] * b[1] - a[0] * a[0] - a[1] * a[1]);
  })());
// Distancias a las que un árbol entero pierde detalle y pasa a lámina, según la calidad
const DETF = [
    [0, 26],
    [14, 42],
    [28, 62],
    [45, 92],
  ],
  listaCerca = () => {
    const { l, p, f, i, j } = obra,
      r = calidad().flora,
      dir = V();
    // Hasta dónde llega de verdad el círculo de celdas: miden 19 m en el centro de cada cara del cubo y menos hacia las esquinas
    let lim = r * 19.1;
    for (let g = 0; g < 16; g++) {
      const u = ((i + 0.5 + r * Math.cos(g * 0.3927)) / CELLS[act_]) * 2 - 1,
        v = ((j + 0.5 + r * Math.sin(g * 0.3927)) / CELLS[act_]) * 2 - 1;
      dir.set(...dirOf(f, u, v)).multiplyScalar(p.length());
      lim = Math.min(lim, dir.distanceTo(p) - 12);
    }
    anchor.copy(p);
    plantas = [];
    adornos = [];
    caps = [];
    vetas = [];
    let n = 0,
      llega = lim; // en un bosque muy denso la lista se llena antes: desde ahí siguen los trozos lejanos
    for (const c of l) {
      const t = c[0];
      if (rotas.has(c.k)) continue;
      if (t == 5) {
        if (taken.has(c.k)) continue;
        caps.push(c);
      }
      if (S.land && c[1].distanceTo(S.p) < (t < 2 ? 8 + 5 * c[3] : 11)) continue;
      if (t == 6) {
        if (minadas.has(c.k)) continue;
        vetas.push(c);
      }
      const d = c[1].distanceTo(p);
      if (t < 2) {
        if (d > lim) continue;
        if (n < LAMC) {
          lamP[n * 4] = c[1].x - p.x;
          lamP[n * 4 + 1] = c[1].y - p.y;
          lamP[n * 4 + 2] = c[1].z - p.z;
          lamP[n * 4 + 3] = c[3];
          lamQ.set(
            [c.e, c.c * 127 + 128 * c.nv, 32, c.az * 255, c.n.x * 127.5 + 127.5, c.n.y * 127.5 + 127.5, c.n.z * 127.5 + 127.5],
            n * 8,
          );
          n++;
        } else llega = Math.min(llega, d);
      } else adornos.push(c);
      // Las plantas acompañantes, solo de cerca: cada disparo recorre la lista entera
      if (!c.n_ || d < 150) plantas.push(c);
    }
    mLam.geometry.instanceCount = n;
    mLam.geometry.attributes.iP.needsUpdate = mLam.geometry.attributes.iQ.data.needsUpdate = true;
    uPl.nRad.value = llega;
    puntoC.x = 1e9;
  },
  mFl = new T.Matrix4(),
  eFl = V(),
  vFl = V(),
  cFl = new T.Color();
// Cada pocos metros: qué árboles se dibujan enteros y con qué detalle lo demás
const elegirCerca = p => {
  puntoC.copy(p);
  const lim = (uPl.pasoL.value.y + 6) ** 2;
  nCerca = 0;
  for (const q of SOLIDOS) q.count = 0;
  for (const l of [plantas, adornos])
    for (const c of l) {
      const t = c[0],
        d = c[1].distanceToSquared(p);
      if (l == plantas) {
        if (t > 1 || d > lim) continue;
        const o = (cerca[nCerca++] ||= { m: new T.Matrix4(), p: V(), e: 0, r: 0, c: 0, nv: 0 });
        o.p.subVectors(c[1], anchor);
        o.m.compose(o.p, c[2], eFl.setScalar(c[3]));
        o.e = c.e;
        o.r = c[3] * 8;
        o.c = c.c;
        o.nv = c.nv;
        continue;
      }
      const f = SOLIDO[t],
        g = f[c.e] || f[0],
        q = g[d > 70 * 70 && g.length > 1 ? 1 : 0];
      if (q.count >= q.instanceMatrix.count) continue;
      q.setMatrixAt(q.count, mFl.compose(vFl.subVectors(c[1], anchor), c[2], eFl.setScalar(c[3])));
      const k = 0.82 + 0.36 * ((c.c * 7.3) % 1);
      q.setColorAt(q.count++, cFl.setRGB(k * (0.96 + 0.08 * c.c) + 10 * c.nv, k, k * (1.04 - 0.08 * c.c)));
    }
  for (const q of SOLIDOS) q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true;
};
// Cada fotograma: solo los árboles enteros que se ven o que pueden dar sombra a lo que se ve
const pintarCerca = () => {
  const dir = vFl.set(0, 0, -1).applyQuaternion(cq),
    cono = Math.cos(Math.min(1.5, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.hypot(1, cam.aspect)) + 0.06)),
    [l0] = DETF[calidad().detalle],
    ox = anchor.x - C.x,
    oy = anchor.y - C.y,
    oz = anchor.z - C.z;
  for (const a of ARBOL) a[0].count = a[1].count = 0;
  for (let i = 0; i < nCerca; i++) {
    const o = cerca[i],
      x = o.p.x + ox,
      y = o.p.y + oy,
      z = o.p.z + oz,
      d = Math.hypot(x, y, z),
      // Hacia el sol también cuentan: su sombra viene hacia aquí
      ve = d < 22 + o.r || (x * dir.x + y * dir.y + z * dir.z + o.r) / d > cono || (x * sun.x + y * sun.y + z * sun.z) / d > 0.55;
    if (!ve) continue;
    const q = ARBOL[o.e][d < l0 ? 0 : 1];
    if (q.count >= q.instanceMatrix.count) continue;
    q.instanceMatrix.array.set(o.m.elements, q.count * 16);
    const k = 0.7 + 0.24 * ((o.c * 7.3) % 1),
      a = q.instanceColor.array,
      j = q.count++ * 3;
    // El mismo tono que usan las láminas
    a[j] = k * (1.06 - 0.2 * o.c) + 10 * o.nv; // 10 de más: nevado
    a[j + 1] = k * (1 - 0.02 * o.c);
    a[j + 2] = k * (0.86 + 0.09 * o.c);
  }
  for (const a of ARBOL)
    for (const q of a) {
      q.visible = q.count > 0;
      if (q.visible) q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true;
    }
};
// Colores que dependen del mundo
const CUBRE = {
  pradera: [0.085, 0.1, 0.035, 0.6],
  nieve: [0.78, 0.84, 0.92, 0.95],
  arena: [0.5, 0.26, 0.12, 0.55],
  regolito: [0.2, 0.19, 0.18, 0.25],
};
const vestirMundo = () => {
  const b = BD[act_],
    c = new T.Color(b.polvo),
    l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1,
    t = b.tinte || [1, 1, 1],
    k = CUBRE[b.suelo];
  matRoca.uniforms.tinte.value.setRGB(...['r', 'g', 'b'].map(q => 0.45 + (0.55 * c[q]) / l), T.LinearSRGBColorSpace);
  for (const m of [matRoca, matVeta]) m.uniforms.cubre.value.set(k[0] * t[0], k[1] * t[1], k[2] * t[2], k[3]);
  c.set(MINERALES[b.mineral].color);
  matVeta.uniforms.tinte.value.copy(c);
  matVeta.uniforms.brote.value.copy(c).multiplyScalar(0.85);
  c.set(b.hoja || '#fff');
  uPl.hojaC.value.set(c.r, c.g, c.b, b.hoja ? 0.85 : 0);
};
const plants = (p, h) => {
  const on = h < 1500,
    q = calidad();
  hornearLaminas();
  if (mundoFl != act_) {
    mundoFl = act_;
    obra.k = vk = '';
    obra.l = [];
    obra.pend = [];
    plantas = [];
    adornos = [];
    caps = [];
    vetas = [];
    nCerca = mLam.geometry.instanceCount = 0;
    esquinas.clear();
    for (const m of SOLIDOS) m.count = 0;
    vestirMundo();
  }
  uPl.a2c.value = q.msaa;
  // Con sombras en varias zonas, el mapa llega más lejos
  const z = U.scas?.value;
  uPl.alcS.value = z && z[0].x > 2.5 && z[2].x ? z[0].y / z[2].x : 90;
  const [, lim] = DETF[q.detalle];
  uPl.pasoL.value.set(lim * 0.91, lim);
  bosqueLejano(p, h);
  mLam.visible = on;
  mLam.children[0].visible = !!q.sombras;
  for (const m of SOLIDOS) m.visible = on && m.count > 0;
  for (const a of ARBOL) a[0].visible = a[1].visible = on;
  if (!on) {
    uPl.nRad.value = 0;
    vk = '';
    return;
  }
  const N = CELLS[act_],
    [f, a, b] = cube(p.clone().normalize()),
    i = Math.floor(((a + 1) / 2) * N),
    j = Math.floor(((b + 1) / 2) * N),
    k = [f, i >> 1, j >> 1, q.flora] + '';
  if (k != vk) {
    vk = k;
    if (cells.size > 40000) cells.clear();
    if (esquinas.size > 20000) esquinas.clear();
    Object.assign(obra, { k, f, i, j, l: [], pend: [...disco(q.flora)] });
    obra.p.copy(p);
  }
  if (obra.pend.length) {
    const t0 = performance.now(),
      // Recién llegado se hace más deprisa
      tope = plantas.length ? 2.5 : 8;
    while (obra.pend.length && performance.now() - t0 < tope)
      for (let g = 0; g < 8 && obra.pend.length; g++) {
        const [x, y] = obra.pend.pop();
        for (let n = 0; n < NPL; n++) {
          const c = cell(obra.f, obra.i + x, obra.j + y, n);
          if (c.length) obra.l.push(c);
        }
      }
    if (!obra.pend.length) listaCerca();
  }
  if (puntoC.distanceToSquared(p) > 16) elegirCerca(p);
  mLam.position.subVectors(anchor, C);
  uPl.nCen.value.copy(mLam.position);
  for (const m of SOLIDOS) m.position.copy(mLam.position);
  for (const a of ARBOL) a[0].position.copy(mLam.position) && a[1].position.copy(mLam.position);
  pintarCerca();
};
// ---- Bosque lejano: trozos cuadrados calculados en un worker, más gruesos cuanto más lejos ----
const ALCB = [0, 3200, 6500, 11000], // hasta dónde llega, según el detalle
  PARTE = [0, 900, 2600, 5600],
  PASOB = [1, 2, 2, 4], // celdas por casilla // un trozo de este nivel se divide en cuatro si está más cerca
  trozosB = new Map();
let wBos = null,
  tBos = 0,
  idBos = 0,
  enB = 0;
const llegaTrozo = (o, r) => {
  enB--;
  o.pide = false;
  if (o.fuera) return;
  quitarMalla(o);
  o.listo = true;
  if (!r.n) return;
  const m = mallaLam(r.P, r.Q, r.n, true);
  // Esfera que lo encierra, con la altura del terreno: si no, en lo alto desaparecían trozos a la vista
  const a = V(1e9, 1e9, 1e9),
    z = V(-1e9, -1e9, -1e9),
    q = V();
  for (let i = 0; i < r.n * 4; i += 4) {
    a.min(q.set(r.P[i], r.P[i + 1], r.P[i + 2]));
    z.max(q);
  }
  m.geometry.boundingSphere = new T.Sphere(a.clone().add(z).multiplyScalar(0.5), a.distanceTo(z) / 2 + 45);
  m.cen = V(...r.c);
  m.visible = false;
  scene.add(m);
  o.m = m;
};
const quitarMalla = o => {
  if (!o.m) return;
  scene.remove(o.m);
  o.m.geometry.dispose();
  o.m = null;
};
try {
  wBos = new Worker(
    URL.createObjectURL(
      new Blob([
        'const BD=' +
          JSON.stringify(MUNDOS) +
          ',rel=(' +
          crearRelieve +
          ')(BD),{trozo}=(' +
          crearFlora +
          ')(rel,BD);onmessage=e=>{const[id,b,f,i,j,n,p,h]=e.data;rel.setHoyos(b,h);rel.setB(b);const r=trozo(b,f,i,j,n,p,h);postMessage([id,r],[r.P.buffer,r.Q.buffer])}',
      ]),
    ),
  );
  wBos.onmessage = e => {
    for (const o of trozosB.values()) if (o.id == e.data[0]) return llegaTrozo(o, e.data[1]);
    enB--;
  };
  wBos.onerror = () => {
    wBos = null;
    enB = 0;
    for (const o of trozosB.values()) o.pide = false;
  };
} catch (e) {
  wBos = null;
}
const bosqueLejano = (p, h) => {
  const q = calidad().detalle,
    max = BD[act_].flora == 'bosque' && h < 9000 ? ALCB[q] : 0;
  const colocar = () => {
    for (const { m } of trozosB.values())
      if (m?.visible) {
        m.position.subVectors(m.cen, C);
        m.updateMatrix();
      }
  };
  if (++tBos % 8 && mundoFl == bosqueLejano.b) return colocar();
  bosqueLejano.b = act_;
  for (const o of trozosB.values()) if (o.m) o.m.visible = false;
  const pide = [];
  if (max) {
    const N = CELLS[act_],
      u = p.clone().normalize(),
      [f, a, b] = cube(u),
      ci = ((a + 1) / 2) * N,
      cj = ((b + 1) / 2) * N,
      // Trozo de nivel l: 16 x 2^l celdas de lado
      nodo = (l, i, j) => {
        const k = act_ + ':' + f + ':' + l + ':' + i + ':' + j;
        let o = trozosB.get(k);
        if (!o) {
          const n = 16 << l;
          o = {
            k,
            b: act_,
            l,
            i,
            j,
            lado: n * 19.1,
            d: V(...dirOf(f, ((i + 0.5) * n * 2) / N - 1, ((j + 0.5) * n * 2) / N - 1)),
            m: null,
            listo: false,
            pide: false,
            hoy: '',
            id: 0,
          };
          trozosB.set(k, o);
        }
        o.uso = tBos;
        const n = 16 << l,
          dx = Math.max(0, Math.abs(ci - (i + 0.5) * n) - n / 2) * 19.1,
          dy = Math.max(0, Math.abs(cj - (j + 0.5) * n) - n / 2) * 19.1;
        o.dist = Math.hypot(dx, dy, h);
        return o;
      },
      hijos = o => [0, 1, 2, 3].map(g => nodo(o.l - 1, o.i * 2 + (g & 1), o.j * 2 + (g >> 1))),
      lleno = o => o.listo || o.dist > max || (o.l > 0 && o.dist < PARTE[o.l] && hijos(o).every(lleno)),
      ver = o => {
        if (o.dist > max) return true;
        if (o.l && o.dist < PARTE[o.l]) {
          const k = hijos(o);
          // Hasta que llegan los cuatro trozos finos se ve el grueso
          if (k.every(lleno)) {
            k.forEach(ver);
            return;
          }
          k.forEach(c => c.listo || pide.push(c));
        }
        // Un cráter nuevo obliga a rehacer el trozo
        const hs = hoyos[act_].filter(z => Math.hypot(z[0] - o.d.x, z[1] - o.d.y, z[2] - o.d.z) * R < o.lado * 0.75 + z[3] * 1.6);
        if (!o.listo || o.hoy != hs.length + '/' + (hs.at(-1)?.[0] || 0)) pide.push(o);
        o.hs = hs;
        if (o.m) o.m.visible = true;
      },
      l = q > 2 ? 3 : 2,
      n = 16 << l,
      r = Math.ceil(max / (n * 19.1)),
      i0 = Math.floor(ci / n),
      j0 = Math.floor(cj / n);
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) ver(nodo(l, i0 + x, j0 + y));
  }
  for (const [k, o] of trozosB)
    if (o.b != act_ || tBos - o.uso > 900) {
      quitarMalla(o);
      o.fuera = true;
      trozosB.delete(k);
    }
  colocar();
  pide.sort((a, b) => a.dist - b.dist);
  for (const o of pide) {
    if (enB >= (wBos ? 4 : 1) || o.pide) continue;
    const hs = o.hs || [],
      f = +o.k.split(':')[1],
      x = [o.b, f, (o.i * 16) << o.l, (o.j * 16) << o.l, (16 << o.l) / PASOB[o.l], PASOB[o.l], hs];
    o.hoy = hs.length + '/' + (hs.at(-1)?.[0] || 0);
    o.pide = true;
    enB++;
    if (wBos) wBos.postMessage([(o.id = ++idBos), ...x]);
    else llegaTrozo(o, trozoDe(...x));
  }
};
