// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const crypto = require('crypto');

function isLoopbackAddress(address) {
  return (
    address === '127.0.0.1' ||
    address === '::1' ||
    address === '::ffff:127.0.0.1'
  );
}

function isLoopbackHost(host) {
  return host === '127.0.0.1' || host === '::1' || host === 'localhost';
}

function safeEqual(left, right) {
  const leftDigest = crypto.createHash('sha256').update(left).digest();
  const rightDigest = crypto.createHash('sha256').update(right).digest();
  return crypto.timingSafeEqual(leftDigest, rightDigest);
}

function createPrivateAccessMiddleware(token = process.env.DRIVESOID_INTERNAL_TOKEN) {
  const expected = (token || '').trim();
  return function privateAccess(req, res, next) {
    if (isLoopbackAddress(req.socket.remoteAddress)) return next();

    const authorization = req.get('authorization') || '';
    const supplied = authorization.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : '';
    if (expected && supplied && safeEqual(supplied, expected)) return next();

    res.status(403).json({ error: 'private access only' });
  };
}

module.exports = {
  createPrivateAccessMiddleware,
  isLoopbackAddress,
  isLoopbackHost,
  safeEqual,
};
