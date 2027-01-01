// ENTRADA: menú, teclado, ratón y táctil. Las teclas se definen en config/controles.js.
const el = $('c');
let locked = false;
const lock = () => {
  if (document.body.classList.contains('touch')) return;
  try {
    const r = el.requestPointerLock();
    r?.catch?.(() => {});
  } catch (e) {}
};
const go = () => {
    play = true;
    $('menu').hidden = true;
    audio();
    lock();
    el.focus?.();
  },
  stop = () => {
    if (!play) return;
    play = false;
    key = {};
    $('menu').hidden = false;
    $('play').textContent = 'Continuar';
    $('play').focus();
    save();
    document.exitPointerLock?.();
  };
$('sens').value = cfg.sens;
$('inv').checked = cfg.inv;
$('safe').checked = cfg.safe;
$('dios').checked = cfg.dios;
$('enem').checked = cfg.enem;
const hd = () => {
  $('ayuda').innerHTML = Object.entries(esquema().ayuda)
    .map(([t, f]) => `<div><h2>${t}</h2>${f.map(([k, q]) => `<div><b>${k}</b>${q}</div>`).join('')}</div>`)
    .join('');
};
$('hand').value = cfg.left ? 'l' : 'r';
hd();
$('arc').value = cfg.arc ? 'a' : 's';
for (const i of ['sens', 'inv', 'safe', 'hand', 'arc', 'dios', 'enem'])
  $(i).oninput = () => {
    cfg.arc = $('arc').value == 'a';
    cfg.left = $('hand').value == 'l';
    key = {};
    hd();
    cfg.sens = +$('sens').value;
    cfg.inv = $('inv').checked;
    cfg.safe = $('safe').checked;
    cfg.dios = $('dios').checked;
    cfg.enem = $('enem').checked;
    guardarCfg();
  };
el.addEventListener(
  'wheel',
  e => {
    if (!play) return;
    e.preventDefault();
    if (mode == 'nave' && !S.land) {
      S.thr = Math.min(1, Math.max(0, S.thr - Math.sign(e.deltaY) * 0.06));
      S.auto = cru = false;
    }
  },
  { passive: false },
);
$('play').onclick = go;
$('pau').onclick = stop;
$('snd').onclick = () => {
  sound = !sound;
  $('snd').textContent = 'Sonido: ' + (sound ? 'sí' : 'no');
};
$('new').onclick = () => {
  if ($('new').dataset.ok) {
    delete $('new').dataset.ok;
    $('new').textContent = 'Empezar de nuevo';
    start();
    save();
    if (ready) go();
  } else {
    $('new').dataset.ok = 1;
    $('new').textContent = 'Confirmar: borrar avance';
  }
};
document.addEventListener('pointerlockchange', () => {
  const l = document.pointerLockElement == el;
  if (locked && !l) stop();
  locked = l;
});
const mp = c => ACCION[esquema().teclas[c]];
addEventListener('keydown', ev => {
  const e = {
    code: mp(ev.code),
    repeat: ev.repeat,
    ctrlKey: ev.ctrlKey,
    metaKey: ev.metaKey,
    preventDefault: () => ev.preventDefault(),
  };
  if (ev.code == 'Escape') return stop();
  if (!play) return;
  if (!e.code || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  if (!e.repeat) act(e.code);
  key[e.code] = true;
});
addEventListener('keyup', e => (key[mp(e.code)] = false));
const mb = (e, on) => {
  if (on && !(locked && play)) return;
  const c = ACCION[esquema().raton[e.button]];
  if (c) key[c] = on;
};
addEventListener('mousedown', e => mb(e, true));
addEventListener('mouseup', e => mb(e, false));
el.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => (key = {}));
let dr = null;
el.onpointerdown = e => {
  if (e.pointerType == 'touch') document.body.classList.add('touch');
  else if (play && !locked) lock();
  if (locked) return;
  dr = [e.pointerId, e.clientX, e.clientY];
  try {
    el.setPointerCapture(e.pointerId);
  } catch (x) {}
};
el.onpointermove = e => {
  if (!play) return;
  if (locked) {
    look.x -= e.movementX;
    look.y -= e.movementY;
  } else if (dr && dr[0] == e.pointerId) {
    const k = e.pointerType == 'touch' ? 2.2 : 1.4;
    look.x -= (e.clientX - dr[1]) * k;
    look.y -= (e.clientY - dr[2]) * k;
    dr[1] = e.clientX;
    dr[2] = e.clientY;
  }
};
el.onpointerup = el.onpointercancel = () => (dr = null);
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
const j = $('j'),
  jm = e => {
    const r = j.getBoundingClientRect();
    let x = (e.clientX - r.left) / 65 - 1,
      y = (e.clientY - r.top) / 65 - 1;
    const l = Math.max(1, Math.hypot(x, y));
    ax = { x: x / l, y: y / l };
    j.firstChild.style.transform = `translate(${ax.x * 40}px,${ax.y * 40}px)`;
  };
j.onpointerdown = e => {
  j.setPointerCapture(e.pointerId);
  jm(e);
};
j.onpointermove = e => j.hasPointerCapture(e.pointerId) && jm(e);
j.onpointerup = j.onpointercancel = () => {
  ax = { x: 0, y: 0 };
  j.firstChild.style.transform = '';
};
for (const b of $('tb').children) {
  b.onpointerdown = e => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    const k = ACCION[b.dataset.k];
    act(k);
    key[k] = true;
  };
  b.onpointerup = b.onpointercancel = () => (key[ACCION[b.dataset.k]] = false);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
addEventListener('resize', size);
