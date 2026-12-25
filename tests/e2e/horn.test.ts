/** The horn gets people and computer-driven cars out of the way. */
import { road, roadsNear } from '../../src/world/layout';
import { expect, type Play, test } from './play';

const PFL = road('PFL');
const AT = PFL.n >> 1;

/** Metres outside the kerb of the nearest street. */
const off = ([x, z]: number[]) => {
  const [near] = roadsNear(x, z, 16);
  return near.d - near.road.hw;
};

/** At the wheel of a car in the left lane of Pok Fu Lam Road, pointing along it. */
const atTheWheel = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const heading = Math.atan2(PFL.tx[AT], PFL.tz[AT]);
  const lane = -PFL.hw * 0.48;
  const [x, y, z] = [PFL.x[AT] - PFL.tz[AT] * lane, PFL.y[AT] + 0.3, PFL.z[AT] + PFL.tx[AT] * lane];
  await play.page.evaluate(
    ([px, py, pz, h]) => {
      const { game } = window;
      game.player.teleport(px, py, pz, h);
      game.board(game.vehicleRegistry.spawn('sedan', px, py, pz, h, true));
      game.rig.snap(game.player.position, h);
    },
    [x, y, z, heading] as const,
  );
  await play.run(2);
};

test('someone on the road ahead hurries to the pavement, and nobody calls the police', async ({ page, play }) => {
  await atTheWheel(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const car = game.player.vehicle;
    const w = game.crowd.walks.find((o) => o.dead < 0);
    if (!car || !w) throw new Error('Nobody is about');
    const at = game.navigation.stand({
      x: car.position.x + car.forward.x * 16,
      y: car.position.y,
      z: car.position.z + car.forward.z * 16,
    });
    if (!at) throw new Error('No road ahead');
    w.agent.teleport(at);
    w.still = 0;
    w.scared = 0;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const intent = read(riding);
      intent.pressed.horn = true;
      return intent;
    };
    game.tick(1 / 30);
    game.input.read = read;
    for (let i = 0; i < 105; i++) game.tick(1 / 30);
    const now = w.agent.position();
    return { put: [at.x, at.z], now: [now.x, now.z], heat: game.stats().heat };
  });
  expect(off(got.put)).toBeLessThan(0);
  expect(off(got.now)).toBeGreaterThan(0);
  expect(got.heat).toBe(0);
});

test('a car ahead gets out of the way, and hooting on and on leaves the traffic on the road', async ({
  page,
  play,
}) => {
  await atTheWheel(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const mine = game.player.vehicle;
    if (!mine) throw new Error('No car');
    for (let i = 0; i < 300 && !game.traffic.drivers.some((d) => !d.tram && d.v > 4); i++) game.tick(1 / 30);
    const d = game.traffic.drivers.find((o) => !o.tram && o.v > 4);
    if (!d) throw new Error('No traffic');
    const behind = () =>
      mine.place(d.x - Math.sin(d.heading) * 10, d.car.position.y + 0.3, d.z - Math.cos(d.heading) * 10, d.heading);
    behind();
    game.tick(1 / 30);
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const intent = read(riding);
      intent.pressed.horn = true;
      return intent;
    };
    let urged = 0;
    const strayed: [number, number][] = [];
    for (let i = 0; i < 600; i++) {
      game.tick(1 / 30);
      urged = Math.max(urged, d.urged ?? 0);
      if (i % 30 === 0) for (const o of game.traffic.drivers) if (!o.tram && !o.car.simulated) strayed.push([o.x, o.z]);
    }
    game.input.read = read;
    return { urged, strayed };
  });
  expect(got.urged).toBeGreaterThan(5);
  const astray = got.strayed.filter(([x, z]) => {
    const near = [...roadsNear(x, z, 16), ...roadsNear(x, z, 16, true)];
    return !near.some((n) => n.d < n.road.hw + 0.5);
  });
  expect(astray).toEqual([]);
});
