/** The horn gets people and computer-driven cars out of the way, and sees off whoever fakes being run over. */
import { road, roadsNear, STEP } from '../../src/world/layout';
import { JUNCTIONS } from '../../src/world/streets/junctions';
import { expect, type Play, test } from './play';

const PFL = road('PFL');
const AT = PFL.x.findIndex((x) => x < -90);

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

/** Drives a car over a junction with somebody waiting to be hit, and pulls up where they go down. */
const stagedAccident = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const link = JUNCTIONS.flatMap((j) => j.links).find((l) => l.road.id === 'PFL' && l.i > 20 && l.i < l.road.n - 20);
  if (!link) throw new Error('No junction on Pok Fu Lam Road');
  const i = link.i - Math.round(12 / STEP);
  const lane = -PFL.hw * 0.48;
  const from = [
    PFL.x[i] - PFL.tz[i] * lane,
    PFL.y[i] + 0.3,
    PFL.z[i] + PFL.tx[i] * lane,
    Math.atan2(PFL.tx[i], PFL.tz[i]),
  ];
  const down = await play.page.evaluate(
    ([[x, y, z, h]]) => {
      const { game } = window;
      game.player.teleport(x, y, z, h);
      const car = game.vehicleRegistry.spawn('sedan', x, y, z, h, true);
      game.board(car);
      for (let n = 0; n < 30; n++) game.tick(1 / 30);
      const w = game.crowd.walks.find((o) => o.dead < 0 && !o.odd);
      const at = game.navigation.stand({ x: x + Math.sin(h) * 13, y, z: z + Math.cos(h) * 13 });
      if (!w || !at) throw new Error('Nobody to do it');
      w.agent.teleport(at);
      game.accidents.stepOut(w, at.x, at.z);
      const read = game.input.read.bind(game.input);
      game.input.read = (riding) => {
        const intent = read(riding);
        const lying = game.accidents.current?.claim;
        intent.y = lying || car.speed > 5 ? 0 : -1;
        intent.held.jump = !!lying;
        return intent;
      };
      for (let n = 0; n < 150; n++) game.tick(1 / 30);
      game.input.read = read;
      return { claim: Boolean(game.accidents.current?.claim), health: w.health, heat: game.stats().heat };
    },
    [from] as const,
  );
  expect(down).toEqual({ claim: true, health: 60, heat: 0 });
};

test('a faked accident can be paid off from the driver’s seat', async ({ page, play }) => {
  await play.speak('yue-HK', 500);
  await stagedAccident(play);
  await play.press('enter');
  const got = await page.evaluate(() => ({
    over: window.game.accidents.current === null,
    cash: window.game.businesses.cash,
    riding: window.game.player.vehicle !== null,
    heat: window.game.stats().heat,
  }));
  expect(got).toEqual({ over: true, cash: 400, riding: true, heat: 0 });
});

test('hooting long enough sees them off', async ({ page, play }) => {
  await stagedAccident(play);
  await play.press('horn');
  await play.press('horn');
  await play.press('horn');
  await play.press('horn');
  expect(await page.evaluate(() => window.game.accidents.current)).toBeNull();
  expect((await play.run(0.1)).heat).toBe(0);
});

test('driving off gets you reported', async ({ page, play }) => {
  await stagedAccident(play);
  await page.evaluate(() => {
    const car = window.game.player.vehicle;
    if (!car) throw new Error('No car');
    car.place(
      car.position.x + car.forward.x * 30,
      car.position.y + 0.3,
      car.position.z + car.forward.z * 30,
      car.heading,
    );
  });
  const stats = await play.run(8);
  expect(await page.evaluate(() => window.game.accidents.current)).toBeNull();
  expect(stats.heat).toBeGreaterThan(0);
});
