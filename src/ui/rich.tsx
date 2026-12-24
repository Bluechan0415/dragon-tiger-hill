/** Translated text with links in it, written as `[words](https://address)` so translators can move them. */
const LINK = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/u;

export function Rich({ text }: { readonly text: string }) {
  // splitting on a pattern with two groups gives plain text, words, address, plain text and so on
  const parts = text.split(new RegExp(LINK, 'gu'));
  return parts.map((part, i) =>
    i % 3 === 0 ? (
      part
    ) : i % 3 === 1 ? (
      <a key={parts[i + 1] + part} href={parts[i + 1]} target="_blank" rel="noreferrer" className="underline">
        {part}
      </a>
    ) : null,
  );
}
