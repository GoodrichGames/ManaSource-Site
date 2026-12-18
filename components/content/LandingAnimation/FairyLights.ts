const STEP_SECONDS = 0.5;
const PX_PER_SECOND = 20;
const VELOCITY_EASE_SECONDS = 0.4;
const ALPHA_EASE_SECONDS = 0.3;
const RISE_STEPS = 3;
const ATTRACT_PX_PER_SECOND = 12;
const MIN_ALPHA = 0.05;
const MAX_ALPHA = 0.6;

export interface Point {
  x: number;
  y: number;
}

export interface WispOptions {
  alpha: number;
  maxSteps: number;
  rises: boolean;
  radius: number;
  brightness: number;
  velocity?: Point;
}

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export class Wisp {
  x: number;
  y: number;
  alpha: number;
  readonly radius: number;
  readonly brightness: number;
  private readonly maxSteps: number;
  private readonly rises: boolean;
  private vx: number;
  private vy: number;
  private momentumX = 0;
  private momentumY = 0;
  private targetAlpha: number;
  private sinceStep = 0;
  private steps = 0;

  constructor(x: number, y: number, options: WispOptions) {
    this.x = x;
    this.y = y;
    this.alpha = options.alpha;
    this.targetAlpha = options.alpha;
    this.radius = options.radius;
    this.brightness = options.brightness;
    this.maxSteps = options.maxSteps;
    this.rises = options.rises;
    this.vx = options.velocity?.x ?? 0;
    this.vy = options.velocity?.y ?? 0;
  }

  /** Moves the wisp on by dt seconds. Returns false once it has faded out. */
  update(dt: number, width: number, height: number, attractor: Point | null): boolean {
    this.sinceStep += dt;
    while (this.sinceStep >= STEP_SECONDS) {
      this.sinceStep -= STEP_SECONDS;
      this.step(width, height);
    }

    let targetVx = this.momentumX * PX_PER_SECOND;
    let targetVy = this.momentumY * PX_PER_SECOND;
    if (attractor) {
      const dx = attractor.x - this.x;
      const dy = attractor.y - this.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 1) {
        targetVx += (dx / distance) * ATTRACT_PX_PER_SECOND;
        targetVy += (dy / distance) * ATTRACT_PX_PER_SECOND;
      }
    }

    const velocityBlend = 1 - Math.exp(-dt / VELOCITY_EASE_SECONDS);
    this.vx += (targetVx - this.vx) * velocityBlend;
    this.vy += (targetVy - this.vy) * velocityBlend;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const alphaBlend = 1 - Math.exp(-dt / ALPHA_EASE_SECONDS);
    this.alpha = clamp(this.alpha + (this.targetAlpha - this.alpha) * alphaBlend, 0, 1);

    return !(this.targetAlpha <= 0 && this.alpha <= 0.01);
  }

  private step(width: number, height: number) {
    const bounceX = (this.x < width * 0.05) || (this.x > width * .95) ? -1 : 1;
    const bounceY = (this.y < height * 0.05) || (this.y > height * .95) ? -1 : 1;

    this.momentumX = (bounceX * this.momentumX * .6) + Math.random() * (Math.random() < 0.5 ? -1 : 1);
    this.momentumY = (bounceY * this.momentumY * .6) + Math.random() * (Math.random() < 0.5 ? -1 : 1);

    if (this.rises && this.steps < RISE_STEPS) {
      this.momentumY -= 3;
      this.targetAlpha += 0.05;
    } else if (this.steps < this.maxSteps) {
      this.targetAlpha = clamp(this.targetAlpha + 0.05 * (Math.random() < 0.5 ? -1 : 1), MIN_ALPHA, MAX_ALPHA);
    } else {
      this.targetAlpha -= 0.05;
    }

    this.steps++;
  }
}

// Brightness is how much white a wisp adds at its centre before the glow falloff in CaveRenderer.
export function createWellFairyLight(x: number, y: number) {
  return new Wisp(x, y, { alpha: .2, maxSteps: 100, rises: true, radius: 20, brightness: 51 });
}

export function createBurstFairyLight(x: number, y: number, velocity: Point) {
  return new Wisp(x, y, { alpha: .5, maxSteps: 12, rises: false, radius: 24, brightness: 76.5, velocity });
}
