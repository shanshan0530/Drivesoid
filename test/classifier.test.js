// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'drivesoid-classifier-'));
const configPath = path.join(directory, 'drives.config.json');
process.env.DRIVESOID_CONFIG_PATH = configPath;
process.env.TEST_DRIVES_API_KEY = 'test-only-key';

function writeConfig(endpoint) {
  fs.writeFileSync(configPath, JSON.stringify({
    persona: { name: '景行' },
    user: { name: '珊珊' },
    classifier: {
      endpoint,
      model: 'deepseek-v4-flash',
      api_key_env: 'TEST_DRIVES_API_KEY',
    },
  }));
}

writeConfig('http://127.0.0.1:1');
const { _test } = require('../src/classifier');

function apiResponse(content, finishReason = 'stop') {
  return JSON.stringify({
    choices: [{ finish_reason: finishReason, message: { content } }],
  });
}

test('classifier parser separates empty, truncated, and invalid JSON outputs', () => {
  assert.deepEqual(
    _test.parseResponseBody(apiResponse('```json\n{"label":"neutral","confidence":0.8}\n```')),
    { label: 'neutral', confidence: 0.8 },
  );
  assert.throws(
    () => _test.parseResponseBody(apiResponse('')),
    error => error.code === 'output_empty',
  );
  assert.throws(
    () => _test.parseResponseBody(apiResponse('{', 'length')),
    error => error.code === 'output_truncated',
  );
  assert.throws(
    () => _test.parseResponseBody(apiResponse('not-json')),
    error => error.code === 'output_json_invalid',
  );
  assert.throws(
    () => _test.parseResponseBody('<html>bad gateway</html>'),
    error => error.code === 'response_json_invalid',
  );
});

test('classifier disables thinking and never retries an invalid output', async t => {
  let requests = 0;
  let requestBody;
  const server = http.createServer((request, response) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      requests += 1;
      requestBody = JSON.parse(body);
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(apiResponse('not-json'));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());

  writeConfig(`http://127.0.0.1:${server.address().port}`);
  delete require.cache[require.resolve('../src/config')];
  delete require.cache[require.resolve('../src/classifier')];
  const { classifyMessage } = require('../src/classifier');

  await assert.rejects(
    classifyMessage('测试消息'),
    error => error.code === 'output_json_invalid',
  );
  assert.equal(requests, 1);
  assert.deepEqual(requestBody.thinking, { type: 'disabled' });
  assert.deepEqual(requestBody.response_format, { type: 'json_object' });
});
