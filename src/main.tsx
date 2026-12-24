import { WorldProvider } from 'koota/react';
import { createRoot } from 'react-dom/client';

import { boot } from './game/boot';
import { flow } from './state/flow-machine';
import { world } from './state/observable-traits';
import { App } from './ui/app';

import './ui/styles.css';

const stage = document.querySelector<HTMLElement>('#stage');
const ui = document.querySelector<HTMLElement>('#ui');
if (!stage || !ui) throw new Error('The page is missing its stage');
flow.start();
const starting = boot(stage);
createRoot(ui).render(
  <WorldProvider world={world}>
    <App starting={starting} />
  </WorldProvider>,
);
