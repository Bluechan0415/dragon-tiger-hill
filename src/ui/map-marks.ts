/**
 * Every mark on the maps, in one place: the minimap, the large map and the legend all draw from this table. Each has a
 * shape of its own as well as a colour, so that they can be told apart without seeing colour.
 */
import { m } from '../i18n';
import type { Text } from '../logic/mission-machine';

export interface Mark {
  readonly colour: string;
  /** One closed outline in a box of 24 units. */
  readonly path: string;
  /** How big it is drawn, in CSS pixels, on the minimap and on the large map. */
  readonly size: readonly [number, number];
  readonly name: Text;
  readonly hint: Text;
}

/** In the order the key lists them. */
export const KINDS = [
  'you',
  'target',
  'dealer',
  'clinic',
  'rice',
  'shop',
  'police',
  'gang',
  'tiger',
  'delivery',
  'race',
  'taxi',
] as const;
export type Kind = (typeof KINDS)[number];

export const MARKS: Record<Kind, Mark> = {
  you: {
    colour: '#ffffff',
    path: 'M12 1L21 22L12 17L3 22Z',
    size: [18, 20],
    name: m.mark_you,
    hint: m.mark_you_hint,
  },
  target: {
    colour: '#ffb454',
    path: 'M12 1L15.3 8.1L23 9L17.3 14.3L18.8 22L12 18.2L5.2 22L6.7 14.3L1 9L8.7 8.1Z',
    size: [15, 19],
    name: m.mark_target,
    hint: m.mark_target_hint,
  },
  dealer: {
    colour: '#d98cff',
    path: 'M1 5H23V12H13L11 21H3L6 12H1Z',
    size: [13, 17],
    name: m.mark_dealer,
    hint: m.mark_dealer_hint,
  },
  clinic: {
    colour: '#5fead6',
    path: 'M8 2H16V8H22V16H16V22H8V16H2V8H8Z',
    size: [12, 16],
    name: m.mark_clinic,
    hint: m.mark_clinic_hint,
  },
  rice: {
    colour: '#ff853e',
    path: 'M10 2H14V5Q20 5 21 9H23V12H21L19 19Q18 22 15 22H9Q6 22 5 19L3 12H1V9H3Q4 5 10 5Z',
    size: [14, 18],
    name: m.biz_rice,
    hint: m.mark_rice_hint,
  },
  shop: {
    colour: '#ffe066',
    path: 'M1 5H23V19H1Z',
    size: [13, 17],
    name: m.mark_shop,
    hint: m.mark_shop_hint,
  },
  police: {
    colour: '#4a86ff',
    path: 'M3 3H21V13L12 23L3 13Z',
    size: [12, 15],
    name: m.mark_police,
    hint: m.mark_police_hint,
  },
  gang: {
    colour: '#ff4a3a',
    path: 'M12 1L22 12L12 23L2 12Z',
    size: [12, 15],
    name: m.mark_gang,
    hint: m.mark_gang_hint,
  },
  tiger: {
    colour: '#3fe0a0',
    path: 'M3 2L9 6H15L21 2L22 14L16 22H8L2 14Z',
    size: [13, 17],
    name: m.mark_tiger,
    hint: m.mark_tiger_hint,
  },
  delivery: {
    colour: '#ff9ecb',
    path: 'M2 9H9V3H15V9H22V21H2Z',
    size: [13, 17],
    name: m.mark_delivery,
    hint: m.mark_delivery_hint,
  },
  race: {
    colour: '#b6ff5c',
    path: 'M4 2H7V4H21L17 9L21 14H7V22H4Z',
    size: [13, 17],
    name: m.mark_race,
    hint: m.mark_race_hint,
  },
  taxi: {
    colour: '#ff5a5a',
    path: 'M8 4H16V8H19L23 13V19H1V13L5 8H8Z',
    size: [13, 17],
    name: m.mark_taxi,
    hint: m.mark_taxi_hint,
  },
};
