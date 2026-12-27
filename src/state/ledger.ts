/** Listens to the game and keeps the player's records in the save. */
import { tally } from '../logic/records';
import { listen } from './events';
import { flow } from './flow-machine';
import { useStore } from './settings';

/** Goes on from the records in the save. Called once, when play begins. */
export function keepRecords() {
  let { records } = useStore.getState().save;
  const store = () => {
    const { save, record } = useStore.getState();
    if (save.records !== records) record({ records });
  };
  listen((e) => {
    records = tally(records, e);
    // these come every few seconds, and a shot or a kill does not have to wait for the disk
    if (e.type === 'travelled') store();
  });
  // the page is paused when it is hidden or closed, so this is also the last chance to save
  flow.subscribe(({ value }) => {
    if (value !== 'playing') store();
  });
}
