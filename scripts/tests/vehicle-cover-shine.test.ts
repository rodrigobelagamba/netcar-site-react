import assert from "node:assert/strict";
import { test } from "node:test";
import { measureCoverShine } from "../../src/lib/vehicleCoverShine";

test("cover glints follow reflections despite transparent padding", () => {
  const data = new Uint8ClampedArray(100 * 100 * 4);
  for (let y = 31; y < 89; y++) {
    for (let x = 11; x < 89; x++) {
      data.set([32, 32, 32, 255], (100 * y + x) * 4);
    }
  }
  data.set([246, 246, 246, 255], (100 * 50 + 20) * 4);
  data.set([255, 255, 255, 0], (100 * 50 + 17) * 4);
  const { crop, stars } = measureCoverShine(data, 100, 100);
  assert.equal(stars.length, 4);
  assert.equal(Math.floor(100 * (crop.x + stars[0].x / 1000 * crop.width)), 20);
  assert.equal(Math.floor(100 * (crop.y + stars[0].y / 600 * crop.height)), 50);
  for (const { x, y } of stars) {
    assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 600);
  }
});

test("empty covers have no glints and unreadable covers use the standard crop", () => {
  const empty = new Uint8ClampedArray(128 * 96 * 4);
  assert.deepEqual(measureCoverShine(empty, 128, 96).stars, []);
  const fallback = measureCoverShine(null, 128, 96);
  assert.equal(fallback.stars.length, 4);
  assert.ok(fallback.crop.y > 0 && fallback.crop.y + fallback.crop.height <= 1);
});
