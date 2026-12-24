/** Guesses what a machine can draw from the name of its graphics chip. The governor corrects a wrong guess. */
export type Guess = 'low' | 'medium' | 'high';

/** Cards with their own memory. Chips that share the processor's memory start one level down, however new they are. */
const CARD =
  /\b(?:rtx|gtx|quadro|tesla)\b|\brx \d{3,4}|\bradeon (?:rx|pro|vii)\b|\barc(?:\(tm\))? [ab]\d{3}|\bapple m\d+ (?:pro|max|ultra)\b/iu;
/** Drawing on the processor, because there is no working graphics driver. */
const NONE = /swiftshader|llvmpipe|softpipe|basic render/iu;

export function guessTier(chip: string, cores: number, touch: boolean): Guess {
  if (NONE.test(chip)) return 'low';
  if (touch) return cores >= 6 ? 'medium' : 'low';
  if (CARD.test(chip)) return 'high';
  return cores >= 4 ? 'medium' : 'low';
}
