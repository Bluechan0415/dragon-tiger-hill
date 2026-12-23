/** Keyboard, mouse, gamepad and touch merged into one intent per frame. Devices come from ritmo and nipplejs. */
import { Gamepad, Keyboard } from '@typeonce/ritmo-browser';

const BUTTONS = ['jump', 'sprint', 'enter', 'kick', 'photo', 'horn', 'radio', 'map', 'recover'] as const;
export type Button = (typeof BUTTONS)[number];
const k = Keyboard.code;
const keys = {
  jump: [k('Space')],
  sprint: [k('ShiftLeft'), k('ShiftRight')],
  enter: [k('KeyE'), k('KeyF')],
  kick: [k('KeyQ')],
  photo: [k('KeyC')],
  horn: [k('KeyH')],
  radio: [k('KeyR')],
  map: [k('KeyM'), k('Escape')],
  recover: [k('KeyT')],
  move: Keyboard.vector({
    up: [k('KeyW'), k('ArrowUp')],
    down: [k('KeyS'), k('ArrowDown')],
    left: [k('KeyA'), k('ArrowLeft')],
    right: [k('KeyD'), k('ArrowRight')],
  }),
} as const;
const pad = {
  jump: ['south'],
  sprint: ['leftStick', 'rightBumper'],
  enter: ['north'],
  kick: ['west'],
  photo: ['leftBumper'],
  horn: ['rightStick'],
  radio: ['east'],
  map: ['start'],
  recover: ['select'],
  gas: Gamepad.analog(['rightTrigger']),
  brake: Gamepad.analog(['leftTrigger']),
  move: Gamepad.vector({ stick: 'left' }),
  look: Gamepad.vector({ stick: 'right' }),
} as const;

export interface Intent {
  x: number;
  y: number;
  lookX: number;
  lookY: number;
  gas: number;
  held: Record<Button, boolean>;
  pressed: Record<Button, boolean>;
}
/** Written by the on-screen controls. */
export const touch = { x: 0, y: 0, lookX: 0, lookY: 0, held: new Set<Button>(), tapped: new Set<Button>() };
const each = (f: (b: Button) => boolean): Record<Button, boolean> => ({
  jump: f('jump'),
  sprint: f('sprint'),
  enter: f('enter'),
  kick: f('kick'),
  photo: f('photo'),
  horn: f('horn'),
  radio: f('radio'),
  map: f('map'),
  recover: f('recover'),
});

export class Input {
  private readonly keyboard = Keyboard.actions(window, keys);
  private readonly gamepad = Gamepad.actions(window, pad);
  private mouseX = 0;
  private mouseY = 0;
  private drag: number | null = null;

  constructor(private readonly stage: HTMLElement) {
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement !== stage) this.lock();
      } else this.drag ??= e.pointerId;
    });
    window.addEventListener('pointermove', (e) => {
      const locked = document.pointerLockElement === stage;
      if (
        locked ||
        (e.pointerType === 'mouse' && e.buttons === 1 && e.target instanceof HTMLCanvasElement) ||
        e.pointerId === this.drag
      ) {
        const k2 = e.pointerType === 'mouse' ? 1 : 1.9;
        this.mouseX += e.movementX * k2;
        this.mouseY += e.movementY * k2;
      }
    });
    const lift = (e: PointerEvent) => {
      if (e.pointerId === this.drag) this.drag = null;
    };
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
  }
  private lock() {
    const wait = this.stage.requestPointerLock() as Promise<void> | undefined;
    wait?.catch(() => undefined);
  }
  release() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  read(): Intent {
    const [a, b] = [this.keyboard.snapshot(), this.gamepad.snapshot()];
    const move = [a.vectors.move, b.vectors.move, touch].reduce((m, v) =>
      Math.hypot(v.x, v.y) > Math.hypot(m.x, m.y) ? v : m,
    );
    const intent: Intent = {
      x: move.x,
      y: move.y,
      lookX: this.mouseX * 0.0024 + b.vectors.look.x * 0.045 + touch.lookX,
      lookY: this.mouseY * 0.0024 + b.vectors.look.y * 0.03 + touch.lookY,
      gas: b.analogs.gas - b.analogs.brake,
      held: each((n) => a.actions[n].held || b.actions[n].held || touch.held.has(n)),
      pressed: each((n) => a.actions[n].pressed || b.actions[n].pressed || touch.tapped.has(n)),
    };
    this.mouseX = this.mouseY = touch.lookX = touch.lookY = 0;
    touch.tapped.clear();
    return intent;
  }
}
