/** What the camera shows while people talk, and where a chapter picked up from the title leaves you. */
import { expect, type Play, test } from './play';

const carryOn = async (play: Play, chapter: number) => {
  await play.speak('en-HK', 120, chapter);
  await play.open();
  await play.page.getByRole('button', { name: chapter ? 'Continue' : 'Start' }).click();
  await play.run(0.3);
};

test('the camera films whoever speaks, and stays on Kit for a phone call', async ({ page, play }) => {
  await carryOn(play, 0);
  await play.skipScenes();
  /** How far from the middle of the picture each head is, as the cosine of the angle. */
  const aim = (scene: string) =>
    page.evaluate((id) => {
      const { game, flow } = window;
      const lin = game.extras.find((e) => e.root.name === 'lin')?.root.position;
      if (!lin) throw new Error('No Lin');
      game.player.teleport(lin.x + 1.6, lin.y, lin.z + 0.4);
      flow.send({ type: 'SCENE', id, lines: 1 });
      game.tick(1 / 30);
      const view = game.camera.getWorldDirection(game.camera.position.clone());
      const at = (p: typeof lin) => {
        const head = p.clone().setY(p.y + 1.38);
        return head.sub(game.camera.position).normalize().dot(view);
      };
      const seen = { kit: at(game.player.position), lin: at(lin) };
      flow.send({ type: 'SKIP' });
      game.tick(1 / 30);
      return seen;
    }, scene);
  // Dot rings Kit while Lin stands beside him
  const call = await aim('m2d');
  expect(call.kit).toBeGreaterThan(0.999);
  expect(call.lin).toBeLessThan(0.999);
  expect((await aim('m1a')).lin, 'Lin speaks').toBeGreaterThan(0.999);
});
