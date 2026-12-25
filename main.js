const root = document.body;
const track = document.querySelector('.track');
const phone = document.querySelector('.phone');
const scenes = [...document.querySelectorAll('.scene')];
const screens = [...document.querySelectorAll('.screen')];
const turner = document.querySelector('.turner');
const [backward, forward] = turner.children;
const lastApp = scenes.findIndex((scene) => scene.id === 'work') - 1;
const bar = document.querySelector('.bar');
const sections = [...bar.children];
const themeColor = document.querySelector('meta[name="theme-color"]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 700px), (max-height: 520px)');
const last = scenes.length - 1;

let position = 0;
let spin = 0;
let shown = -1;
let detour = null;
let focusOn = -1;
let live = null;
let frame = 0;
let view = { width: innerWidth, height: innerHeight, step: 0 };
const tilt = { x: 0, y: 0, toX: 0, toY: 0 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const colors = scenes.map((scene) => parse(scene.dataset.bg));
const stepHeight = () => (track.offsetHeight - innerHeight) / last;
const sceneAt = (step) => (detour && detour.step === step ? detour.scene : step);

function target() {
  const progress = clamp(scrollY / stepHeight(), 0, last);
  const step = Math.floor(progress);
  const t = clamp((progress - step - 0.25) / 0.5, 0, 1);
  return step + t * t * (3 - 2 * t);
}

function mix(from, to, amount) {
  return `rgb(${from.map((channel, i) => Math.round(channel + (to[i] - channel) * amount)).join(' ')})`;
}

function putDown() {
  if (!live) return;
  live.app.remove();
  live.screen.classList.remove('live');
  live.link.textContent = live.label;
  live = null;
}

function pickUp(link, index) {
  const screen = screens[index];
  const app = document.createElement('iframe');
  app.title = `${scenes[index].querySelector('.name').textContent}, live app`;
  app.src = link.getAttribute('href');
  live = { app, screen, link, label: link.textContent };
  link.textContent = 'Starting the app…';
  screen.style.setProperty('--fit', screen.clientWidth / 393);
  app.addEventListener('load', () => {
    app.contentWindow.addEventListener('flutter-first-frame', () => {
      app.classList.add('ready');
      screen.classList.add('live');
      link.textContent = 'Close the app';
    }, { once: true });
  });
  screen.append(app);
  Object.assign(tilt, { toX: 0, toY: 0 });
  wake();
}

function mark(index) {
  const { id } = scenes[index];
  const active = sections.find((link) => link.hash === `#${id}`) || sections[0];
  sections.forEach((link) => {
    if (link === active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  bar.style.setProperty('--at', `${active.offsetLeft}px`);
  bar.style.setProperty('--pill', `${active.offsetWidth}px`);
}

function label() {
  const following = shown < lastApp && scenes[shown + 1];
  turner.hidden = shown > lastApp;
  backward.disabled = shown === 0;
  forward.querySelector('span').textContent = following
    ? `Next: ${following.querySelector('.name').textContent}`
    : 'Back to start';
}

function show(index) {
  if (index === shown) return;
  shown = index;
  putDown();
  scenes.forEach((scene, i) => scene.classList.toggle('on', i === index));
  screens.forEach((screen, i) => screen.classList.toggle('on', i === index));
  root.style.setProperty('--ink', scenes[index].dataset.ink);
  label();
  mark(index);
}

function paint() {
  const turned = position + spin;
  const nearest = Math.round(turned);
  const angle = (turned - nearest) * 180;
  const open = Math.cos((angle * Math.PI) / 180);
  const low = clamp(Math.floor(position), 0, last);
  const high = Math.min(low + 1, last);
  const background = mix(colors[sceneAt(low)], colors[sceneAt(high)], position - low);

  show(sceneAt(clamp(Math.round(position), 0, last)));
  root.style.setProperty('--bg', background);
  themeColor.content = background;
  root.style.setProperty('--open', open.toFixed(3));
  root.style.setProperty('--squash', Math.min(1, open * 1.7).toFixed(3));
  phone.style.setProperty('--turn', `${(-angle).toFixed(2)}deg`);
  phone.style.setProperty('--tx', `${(tilt.x * open).toFixed(2)}deg`);
  phone.style.setProperty('--ty', `${(tilt.y * open).toFixed(2)}deg`);
}

function tick() {
  const goal = target();
  if (calm.matches) {
    position = Math.round(goal);
    spin = 0;
    detour = null;
  } else {
    position += (goal - position) * 0.12;
    spin *= 0.94;
    tilt.x += (tilt.toX - tilt.x) * 0.1;
    tilt.y += (tilt.toY - tilt.y) * 0.1;
  }
  const settled = Math.abs(goal - position) < 0.0005 && Math.abs(spin) < 0.0005
    && Math.abs(tilt.toX - tilt.x) + Math.abs(tilt.toY - tilt.y) < 0.02;
  if (settled) {
    position = calm.matches ? position : goal;
    spin = 0;
    detour = null;
  }
  paint();
  if (settled || calm.matches) moveFocus();
  frame = settled || calm.matches ? 0 : requestAnimationFrame(tick);
}

function wake() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function moveFocus() {
  if (focusOn !== shown) return;
  scenes[shown].querySelector('.name').focus({ preventScroll: true });
  focusOn = -1;
}

function goTo(index) {
  const from = shown;
  if (index !== from) {
    const step = index > 0 ? index - 1 : 1;
    detour = { step, scene: from };
    position = step;
  }
  scrollTo({ top: index * stepHeight(), behavior: 'instant' });
  focusOn = index;
  mark(index);
  wake();
}

function turn(offset) {
  const current = Math.round(scrollY / stepHeight());
  const next = current + offset;
  if (next < 0 || current > lastApp) return;
  if (next > lastApp) goTo(0);
  else scrollTo({ top: next * stepHeight(), behavior: 'instant' });
  wake();
}

function setUpReel(reel) {
  const dialog = reel.closest('dialog');
  const slides = [...reel.children];
  const [previous, next] = dialog.querySelectorAll('.nav button');
  const count = dialog.querySelector('.nav span');
  let current = 0;

  const move = (offset) => reel.scrollTo({
    left: (current + offset) * reel.clientWidth,
    behavior: calm.matches ? 'auto' : 'smooth',
  });

  reel.addEventListener('scroll', () => {
    const index = Math.round(reel.scrollLeft / reel.clientWidth);
    if (index === current || !slides[index]) return;
    current = index;
    dialog.style.setProperty('--bg', slides[index].style.getPropertyValue('--bg'));
    dialog.style.setProperty('--ink', slides[index].style.getPropertyValue('--ink'));
    count.textContent = `${index + 1} of ${slides.length}`;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  }, { passive: true });
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
}

document.querySelectorAll('.reel').forEach(setUpReel);
document.querySelectorAll('.close').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog').close());
});
document.querySelectorAll('[data-open]').forEach((button) => {
  button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
});
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const id = link.hash.slice(1);
    history.replaceState(null, '', link.hash);
    goTo(scenes.findIndex((scene) => scene.id === id));
  });
});

