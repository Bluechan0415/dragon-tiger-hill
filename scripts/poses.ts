/**
 * Photographs the player in every animation that matters, holding every gun, on one contact sheet.
 *
 *   bun run poses
 */
import { openGame, SPOTS } from './lib/game';
import { contactSheet } from './lib/sheet';

const POSES = [
  { clip: 'idle', seconds: 1, gun: 'pistol' },
  { clip: 'idle', seconds: 1, gun: 'smg' },
  { clip: 'idle', seconds: 1, gun: 'shotgun' },
  { clip: 'idle', seconds: 1, gun: 'rifle' },
  { clip: 'left', seconds: 0.4, gun: 'smg' },
  { clip: 'back', seconds: 0.4, gun: 'rifle' },
  { clip: 'crouch', seconds: 1, gun: 'pistol' },
  { clip: 'fallA', seconds: 4.4, gun: null },
  { clip: 'fallB', seconds: 2, gun: null },
  { clip: 'rise', seconds: 0.8, gun: null },
  { clip: 'kick', seconds: 0.5, gun: null },
  { clip: 'hang', seconds: 1, gun: null },
] as const;
const game = await openGame({ size: '480x360' });
await game.stand(SPOTS['campus'], 720);
const shots = await Array.fromAsync(POSES, async (pose) => {
  await game.page.evaluate(({ clip, seconds, gun }) => {
    const { game: g } = window;
    const { person } = g.player;
    person.hold(gun ? (g.combat.shape(gun) ?? null) : null, g.world.mats['body']);
    person.play(clip, 1, 0);
    person.aim = gun ? 1 : 0;
    for (let t = 0; t < seconds; t += 1 / 60) person.update(1 / 60);
    person.root.updateMatrixWorld(true);
    const { x, y, z } = person.root.position;
    const turn = person.root.rotation.y + 1.2;
    g.camera.position.set(x + Math.sin(turn) * 2.7, y + 1.6, z + Math.cos(turn) * 2.7);
    g.camera.lookAt(x, y + 0.9, z);
    g.camera.updateMatrixWorld();
  }, pose);
  return { image: await game.picture(), caption: `${pose.clip} ${pose.gun ?? ''}` };
});
await contactSheet('reports/poses.jpg', shots, [480, 360], 4);
await game.close();
