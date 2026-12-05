import { createSpring, SPRINGS, type Spring } from './spring.mjs';
import { FIRST_ZOOM_SPIN, zoomScale } from './zoom.mjs';

/**
 * Drives one holo card: pointer/tilt input → springs → CSS variables.
 * React never re-renders on pointer moves; only style properties change.
 *
 * Input is read from the flat outer element, because hit-testing a 3D-rotated
 * element is unreliable in Chrome.
 */
const clamp = (v: number, min = 0, max = 100) => Math.min(Math.max(v, min), max);
const map = (v: number, a: number, b: number, c: number, d: number) =>
  c + ((d - c) * (v - a)) / (b - a);

export interface HoloController {
  toggleZoom(): void;
  retreat(): void;
  flip(): boolean;
  showcase(): void;
  destroy(): void;
}

let activeCard: Controller | null = null;

class Controller implements HoloController {
  private rotate: Spring<{ x: number; y: number }>;
  private glare: Spring<{ x: number; y: number; o: number }>;
  private background: Spring<{ x: number; y: number }>;
  private extra: Spring<{ x: number; y: number }>;
  private move: Spring<{ x: number; y: number }>;
  private scale: Spring<{ s: number }>;
  private springs: Spring<any>[];
  private raf = 0;
  private releaseTimer = 0;
  private showTimer = 0;
  private showEnd = 0;
  private showing = false;
  private firstZoom = true;
  private flipped = false;
  private spin = 0;
  private neutral: { g: number; b: number } | null = null;
  private readonly reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly listeners: [EventTarget, string, EventListener, AddEventListenerOptions?][] = [];

  constructor(
    private el: HTMLElement,
    private moveEl: HTMLElement,
    private onZoomChange: (zoomed: boolean) => void,
  ) {
    this.rotate = createSpring({ x: 0, y: 0 }, SPRINGS.interact);
    this.glare = createSpring({ x: 50, y: 50, o: 0 }, SPRINGS.interact);
    this.background = createSpring({ x: 50, y: 50 }, SPRINGS.interact);
    this.extra = createSpring({ x: 0, y: 0 }, SPRINGS.popover);
    this.move = createSpring({ x: 0, y: 0 }, SPRINGS.popover);
    this.scale = createSpring({ s: 1 }, SPRINGS.popover);
    this.springs = [this.rotate, this.glare, this.background, this.extra, this.move, this.scale];

    this.on(el, 'pointermove', (e) => this.interact(e as PointerEvent));
    this.on(el, 'pointerleave', () => this.release());
    this.on(window, 'scroll', () => this.zoomed() && this.recentre(), { passive: true });
    this.on(document, 'visibilitychange', () => {
      this.stopShowcase();
      this.release(0);
    });
    this.on(window, 'deviceorientation', (e) => this.orient(e as DeviceOrientationEvent), {
      capture: true,
    });
    this.paint();
  }

  private on(target: EventTarget, type: string, fn: EventListener, opts?: AddEventListenerOptions) {
    target.addEventListener(type, fn, opts);
    this.listeners.push([target, type, fn, opts]);
  }

  private zoomed() {
    return activeCard === this;
  }

  private aim(
    bg: { x: number; y: number },
    rot: { x: number; y: number },
    gl: { x: number; y: number; o: number },
  ) {
    for (const s of [this.rotate, this.glare, this.background]) s.use(SPRINGS.interact);
    this.background.set(bg);
    this.rotate.set(rot);
    this.glare.set(gl);
    this.kick();
  }

  private interact(e: PointerEvent) {
    if (this.showing) this.stopShowcase();
    if (activeCard && activeCard !== this) return;
    clearTimeout(this.releaseTimer);
    const r = this.moveEl.getBoundingClientRect(); // includes move/scale, not the tilt
    const px = clamp(((e.clientX - r.left) / r.width) * 100);
    const py = clamp(((e.clientY - r.top) / r.height) * 100);
    const divisor = this.reduce ? 14 : 3.5;
    this.aim(
      { x: map(px, 0, 100, 37, 63), y: map(py, 0, 100, 33, 67) },
      { x: -(px - 50) / divisor, y: (py - 50) / divisor },
      { x: px, y: py, o: 1 },
    );
  }

  private release(delay = 500) {
    clearTimeout(this.releaseTimer);
    this.releaseTimer = window.setTimeout(() => {
      for (const s of [this.rotate, this.glare, this.background]) s.use(SPRINGS.snap);
      this.rotate.set({ x: 0, y: 0 });
      this.glare.set({ x: 50, y: 50, o: 0 });
      this.background.set({ x: 50, y: 50 });
      this.kick();
    }, delay);
  }