document.querySelectorAll('[data-live]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (small.matches) {
      history.replaceState(null, '', `#${scenes[shown].id}`);
      return;
    }
    event.preventDefault();
    if (live) putDown();
    else pickUp(link, shown);
  });
});

[backward, forward].forEach((button) => {
  button.addEventListener('click', () => turn(Number(button.dataset.turn)));
});

addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'ArrowRight') turn(1);
  if (event.key === 'ArrowLeft') turn(-1);
});

let grab = null;
phone.addEventListener('pointerdown', (event) => {
  grab = event.pointerType === 'mouse' ? null : event.clientX;
});
addEventListener('pointercancel', () => {
  grab = null;
});
addEventListener('pointerup', (event) => {
  if (grab === null) return;
  const moved = event.clientX - grab;
  grab = null;
  if (Math.abs(moved) > 40) turn(moved < 0 ? 1 : -1);
});

addEventListener('scroll', () => {
  if (innerWidth === view.width && innerHeight === view.height) view.step = scrollY / stepHeight();
  wake();
}, { passive: true });
addEventListener('resize', () => {
  const moved = innerWidth !== view.width || Math.abs(innerHeight - view.height) > 160;
  if (moved) {
    const step = Math.round(view.step);
    putDown();
    scrollTo({ top: step * stepHeight(), behavior: 'instant' });
    view = { width: innerWidth, height: innerHeight, step };
  }
  mark(shown);
  wake();
});
addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || live) return;
  tilt.toY = (event.clientX / innerWidth - 0.5) * 16;
  tilt.toX = (0.5 - event.clientY / innerHeight) * 10;
  wake();
});

root.style.setProperty('--steps', last);
const linked = scenes.findIndex((scene) => `#${scene.id}` === location.hash);
if (linked > 0) scrollTo({ top: linked * stepHeight(), behavior: 'instant' });
position = target();
view.step = position;
spin = calm.matches ? 0 : 2;
paint();
wake();
document.fonts.ready.then(() => mark(shown));
