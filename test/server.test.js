// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(error => (error ? reject(error) : resolve(port)));
    });
  });
}

async function getJson(port, pathname) {
  return new Promise((resolve, reject) => {
    const request = http.get(
      { host: '127.0.0.1', port, path: pathname, timeout: 1000 },
      response => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', chunk => {
          body += chunk;
        });
        response.on('end', () => {
          try {
            resolve({ statusCode: response.statusCode, body: JSON.parse(body) });
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('request timed out')));
  });
}

async function waitForHealth(port) {
  let lastError;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      return await getJson(port, '/health');
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  throw lastError;
}

test('environment bootstrap starts a ready service with a safe health response', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'drivesoid-server-'));
  const port = await freePort();
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      DRIVESOID_HOST: '127.0.0.1',
      DRIVESOID_PERSONA_NAME: '景行',
      DRIVESOID_USER_NAME: '珊珊',
      DRIVESOID_CONFIG_PATH: path.join(directory, 'drives.config.json'),
      DRIVES_DATA_DIR: path.join(directory, 'data'),
      DRIVES_API_KEY: 'test-only-key',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => child.kill('SIGTERM'));

  const response = await waitForHealth(port);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    status: 'ok',
    ready: true,
    mode: 'service',
    version: '2.1.0',
  });
  const status = await getJson(port, '/api/drives/status');
  assert.equal(status.statusCode, 200);
  assert.deepEqual(status.body.classifier_quality, {
    attempts: 0,
    successes: 0,
    failures: 0,
    success_rate: null,
    errors_by_type: {},
    recent_errors: [],
    last_success_at: null,
    last_error_at: null,
    automatic_retries: 0,
  });
  assert.equal(fs.existsSync(path.join(directory, 'drives.config.json')), true);
});
