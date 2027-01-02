// HIERBA: pasto, flores, helechos, matorral y piedras pequeñas alrededor del jugador.
// El suelo se siembra por celdas de unos 19 m (las mismas de flora.js), que se calculan una vez y se guardan mientras están cerca.
// Hasta unos metros se ven briznas sueltas; más lejos, matas fotografiadas que se van aclarando hasta confundirse con el suelo.
const MATAS = ['verde', 'mixta', 'alta', 'seca', 'diente', 'celidonia', 'vinca', 'helecho', 'ortiga', 'mata', 'espiga'],
  // Mata de briznas: cada una, una tira de cuatro alturas. position.x lado, y altura · pie: sitio en la mata, giro y curvatura
  geoBrizna = (() => {
    const p = [],
      e = [],
      c = [],
      x = [];
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4,
        r = 0.24 * Math.sqrt((k + 0.4) / 11),
        q = [Math.cos(a) * r, Math.sin(a) * r, k * 1.7, 0.25 + ((k * 7) % 11) / 14],
        o = p.length / 3;
      for (const [t, m] of [
        [0, 1],
        [0.4, 0.85],
        [0.75, 0.55],
        [1, 0],
      ])
        for (const s of m ? [-1, 1] : [0]) {
          p.push(s * m, t, 0);
          e.push(...q);
          c.push(0.55 + ((k * 5) % 11) / 20, ((k * 3) % 11) / 11);
        }
      for (let i = 0; i < 4; i += 2) x.push(o + i, o + i + 1, o + i + 2, o + i + 1, o + i + 3, o + i + 2);
      x.push(o + 4, o + 5, o + 6);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('pie', new T.Float32BufferAttribute(e, 4));
    g.setAttribute('azar', new T.Float32BufferAttribute(c, 2));
    g.setIndex(x);
    return g;
  })(),
  uHi = {
    ...uPl,
    hierba: { value: tHierba },
    zonas: { value: MATAS.map(k => new T.Vector4(...FOLLAJE.matas[k].slice(0, 4))) },
    medida: { value: MATAS.map(k => new T.Vector2(...FOLLAJE.matas[k].slice(4))) },
    nave: { value: new T.Vector4(0, 0, 0, 0) }, // nave posada, respecto a la cámara, y radio sin hierba
    pisa: { value: V() }, // pies del jugador: las briznas se apartan
    px: { value: 0.001 }, // ancho de un píxel a un metro
  },
  // iA sitio y tamaño · iB normal del suelo y giro · iC color del suelo y clase · iD orden en la celda (para aclarar a lo lejos), seca, tono y luz
  glHierba =
    '#include <common>\n' +
    glPlantaV +
    `attribute vec4 iA,iB,iC,iD;uniform float lej;uniform vec4 nave;uniform vec3 pisa;varying vec3 vP,vN,vC;varying vec4 vE2;varying float vT;
// Queda 1 cerca y 0 al final; las últimas de la celda se encogen antes
float quedaP(float t){float k=clamp((lej-t)/(lej*.8),0.,1.);return smoothstep(0.,.16,k*k*(1.4-.4*k)+.02-iD.x);}
// Olas de viento que cruzan el prado
vec3 olaP(vec3 f){vec3 a=normalize(cross(Up,vec3(.36,.48,.8))),b=cross(Up,a);float q=dot(f,a),r=dot(f,b),o=sin(q*.23+r*.07-tm*1.3)*.5+.5;o*=.6+.4*sin(r*.19-q*.05-tm*.5);
return a*(.1+.5*o)+(a*sin(tm*3.3+q*2.1+r)+b*cos(tm*2.7+r*1.9))*.09*(.3+o);}
`,
  matBriznas = lejos =>
    new T.ShaderMaterial({
      uniforms: { ...uHi, lej: lejos },
      side: T.DoubleSide,
      vertexShader:
        glHierba +
        `attribute vec4 pie;attribute vec2 azar;uniform float px;uniform vec4 hojaC;void main(){vec3 b=(modelMatrix*vec4(iA.xyz,1.)).xyz,u=normalize(iB.xyz*2.-1.);float t=length(b),k=quedaP(t)*smoothstep(nave.w-.6,nave.w,distance(b,nave.xyz));
if(k<=.01){gl_Position=vec4(2.,2.,2.,1.);return;}
float g=iB.w*6.283;vec3 X=normalize(cross(u,vec3(.31,.52,.79))),Z=cross(u,X),A=X*cos(g)+Z*sin(g),B=cross(u,A);
vec3 s=A*cos(pie.z)+B*sin(pie.z),d=cross(u,s);float y=position.y,h=iA.w*azar.x*k*.9;
// La brizna se dobla por su peso y por el viento sin estirarse
vec3 o=d*pie.w*.8+olaP(iA.xyz);b+=A*pie.x*iA.w*2.2+B*pie.y*iA.w*2.2;vec3 e=b-pisa;float w=length(e);o+=e/max(w,.01)*smoothstep(.55,.15,w)*1.5;
float ca=max(.0035+.004*azar.y,px*t*.75);vec3 m=u*y+o*y*y*.75;b+=m*h/sqrt(1.+dot(o,o)*.5*y)+s*position.x*ca;vP=b;
vec3 ta=normalize(u+o*y*1.5);vN=normalize(normalize(cross(s,ta))*sign(-dot(cross(s,ta),b))*.3+s*position.x*.25+u);
float q=fract(iD.z+azar.y*.37);vec3 c=iC.rgb*iC.rgb,v=mix(c*vec3(.9,1.02,.85),mix(vec3(.05,.085,.02),vec3(.085,.11,.035),q),.5);v=mix(v,vec3(.27,.215,.11),clamp(iD.y*1.1-q*.5,0.,.85)*(.35+.65*y));
v=mix(v,dot(v,vec3(.3,.6,.1))*hojaC.rgb*2.6,hojaC.w*.7);vC=mix(v*(.75+.6*q),c,smoothstep(.45,1.,t/lej));vT=t;vE2=vec4(y,mix(.42,1.,smoothstep(0.,.8,y)),0.,0.);aireP(b);gl_Position=projectionMatrix*viewMatrix*vec4(b,1.);fondoP();}`,
      fragmentShader:
        glPlantaF +
        `varying vec3 vP,vN,vC;varying vec4 vE2;varying float vT;void main(){float t=length(vP);vec3 d=vP/t;gl_FragColor=salidaP(luzP(vC*(.7+.5*vE2.x),normalize(vN),d,arribaP(vP),t,vE2.y,sombraP(vP)*mix(.7,1.,vE2.x),.6*vE2.x,.2),t,1.);}`,
    }),
  matMatas = lejos =>
    new T.ShaderMaterial({
      uniforms: { ...uHi, lej: lejos },
      side: T.DoubleSide,
      alphaToCoverage: true,
      vertexShader:
        glHierba +
        `uniform vec4 zonas[11];uniform vec2 medida[11];uniform sampler2D hierba;varying vec2 vU;varying vec3 vM,vG;void main(){vec3 b=(modelMatrix*vec4(iA.xyz,1.)).xyz,u=normalize(iB.xyz*2.-1.);float t=length(b),k=quedaP(t)*smoothstep(nave.w-.6,nave.w,distance(b,nave.xyz));
if(k<=.01){gl_Position=vec4(2.,2.,2.,1.);return;}
int c=int(iC.w*255.+.5);vec4 z=zonas[c];vec2 m=medida[c]*iA.w*(1.+.55*smoothstep(.2,.9,t/lej)),q=position.xy*.5+.5;q.x=iD.z>.5?1.-q.x:q.x;vU=mix(z.xy,z.zw,q);
float g=iB.w*6.283;vec3 X=normalize(cross(u,vec3(.31,.52,.79))),Z=cross(u,X),A=X*cos(g)+Z*sin(g),B=cross(u,A);float y=position.y*.5+.5;
// Lejos, las láminas se vuelven un poco hacia quien mira
vec3 v=normalize(cross(u,b));A=normalize(mix(A,v*sign(dot(v,A)+1e-4),.45*smoothstep(8.,40.,t)));B=cross(u,A);
b+=A*position.x*.5*m.x+(u*(y*k-.03)+B*(iD.z-.5)*.5*y+olaP(iA.xyz)*y*y*.55)*m.y;vP=b;
vN=normalize(u+A*position.x*.25+B*(iD.z-.5)*.3);vG=B;vM=textureLod(hierba,(z.xy+z.zw)*.5,6.).rgb;vec3 s=iC.rgb*iC.rgb;vC=s;
float K=float(c);bool flor=K>3.5&&K<6.5;vE2=vec4(y,mix(.75,1.,smoothstep(.0,.5,y)),flor||K>6.5?.25:.55,iD.w);vE2.z=mix(vE2.z,1.,smoothstep(.35,1.,t/lej));vec3 o=b/max(t,.01);vT=smoothstep(.03,.22,abs(dot(B,o)))*smoothstep(.5,1.4,t)*smoothstep(.55,.25,-dot(o,u));
aireP(b);gl_Position=projectionMatrix*viewMatrix*vec4(b,1.);fondoP();}`,
      fragmentShader:
        glPlantaF +
        `uniform sampler2D hierba;uniform vec4 hojaC;varying vec3 vP,vN,vC,vM,vG;varying vec4 vE2;varying vec2 vU;varying float vT;void main(){float t=length(vP);vec3 d=vP/t;vec4 h=texture2D(hierba,vU);
vec2 tx=vec2(textureSize(hierba,0)),gx=dFdx(vU)*tx,gy=dFdy(vU)*tx;float l=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy)))),al=corteP(h.a*(1.+min(l,5.)*.3),.38);al=min(al,vT+(ruidoP()-.5)/max(a2c,1.));if(al<(a2c>.5?.03:.5))discard;
// La foto pone el dibujo y el suelo, parte del color
vec3 L=vec3(.3,.6,.1),c=vC*clamp(dot(h.rgb,L)/max(dot(vM,L),.01),.55,2.);c=mix(h.rgb*mix(vec3(1),vC/max(dot(vC,L),.01)*dot(vM,L)/max(vM,.01),.25),c,mix(1.,vE2.z,smoothstep(.02,.4,vE2.x)));c*=.8+.45*vE2.w;c=mix(c,dot(c,vec3(.3,.6,.1))*hojaC.rgb*2.6,hojaC.w*.7);
gl_FragColor=salidaP(luzP(c,normalize(vN),d,arribaP(vP),t,vE2.y,sombraP(vP)*mix(.85,1.,vE2.x),.42*vE2.x,.12),t,al);}`,
    }),
  lejBrizna = { value: 14 },
  lejMata = { value: 90 },
  matBri = matBriznas(lejBrizna),
  matMat = matMatas(lejMata);