  private orient(e: DeviceOrientationEvent) {
    if (!this.zoomed() || e.gamma == null || e.beta == null) return;
    if (!this.neutral) this.neutral = { g: e.gamma, b: e.beta };
    const x = clamp(e.gamma - this.neutral.g, -16, 16);
    const y = clamp(e.beta - this.neutral.b, -18, 18);
    this.aim(
      { x: map(x, -16, 16, 37, 63), y: map(y, -18, 18, 33, 67) },
      { x: -x, y },
      { x: map(x, -16, 16, 0, 100), y: map(y, -18, 18, 0, 100), o: 1 },
    );
  }

  private recentre() {
    const r = this.el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    this.move.set({ x: vw / 2 - r.left - r.width / 2, y: vh / 2 - r.top - r.height / 2 });
    this.kick();
    return zoomScale(r, { width: vw, height: vh });
  }

  toggleZoom() {
    if (this.zoomed()) return this.retreat();
    activeCard?.retreat();
    // Only one card is zoomed at a time; the module tracks which one.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    activeCard = this;
    this.neutral = null;
    this.el.classList.add('lifted');
    this.onZoomChange(true);
    this.scale.set({ s: this.recentre() });
    if (this.firstZoom && !this.reduce) {
      this.spin = FIRST_ZOOM_SPIN; // a quick double spin the first time it flies in
      this.firstZoom = false;
      this.extra.set({ x: this.spin + (this.flipped ? 180 : 0), y: 0 });
      this.release(1400);
    } else {
      this.release(100);
    }
    this.kick();
  }

  retreat() {
    if (activeCard === this) activeCard = null;
    this.onZoomChange(false);
    this.scale.set({ s: 1 });
    this.move.set({ x: 0, y: 0 });
    this.spin = 0;
    this.extra.set({ x: this.flipped ? 180 : 0, y: 0 });
    this.release(100);
    this.kick();
    window.setTimeout(() => activeCard !== this && this.el.classList.remove('lifted'), 700);
  }

  flip() {
    this.flipped = !this.flipped;
    this.extra.set({ x: this.spin + (this.flipped ? 180 : 0), y: 0 });
    this.kick();
    return this.flipped;
  }

  showcase() {
    if (this.reduce) return;
    this.stopShowcase();
    this.showing = true;
    let t = 0;
    for (const s of [this.rotate, this.glare, this.background]) s.use(SPRINGS.showcase);
    this.showTimer = window.setInterval(() => {
      t += 0.05;
      this.rotate.set({ x: Math.sin(t) * 22, y: Math.cos(t) * 22 });
      this.glare.set({ x: 55 + Math.sin(t) * 55, y: 55 + Math.cos(t) * 55, o: 0.85 });
      this.background.set({ x: 20 + Math.sin(t) * 20, y: 20 + Math.cos(t) * 20 });
      this.kick();
    }, 20);
    this.showEnd = window.setTimeout(() => {
      this.stopShowcase();
      this.release(0);
    }, 4000);
  }

  private stopShowcase() {
    if (!this.showing) return;
    clearInterval(this.showTimer);
    clearTimeout(this.showEnd);
    this.showing = false;
  }

  private kick() {
    if (this.raf) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      for (const s of this.springs) s.step(dt);
      this.paint();
      this.raf = this.springs.every((s) => s.settled()) ? 0 : requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private paint() {
    const g = this.glare.value;
    const r = this.rotate.value;
    const b = this.background.value;
    const e = this.extra.value;
    const m = this.move.value;
    const st = this.el.style;
    st.setProperty('--px', `${g.x}%`);
    st.setProperty('--py', `${g.y}%`);
    st.setProperty('--pc', String(clamp(Math.hypot(g.x - 50, g.y - 50) / 50, 0, 1)));
    st.setProperty('--pl', String(g.x / 100));
    st.setProperty('--pt', String(g.y / 100));
    st.setProperty('--o', String(g.o));
    st.setProperty('--rx', `${r.x + e.x}deg`);
    st.setProperty('--ry', `${r.y + e.y}deg`);
    st.setProperty('--bx', `${b.x}%`);
    st.setProperty('--by', `${b.y}%`);
    st.setProperty('--s', String(this.scale.value.s));
    st.setProperty('--tx', `${m.x}px`);
    st.setProperty('--ty', `${m.y}px`);
  }

  destroy() {
    this.stopShowcase();
    clearTimeout(this.releaseTimer);
    cancelAnimationFrame(this.raf);
    if (activeCard === this) activeCard = null;
    for (const [target, type, fn, opts] of this.listeners)
      target.removeEventListener(type, fn, opts);
  }
}

export function createHoloController(
  el: HTMLElement,
  moveEl: HTMLElement,
  onZoomChange: (zoomed: boolean) => void,
): HoloController {
  return new Controller(el, moveEl, onZoomChange);
}
