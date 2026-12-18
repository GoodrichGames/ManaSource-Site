import createCaveRenderer, { CaveRenderer, SceneLight } from "./CaveRenderer";
import { clamp, createBurstFairyLight, createWellFairyLight, Point, Wisp } from "./FairyLights";
import { default as EC } from "./EngineConstants";
import { loadTextureImage } from "../../../utils/textureImage";
import cavePic from "../../../public/images/cave.webp";

const TEXTURE_WIDTHS = [1080, 1200, 1920, 2048, 3840];

const WHITE: [number, number, number] = [1, 1, 1];
const POINTER_COLOUR: [number, number, number] = [0xff / 255, 0xe7 / 255, 0xa8 / 255];
const MAX_WISPS = 40;
const BURST_SIZE = 4;
const WELL_WISP_SECONDS = 10;
const FIRST_WELL_WISPS = 3;

const DIM_SECONDS = 0.6;
const IGNITE_SECONDS = 1.5;
const AMBIENT_DIM = 0x30 / 255;
const AMBIENT_LIT = 0x70 / 255;

const BIG_LIGHT_RADIUS = 4000;
const POINTER_LIGHT_INTENSITY = 1.2;
const POINTER_EASE_SECONDS = 0.12;
const POINTER_FADE_SECONDS = 0.35;
const FLARE_DECAY_SECONDS = 0.5;
const FLICKER_SECONDS = 0.05;
const LONGEST_FRAME_SECONDS = 0.1;

const SURGE_BURSTS = 5;
const SURGE_BURST_GAP_SECONDS = 0.14;
const SURGE_FLARE = 4;
const AMBIENT_SURGE = 0xc0 / 255;
const SURGE_SETTLE_SECONDS = 2.5;

// Where the side lights sit on the painting, as a share of its width and height.
const CAVE_LIGHT_SPOT: Point = { x: 0.30, y: 0.35 };
const GEM_LIGHT_SPOT: Point = { x: 0.50, y: 0.20 };

const INTERACTIVE_SELECTOR = "a, button, input, textarea, select, label, [role='button']";

interface Lighting {
  ambient: number;
  well: number;
  side: number;
}

interface LightingFade {
  from: Lighting;
  to: Lighting;
  startsAt: number;
  seconds: number;
  ease: (t: number) => number;
}

interface Timer {
  at: number;
  run: () => void;
  repeatSeconds?: number;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInCubic = (t: number) => t ** 3;

const textureWidthFor = (needed: number) =>
  TEXTURE_WIDTHS.find(width => width >= needed) ?? TEXTURE_WIDTHS[TEXTURE_WIDTHS.length - 1];

const normalMapSrc = (width: number) => `/images/nextImageExportOptimizer/cavebg-normal-map-opt-${width}.WEBP`;

/**
 * Loads the painting and its normal map. The hero image file is reused when it has loaded: the browser
 * has already picked its size for this screen, so the scene looks as sharp as the image it replaces.
 */
export async function loadCaveImages(hero: HTMLImageElement | null) {
  if (hero?.currentSrc) {
    const art = await loadTextureImage(hero.currentSrc);
    const normals = await loadTextureImage(normalMapSrc(textureWidthFor(Math.min(art.width, cavePic.width))), { isColour: false });
    return { art, normals, aspect: art.width / art.height };
  }
  const width = textureWidthFor(Math.max(window.innerWidth, window.innerHeight * EC.caveAspect) * window.devicePixelRatio);
  const [art, normals] = await Promise.all([
    loadTextureImage(`/images/nextImageExportOptimizer/cave-opt-${width}.WEBP`),
    loadTextureImage(normalMapSrc(width), { isColour: false }),
  ]);
  return { art, normals, aspect: art.width / art.height };
}

export default class CaveScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: CaveRenderer;
  private readonly artAspect: number;
  private width = 0;
  private height = 0;

  private clock = 0;
  private timers: Timer[] = [];
  private frameRequest = 0;
  private lastFrameTime: number | null = null;

  private lighting: Lighting = { ambient: AMBIENT_DIM, well: 0, side: 0 };
  private lightingFade: LightingFade | null = null;
  private wellFlicker = 1;
  private wellFlare = 0;

  private pointer: Point | null = null;
  private pointerLight: Point = { x: 0, y: 0 };
  private pointerIntensity = 0;
  private wisps: Wisp[] = [];
  private wellAtLastResize: Point | null = null;

  private readonly resizeObserver: ResizeObserver;
  private removeDomListeners: () => void = () => { };

  static create(canvas: HTMLCanvasElement, images: Awaited<ReturnType<typeof loadCaveImages>>) {
    const renderer = createCaveRenderer(canvas, images.art, images.normals);
    return renderer && new CaveScene(canvas, renderer, images.aspect);
  }