const geoMata = cuadroFl,
  // Piedrecillas: las mismas rocas fotografiadas, en su versión sencilla
  mPied = PIEDRAS.map(l => {
    const m = instFl(l[1], matRoca, 700);
    m.castShadow = false;
    return m;
  }),
  sembradas = new Map(), // celda → { m malla de matas, b mallas de briznas, r rejilla del suelo, p piedras, hoy cráteres que la tocan }
  REJ = 10; // divisiones de la rejilla del suelo en cada celda, de unos 1,9 m
let colaH = [],
  claveH = '',
  piedrasSucias = false,
  puntoP = V(1e9, 0, 0);
const r1 = k => (k * 0.7548776662) % 1,
  r2 = k => (k * 0.569840291) % 1;
// Rejilla del suelo de una celda: sitio, normal, color y tres manchas de azar por punto (12 números)
const rejillaSuelo = (f, i, j) => {
  const n = REJ + 1,
    N = CELLS[act_],
    G = new Float32Array(n * n * 12),
    d0 = V(...dirOf(f, ((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1)),
    cen = d0.clone().multiplyScalar(R + hei(d0.x, d0.y, d0.z, 0)),
    alt = new Float32Array(n * n),
    agua = new Float32Array(n * n),
    dir = [],
    v = V(),
    w = V();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x,
        d = (dir[k] = dirOf(f, ((i + x / REJ) / N) * 2 - 1, ((j + y / REJ) / N) * 2 - 1)),
        a = (alt[k] = hei(...d, 0));
      agua[k] = Math.max(0, Math.min(1, 1 - ribera(a) / 3)); // dentro de los ríos no crece nada
      for (let q = 0; q < 3; q++) G[k * 12 + q] = d[q] * (R + a) - cen.getComponent(q);
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x,
        a = (y * n + Math.min(REJ, x + 1)) * 12,
        b = (y * n + Math.max(0, x - 1)) * 12,
        c = (Math.min(REJ, y + 1) * n + x) * 12,
        e = (Math.max(0, y - 1) * n + x) * 12,
        d = dir[k];
      v.set(G[a] - G[b], G[a + 1] - G[b + 1], G[a + 2] - G[b + 2]).cross(
        w.set(G[c] - G[e], G[c + 1] - G[e + 1], G[c + 2] - G[e + 2]),
      );
      v.normalize();
      if (v.dot(d0) < 0) v.negate();
      const X = d[0] * R,
        Y = d[1] * R,
        Z = d[2] * R;
      G.set([v.x, v.y, v.z], k * 12 + 3);
      G.set(colorSuelo(...d, alt[k], Math.max(0, 1 - (v.x * d[0] + v.y * d[1] + v.z * d[2]))), k * 12 + 6);
      G.set(
        [pn(X / 9, Y / 9, Z / 9, 905) - 4 * agua[k], pn(X / 27, Y / 27, Z / 27, 906), pn(X / 7, Y / 7, Z / 7, 907)],
        k * 12 + 9,
      );
    }
  const [fer, bos] = arboladoDe(d0.x * R, d0.y * R, d0.z * R, alt[(n * n) >> 1]);
  return { G, cen, fer, bos, alt: alt[(n * n) >> 1], up: d0 };
};
const muestra = new Float32Array(12),
  // Valor de la rejilla en (u, v), de 0 a 1
  leerRejilla = (G, u, v) => {
    const n = REJ + 1,
      x = Math.min(REJ - 1, (u * REJ) | 0),
      y = Math.min(REJ - 1, (v * REJ) | 0),
      a = u * REJ - x,
      b = v * REJ - y,
      k = (y * n + x) * 12;
    for (let q = 0; q < 12; q++)
      muestra[q] =
        (G[k + q] * (1 - a) + G[k + 12 + q] * a) * (1 - b) + (G[k + n * 12 + q] * (1 - a) + G[k + n * 12 + 12 + q] * a) * b;
    return muestra;
  };
const mallaMatas = (A, B, n, g0, mat, r) => {
  const g = new T.InstancedBufferGeometry();
  g.index = g0.index;
  Object.assign(g.attributes, g0.attributes);
  g.setAttribute('iA', new T.InstancedBufferAttribute(A.slice(0, n * 4), 4));
  const b = new T.InstancedInterleavedBuffer(B.slice(0, n * 12), 12);
  for (let q = 0; q < 3; q++) g.setAttribute('i' + 'BCD'[q], new T.InterleavedBufferAttribute(b, 4, q * 4, true));
  g.instanceCount = n;
  g.boundingSphere = new T.Sphere(V(), r);
  const m = new T.Mesh(g, mat);
  m.renderOrder = 2;
  m.matrixAutoUpdate = false; // son muchas: su matriz se actualiza a mano solo si se ven
  scene.add(m);
  return m;
};
const tmpA = new Float32Array(4 * 4000),
  tmpB = new Uint8Array(12 * 4000),
  ponMata = (n, o, s, giro, clase, ord, seca, tono, luz) => {
    tmpA.set([o[0], o[1], o[2], s], n * 4);
    tmpB.set(
      [
        o[3] * 127.5 + 127.5,
        o[4] * 127.5 + 127.5,
        o[5] * 127.5 + 127.5,
        giro * 255,
        Math.sqrt(Math.min(1, o[6])) * 255,
        Math.sqrt(Math.min(1, o[7])) * 255,
        Math.sqrt(Math.min(1, o[8])) * 255,
        clase,
        ord * 255,
        seca * 255,
        tono * 255,
        luz * 255,
      ],
      n * 12,
    );
  };
// Cuánto pasto hay en un punto de la rejilla, de 0 a 1
const pasto = (o, c) => {
  const b = BD[act_],
    sl = 1 - (o[3] * c.up.x + o[4] * c.up.y + o[5] * c.up.z);
  // Sobre la nieve y la arena de playa no crece
  if (b.suelo == 'pradera')
    return (
      (1 - ss(0.3, 0.42, o[8])) *
      ss(6.5, 9, c.alt) *
      (1 - ss(1300, 1800, c.alt + o[10] * 300)) *
      (1 - ss(0.07, 0.17, sl)) *
      Math.min(1, 0.72 + o[9] * 0.9 + o[10] * 0.5)
    );
  return b.flora == 'cactus' ? ss(0.05, 0.7, c.fer) * 0.2 * (1 - ss(0.05, 0.15, sl)) * (o[9] > 0 ? 1 : 0.3) : 0;
};
const tocanCelda = (f, i, j) => {
  const N = CELLS[act_],
    d = dirOf(f, ((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1);
  return hoyos[act_].filter(z => Math.hypot(d[0] - z[0], d[1] - z[1], d[2] - z[2]) * R < z[3] * 1.6 + 15);
};
const sembrar = (f, i, j, dens) => {
  const c = rejillaSuelo(f, i, j),
    h = hash(i, j, f, 900),
    az = k => {
      const s = Math.imul(h ^ (k * 2654435761), 1597334677);
      return ((s ^ (s >>> 15)) >>> 0) / 4294967296;
    },
    desierto = BD[act_].flora == 'cactus',
    hs = tocanCelda(f, i, j),
    libre = o =>
      !hs.some(
        z => Math.hypot((c.cen.x + o[0]) / R - z[0], (c.cen.y + o[1]) / R - z[1], (c.cen.z + o[2]) / R - z[2]) * R < z[3] * 1.15,
      ),
    max = Math.min(4000, (365 * dens) | 0),
    u0 = az(1),
    v0 = az(2);
  let n = 0;
  for (let k = 0; k < max; k++) {
    const o = leerRejilla(c.G, (r1(k) + u0) % 1, (r2(k) + v0) % 1),
      q = az(k * 3 + 10),
      w = az(k * 3 + 11),
      e = az(k * 3 + 12);
    if (q > pasto(o, c) || !libre(o)) continue;
    // Clase: la mayoría pasto; manchas de hierba alta y seca, corros de flores, helechos y ortigas bajo los árboles
    const seca = Math.max(0, Math.min(1, 0.32 - o[10] * 1.3 - c.fer * 0.35 + (w - 0.5) * 0.35));
    let t = e < 0.62 ? 0 : 1,
      s = 0.62 + 0.5 * w;
    if (desierto) {
      t = e < 0.25 ? 9 : 3;
      s *= t == 9 ? 0.55 : 0.8;
    } else if (w < ss(0.1, 0.6, c.bos) * 0.42 && o[10] > -0.25) {
      t = e < 0.66 ? 7 : e < 0.86 ? 8 : 9;
      s = 0.6 + 0.7 * e;
    } else if (o[11] > 0.24 && e < 0.3) t = o[9] > 0.1 ? 6 : o[10] > 0 ? 4 : 5;
    else if (e < 0.014) {
      t = 9;
      s = 0.5 + 0.5 * w;
    } else if (o[9] > 0.16 && e < 0.45) t = e < 0.25 ? 2 : 10;
    else if (seca > 0.45 && e < seca) t = 3;
    else if (e > 0.985) t = 4;
    ponMata(n++, o, s * (1 + o[9] * 0.5), az(k * 3 + 13), t, k / max, seca, e, w);
  }
  const r = { f, i, j, c, hoy: hs.length + '/' + (hs.at(-1)?.[0] || 0), dens, libre, az, b: null, m: null, p: [] };
  if (n) r.m = mallaMatas(tmpA, tmpB, n, geoMata, matMat, 17);
  // Piedras sueltas
  const np = BD[act_].suelo == 'pradera' ? 5 : 16;
  for (let k = 0; k < np; k++) {
    const o = leerRejilla(c.G, az(k * 5 + 7000), az(k * 5 + 7001));
    if (c.alt < 3 || !libre(o)) continue;
    const s = 0.03 + 0.2 * az(k * 5 + 7002) ** 5,
      up_ = V(o[3], o[4], o[5]);
    r.p.push({
      p: V(o[0], o[1], o[2]).add(c.cen),
      q: new T.Quaternion()
        .setFromUnitVectors(V(0, 1, 0), up_)
        .multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), az(k * 5 + 7003) * 6.3)),
      s,
      t: (az(k * 5 + 7004) * 4) | 0,
    });
  }
  return r;
};
// Briznas de una celda, en nueve cuadros para dibujar solo los cercanos
const sembrarBriznas = (r, dens) => {
  const l = [],
    max = Math.min(4000, (40 * dens) | 0);
  for (let b = 0; b < 9; b++) {
    let n = 0;
    for (let k = 0; k < max; k++) {
      const o = leerRejilla(
          r.c.G,
          ((b % 3) + ((r1(k) + r.az(b + 50)) % 1)) / 3,
          (((b / 3) | 0) + ((r2(k) + r.az(b + 70)) % 1)) / 3,
        ),
        q = r.az(k * 2 + b * 9000 + 20000),
        w = r.az(k * 2 + b * 9000 + 20001);
      if (q > pasto(o, r.c) * (1 - 0.5 * r.c.bos) || !r.libre(o)) continue;
      const seca = Math.max(0, Math.min(1, 0.32 - o[10] * 1.3 - r.c.fer * 0.35 + (w - 0.5) * 0.35));
      ponMata(n++, o, (0.17 + 0.2 * w) * (1 + o[9] * 0.9), r.az(k + b * 777), 0, k / max, seca, w, q);
    }
    if (!n) continue;
    const m = mallaMatas(tmpA, tmpB, n, geoBrizna, matBri, 17);
    m.cua = r.c.cen.clone();
    const o = leerRejilla(r.c.G, ((b % 3) + 0.5) / 3, (((b / 3) | 0) + 0.5) / 3);
    m.geometry.boundingSphere.set(V(o[0], o[1], o[2]), 5.2);
    m.cua.add(m.geometry.boundingSphere.center);
    l.push(m);
  }
  return l;
};
const quitarSembrada = r => {
  for (const m of [r.m, ...(r.b || [])])
    if (m) {
      scene.remove(m);
      m.geometry.dispose();
    }
  r.m = r.b = null;
};
const mH4 = new T.Matrix4(),
  vH3 = V(),
  eH3 = V(),
  blancoH = new T.Color(1, 1, 1);
