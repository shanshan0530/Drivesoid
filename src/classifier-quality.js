// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';

const RECENT_ERROR_LIMIT = 10;

function ensureQuality(state) {
  const current = state.classifier_quality;
  if (!current || typeof current !== 'object' || Array.isArray(current)) {
    state.classifier_quality = {};
  }
  const quality = state.classifier_quality;
  quality.attempts = finiteCount(quality.attempts);
  quality.successes = finiteCount(quality.successes);
  quality.failures = finiteCount(quality.failures);
  quality.errors_by_type = objectCounts(quality.errors_by_type);
  quality.recent_errors = Array.isArray(quality.recent_errors)
    ? quality.recent_errors.slice(0, RECENT_ERROR_LIMIT)
    : [];
  return quality;
}

function recordClassifierSuccess(state, at) {
  const quality = ensureQuality(state);
  quality.attempts += 1;
  quality.successes += 1;
  quality.last_success_at = timestamp(at);
}

function recordClassifierFailure(state, error, at) {
  const quality = ensureQuality(state);
  const type = safeErrorType(error?.code);
  quality.attempts += 1;
  quality.failures += 1;
  quality.errors_by_type[type] = (quality.errors_by_type[type] || 0) + 1;
  quality.last_error_at = timestamp(at);
  quality.recent_errors = [
    {
      type,
      at: quality.last_error_at,
      transient: error?.transient === true,
      ...(error?.finish_reason ? { finish_reason: String(error.finish_reason) } : {}),
      ...(Number.isInteger(error?.status_code) ? { status_code: error.status_code } : {}),
    },
    ...quality.recent_errors,
  ].slice(0, RECENT_ERROR_LIMIT);
}

function classifierQualityStatus(state) {
  const source = state?.classifier_quality;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return {
      attempts: 0,
      successes: 0,
      failures: 0,
      success_rate: null,
      errors_by_type: {},
      recent_errors: [],
      last_success_at: null,
      last_error_at: null,
      automatic_retries: 0,
    };
  }
  const attempts = finiteCount(source.attempts);
  const successes = finiteCount(source.successes);
  const failures = finiteCount(source.failures);
  return {
    attempts,
    successes,
    failures,
    success_rate: attempts > 0 ? Number((successes / attempts).toFixed(4)) : null,
    errors_by_type: objectCounts(source.errors_by_type),
    recent_errors: Array.isArray(source.recent_errors)
      ? source.recent_errors.slice(0, RECENT_ERROR_LIMIT)
      : [],
    last_success_at: source.last_success_at || null,
    last_error_at: source.last_error_at || null,
    automatic_retries: 0,
  };
}

function finiteCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function objectCounts(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, count]) => Number.isSafeInteger(count) && count >= 0)
      .map(([key, count]) => [String(key), count]),
  );
}

function safeErrorType(value) {
  const type = String(value || 'unknown_error');
  return /^[a-z0-9_]{1,64}$/.test(type) ? type : 'unknown_error';
}

function timestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString();
}

module.exports = {
  classifierQualityStatus,
  recordClassifierFailure,
  recordClassifierSuccess,
};