  private constructor(canvas: HTMLCanvasElement, renderer: CaveRenderer, artAspect: number) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.artAspect = artAspect;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.listenToPointer();
    this.startFlicker();
    this.after(DIM_SECONDS, () => this.ignite());
    this.draw();
  }

  resume() {
    if (this.frameRequest) return;
    this.lastFrameTime = null;
    this.frameRequest = requestAnimationFrame(this.frame);
  }

  pause() {
    cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
  }

  destroy() {
    this.pause();
    this.resizeObserver.disconnect();
    this.removeDomListeners();
    this.renderer.destroy();
  }

  private frame = (time: number) => {
    const seconds = this.lastFrameTime === null ? 0 : (time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    this.update(Math.min(seconds, LONGEST_FRAME_SECONDS));
    this.draw();
    this.frameRequest = requestAnimationFrame(this.frame);
  };

  // --- Layout -------------------------------------------------------------------------------

  private artSize() {
    const width = Math.max(this.width, this.height * this.artAspect);
    return { width, height: width / this.artAspect };
  }

  /** The painting is placed so the well sits at the same share of the screen as of the painting. */
  private wellPosition(): Point {
    return { x: this.width * EC.wellRelX, y: this.height * EC.wellRelY };
  }

  private paintingPoint(spot: Point): Point {
    const art = this.artSize();
    const well = this.wellPosition();
    return { x: well.x + (spot.x - EC.wellRelX) * art.width, y: well.y + (spot.y - EC.wellRelY) * art.height };
  }

  private resize() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.renderer.resize(this.width, this.height, window.devicePixelRatio);

    const well = this.wellPosition();
    const previous = this.wellAtLastResize ?? well;
    this.wisps.forEach(wisp => {
      wisp.x += well.x - previous.x;
      wisp.y += well.y - previous.y;
    });
    this.wellAtLastResize = well;
    this.draw();
  }

  private zoom() {
    if (this.height === 0) return 1;
    return 1 + EC.diveZoom * clamp(window.scrollY / this.height, 0, 1);
  }

  private toWorld(point: Point): Point {
    const well = this.wellPosition();
    const zoom = this.zoom();
    return { x: well.x + (point.x - well.x) / zoom, y: well.y + (point.y - well.y) / zoom };
  }

  // --- Time ---------------------------------------------------------------------------------

  private after(seconds: number, run: () => void) {
    this.timers.push({ at: this.clock + seconds, run });
  }

  private every(seconds: number, run: () => void) {
    this.timers.push({ at: this.clock + seconds, run, repeatSeconds: seconds });
  }

  private runDueTimers() {
    const due = this.timers.filter(timer => timer.at <= this.clock).sort((a, b) => a.at - b.at);
    this.timers = this.timers.filter(timer => timer.at > this.clock);
    due.forEach(timer => {
      timer.run();
      if (!timer.repeatSeconds) return;
      timer.at += timer.repeatSeconds;
      while (timer.at <= this.clock) {
        timer.run();
        timer.at += timer.repeatSeconds;
      }
      this.timers.push(timer);
    });
  }

  private fadeLighting(to: Lighting, seconds: number, ease: (t: number) => number) {
    this.lightingFade = { from: { ...this.lighting }, to, startsAt: this.clock, seconds, ease };
  }

  private advanceLightingFade() {
    const fade = this.lightingFade;
    if (!fade) return;
    const t = clamp((this.clock - fade.startsAt) / fade.seconds, 0, 1);
    const eased = fade.ease(t);
    const mix = (key: keyof Lighting) => fade.from[key] + (fade.to[key] - fade.from[key]) * eased;
    this.lighting = { ambient: mix("ambient"), well: mix("well"), side: mix("side") };
    if (t === 1) this.lightingFade = null;
  }

  // --- Story of the scene ---------------------------------------------------------------------

  private startFlicker() {
    let next = Math.random() * 2;
    this.every(FLICKER_SECONDS, () => {
      if (next < 1.5) next += Math.random() * 0.2;
      if (next > 0.5) next -= Math.random() * 0.2;
      this.wellFlicker = next;
    });
  }

  private ignite() {
    this.fadeLighting({ ambient: AMBIENT_LIT, well: 1, side: 1 }, IGNITE_SECONDS, easeOutCubic);
    this.after(IGNITE_SECONDS * 0.35, () => {
      this.wellFlare = 1.5;
      window.dispatchEvent(new Event(EC.wellIgnitedEvent));
    });

    const spawnAtWell = () => {
      const well = this.wellPosition();
      this.addWisp(createWellFairyLight(well.x, well.y));
    };
    this.every(WELL_WISP_SECONDS, spawnAtWell);
    for (let i = 0; i < FIRST_WELL_WISPS; i++) spawnAtWell();
  }

  private addWisp(wisp: Wisp) {
    if (this.wisps.length >= MAX_WISPS) this.wisps.shift();
    this.wisps.push(wisp);
  }

  private burstFromWell() {
    const well = this.wellPosition();
    this.wellFlare = 1.5;
    for (let i = 0; i < BURST_SIZE; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.2;
      const speed = 90 + Math.random() * 90;
      this.addWisp(createBurstFairyLight(well.x, well.y, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed }));
    }
  }

  private surge() {
    for (let i = 0; i < SURGE_BURSTS; i++) {
      this.after(i * SURGE_BURST_GAP_SECONDS, () => this.burstFromWell());
    }
    this.after(SURGE_BURSTS * SURGE_BURST_GAP_SECONDS, () => { this.wellFlare = SURGE_FLARE; });
    this.lighting.ambient = AMBIENT_SURGE;
    this.fadeLighting({ ambient: AMBIENT_LIT, well: 1, side: 1 }, SURGE_SETTLE_SECONDS, easeInCubic);
  }

  // --- Pointer ------------------------------------------------------------------------------

  private pointerRadius() {
    return Math.max(250, Math.min(this.width, this.height) * 0.45);
  }

  private isNearWell(world: Point) {
    const well = this.wellPosition();
    const hitRadius = Math.max(60, this.artSize().width * 0.06);
    return Math.hypot(world.x - well.x, world.y - well.y) <= hitRadius;
  }

  private toCanvasPoint(event: PointerEvent): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      return null;
    }
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private listenToPointer() {
    const onMove = (event: PointerEvent) => {
      this.pointer = this.toCanvasPoint(event);
      this.canvas.style.cursor = this.pointer && this.isNearWell(this.toWorld(this.pointer)) ? "pointer" : "";
    };
    const onDown = (event: PointerEvent) => {
      const point = this.toCanvasPoint(event);
      this.pointer = point;
      const target = event.target as Element | null;
      if (point && this.isNearWell(this.toWorld(point)) && !target?.closest(INTERACTIVE_SELECTOR)) {
        this.burstFromWell();
      }
    };
    const onRelease = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") this.pointer = null;
    };
    const onLeave = () => { this.pointer = null; };
    const onSurge = () => this.surge();

    window.addEventListener(EC.wellSurgeEvent, onSurge);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onRelease, { passive: true });
    window.addEventListener("pointercancel", onRelease, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);

    this.removeDomListeners = () => {
      window.removeEventListener(EC.wellSurgeEvent, onSurge);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }

  // --- Each frame ---------------------------------------------------------------------------

  private update(dt: number) {
    this.clock += dt;
    this.runDueTimers();
    this.advanceLightingFade();
    this.wellFlare *= Math.exp(-dt / FLARE_DECAY_SECONDS);

    const pointer = this.pointer ? this.toWorld(this.pointer) : null;
    if (pointer) {
      if (this.pointerIntensity <= 0.01) {
        this.pointerLight = { ...pointer };
      } else {
        const follow = 1 - Math.exp(-dt / POINTER_EASE_SECONDS);
        this.pointerLight.x += (pointer.x - this.pointerLight.x) * follow;
        this.pointerLight.y += (pointer.y - this.pointerLight.y) * follow;
      }
    }
    const targetIntensity = pointer ? POINTER_LIGHT_INTENSITY * this.lighting.well : 0;
    this.pointerIntensity += (targetIntensity - this.pointerIntensity) * (1 - Math.exp(-dt / POINTER_FADE_SECONDS));

    this.wisps = this.wisps.filter(wisp => wisp.update(dt, this.width, this.height, pointer));
  }

  private lights(): SceneLight[] {
    const well = this.wellPosition();
    const side = this.lighting.side;
    return [
      { ...well, radius: BIG_LIGHT_RADIUS, intensity: this.wellFlicker * this.lighting.well + this.wellFlare, colour: WHITE },
      { ...this.paintingPoint(CAVE_LIGHT_SPOT), radius: BIG_LIGHT_RADIUS, intensity: side, colour: WHITE },
      { ...this.paintingPoint(GEM_LIGHT_SPOT), radius: BIG_LIGHT_RADIUS, intensity: side, colour: WHITE },
      { ...this.pointerLight, radius: this.pointerRadius(), intensity: this.pointerIntensity, colour: POINTER_COLOUR },
    ];
  }

  private draw() {
    const art = this.artSize();
    const well = this.wellPosition();
    this.renderer.draw({
      zoomCentre: well,
      zoom: this.zoom(),
      artBox: [well.x - EC.wellRelX * art.width, well.y - EC.wellRelY * art.height, art.width, art.height],
      ambient: this.lighting.ambient,
      lights: this.lights(),
      glows: this.wisps.map(wisp => ({ x: wisp.x, y: wisp.y, radius: wisp.radius, brightness: wisp.brightness * wisp.alpha })),
    });
  }
}
