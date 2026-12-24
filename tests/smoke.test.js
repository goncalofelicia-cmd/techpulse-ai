// @ts-check
// Primeiro teste: só confirma que o sistema de testes está a funcionar.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('o sistema de testes funciona', () => {
  assert.equal(1 + 1, 2);
});
