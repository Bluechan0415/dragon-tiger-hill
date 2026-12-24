import { BoxGeometry, Group, Mesh, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';

import { Detail } from '../../src/core/rendering/detail';

describe('detail', () => {
  it('asks for new shadows once, when a shorter reach has settled and hidden something that casts one', () => {
    const [root, box] = [new Group(), new Mesh(new BoxGeometry())];
    box.castShadow = true;
    box.userData['reach'] = 100;
    root.add(box);
    const detail = new Detail();
    detail.collect(root);
    const eye = new Vector3(80, 0, 0);
    expect(detail.update(eye, 1)).toBe(false);
    expect(box.visible).toBe(true);
    const asked = Array.from({ length: 200 }, () => detail.update(eye, 0.5));
    expect(box.visible).toBe(false);
    expect(asked.filter(Boolean)).toHaveLength(1);
    // 0.5 at 0.004 a frame, so not while it is still on its way
    expect(asked.indexOf(true)).toBeGreaterThan(124);
    // walking away hides things as well, but the maps follow the player by themselves
    detail.update(new Vector3(0, 0, 0), 0.5);
    expect(box.visible).toBe(true);
    expect(detail.update(new Vector3(0, 0, 0), 0.5)).toBe(false);
  });
});
