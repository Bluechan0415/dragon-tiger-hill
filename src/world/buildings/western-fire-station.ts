/** 12 Belcher’s Street. The Antiquities Advisory Board's appraisal (561)
 * records six engine openings, four oculi, shuttered upper floors and a
 * broad parapet cornice. Now Po Leung Kuk Chan Au Big Yan Home for the Elderly. */
import { CircleGeometry, Matrix4, RingGeometry } from 'three/webgpu';

import { type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { paint } from './arch';
import type { Footprint } from './city';
import { metal } from './facade';
import { nameBoard } from './name-board';

const red = paint('#a34a3e');
const ashlar = paint('#d6bd9d');
const sill = paint('#f1dfb9');
const recess = paint('#462e26');
const wood = paint('#624437');
const louvre = paint('#88634d');
const sash = metal('#e0d5bc');
const glass = paint('#30424a', 0.32, 0.12);
const lit = paint('#f6ddaa', 0.52, 0, 0.66);
const steel = metal('#65736d');

function windowBay(k: GeometryBuilder, x: number, y: number, light: boolean) {
  k.box(recess, x, y, 0.052, 1.36, 2.34, 0.15);
  k.box(light ? lit : glass, x, y + 0.14, 0.142, 1.13, 2.06, 0.06);
  k.box(sash, x, y + 0.13, 0.19, 0.05, 2.06, 0.04);
  for (const j of [0.75, 1.46]) k.box(sash, x, y + j, 0.19, 1.14, 0.046, 0.045);
  for (const side of [-1, 1]) {
    const u = x + side * 0.89;
    k.box(wood, u, y + 0.03, 0.11, 0.52, 2.29, 0.14, 'n');
    for (let j = 0; j < 12; j++) k.box(louvre, u, y + 0.14 + j * 0.174, 0.191, 0.42, 0.102, 0.057, 'nbew');
  }
  k.box(sill, x, y - 0.105, 0.14, 1.58, 0.14, 0.41);
  k.box(ashlar, x, y + 2.31, 0.09, 1.54, 0.14, 0.26);
}

function roundWindows(k: GeometryBuilder) {
  const pane = new CircleGeometry(0.51, 28);
  const surround = new RingGeometry(0.51, 0.72, 28);
  const wedge = new RingGeometry(0.515, 0.715, 3, 1, 0.025, Math.PI / 6 - 0.05);
  for (const side of [-1, 1])
    for (const dx of [-0.86, 0.86]) {
      const x = side * 10.94 + dx;
      k.add(glass, pane, new Matrix4().makeTranslation(x, 2.44, 0.19));
      k.add(wood, surround, new Matrix4().makeTranslation(x, 2.44, 0.2));
      for (let j = 0; j < 12; j++)
        k.add(sill, wedge, new Matrix4().makeRotationZ((j * Math.PI) / 6).setPosition(x, 2.44, 0.22));
      k.box(sash, x, 1.94, 0.23, 0.045, 1, 0.047);
      k.box(sash, x, 2.42, 0.23, 1, 0.045, 0.047);
    }
}

function engineDoors(k: GeometryBuilder) {
  for (let row = 0; row < 11; row++) k.box(ashlar, 0, row * 0.42, 0.04, 25.8, 0.387, 0.15);
  roundWindows(k);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 3;
    k.box(sill, x, -0.3, 0.14, 2.85, 3.94, 0.2);
    k.box(recess, x, -0.22, 0.27, 2.56, 3.68, 0.11);
    solid(k, x, -0.22, 0.13, 2.8, 3.84, 0.39);
    if (i === 2 || i === 3) {
      k.box(glass, x, 0, 0.33, 2.36, 3.13, 0.08);
      for (const j of [-1, 0, 1]) k.box(sash, x + j * 1.12, 0, 0.39, 0.073, 3.1, 0.092);
      for (const j of [0.21, 0.92, 2.37]) k.box(sash, x, j, 0.4, 2.37, 0.073, 0.09);
      for (const side of [-1, 1]) k.box(sash, x + side * 0.15, 0.85, 0.5, 0.047, 0.69, 0.045);
    } else {
      k.box(steel, x, -0.19, 0.33, 2.38, 3.45, 0.12);
      for (let j = 0; j < 19; j++) k.box(sash, x, j * 0.169, 0.405, 2.38, 0.049, 0.041, 'n');
    }
  }
  k.box(wood, 0, 3.41, 0.46, 6.8, 0.18, 1.09);
  solid(k, 0, 3.41, 0.46, 6.8, 0.18, 1.09);
  k.box(lit, 0, 3.36, 0.76, 5.84, 0.06, 0.15);
  nameBoard(k, '保良局陳區碧茵頤養院', 0, 3.63, 0.19, 7.86, 0.94);
}

export function westernFireStation(k: GeometryBuilder, plots: Footprint[]) {
  const ry = -1.91;
  k.at(-324.92, 4.85, -114.56, ry, () => {
    const [x, , z] = k.world(0, 0, -4.3);
    plots.push({ surveyId: '3168716266T20050430', x, z, ry, w: 25.8, d: 8.6, h: 16.2 });
    const course = (st: Style, y: number, h: number, lip: number) => {
      k.box(st, 0, y, -4.3, 25.8 + lip * 2, h, 8.6 + lip * 2);
      solid(k, 0, y, -4.3, 25.8 + lip * 2, h, 8.6 + lip * 2);
    };
    course(wood, -1.7, 6.37, 0);
    course(red, 4.67, 11.53, 0);
    engineDoors(k);
    for (let floor = 0; floor < 3; floor++) {
      const y = 4.66 + floor * 3.62;
      course(ashlar, y, 0.19, 0.24);
      for (let col = 0; col < 10; col++) windowBay(k, (col - 4.5) * 2.51, y + 0.68, (col + floor * 2) % 5 === 1);
      for (const side of [-1, 1])
        k.at(side * 12.9, 0, -4.3, (side * Math.PI) / 2, () => {
          for (const col of [-1, 0, 1]) windowBay(k, col * 2.58, y + 0.68, false);
        });
    }
    course(ashlar, 15.36, 0.23, 0.33);
    course(sill, 15.59, 0.25, 0.54);
    course(ashlar, 16.04, 0.16, 0.21);
    for (const side of [-1, 1]) {
      k.box(steel, side * 12.36, 0.12, 0.33, 0.12, 15.24, 0.14);
      k.box(red, side * 10.63, 16.2, -5.86, 3.32, 1.62, 3.7);
      solid(k, side * 10.63, 16.2, -5.86, 3.32, 1.62, 3.7);
    }
  });
}
