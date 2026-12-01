import assert from 'node:assert/strict';
import { test } from 'node:test';

import { layoutFor } from '../dist/investigation.js';

test('dossier layout keeps every roster size in its approved column tier', () => {
  for (let count = 0; count <= 20; count++) {
    const tier = count < 7 ? 'large' : count < 13 ? 'compact' : 'dense';
    assert.equal(layoutFor(count), tier);
  }
});
