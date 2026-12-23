/** Minimal DOM so browser-only loaders (FBX, GLTF, ez-tree) run under Bun. */
import { Window } from 'happy-dom';

const dom = new Window();
Object.assign(globalThis, { window: globalThis, document: dom.document, Image: dom.Image, self: globalThis });
