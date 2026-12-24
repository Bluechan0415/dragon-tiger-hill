/** A keyboard key, for people who have one. */
export function Key({ children }: { readonly children: string }) {
  return (
    <kbd className="min-w-7 rounded-[2px] border border-enamel bg-soot px-2 text-center font-sans font-bold text-enamel pointer-coarse:hidden">
      {children}
    </kbd>
  );
}
