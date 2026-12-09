'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('../runtime.js');
const network = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'networks', 'tokoagent.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'agent-manifest.json'), 'utf8'));
let passed = 0;
function test(name, fn) { const r = fn(); if (r && r.then) return r.then(() => { passed++; console.log('ok -', name); });
  passed++; console.log('ok -', name); }

const tests = [
  ['published network validates', () => assert.deepStrictEqual(R.validateNetwork(network), [])],
  ['published manifest validates', () => assert.deepStrictEqual(R.validateManifest(manifest), [])],
  ['validator rejects duplicate agents and bad refs', () => {
    const bad = JSON.parse(JSON.stringify(network));
    bad.tools.push(bad.tools[1]);
    bad.tools[0].tools.push('ghost_agent');
    const errs = R.validateNetwork(bad);
    assert.ok(errs.some(e => e.includes('duplicate')));
    assert.ok(errs.some(e => e.includes('ghost_agent')));
  }],
  ['pricing agent computes margin price', () => {
    const out = R.LOCAL_AGENTS.pricing_agent('price: cost 8000, margin 40%');
    assert.ok(out.includes('13.500') || out.includes('13,500') || out.includes('13500'), out);
  }],
  ['pricing agent refuses margin >= 100%', () => {
    assert.ok(R.LOCAL_AGENTS.pricing_agent('cost 8000 margin 100%').includes('below 100%'));
  }],
  ['stock agent computes days left and reorder', () => {
    const out = R.LOCAL_AGENTS.stock_agent('stock 30, sells 15 per day');
    assert.ok(out.includes('2.0 days') && out.includes('Reorder now'), out);
    const ok = R.LOCAL_AGENTS.stock_agent('stock 300, sells 15 per day');
    assert.ok(ok.includes('No reorder'), ok);
  }],
  ['copy agent drafts caption with hashtag', () => {
    const out = R.LOCAL_AGENTS.copy_agent('caption: homemade sambal');
    assert.ok(out.includes('homemade sambal') && out.includes('#HomemadeSambal'), out);
  }],
  ['front agent delegates and traces', () => {
    const res = R.runLocal(network, 'stock 120, sells 15 per day');
    assert.ok(res.reply.includes('8.0 days'), res.reply);
    assert.deepStrictEqual(res.trace.map(t => t.to),
      ['shopkeeper', 'stock_agent', 'shopkeeper', 'user']);
  }],
  ['unknown intent gets guidance, not hallucination', () => {
    const res = R.runLocal(network, 'what is the weather?');
    assert.ok(res.reply.includes('three specialists'));
  }],
  ['BYOK LLM call uses visitor config only', async () => {
    let seen = null;
    const fakeFetch = (url, opts) => { seen = { url, opts };
      return Promise.resolve({ ok: true, json: () => Promise.resolve(
        { choices: [{ message: { content: 'hello from model' } }] }) }); };
    const res = await R.runWithLLM(network, 'hi',
      { baseUrl: 'https://example.test/v1/', model: 'm1', apiKey: 'test-key' }, fakeFetch);
    assert.strictEqual(res.reply, 'hello from model');
    assert.strictEqual(seen.url, 'https://example.test/v1/chat/completions');
    assert.strictEqual(seen.opts.headers.Authorization, 'Bearer test-key');
  }],
  ['peer loading validates and fails closed', async () => {
    const good = () => Promise.resolve({ ok: true, json: () => Promise.resolve(manifest) });
    const m = await R.loadPeer('https://peer.example/agent-manifest.json', good);
    assert.strictEqual(m.networks[0].name, 'tokoagent');
    await assert.rejects(() => R.loadPeer('http://peer.example/x.json', good), /https/);
    const bad = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ networks: [] }) });
    await assert.rejects(() => R.loadPeer('https://peer.example/x.json', bad), /Invalid peer/);
  }]
];

(async () => { for (const [name, fn] of tests) await test(name, fn);
  console.log(passed + ' tests passed'); })().catch(e => { console.error(e); process.exit(1); });
