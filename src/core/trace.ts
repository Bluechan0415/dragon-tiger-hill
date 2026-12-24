/**
 * What happened lately, in a few lines a player can paste into a chat. Anything may call `trace`; nothing leaves the
 * device until the player copies the report (see src/game/report.ts).
 */
interface Entry {
  first: number;
  last: number;
  event: string;
  detail: string;
  times: number;
}
/** How many different things are remembered. */
const KEPT = 48;
/** How far back, in lines and in seconds, a repeat is still the same trouble going on. */
const NEAR = 6;
const SOON = 2;
const LONGEST = 220;

/** The kinds of files a fault can name. The end of any other address may be a name or a secret. */
const FILE = /\.(?:bin|css|html|js|json|mjs|mp3|svg|ts|tsx|txt|wasm|webp|woff2)\b/iu;

/** Leaves out whatever could say who or where the player is: addresses, folders and e-mail. Only the names of files stay. */
export const scrub = (text: string) =>
  text
    .replaceAll(/\bdata:[^\s)]+/giu, 'data:')
    .replaceAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu, '<mail>')
    // a path on a Windows disk, whose names may have spaces in them
    .replaceAll(/\b[a-z]:(?:[\\/]+[^\\/:*?"<>|\n]*)+/giu, (path) => {
      const last = path.split(/[\\/]/u).at(-1) ?? '';
      return FILE.test(last) ? last : '';
    })
    // a web address or a path, up to the name of the file: its query goes, its line number stays
    .replaceAll(/(?:\b[a-z][a-z-]*:\/{2,3}|(?<![\w.])\/(?=[\w.-]+\/))[^\s?#()]*(?:[?#][^\s():]*)?/giu, (path) => {
      const last =
        path
          .replace(/[?#].*$/u, '')
          .split('/')
          .at(-1) ?? '';
      return FILE.test(last) ? last : '';
    })
    // chat apps turn some characters into something else
    .replaceAll(/[^ -~]+/gu, ' ')
    .replaceAll(/\s{2,}/gu, ' ')
    .trim();

/** An error and the first places it passed through. */
export function brief(fault: unknown): string {
  if (!(fault instanceof Error)) return String(fault);
  const places = (fault.stack ?? '')
    .split('\n')
    .filter((line) => /:\d+:\d+/u.test(line))
    .slice(0, 3)
    .map((line) => line.trim().replace(/^at /u, ''));
  return [`${fault.name}: ${fault.message.slice(0, 120)}`, ...places].join(' < ');
}

/** Minutes and seconds since the page opened. */
export const stamp = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Trace {
  private readonly entries: Entry[] = [];

  add(at: number, event: string, detail = '') {
    const short = scrub(detail.slice(0, LONGEST * 4)).slice(0, LONGEST);
    const same = this.entries.findIndex(
      (e, i, { length }) =>
        e.event === event && e.detail === short && (i === length - 1 || (i >= length - NEAR && at - e.last < SOON)),
    );
    // a repeat moves to the end, so the newest is always last
    const [old] = same < 0 ? [] : this.entries.splice(same, 1);
    this.entries.push({ first: old?.first ?? at, last: at, event, detail: short, times: (old?.times ?? 0) + 1 });
    if (this.entries.length > KEPT) this.entries.shift();
  }
  lines(): string[] {
    return this.entries.map(({ first, last, event, detail, times }) =>
      [stamp(first), event, detail, times > 1 && `x${times} until ${stamp(last)}`].filter(Boolean).join(' '),
    );
  }
}
const session = new Trace();
/** Notes that something happened. Call it for changes and faults, not on every frame. */
export const trace = (event: string, detail?: string) => {
  session.add(performance.now() / 1000, event, detail);
};
export const traced = () => session.lines();

/** Puts facts and events together and drops the oldest events until the whole fits. */
export function fit(facts: readonly string[], events: readonly string[], limit: number): string {
  const head = facts.join('\n').slice(0, limit);
  let room = limit - head.length;
  const kept: string[] = [];
  for (const line of events.toReversed()) {
    room -= line.length + 1;
    if (room < 0) break;
    kept.unshift(line);
  }
  return [head, ...kept].join('\n');
}
