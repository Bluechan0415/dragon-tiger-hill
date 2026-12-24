/** On-screen controls: a nipplejs stick under the left thumb, enamel keys under the right. */
import { useTrait } from 'koota/react';
import {
  Camera,
  Crosshair,
  CarFront,
  CircleParking,
  DoorOpen,
  Footprints,
  type LucideIcon,
  Map as MapIcon,
  Radio,
  Repeat2,
  RotateCcw,
  RotateCw,
  Umbrella,
  Volume2,
  Zap,
} from 'lucide-react';
import { create } from 'nipplejs';
import type { PointerEvent } from 'react';

import { m } from '../i18n';
import { Prompt, Ride, Weapon, world } from '../state/observable-traits';
import { type Button, touch } from '../systems/input/input-adapter';

interface KeyProps {
  readonly name: Button;
  readonly label: string;
  readonly icon: LucideIcon;
}
const press = (name: Button) => () => {
  touch.held.add(name);
  touch.tapped.add(name);
  navigator.vibrate?.(8);
};
const lift = (name: Button) => () => {
  touch.held.delete(name);
};
/** A key that disappears under a thumb never hears it lift. */
const gone = (name: Button) => () => lift(name);
const keyFace =
  'grid touch-none place-items-center rounded-full border-[3px] border-soot bg-enamel/90 text-soot select-none active:bg-sodium';

function PadKey({ name, label, icon: Icon }: KeyProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`${keyFace} size-13`}
      ref={gone(name)}
      onPointerDown={press(name)}
      onPointerUp={lift(name)}
      onPointerCancel={lift(name)}
      onPointerLeave={lift(name)}
    >
      <Icon aria-hidden="true" size={22} strokeWidth={2.25} />
    </button>
  );
}
/** The key the thumb rests on. */
function ThumbKey({ name, label, icon: Icon }: KeyProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`${keyFace} size-19`}
      ref={gone(name)}
      onPointerDown={press(name)}
      onPointerUp={lift(name)}
      onPointerCancel={lift(name)}
      onPointerLeave={lift(name)}
    >
      <Icon aria-hidden="true" size={32} strokeWidth={2.25} />
    </button>
  );
}

/** Holding this shoots; sliding the thumb while holding it turns the view. */
const slide = (e: PointerEvent<HTMLButtonElement>) => {
  touch.lookX += e.movementX * 0.0042;
  touch.lookY += e.movementY * 0.0034;
};
function Trigger() {
  return (
    <button
      type="button"
      aria-label={m.pad_fire()}
      className={`${keyFace} size-19 bg-taxi/90 text-white`}
      ref={gone('fire')}
      onPointerDown={press('fire')}
      onPointerMove={slide}
      onPointerUp={lift('fire')}
      onPointerCancel={lift('fire')}
    >
      <Crosshair aria-hidden="true" size={34} strokeWidth={2.25} />
    </button>
  );
}
/** Appears once there is a gun to use. With empty hands only the key that draws one is left. */
function GunKeys() {
  const weapon = useTrait(world, Weapon);
  const riding = useTrait(world, Ride)?.kind;
  if (!weapon?.owned) return null;
  return (
    <>
      <PadKey name="swap" label={m.pad_swap()} icon={Repeat2} />
      {riding || !weapon.gun ? <span /> : <PadKey name="radio" label={m.pad_reload()} icon={RotateCw} />}
      {weapon.gun ? <Trigger /> : <span />}
    </>
  );
}

function WalkingKeys() {
  return (
    <>
      <PadKey name="photo" label={m.pad_camera()} icon={Camera} />
      <PadKey name="kick" label={m.pad_kick()} icon={Footprints} />
      <PadKey name="map" label={m.pad_pause()} icon={MapIcon} />
      <PadKey name="sprint" label={m.pad_sprint()} icon={Zap} />
      <PadKey name="enter" label={m.pad_enter()} icon={CarFront} />
      <ThumbKey name="jump" label={m.pad_jump()} icon={Umbrella} />
    </>
  );
}
function DrivingKeys() {
  return (
    <>
      <PadKey name="radio" label={m.pad_radio()} icon={Radio} />
      <PadKey name="recover" label={m.pad_recover()} icon={RotateCcw} />
      <PadKey name="map" label={m.pad_pause()} icon={MapIcon} />
      <PadKey name="horn" label={m.pad_horn()} icon={Volume2} />
      <PadKey name="enter" label={m.pad_exit()} icon={DoorOpen} />
      <ThumbKey name="jump" label={m.pad_brake()} icon={CircleParking} />
    </>
  );
}
function ActionPlate() {
  const prompt = useTrait(world, Prompt);
  const text = prompt?.text();
  if (!text) return null;
  const button = prompt?.kick ? 'kick' : 'enter';
  return (
    <button
      type="button"
      className="arrow absolute bottom-64 short:bottom-28 left-1/2 -translate-x-1/2 text-lg"
      onPointerDown={press(button)}
      onPointerUp={lift(button)}
      onPointerCancel={lift(button)}
    >
      {text}
    </button>
  );
}

const rest = () => {
  touch.x = 0;
  touch.y = 0;
};
const stick = (zone: HTMLDivElement) => {
  const s = create({
    zone,
    mode: 'dynamic',
    color: { front: '#f3f3ee', back: '#15120f' },
    size: 124,
    restOpacity: 0.3,
  });
  s.on('move', (e) => {
    const f = Math.min(1, e.data.force);
    touch.x = e.data.vector.x * f;
    touch.y = -e.data.vector.y * f;
  });
  s.on('end', rest);
  return () => {
    s.destroy();
    rest();
  };
};

export function TouchControls() {
  const riding = useTrait(world, Ride)?.kind;
  return (
    <>
      <div ref={stick} className="pointer-events-auto absolute bottom-0 left-0 h-[52%] w-[44%] touch-none" />
      <div className="absolute right-4 bottom-6 grid grid-cols-3 items-end justify-items-center gap-2.5">
        <GunKeys />
        {riding ? <DrivingKeys /> : <WalkingKeys />}
      </div>
      <ActionPlate />
    </>
  );
}