const cesped = () => {
  const p = mode == 'pie' ? P.p : S.p,
    cal = calidad(),
    G = cal.hierba,
    alto = p.length() - R - gr0(up(p)),
    on = !!G && ready && alto < 70,
    K = [0, 1.5, 2.4, 3.2][cal.detalle];
  for (const m of mPied) m.visible = on && m.count > 0;
  if (!on) {
    for (const r of sembradas.values()) {
      if (r.m) r.m.visible = false;
      r.b?.forEach(m => (m.visible = false));
    }
    claveH = '';
    if (!G || alto > 3000) {
      sembradas.forEach(quitarSembrada);
      sembradas.clear();
    }
    return;
  }
  lejMata.value = G * 0.86;
  lejBrizna.value = G * 0.135;
  const N = CELLS[act_],
    [f, a, b] = cube(vH3.copy(p).normalize()),
    x = ((a + 1) / 2) * N,
    y = ((b + 1) / 2) * N,
    i = Math.floor(x),
    j = Math.floor(y),
    firma = act_ + ':' + f + ':' + G,
    clave = firma + ':' + i + ':' + j + ':' + hoyos[act_].length,
    alc = Math.ceil(lejMata.value / 19.1);
  if (clave != claveH) {
    if (!claveH.startsWith(firma + ':')) {
      sembradas.forEach(quitarSembrada);
      sembradas.clear();
    }
    claveH = clave;
    colaH = [];
    for (const [k, r] of sembradas)
      if (Math.hypot(r.i - i, r.j - j) > alc + 1.5) {
        quitarSembrada(r);
        sembradas.delete(k);
        piedrasSucias = true;
      }
    for (const [dx, dy] of disco(alc)) {
      const r = sembradas.get(i + dx + '_' + (j + dy)),
        hs = hoyos[act_].length ? tocanCelda(f, i + dx, j + dy) : [];
      if (!r || r.hoy != hs.length + '/' + (hs.at(-1)?.[0] || 0)) colaH.push([i + dx, j + dy]);
    }
  }
  // Como mucho unos milisegundos por fotograma, empezando por lo más cercano
  const t0 = performance.now();
  while (colaH.length && performance.now() - t0 < 3) {
    const [u, v] = colaH.pop(),
      k = u + '_' + v,
      r = sembrar(f, u, v, K);
    if (sembradas.has(k)) quitarSembrada(sembradas.get(k));
    sembradas.set(k, r);
    piedrasSucias = true;
  }
  const lb = lejBrizna.value;
  for (const r of sembradas.values()) {
    const d = r.c.cen.distanceTo(p);
    if (r.m) {
      // El número de matas baja con la distancia igual que en el shader
      const q = Math.max(0, Math.min(1, (lejMata.value - Math.max(0, d - 14)) / (lejMata.value * 0.8))),
        g = r.m.geometry,
        n = g.attributes.iA.count;
      r.m.position.subVectors(r.c.cen, C);
      g.instanceCount = Math.ceil(n * Math.min(1, q * q * (1.4 - 0.4 * q) + 0.02));
      r.m.visible = q > 0;
      r.m.updateMatrix();
    }
    if (r.b && d > lb + 60) {
      for (const m of r.b) {
        scene.remove(m);
        m.geometry.dispose();
      }
      r.b = null;
    }
    if (d < lb + 14 && !r.b && performance.now() - t0 < 5) r.b = sembrarBriznas(r, [0, 7, 16, 22][cal.detalle]);
    if (r.b)
      for (const m of r.b) {
        const q = Math.min(1, (lb - Math.max(0, m.cua.distanceTo(C) - 5)) / (lb * 0.8));
        m.visible = q > 0;
        if (q > 0)
          m.geometry.instanceCount = Math.ceil(m.geometry.attributes.iA.count * Math.min(1, q * q * (1.4 - 0.4 * q) + 0.02));
        m.position.subVectors(r.c.cen, C);
        if (m.visible) m.updateMatrix();
      }
  }
  if (piedrasSucias || puntoP.distanceToSquared(p) > 64) {
    piedrasSucias = false;
    puntoP.copy(p);
    for (const m of mPied) m.count = 0;
    for (const r of sembradas.values())
      for (const o of r.p) {
        const m = mPied[o.t];
        if (m.count >= 700 || o.p.distanceToSquared(p) > (o.s * 500) ** 2 || (S.land && o.p.distanceToSquared(S.p) < 20))
          continue;
        m.setColorAt(m.count, blancoH);
        m.setMatrixAt(m.count++, mH4.compose(vH3.subVectors(o.p, puntoP), o.q, eH3.setScalar(o.s)));
      }
    for (const m of mPied) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  for (const m of mPied) m.position.subVectors(puntoP, C);
  uHi.nave.value.set(S.p.x - C.x, S.p.y - C.y, S.p.z - C.z, S.land ? 4.6 : 0);
  if (!S.land) uHi.nave.value.x += 1e6;
  uHi.pisa.value.subVectors(mode == 'pie' ? P.p : S.p, C);
  uHi.px.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / (innerHeight * ratio);
};
modulo({ dibujar: cesped });
