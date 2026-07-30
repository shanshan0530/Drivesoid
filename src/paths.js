// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = process.env.DRIVES_DATA_DIR || path.join(ROOT_DIR, 'data');
const CONFIG_PATH =
  process.env.DRIVESOID_CONFIG_PATH || path.join(ROOT_DIR, 'drives.config.json');
const ENV_PATH =
  process.env.DRIVESOID_ENV_PATH || path.join(ROOT_DIR, '.env');

module.exports = { ROOT_DIR, DATA_DIR, CONFIG_PATH, ENV_PATH };
