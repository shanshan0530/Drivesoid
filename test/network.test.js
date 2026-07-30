// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
  createPrivateAccessMiddleware,
  isLoopbackAddress,
  isLoopbackHost,
} = require('../src/network');

function invoke({ address, authorization, token = 'shared-secret' }) {
  let nextCalled = false;
  let statusCode = 200;
  let body = null;
  const middleware = createPrivateAccessMiddleware(token);
  middleware(
    {
      socket: { remoteAddress: address },
      get(name) {
        return name.toLowerCase() === 'authorization' ? authorization : '';
      },
    },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(value) {
        body = value;
      },
    },
    () => {
      nextCalled = true;
    },
  );
  return { nextCalled, statusCode, body };
}

test('loopback callers remain compatible without a token', () => {
  assert.equal(invoke({ address: '127.0.0.1' }).nextCalled, true);
  assert.equal(invoke({ address: '::1' }).nextCalled, true);
  assert.equal(isLoopbackAddress('10.0.0.4'), false);
});

test('remote callers require the exact bearer token', () => {
  assert.equal(invoke({ address: '10.0.0.4' }).statusCode, 403);
  assert.equal(
    invoke({ address: '10.0.0.4', authorization: 'Bearer wrong' }).statusCode,
    403,
  );
  assert.equal(
    invoke({
      address: '10.0.0.4',
      authorization: 'Bearer shared-secret',
    }).nextCalled,
    true,
  );
});

test('missing server token never opens remote access', () => {
  const result = invoke({
    address: '10.0.0.4',
    authorization: 'Bearer anything',
    token: '',
  });
  assert.equal(result.statusCode, 403);
  assert.deepEqual(result.body, { error: 'private access only' });
});

test('only explicit loopback hosts may expose interactive setup', () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('0.0.0.0'), false);
});
