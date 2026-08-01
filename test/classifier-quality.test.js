// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
  classifierQualityStatus,
  recordClassifierFailure,
  recordClassifierSuccess,
} = require('../src/classifier-quality');

test('classifier quality persists success rate and typed recent errors', () => {
  const state = {};
  recordClassifierSuccess(state, '2026-08-01T01:00:00Z');
  const error = Object.assign(new Error('bad output'), {
    code: 'output_json_invalid',
    transient: false,
  });
  recordClassifierFailure(state, error, '2026-08-01T01:01:00Z');

  assert.deepEqual(classifierQualityStatus(state), {
    attempts: 2,
    successes: 1,
    failures: 1,
    success_rate: 0.5,
    errors_by_type: { output_json_invalid: 1 },
    recent_errors: [{
      type: 'output_json_invalid',
      at: '2026-08-01T01:01:00.000Z',
      transient: false,
    }],
    last_success_at: '2026-08-01T01:00:00.000Z',
    last_error_at: '2026-08-01T01:01:00.000Z',
    automatic_retries: 0,
  });
});

test('classifier quality returns a stable empty status before new samples', () => {
  assert.equal(classifierQualityStatus({}).success_rate, null);
  assert.equal(classifierQualityStatus({}).automatic_retries, 0);
});
