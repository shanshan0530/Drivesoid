// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { configFromEnv, ensureBootstrapConfig } = require('../src/bootstrap');

test('environment bootstrap builds a production config without storing the API key', () => {
  const config = configFromEnv({
    DRIVESOID_PERSONA_NAME: '景行',
    DRIVESOID_USER_NAME: '珊珊',
    DRIVESOID_RELATION: 'romantic',
    DRIVESOID_TIMEZONE_OFFSET_HOURS: '8',
    DRIVESOID_CLASSIFIER_ENDPOINT: 'https://api.deepseek.com/',
    DRIVESOID_CLASSIFIER_MODEL: 'deepseek-v4-flash',
  });

  assert.equal(config.persona.name, '景行');
  assert.equal(config.user.name, '珊珊');
  assert.equal(config.classifier.endpoint, 'https://api.deepseek.com');
  assert.equal(config.classifier.api_key_env, 'DRIVES_API_KEY');
  assert.equal(JSON.stringify(config).includes('sk-'), false);
});

test('bootstrap writes once and preserves an existing tuned config', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'drivesoid-bootstrap-'));
  const configPath = path.join(directory, 'drives.config.json');
  const env = {
    DRIVESOID_PERSONA_NAME: '景行',
    DRIVESOID_USER_NAME: '珊珊',
  };

  assert.equal(ensureBootstrapConfig(configPath, env), true);
  const first = fs.readFileSync(configPath, 'utf8');
  assert.equal(ensureBootstrapConfig(configPath, {
    ...env,
    DRIVESOID_PERSONA_NAME: 'changed',
  }), false);
  assert.equal(fs.readFileSync(configPath, 'utf8'), first);
});

test('partial bootstrap identity is rejected instead of entering unsafe setup', () => {
  assert.throws(
    () => configFromEnv({ DRIVESOID_PERSONA_NAME: '景行' }),
    /must be set together/,
  );
});
