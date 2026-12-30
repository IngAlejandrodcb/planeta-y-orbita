// SONIDO: motor, viento y pitidos, generados con Web Audio.
let ac, nz, eg, wg, ef;
const audio = () => {
  if (ac) {
    ac.resume?.();
    return;
  }
  try {
    ac = new (window.AudioContext || webkitAudioContext)();
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      d = b.getChannelData(0);
    let q = 0;
    for (let i = 0; i < d.length; i++) {
      q = q * 0.96 + (Math.random() * 2 - 1) * 0.04;
      d[i] = q * 6;
    }
    const mk = f => {
      const s = ac.createBufferSource(),
        l = ac.createBiquadFilter(),
        g = ac.createGain();
      s.buffer = b;
      s.loop = true;
      l.frequency.value = f;
      g.gain.value = 0;
      s.connect(l).connect(g).connect(ac.destination);
      s.start();
      return [l, g];
    };
    [ef, eg] = mk(180);
    [, wg] = mk(900);
  } catch (e) {
    ac = null;
  }
};
const hum = () => {
  if (!ac) return;
  const on = sound && play ? 1 : 0,
    a = C.length() - R,
    r = BD[act_].air * Math.exp(-a / 8500),
    t = ac.currentTime,
    n = mode == 'nave';
  eg.gain.setTargetAtTime(on * (n && !S.land ? 0.1 + 0.22 * S.thr : P.jet && !n ? 0.15 : 0), t, 0.15);
  ef.frequency.setTargetAtTime(140 + 400 * S.thr, t, 0.2);
  wg.gain.setTargetAtTime(on * r * (n ? Math.min(0.25, 0.02 + S.v.length() / 1200) : 0.035) + on * WX.g * 0.3, t, 0.2);
};
const beep = (f, d = 0.12) => {
  if (!ac || !sound) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.07, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + d);
};
modulo({ dibujar: hum });
