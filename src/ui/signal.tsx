/** The Observatory's cyclone signal shapes, redrawn as the wanted meter. */
import { m } from '../i18n';
import type { Signal } from '../logic/heat';

const T = 'M8 12h32v7H27.500v20h-7V19H8z';
const SHAPES: Record<Signal, string> = {
  0: '',
  1: T,
  3: 'M8 36h32v-7H27.500V9h-7v20H8z',
  8: 'M24 7 42 39H6z',
  9: 'M7 7h34L24 24zM7 41h34L24 24z',
  10: 'M20 7h8v13h13v8H28v13h-8V28H7v-8h13z',
};
export function SignalMark({ signal, size = 44 }: { readonly signal: Signal; readonly size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role="img"
      aria-label={signal ? m.signal_n({ n: signal }) : m.signal_none()}
    >
      <path d={SHAPES[signal]} fill="currentColor" />
    </svg>
  );
}
