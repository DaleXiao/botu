// test/pause-guard.test.js — service pause guard (Dale 2026-12-13): LLM generation suspended, site stays online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/generate.js';
import { runGeneration } from '../lib/jobcore.js';

const PAUSED_ENV = { SERVICE_PAUSED: 'true' };

test('POST /api/generate returns 503 service_paused when SERVICE_PAUSED=true (before validation/quota)', async () => {
  const res = await onRequestPost({
    request: new Request('https://botu.openclawd.co/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }),
    env: PAUSED_ENV,
  });
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.deepEqual(body, { error: 'service_paused', message: 'AI 功能暂停中（上游模型服务维护）' });
});

test('runGeneration never calls upstream when SERVICE_PAUSED=true', async () => {
  let called = false;
  const env = {
    SERVICE_PAUSED: 'true',
    LLM_GATEWAY_URL: 'https://gw.test',
    LLM_SERVICE_TOKEN: 't',
    __fetch: async () => { called = true; return new Response('{}'); },
  };
  const r = await runGeneration(env, { image_base64: 'aGVsbG8=', mime: 'image/png' });
  assert.equal(called, false);
  assert.deepEqual(r, { ok: false, status: 503, error: 'service_paused' });
});

test('guard inactive without SERVICE_PAUSED: validation semantics unchanged', async () => {
  const res = await onRequestPost({
    request: new Request('https://botu.openclawd.co/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }),
    env: {},
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'image_base64 is required (non-empty string)' });
});
