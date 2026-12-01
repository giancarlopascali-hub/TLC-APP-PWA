import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bindBoundedNumberInput } from '../../frontend/modules/ui.js';

function numericField(min, max, initial) {
  const listeners = new Map();
  return {
    min: String(min), max: String(max), value: String(initial),
    addEventListener(type, callback) { listeners.set(type, callback); },
    dispatch(type) { listeners.get(type)?.(); },
  };
}

test('a mobile numeric field stays empty while replacing its value and clamps only on blur', () => {
  const field = numericField(1, 80, 40);
  const committed = [];
  bindBoundedNumberInput(field, value => committed.push(value));

  field.value = '';
  field.dispatch('input');
  assert.equal(field.value, '');
  assert.deepEqual(committed, []);

  field.value = '7';
  field.dispatch('input');
  assert.equal(field.value, '7');
  assert.deepEqual(committed, [7]);

  field.value = '';
  field.dispatch('input');
  assert.equal(field.value, '');
  field.dispatch('blur');
  assert.equal(field.value, '1');
  assert.deepEqual(committed, [7, 1]);
});

test('out-of-range drafts remain editable until blur, then use declared bounds', () => {
  const field = numericField(1, 50, 8);
  const committed = [];
  bindBoundedNumberInput(field, value => committed.push(value));

  field.value = '100';
  field.dispatch('input');
  assert.equal(field.value, '100');
  assert.deepEqual(committed, []);
  field.dispatch('blur');
  assert.equal(field.value, '50');
  assert.deepEqual(committed, [50]);
});
