// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const fs = require('fs');
const path = require('path');

function _requiredPair(env, firstName, secondName) {
  const first = (env[firstName] || '').trim();
  const second = (env[secondName] || '').trim();
  if (!first && !second) return null;
  if (!first || !second) {
    throw new Error(`${firstName} and ${secondName} must be set together`);
  }
  return [first, second];
}

function configFromEnv(env = process.env) {
  const names = _requiredPair(
    env,
    'DRIVESOID_PERSONA_NAME',
    'DRIVESOID_USER_NAME',
  );
  if (!names) return null;

  const timezone = Number.parseInt(
    env.DRIVESOID_TIMEZONE_OFFSET_HOURS || '8',
    10,
  );
  if (!Number.isInteger(timezone) || timezone < -12 || timezone > 14) {
    throw new Error('DRIVESOID_TIMEZONE_OFFSET_HOURS must be between -12 and 14');
  }

  const endpoint = (
    env.DRIVESOID_CLASSIFIER_ENDPOINT || 'https://api.deepseek.com'
  ).replace(/\/$/, '');
  try {
    new URL(endpoint);
  } catch {
    throw new Error('DRIVESOID_CLASSIFIER_ENDPOINT must be a valid URL');
  }

  return {
    persona: { name: names[0] },
    user: { name: names[1] },
    relation: (env.DRIVESOID_RELATION || 'romantic').trim(),
    timezone_offset_hours: timezone,
    classifier: {
      endpoint,
      model: (
        env.DRIVESOID_CLASSIFIER_MODEL || 'deepseek-v4-flash'
      ).trim(),
      api_key_env: (
        env.DRIVESOID_CLASSIFIER_API_KEY_ENV || 'DRIVES_API_KEY'
      ).trim(),
    },
    server: {
      port: Number.parseInt(env.DRIVESOID_PORT || '24601', 10),
    },
  };
}

function ensureBootstrapConfig(configPath, env = process.env) {
  if (fs.existsSync(configPath)) return false;
  const config = configFromEnv(env);
  if (!config) return false;

  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, {
    mode: 0o600,
  });
  return true;
}

module.exports = { configFromEnv, ensureBootstrapConfig };
