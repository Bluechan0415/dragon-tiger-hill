/** The night clinic's counter is named, keyboard operable and axe-clean, including the new ecstasy pill row. */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { AxeBuilder } from '@axe-core/playwright';

import { expect, inOrder, type Play, test } from './play';

/** The same rules the accessibility suite runs over the interface. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const OUT = resolve(import.meta.dirname, '../../reports/checks/a11y-clinic');
type Scan = Awaited<ReturnType<AxeBuilder['analyze']>>;
type Violation = Scan['violations'][number];
const SERIOUS = new Set(['serious', 'critical']);

const ready = async (page: Play['page'], play: Play) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { locale: 'en-HK', tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};

const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const cash = (page: Play['page']) => page.evaluate(() => window.game.businesses.cash);

/** Axe over the whole interface, with the raw report kept as evidence. */
const scan = async (page: Play['page'], name: string) => {
  const results = await new AxeBuilder({ page }).include('#ui').withTags(TAGS).analyze();
  await mkdir(OUT, { recursive: true });
  await writeFile(resolve(OUT, `${name}.json`), JSON.stringify(results, null, 2));
  return results;
};

/** What a person reading the report needs: rule, impact, and each offending node. */
const brief = (violations: readonly Violation[]) =>
  violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => ({ target: n.target, html: n.html, failureSummary: n.failureSummary })),
  }));

test('the clinic pill row is named, priced, keyboard focusable and bought with Enter, and axe finds nothing new to fix', async ({
  page,
  play,
}) => {
  await mkdir(OUT, { recursive: true });
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');

  // 3. The counter is a named region whose heading names the business and the purse. Full health makes the patch useless.
  const counter = page.getByRole('region', { name: 'Ping On Night Clinic', exact: true });
  await expect(counter).toBeVisible();
  const heading = counter.getByRole('heading', { level: 2, name: /Ping On Night Clinic/u });
  await expect(heading).toBeVisible();
  await expect(heading).toContainText('$1,000');
  expect(await stats(page)).toMatchObject({ health: 100, high: 0 });
  expect(await cash(page)).toBe(1000);
  const patch = counter.getByRole('button', { name: /Patch me up/u });
  const pill = counter.getByRole('button', { name: /Ecstasy pill/u });
  await expect(patch).toHaveAttribute('aria-disabled', 'true');
  await expect(pill).not.toHaveAttribute('aria-disabled', 'true');
  await expect(counter.getByRole('button')).toHaveCount(3);

  // 1. The pill's accessible name carries both what it is and what it costs. (The two flex spans have no text space
  // between them in the DOM; the accessible name gets one from the layout.)
  const label = await pill.evaluate((el) => el.textContent?.replace(/\s+/gu, ' ').trim() ?? '');
  expect(label).toContain('Ecstasy pill');
  expect(label).toContain('$300');
  expect(await pill.evaluate((el) => el.tagName)).toBe('BUTTON');
  await expect(counter.getByRole('button', { name: /Ecstasy pill \$300/u })).toHaveCount(1);
  const tree = await counter.ariaSnapshot();
  await writeFile(resolve(OUT, 'counter-open.aria.yml'), tree);
  expect(tree).toMatch(/button "Ecstasy pill \$300"/u);
  expect(tree).toMatch(/button "Patch me up \$300" \[disabled\]/u);

  // 2. Baseline scan: the counter, both rows and the surrounding HUD and notice area as they are before buying.
  const before = await scan(page, 'axe-counter-open');
  await writeFile(resolve(OUT, 'summary-before.json'), JSON.stringify(brief(before.violations), null, 2));

  // 1. Tab reaches the pill through the real browser tab order; nothing is focused for it by script.
  const focused: string[] = [];
  await inOrder([0, 1, 2, 3, 4, 5, 6, 7], async () => {
    if (await pill.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
    focused.push(
      await page.evaluate(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement) || el === document.body) return '(body)';
        return (el.getAttribute('aria-label') ?? el.innerText).replace(/\s+/gu, ' ').trim();
      }),
    );
  });
  const focusedPill = await pill.evaluate((el) => el === document.activeElement);
  await writeFile(resolve(OUT, 'focus-order.json'), JSON.stringify({ tabbed: focused, focusedPill }, null, 2));
  expect(focusedPill, `tabbed through ${focused.join(' -> ')}`).toBe(true);

  // An optional extra: the keyboard focus ring is drawn by the shared :focus-visible rule.
  const ring = await pill.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      focusVisible: el.matches(':focus-visible'),
      style: s.outlineStyle,
      width: s.outlineWidth,
      color: s.outlineColor,
      offset: s.outlineOffset,
    };
  });
  expect(ring.focusVisible).toBe(true);
  expect(ring.style).toBe('solid');
  expect(parseFloat(ring.width)).toBeGreaterThanOrEqual(2);

  // 1. Arrow keys drive the game's own menu cursor, which reaches the pill without moving browser focus.
  await page.keyboard.down('ArrowDown');
  await play.run(0.2);
  await page.keyboard.up('ArrowDown');
  await play.run(0.1);
  await expect(pill).toHaveAttribute('aria-current', 'true');
  await expect(patch).not.toHaveAttribute('aria-current', 'true');
  expect(await pill.evaluate((el) => el === document.activeElement)).toBe(true);

  // 1. Enter on the focused pill is a native button press: it buys once, with no pointer involved.
  await page.keyboard.press('Enter');
  await expect.poll(() => cash(page)).toBe(700);
  expect(await stats(page)).toMatchObject({ health: 100, high: 30 });
  await expect(pill).not.toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('One pill', { exact: true })).toBeVisible();
  await expect(page.getByText('Thirty seconds of everything breathing.', { exact: true })).toBeVisible();
  await writeFile(
    resolve(OUT, 'after-buy.json'),
    JSON.stringify({ cash: await cash(page), stats: await stats(page), aria: await counter.ariaSnapshot() }, null, 2),
  );

  // 2. Scan again with the pill's notice up, and compare with the scan before buying.
  const after = await scan(page, 'axe-after-pill');
  await writeFile(resolve(OUT, 'summary-after.json'), JSON.stringify(brief(after.violations), null, 2));

  const seriousBefore = before.violations.filter((v) => SERIOUS.has(v.impact ?? ''));
  const seriousAfter = after.violations.filter((v) => SERIOUS.has(v.impact ?? ''));
  expect(brief(seriousAfter), 'no serious or critical axe violations after the pill notice').toEqual([]);
  expect(brief(seriousBefore), 'no serious or critical axe violations with the counter open').toEqual([]);

  // Clean up the menu as a visitor would: the Leave button is still there after buying.
  await counter.getByRole('button', { name: 'Leave' }).click();
  await expect(counter).toBeHidden();
});
