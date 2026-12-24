/** The pictures behind the loading screen and the title, painted by `bun run title-art`, with weather moving over them. */
import { useSelector } from '@xstate/react';

import { flow } from '../state/flow-machine';
import campus from './title/campus.webp';
import roof from './title/roof.webp';
import street from './title/street.webp';

export function Backdrop() {
  const shown = useSelector(flow, (s) => s.value === 'loading' || s.value === 'title');
  if (!shown) return null;
  return (
    <div aria-hidden="true" className="backdrop">
      {[roof, street, campus].map((src) => (
        <img key={src} src={src} alt="" />
      ))}
      <div className="backdrop-rain" />
      <div className="backdrop-flash" />
      <div className="backdrop-shade" />
    </div>
  );
}
