// AERODINÁMICA: fuerzas G, sacudidas, estelas de condensación, barrera del sonido y polvo o agua que levanta el chorro.
// Nada de esto cambia cómo se maneja la nave (eso es nave/vuelo.js): solo lo mide, lo enseña y lo hace sentir.
// AERO se actualiza en cada paso del vuelo:
//   g carga que nota el piloto (1 = en reposo) · mach velocidad respecto a la del sonido (0 si no hay aire) · aoa ángulo de ataque en grados
//   q presión dinámica en kPa · sacudida vibración de 0 a 1 · rho densidad del aire en kg/m³ · son velocidad del sonido en m/s
//   humedad de 0 a 1 · transonico cercanía a la barrera del sonido, de 0 a 1 · acel aceleración hacia delante en m/s²
const AERO = { g: 1, mach: 0, aoa: 0, q: 0, sacudida: 0, rho: 0, son: 340, humedad: 0, transonico: 0, acel: 0 };
{
  // ---- Fuerzas ----
  // Temperatura del aire a ras de suelo, en kelvin, según el suelo de cada mundo
  const TEMP = { pradera: 288, arena: 305, nieve: 252, regolito: 262 },
    vAnt = V(),
    u = V(),
    a = V(),
    b = V(),
    qi = new T.Quaternion();
  let peso = 0, // carga suavizada que empuja la cámara
    vista = 0, // pérdida de visión por la carga, de 0 a 1
    cruce = 0, // segundos seguidos cerca de Mach 1
    boom = 0, // lo que queda del cono de vapor al romper la barrera
    lento = true, // hay que bajar de Mach 1 para poder romperla otra vez
    tV = 0,
    mundoA = -1;
  // La nave vira mucho más de lo que aguanta un piloto: a partir de 3 g el asiento amortigua casi todo
  const cargaSentida = n => {
    const e = n - 1,
      m = Math.abs(e);
    return 1 + Math.sign(e) * (m < 2 ? m : 2 + 6.5 * (1 - Math.exp(-(m - 2) / 22)));
  };
  const medir = dt => {
    u.copy(S.p);
    const r = u.length(),
      alt = r - R,
      w = BD[act_],
      aire = w.air * Math.exp(-alt / 8500),
      T0 = TEMP[w.suelo] || 270,
      temp = Math.max(0.752 * T0, T0 - 0.0065 * alt),
      v = S.v.length(),
      viaje = cru || libre || gus,
      hay = aire > 5e-4;
    u.divideScalar(r);
    AERO.rho = 1.225 * aire;
    AERO.son = 20.05 * Math.sqrt(temp);
    AERO.mach = hay ? v / AERO.son : 0;
    AERO.q = 0.0005 * AERO.rho * v * v;
    AERO.humedad = (w.sea ? 0.55 + 0.45 * w.cl : 0.3 * w.cl) * Math.exp(-Math.max(0, alt) / 7000);
    // Aceleración sin contar la gravedad, en los ejes de la nave
    qi.copy(S.q).invert();
    a.subVectors(S.v, vAnt)
      .divideScalar(Math.max(dt, 1e-3))
      .addScaledVector(u, w.g * (R / r) ** 2)
      .applyQuaternion(qi);
    vAnt.copy(S.v);
    const n = viaje || mundoA != act_ ? 1 : cargaSentida(Math.max(-90, Math.min(90, S.land ? w.g / 9.81 : a.y / 9.81)));
    mundoA = act_;
    AERO.g += (n - AERO.g) * (1 - Math.exp(-9 * dt));
    AERO.acel += ((viaje || S.land ? 0 : -a.z) - AERO.acel) * (1 - Math.exp(-6 * dt));
    b.copy(S.v).applyQuaternion(qi);
    const ataque = v > 15 && !viaje ? (Math.atan2(-b.y, Math.abs(b.z)) * 180) / Math.PI : 0;
    AERO.aoa += (Math.max(-45, Math.min(45, ataque)) - AERO.aoa) * (1 - Math.exp(-10 * dt));
    // Vibración: barrera del sonido (con el rato el piloto compensa), mucha carga, viento y reentrada
    const M = AERO.mach;
    AERO.transonico = hay && !viaje ? Math.exp(-(((M - 1) / 0.055) ** 2)) * Math.min(1, AERO.q / 25) : 0;
    cruce = AERO.transonico > 0.3 ? cruce + dt : Math.max(0, cruce - dt * 0.7);
    const denso = Math.min(1, AERO.rho * 1.6),
      meta = S.land
        ? 0
        : Math.min(
            1,
            AERO.transonico * (0.18 + 0.6 * Math.exp(-cruce)) +
              ss(5.2, 9, Math.abs(AERO.g)) * 0.55 * denso +
              (viaje ? 0 : ss(9, 24, Math.abs(AERO.aoa)) * 0.35 * Math.min(1, AERO.q / 12)) +
              ss(60, 260, AERO.q) * 0.22 * (viaje ? 0 : 1) +
              WX.g * 0.5 * denso +
              heatV * 0.5,
          );
    AERO.sacudida += (meta - AERO.sacudida) * (1 - Math.exp(-(meta > AERO.sacudida ? 12 : 4) * dt));
    if (M < 0.95) lento = true;
    if (lento && M > 1.005 && hay && AERO.rho > 0.02 && !viaje) {
      lento = false;
      boom = 1;
      if (!calm) shake = Math.max(shake, 0.22);
      ruidoEstampido();
    }
  };
  // ---- Visión de túnel ----
  const tunel = document.createElement('div');
  tunel.id = 'tunel';
  tunel.setAttribute('aria-hidden', 'true');
  $('vig').after(tunel);
  let tunelV = -1;
  const ver = dt => {
    const vuela = mode == 'nave' && !S.land,
      meta = vuela ? ss(6.8, 9.2, AERO.g) * (calm ? 0.35 : 1) : 0;
    vista += (meta - vista) * (1 - Math.exp(-(meta > vista ? 0.45 : 1.8) * dt));
    const k = Math.round(vista * 50) / 50;
    if (k == tunelV) return;
    tunelV = k;
    tunel.hidden = k < 0.02;
    tunel.style.opacity = 0.62 * k;
    tunel.style.transform = `scale(${1.75 - 0.6 * k})`;
  };

  // ---- Vapor: luz común a estelas, cono y polvo ----
  // Blanco iluminado por el sol (más brillante a contraluz) y por el cielo, con la misma bruma que el resto del mundo
  const glLuz = `vec3 luzV(vec3 k){float l=length(k+cp),al=max(l-R,0.),mu=dot(k+cp,sun)/l,m=dot(normalize(k),sun);
float dia=smoothstep(-.14,.05,mu),hg=.64/pow(1.36-1.2*m,1.5);return lightT(al,mu)*smoothstep(-.1,.03,mu)*(1.+.6*min(hg,3.5))*nubeS(k)+ar*exp(-al/8.5)*dia*vec3(.24,.3,.37)*solc+vec3(.004,.005,.007);}
vec3 bruma(vec3 k,out vec3 ext){float t=length(k);vec3 d=k/max(t,1e-6);float b=(R+H)*dot(d,Up),s=(R+H)*length(d-Up*dot(d,Up));vec2 g=shell(b,s,90.);ext=vec3(1);return t>.05&&g.y>0.&&ar*af>0.?scat(d,b,max(g.x,0.),min(t,g.y),4,ext):vec3(0);}
`,
    opc = { transparent: true, depthWrite: false, side: T.DoubleSide };

  // ---- Cintas de vapor: puntas de las alas y estelas de condensación ----
  // Cada cinta guarda por dónde pasó la nave; la tarjeta gráfica dibuja la curva y el grosor entre punto y punto.
  const MAXC = 22,
    PC = 40,
    GROSOR = {
      punta: { vida: 0.85, w: 0.07, crece: 0.42, den: 2.1, esc: 0.7, paso: 0.05 },
      estela: { vida: 22, w: 0.8, crece: 1.15, den: 1.5, esc: 0.03, paso: 0.6 },
    },
    cintas = [...Array(MAXC)].map(() => ({
      x: new Float64Array(PC * 3),
      d: new Float32Array(PC * 3), // edad, densidad y metros recorridos
      n: 0,
      k: null,
      vida: 1,
      dueno: null,
      dir: V(),
      viva: false,
    })),
    FL = 8,
    datC = new Float32Array((MAXC * (PC + 3) + 3) * FL),
    bufC = new T.InstancedInterleavedBuffer(datC, FL, 1),
    gC = new T.InstancedBufferGeometry();
  bufC.setUsage(T.DynamicDrawUsage);
  {
    const pos = [],
      ind = [],
      TR = 5;
    for (let i = 0; i <= TR; i++) pos.push(-1, i / TR, 0, 1, i / TR, 0);
    for (let i = 0; i < TR; i++) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    gC.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    gC.setIndex(ind);
    for (let i = 0; i < 4; i++) gC.setAttribute('p' + i, new T.InterleavedBufferAttribute(bufC, 4, i * FL));
    for (let i = 1; i < 3; i++) gC.setAttribute('d' + i, new T.InterleavedBufferAttribute(bufC, 4, i * FL + 4));
  }
  const mCintas = new T.Mesh(
    gC,
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader:
        ld +
        atm +
        glLuz +
        // Los puntos no están a la misma distancia: cada tangente pesa los dos tramos que se juntan en él
        `attribute vec4 p0,p1,p2,p3,d1,d2;varying vec3 col;varying vec4 q;
vec3 tan_(vec3 i,float h,vec3 j,float k){return h<.01?j:(i*k*k/h+j*h)/(h+k);}
void main(){float t=position.y,t2=t*t,t3=t2*t;vec3 a=p1.xyz,b=p2.xyz,ab=b-a,v0=a-p0.xyz,v3=p3.xyz-b;float h=max(length(ab),.01);vec3 ta=tan_(v0,length(v0),ab,h),tb=tan_(v3,length(v3),ab,h);
vec3 c=a*(2.*t3-3.*t2+1.)+ta*(t3-2.*t2+t)+b*(3.*t2-2.*t3)+tb*(t3-t2),tg=normalize(a*6.*(t2-t)+ta*(3.*t2-4.*t+1.)+b*6.*(t-t2)+tb*(3.*t2-2.*t)+1e-5);
float l=length(c),w=mix(p1.w,p2.w,t),m=max(w,l*.0011);vec3 v=c/max(l,1e-3),n=cross(v,tg);float s=length(n);
vec4 d=mix(d1,d2,t);q=vec4(position.x,d.x*w/m*min(1./max(s,.2),4.)*smoothstep(2.5,10.,l),d.y*d.z,d.w);
vec3 e,i=bruma(c*.001,e);col=tone(luzV(c*.001)*e+i);
gl_Position=projectionMatrix*viewMatrix*vec4(c+n/max(s,1e-3)*position.x*m,1.);
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        `varying vec3 col;varying vec4 q;void main(){
#include <logdepthbuf_fragment>
float v=q.x,f=1.-v*v,n=vn(vec3(q.z,v*1.6+q.w,q.w*3.),0.)*.62+vn(vec3(q.z*2.7,v*4.+q.w,7.),0.)*.38;
float t=q.y*pow(max(f,0.),1.4)*smoothstep(.12,.72,n+f*.32);float a=1.-exp(-t);if(a<.004)discard;gl_FragColor=vec4(col,a);}`,
      ...opc,
    }),
  );
  mCintas.frustumCulled = false;
  mCintas.renderOrder = 7;
  scene.add(mCintas);
  const deQuien = new WeakMap(); // dueño → sus cintas
  // Deja vapor en p. lado distingue varias cintas del mismo dueño; fuerza 0 corta la cinta
  const emitir = (dueno, lado, tipo, x, y, z, fuerza) => {
    let l = deQuien.get(dueno);
    if (!l) deQuien.set(dueno, (l = []));
    let c = l[lado];
    if (c && c.dueno != dueno) c = l[lado] = null;
    if (fuerza < 0.03) {
      if (c) ((c.dueno = null), (l[lado] = null));
      return;
    }
    const k = GROSOR[tipo];
    if (!c) {
      c = cintas.find(q => !q.n);
      if (!c) return;
      l[lado] = c;
      c.dueno = dueno;
      c.k = k;
      c.sem = (Math.random() * 40) | 0;
      c.dir.set(0, 0, 0);
    }
    const { x: X, d: D } = c,
      hx = x - X[0],
      hy = y - X[1],
      hz = z - X[2],
      h = c.n ? Math.hypot(hx, hy, hz) : 0,
      // El aire seco se traga la estela antes
      vida = k.vida * (tipo == 'estela' ? 0.25 + 0.75 * Math.min(1, AERO.humedad * 2.4) : 1);
    c.vida = vida;
    c.viva = true;
    let nuevo = c.n < 2;
    if (!nuevo) {
      const sx = x - X[3],
        sy = y - X[4],
        sz = z - X[5],
        s = Math.hypot(sx, sy, sz) || 1,
        giro = (sx * c.dir.x + sy * c.dir.y + sz * c.dir.z) / s;
      nuevo = D[3] > Math.max(k.paso, vida / (PC - 4)) || (giro < 0.94 && D[3] > 0.06 && s > 4);
      if (nuevo) c.dir.set(sx / s, sy / s, sz / s);
      else if (c.n == 2) c.dir.set(sx / s, sy / s, sz / s);
    }
    if (nuevo) {
      X.copyWithin(3, 0, (PC - 1) * 3);
      D.copyWithin(3, 0, (PC - 1) * 3);
      c.n = Math.min(PC, c.n + 1);
      if (c.n == 1) D[2] = 0;
    }
    X[0] = x;
    X[1] = y;
    X[2] = z;
    D[0] = 0;
    D[1] = fuerza;
    D[2] += h;
  };
  const pintarCintas = dt => {
    let n = 0;
    const o = C;
    for (const c of cintas) {
      if (!c.n) continue;
      const { x: X, d: D, k, vida } = c;
      // Al soltarse, la cabeza también envejece
      for (let i = c.viva ? 1 : 0; i < c.n; i++) D[i * 3] += dt;
      c.viva = false;
      while (c.n && D[(c.n - 1) * 3] > vida) c.n--;
      if (c.n < 2) {
        if (!c.dueno || c.n == 0) ((c.n = 0), (c.dueno = null));
        continue;
      }
      // Un punto repetido antes y otro después, para que la curva tenga de dónde salir
      for (let i = -1; i <= c.n; i++) {
        const j = Math.max(0, Math.min(c.n - 1, i)),
          e = D[j * 3],
          f = Math.min(1, e / vida),
          q = n++ * FL;
        datC[q] = X[j * 3] - o.x;
        datC[q + 1] = X[j * 3 + 1] - o.y;
        datC[q + 2] = X[j * 3 + 2] - o.z;
        datC[q + 3] = k.w + k.crece * Math.pow(e, 0.7);
        datC[q + 4] =
          i < 0 || i >= c.n - 1 ? 0 : D[j * 3 + 1] * k.den * (1 - f) * Math.min(1, f * 30) * (k.w / datC[q + 3]) ** 0.35;
        datC[q + 5] = D[j * 3 + 2];
        datC[q + 6] = k.esc;
        datC[q + 7] = c.sem;
      }
    }
    mCintas.visible = n > 3;
    if (!mCintas.visible) return;
    gC.instanceCount = n - 3;
    bufC.clearUpdateRanges();
    bufC.addUpdateRange(0, n * FL);
    bufC.needsUpdate = true;
  };

  // ---- Cono de vapor y nubes sobre las alas ----
  const glNube = den => `varying vec3 n_,w_,po;varying vec2 uv_;uniform float fz,tt;void main(){
#include <logdepthbuf_fragment>
if(fz<.01)discard;float c=abs(dot(normalize(n_),normalize(w_)));${den}
t*=smoothstep(1.5,7.,length(w_));float a=1.-exp(-t*fz);if(a<.004)discard;gl_FragColor=vec4(tone(luzV(w_*.001)),a);}`,
    vsNube =
      ld +
      `varying vec3 n_,w_,po;varying vec2 uv_;void main(){po=position;uv_=uv;n_=mat3(modelMatrix)*normal;vec4 m=modelMatrix*vec4(position,1.);w_=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;
#include <logdepthbuf_vertex>
}`,
    nube = (g, den) => {
      const m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          uniforms: { ...U, fz: { value: 0 }, tt: { value: 0 } },
          vertexShader: vsNube,
          fragmentShader: lf + atm + glLuz + glNube(den),
          ...opc,
        }),
      );
      m.visible = m.frustumCulled = false;
      m.renderOrder = 7;
      ship.add(m);
      return m;
    };
  // Une varias superficies en una sola malla
  const juntar = lista => {
    const g = new T.BufferGeometry(),
      l = lista.map(c => c.toNonIndexed());
    for (const [n, k] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
    ])
      g.setAttribute(
        n,
        new T.Float32BufferAttribute(
          l.flatMap(c => [...c.attributes[n].array]),
          k,
        ),
      );
    return g;
  };
  // El cono nace en el lomo, se abre hasta pasar las alas y acaba en seco. Son tres capas, para que tenga cuerpo
  const perfilC = [
      [1.25, -1.6],
      [2.1, -0.4],
      [3.4, 0.9],
      [4.9, 2.1],
      [6.2, 2.95],
      [6.9, 3.35],
    ],
    cono = nube(
      juntar(
        [1, 0.84, 0.66].map(k =>
          new T.LatheGeometry(
            perfilC.map(([a, b]) => new T.Vector2(a * k, b + (1 - k) * 1.2)),
            56,
          )
            .rotateX(Math.PI / 2)
            .scale(1, 0.82, 1),
        ),
      ),
      `float an=atan(po.y,po.x),ra=length(po.xy)*.3,z=uv_.y;vec2 g=vec2(cos(an),sin(an));
float n=vn(vec3(g*(1.5+ra)+5.,po.z*.5-tt*7.+ra*4.),0.)*.5+vn(vec3(g*(4.+ra*3.)+9.,po.z*1.5-tt*17.+ra*9.),0.)*.3+vn(vec3(g*(11.+ra*5.)+2.,po.z*3.-tt*31.),0.)*.2;
float t=.62*smoothstep(0.,.5,z)*smoothstep(1.,.8,z+(n-.5)*.3)*smoothstep(.03,.5,c)*smoothstep(.34,.74,n+.14*z);`,
    );
  // Tres capas sobre cada ala, de la raíz a la punta
  const capas = [];
  for (const h of [0.35, 0.75, 1.15])
    for (const s of [1, -1]) {
      const g = new T.PlaneGeometry(1, 1, 12, 10),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const e = p.getX(i) + 0.5, // envergadura
          k = 0.5 - p.getY(i), // cuerda, de delante atrás
          x = 1.15 + e * 4.3,
          z0 = -2 + e * 3.5;
        p.setXYZ(
          i,
          x * s,
          0.12 + h * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.04)) * (1 - 0.55 * e),
          z0 + k * (6.4 - 2.6 * e),
        );
      }
      g.computeVertexNormals();
      capas.push(g);
    }
  const alas = nube(
    juntar(capas),
    `float x=uv_.x,k=1.-uv_.y,n=vn(vec3(po.x*1.1+3.,po.y*3.+40.,po.z*.55-tt*13.),0.)*.6+vn(vec3(po.x*3.1+9.,po.y*6.+20.,po.z*1.3-tt*27.),0.)*.4;
float t=1.1*smoothstep(0.,.16,k)*smoothstep(1.,.45,k)*smoothstep(0.,.1,x)*smoothstep(1.,.8,x)*smoothstep(.3,.8,n+.22*(1.-k));`,
  );

  // ---- Polvo y agua del chorro ----
  const NP = [26, 80, 150, 220],
    MAXP = NP[3],
    motas = [...Array(MAXP)].map(() => ({ p: V(), v: V(), t: 9, dur: 1, r: 1, g: 1, s: 0 })),
    datP = new Float32Array(MAXP * 8),
    bufP = new T.InstancedInterleavedBuffer(datP, 8, 1),
    gP = new T.InstancedBufferGeometry();
  bufP.setUsage(T.DynamicDrawUsage);
  gP.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  gP.setIndex([0, 1, 2, 0, 2, 3]);
  gP.setAttribute('a0', new T.InterleavedBufferAttribute(bufP, 4, 0));
  gP.setAttribute('a1', new T.InterleavedBufferAttribute(bufP, 4, 4));
  // Textura de una nubecilla: ruido que se deshace hacia el borde. Rojo: densidad · verde: gotas sueltas
  const texMota = (() => {
    const L = 96,
      d = new Uint8Array(L * L * 4),
      red = (s, f) => {
        const c = [...Array(f * f)].map(() => Math.random());
        return (x, y) => {
          const X = x * f,
            Y = y * f,
            i = X | 0,
            j = Y | 0,
            a = X - i,
            b = Y - j,
            q = (m, n) => c[(m % f) + (n % f) * f],
            e = a * a * (3 - 2 * a),
            g = b * b * (3 - 2 * b);
          return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - g) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * g;
        };
      },
      o = [4, 8, 16, 32].map((f, i) => red(i, f));
    for (let y = 0; y < L; y++)
      for (let x = 0; x < L; x++) {
        const a = x / L,
          b = y / L,
          r = Math.hypot(a - 0.5, b - 0.5) * 2,
          n = o[0](a, b) * 0.45 + o[1](a, b) * 0.28 + o[2](a, b) * 0.17 + o[3](a, b) * 0.1,
          i = (y * L + x) * 4,
          borde = 1 - ss(0.15, 1, r);
        d[i] = 255 * Math.max(0, Math.min(1, (borde * 1.5 + n - 0.95) * 1.5)) * ss(1, 0.8, r);
        d[i + 1] = 255 * ss(0.63, 0.8, o[3](a, b) * 0.6 + o[2](b, a) * 0.5) * borde;
        d[i + 3] = 255;
      }
    const t = new T.DataTexture(d, L, L);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  })();
  const mMotas = new T.Mesh(
    gP,
    new T.ShaderMaterial({
      uniforms: { ...U, tx: { value: texMota }, tinte: { value: new T.Color() }, agua: { value: 0 } },
      vertexShader:
        ld +
        atm +
        glLuz +
        `attribute vec4 a0,a1;varying vec3 sol_;varying vec4 q;varying vec2 ls;uniform vec3 tinte;
void main(){float c=cos(a1.y),s=sin(a1.y);vec2 g=position.xy;vec4 m=viewMatrix*vec4(a0.xyz,1.);m.xy+=mat2(c,s,-s,c)*g*a0.w;q=vec4(g*.5+.5,a1.x*smoothstep(1.,6.,length(a0.xyz)),a1.z);
vec3 d=(viewMatrix*vec4(sun,0.)).xyz;ls=mat2(c,-s,s,c)*d.xy;vec3 e,i=bruma(a0.xyz*.001,e);sol_=tone(luzV(a0.xyz*.001)*tinte*e+i);gl_Position=projectionMatrix*m;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        `varying vec3 sol_;varying vec4 q;varying vec2 ls;uniform sampler2D tx;uniform float agua;void main(){
#include <logdepthbuf_fragment>
vec4 t=texture2D(tx,q.xy);float d=t.r,s=texture2D(tx,q.xy+ls*.12).r;float a=mix(d,d*.55+t.g*.9*(1.-q.w*.6),agua)*q.z;if(a<.004)discard;
gl_FragColor=vec4(sol_*(.72+.5*clamp(d-s+.35,0.,1.)),min(a,1.));}`,
      ...opc,
    }),
  );
  mMotas.frustumCulled = false;
  mMotas.renderOrder = 6;
  scene.add(mMotas);
  // Mancha de espuma y ondas que el chorro abre en el agua
  const charco = new T.Mesh(
    new T.RingGeometry(0.02, 1, 48, 6).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { ...U, fz: { value: 0 }, tt: { value: 0 } },
      vertexShader:
        ld +
        `varying vec3 po,w_;void main(){po=position;vec4 m=modelMatrix*vec4(position,1.);w_=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;
#include <logdepthbuf_vertex>
}`,
      fragmentShader:
        lf +
        atm +
        glLuz +
        `varying vec3 po,w_;uniform float fz,tt;void main(){
#include <logdepthbuf_fragment>
float r=length(po.xz);vec2 d=po.xz/max(r,1e-3);float n=vn(vec3(d*7.+9.,r*9.-tt*5.),0.)*.55+vn(vec3(d*19.+30.,r*21.-tt*11.),0.)*.45,o=.5+.5*sin(r*46.-tt*15.+n*5.);
float a=(smoothstep(.45,.85,n+.25*(1.-r))*.75+o*.22)*smoothstep(1.,.35,r)*smoothstep(.03,.2,r)*fz;if(a<.004)discard;gl_FragColor=vec4(tone(luzV(w_*.001)*vec3(.8,.9,.93)),a);}`,
      ...opc,
    }),
  );
  charco.visible = charco.frustumCulled = false;
  charco.renderOrder = 5;
  scene.add(charco);
  let iM = 0,
    debe = 0,
    sobreAgua = false;
  const ejeX = V(),
    ejeY = V(),
    vU = V(0, 1, 0);
  const chorro = dt => {
    const limite = NP[calidad().detalle] * (calm ? 0.5 : 1),
      vuela = mode == 'nave' && !S.land && !gus && play;
    u.copy(S.p).normalize();
    const suelo = gr0(u),
      agl = S.p.length() - R - suelo,
      v = S.v.length(),
      // Parado, el chorro llega a unos 30 m; rápido y muy bajo, la onda de choque también levanta el suelo
      cerca = 1 - agl / (v > 60 ? 42 : 32),
      k = vuela && cerca > 0 ? cerca * (v > 60 ? ss(60, 260, v) * 0.9 : 1) : 0;
    if (k > 0) {
      const h = hondo(u) > 0.3;
      if (h != sobreAgua) for (const q of motas) q.t = 9;
      sobreAgua = h;
      mMotas.material.uniforms.agua.value = h ? 1 : 0;
      if (h) mMotas.material.uniforms.tinte.value.setRGB(0.86, 0.93, 0.96);
      else mMotas.material.uniforms.tinte.value.set(BD[act_].polvo);
      ejeX.copy(tang(u, ejeX.set(0.3, 0.8, 0.5)));
      ejeY.crossVectors(u, ejeX);
      const aire = Math.min(1, AERO.rho / 0.6),
        rapido = v > 60;
      debe += (dt * limite * (0.35 + 0.65 * k)) / (rapido ? 1.5 : 1.3);
      for (; debe >= 1; debe--) {
        const q = motas[(iM++ % limite) | 0],
          an = Math.random() * 6.283,
          c = Math.cos(an),
          s = Math.sin(an),
          r0 = rapido ? 3 + 7 * Math.random() : 2 + agl * 0.22;
        q.t = 0;
        q.s = an;
        q.p
          .copy(u)
          .multiplyScalar(R + suelo + 0.3)
          .addScaledVector(ejeX, c * r0)
          .addScaledVector(ejeY, s * r0);
        const e = (rapido ? 7 : 11 + 13 * k) * (0.6 + 0.8 * Math.random());
        q.v
          .copy(u)
          .multiplyScalar((h ? 4.5 : 1.8) * (0.5 + Math.random()) + (rapido ? (h ? 9 : 6) * (0.4 + Math.random()) : 0))
          .addScaledVector(ejeX, c * e)
          .addScaledVector(ejeY, s * e);
        if (rapido) {
          // Se reparte bajo la nave y detrás, para que la cola sea continua
          q.p.addScaledVector(S.v, (Math.random() * 1.4 - 1) * Math.max(dt, 18 / v));
          q.v.addScaledVector(S.v, 0.3);
        }
        q.dur = (h ? 1.1 : 1.8) * (0.7 + 0.6 * Math.random()) * (rapido ? 1.3 : 1);
        q.r = (h ? 1 : 1.3) * (0.7 + 0.7 * Math.random());
        q.g = (h ? 4 : 5.4) * (0.4 + 0.6 * aire);
        q.a = (h ? 1 : 0.75) * (0.4 + 0.6 * k);
        q.f = aire;
      }
      if (h) {
        const l = (rapido ? 9 : 13) + agl * 0.5;
        charco.position
          .copy(u)
          .multiplyScalar(R + suelo + 0.25)
          .sub(C);
        charco.quaternion.setFromUnitVectors(vU, u);
        charco.scale.setScalar(l);
        charco.material.uniforms.fz.value = Math.min(1, k * 1.3) * (rapido ? 0.5 : 1);
        charco.material.uniforms.tt.value = calm ? 0 : tV % 200;
      }
    }
    charco.visible = k > 0 && sobreAgua && calidad().detalle > 0;
    let n = 0;
    const d = play ? dt : 0,
      g = BD[act_].g;
    for (const q of motas) {
      if (q.t >= q.dur) continue;
      q.t += d;
      const f = q.t / q.dur;
      if (f >= 1) continue;
      // Con aire el polvo se frena y flota; en el vacío sale en línea recta y cae
      q.v.multiplyScalar(Math.exp(-2.1 * q.f * d));
      a.copy(q.p).normalize();
      q.v.addScaledVector(a, -g * d * (sobreAgua ? 0.55 : 1 - 0.93 * q.f));
      q.p.addScaledVector(q.v, d);
      const o = n++ * 8;
      datP[o] = q.p.x - C.x;
      datP[o + 1] = q.p.y - C.y;
      datP[o + 2] = q.p.z - C.z;
      datP[o + 3] = q.r + q.g * Math.sqrt(f);
      datP[o + 4] = q.a * Math.min(1, f * 9) * (1 - f) ** 1.4;
      datP[o + 5] = q.s + f * 0.7;
      datP[o + 6] = f;
    }
    mMotas.visible = n > 0;
    if (!n) return;
    gP.instanceCount = n;
    bufP.clearUpdateRanges();
    bufP.addUpdateRange(0, n * 8);
    bufP.needsUpdate = true;
  };

  // ---- Quién deja vapor ----
  const punta = V(),
    fr = V();
  // Hace falta aire, y que esté por debajo de unos -40 °C para que se hiele el vapor de los motores
  const heladoA = alt => {
    const T0 = TEMP[BD[act_].suelo] || 270,
      aire = BD[act_].air * Math.exp(-alt / 8500);
    return ss(238, 228, Math.max(0.752 * T0, T0 - 0.0065 * alt)) * ss(0.03, 0.1, aire);
  };
  const dejarVapor = dt => {
    const d = play ? dt : 0,
      fx_ = calidad().detalle,
      vuela = mode == 'nave' && !S.land && !cru && !libre && !gus && S.v.length() > 60;
    if (vuela) {
      const gk =
        Math.max(ss(3.2, 6.5, AERO.g), ss(8, 16, AERO.aoa) * 0.7) * Math.min(1, AERO.humedad * 1.5) * Math.min(1, AERO.q / 14);
      for (let i = 0; i < 2; i++) {
        punta
          .set(i ? -5.5 : 5.5, 0, 3)
          .applyQuaternion(S.q)
          .add(S.p);
        emitir(S, i, 'punta', punta.x, punta.y, punta.z, gk);
      }
      const he = heladoA(S.p.length() - R) * ss(0.05, 0.4, S.thr);
      for (let i = 0; i < 2; i++) {
        // El vapor tarda unos metros en helarse detrás de la tobera
        punta
          .set(i ? -1.9 : 1.9, 0, 5)
          .applyQuaternion(S.q)
          .add(S.p)
          .addScaledVector(fr.copy(S.v).normalize(), -22);
        emitir(S, 2 + i, 'estela', punta.x, punta.y, punta.z, he);
      }
    } else for (let i = 0; i < 4; i++) emitir(S, i, 'punta', 0, 0, 0, 0);
    // Cazas y compañeros
    let n = 0;
    const max = [3, 8, 14, 18][fx_];
    for (const l of [drones, aliados])
      for (const o of l) {
        if (!o.h || n >= max) continue;
        n++;
        fr.copy(o.p).addScaledVector(o.h, -16);
        emitir(o, 0, 'estela', fr.x, fr.y, fr.z, heladoA(o.p.length() - R));
      }
    pintarCintas(d);
    // Cono y nubes del ala
    boom = Math.max(0, boom - d / 1.1);
    const hum = Math.min(1, AERO.humedad * 1.7),
      // El aire no es igual de húmedo en todas partes: el cono va y viene
      racha_ = 0.55 + 0.45 * Math.sin(tV * 1.7) * Math.sin(tV * 0.63 + 1),
      c = vuela ? Math.max(Math.sqrt(boom) * 1.25, AERO.transonico * racha_ * (0.25 + 0.75 * Math.exp(-cruce * 0.35))) * hum : 0,
      w = vuela ? Math.min(1, ss(4.6, 8.2, AERO.g) * 1.1 + AERO.transonico * 0.25) * hum * Math.min(1, AERO.q / 20) : 0;
    for (const [m, f] of [
      [cono, c],
      [alas, w],
    ]) {
      m.visible = f > 0.02;
      // En calidad baja, una capa de las tres
      m.geometry.setDrawRange(0, fx_ ? Infinity : m.geometry.attributes.position.count / 3);
      m.material.uniforms.fz.value = f;
      m.material.uniforms.tt.value = calm ? 0 : tV % 300;
    }
  };
  const borrar = () => {
    for (const c of cintas) ((c.n = 0), (c.dueno = null));
    for (const q of motas) q.t = 9;
  };
  let mundoC = -1;
  modulo({
    enNave: medir,
    aPie() {
      AERO.g = BD[act_].g / 9.81;
      AERO.mach = AERO.aoa = AERO.q = AERO.sacudida = AERO.transonico = AERO.acel = 0;
      vAnt.set(0, 0, 0);
    },
    // Vibración suave y peso: se suman a la cámara ya colocada, sin tocar el rumbo
    camara(dt) {
      if (play) tV += dt;
      if (calm || mode != 'nave' || S.land || gus || !play) return;
      const s = AERO.sacudida,
        x = (Math.sin(tV * 71) + 0.6 * Math.sin(tV * 113 + 1) + 0.5 * Math.sin(tV * 43 + 2)) * s,
        y = (Math.sin(tV * 79 + 3) + 0.6 * Math.sin(tV * 101 + 5) + 0.5 * Math.sin(tV * 37 + 4)) * s,
        k = first ? 0.008 : 0.055,
        ro = first ? 0.0011 : 0.0016;
      peso += (AERO.g - 1 - peso) * (1 - Math.exp(-5 * dt));
      C.add(a.set(x * k, y * k - peso * (first ? 0.006 : 0.05), 0).applyQuaternion(cq));
      cq.multiply(qi.set(y * ro, x * ro, x * y * ro * 0.5, 1).normalize());
    },
    dibujar(dt) {
      if (mundoC != act_) {
        mundoC = act_;
        borrar();
      }
      ver(dt);
      dejarVapor(dt);
      chorro(dt);
    },
    reiniciar: borrar,
  });
}
