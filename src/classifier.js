// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
'use strict';
const config = require('./config').load();

const API_URL            = new URL(config.classifier.endpoint.replace(/\/$/, '') + '/chat/completions');
const API_KEY_ENV        = config.classifier.api_key_env;
const MODEL              = config.classifier.model;
const REQUEST_TIMEOUT_MS = 15000;
const httpModule         = API_URL.protocol === 'https:' ? require('https') : require('http');

if (!MODEL) throw new Error('[drives] classifier.model must be set in drives.config.json');
if (API_URL.protocol !== 'https:' && API_URL.hostname !== '127.0.0.1' && API_URL.hostname !== 'localhost') {
  throw new Error('[drives] classifier.endpoint must use HTTPS (localhost HTTP is allowed for development)');
}

const VALID_LABELS = new Set([
  'affectionate',
  'playful',
  'vulnerable',
  'reassuring',
  'cold',
  'conflict',
  'distant',
  'struggling',
  'intimate_reference',
  'intimate_event',
  'neutral',
  'hostile',
  'fear_separation',
  'fear_death',
  'fear_concern',
  'fear_general',
]);

const SYSTEM_PROMPT = `You are an emotion classifier. Analyze the conversation context and choose the single best label for the [CLASSIFY] message. Output JSON: {"label":"<label>","confidence":<0 to 1>}

Labels:
- affectionate: warm, loving, expressing care or affection
- playful: teasing, joking, playful banter (including mock threats)
- vulnerable: expressing vulnerability, insecurity, or emotional fragility
- reassuring: comforting, affirming, offering support
- cold: emotionally withdrawn, detached, terse without warmth (distinct from neutral's lack of tone)
- conflict: genuine mutual argument, emotional escalation, hurtful words exchanged both ways
- distant: distracted, disengaged, doesn't want to talk
- struggling: expressing stress, exhaustion, feeling unable to cope
- intimate_reference: referencing physical intimacy or the body
- intimate_event: actively engaged in an intimate interaction right now
- neutral: ordinary everyday response, no notable emotional tone, normal online presence ("ok", "sure", "got it")
- hostile: one-sided attack, mockery, or harsh words directed at the other person (distinct from conflict's mutual nature)
- fear_separation: expressing fear of separation, fear of the other person leaving or being absent
- fear_death: referencing fear of death — one's own, another's, suicide, serious accident, or life-threatening situations
- fear_concern: worrying about something bad happening to the other person, wanting to protect them from danger or hardship
- fear_general: other fears or fright that don't fit the above categories

Rules:
- Output JSON only, no other content
- Classify only the [CLASSIFY] message; context is for reference only
- confidence reflects certainty; can be as low as 0.4 when unsure
- When the message is plain and unremarkable, use neutral
- fear_* labels take priority over struggling when the core emotion is fear rather than stress
- Mentions of death, suicide, major accidents, or life threats prefer fear_death, even when vulnerability or stress is also expressed
- vulnerable is for fragility, hurt, or insecurity; when the core meaning is death, danger, or fear, choose the matching fear_* label`;

function createError(message, transient, code, details = {}) {
  const error     = new Error(message);
  error.transient = transient;
  error.code      = code;
  Object.assign(error, details);
  return error;
}

function parseResponseBody(body) {
  let response;
  try {
    response = JSON.parse(body);
  } catch {
    throw createError(
      'Classifier API response was not valid JSON',
      false,
      'response_json_invalid',
    );
  }

  const choice = response?.choices?.[0];
  if (choice?.finish_reason === 'length') {
    throw createError(
      'Classifier output was truncated',
      false,
      'output_truncated',
      { finish_reason: 'length' },
    );
  }

  const content = choice?.message?.content;
  if (typeof content !== 'string') {
    throw createError(
      'Classifier response did not include message content',
      false,
      'content_missing',
    );
  }

  const cleaned = content
    .replace(/^```(?:json)?\s*\n?/, '')
    .replace(/\n?```\s*$/, '')
    .trim();
  if (!cleaned) {
    throw createError('Classifier output was empty', false, 'output_empty');
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    throw createError(
      'Classifier output was not valid JSON',
      false,
      'output_json_invalid',
    );
  }
}

function validateClassification(result) {
  const { label, confidence } = result || {};

  if (!VALID_LABELS.has(label)) {
    throw createError(
      `Classifier returned invalid label: ${label}`,
      false,
      'invalid_label',
    );
  }

  if (typeof confidence !== 'number' || Number.isNaN(confidence) || confidence < 0 || confidence > 1) {
    throw createError(
      `Classifier returned invalid confidence: ${confidence}`,
      false,
      'invalid_confidence',
    );
  }

  return { label, confidence };
}

function buildUserMessage(text, context) {
  const personaName = config.persona.name;
  const userName    = config.user.name;
  const roleMap     = { user: userName, assistant: personaName };

  if (!context || context.length === 0) return `[CLASSIFY]\n${userName}: ${text}`;

  const lines = ['[CONTEXT]'];
  for (const m of context) {
    lines.push(`${roleMap[m.role] || m.role}: ${String(m.content)}`);
  }
  lines.push('[CLASSIFY]');
  lines.push(`${userName}: ${text}`);
  return lines.join('\n');
}

async function classifyMessage(text, context = []) {
  const apiKey = process.env[API_KEY_ENV];
  if (!apiKey) {
    throw createError(`${API_KEY_ENV} is not set`, false, 'api_key_missing');
  }

  const body = JSON.stringify({
    model:           MODEL,
    temperature:     0,
    max_tokens:      500,
    thinking:        { type: 'disabled' },
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user',   content: buildUserMessage(text, context) },
    ],
  });

  return new Promise((resolve, reject) => {
    const req = httpModule.request(
      API_URL,
      {
        method:  'POST',
        headers: {
          Authorization:    `Bearer ${apiKey}`,
          'Content-Type':   'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let responseBody = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { responseBody += chunk; });
        res.on('end', () => {
          const statusCode = res.statusCode || 0;
          if (statusCode !== 200) {
            reject(createError(
              `Classifier API returned HTTP ${statusCode}`,
              statusCode >= 500,
              `http_${statusCode || 'unknown'}`,
              { status_code: statusCode },
            ));
            return;
          }
          try {
            resolve(validateClassification(parseResponseBody(responseBody)));
          } catch (e) {
            reject(e);
          }
        });
      }
    );

    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy(createError(
        'Classifier API request timed out',
        true,
        'request_timeout',
      ));
    });

    req.on('error', (e) => {
      if (typeof e.transient !== 'boolean') e.transient = true;
      if (!e.code || String(e.code).startsWith('E')) e.code = 'network_error';
      reject(e);
    });

    req.write(body);
    req.end();
  });
}

module.exports = {
  classifyMessage,
  _test: { parseResponseBody, validateClassification },
};
