/* Node 測試：node js/bridge.test.js */
const assert = require('assert');
const B = require('./bridge.js');
const E = require('./engine.js');

const msg = B.buildMessage('拜訪', '演出拜訪荀彧的對話。', { date: { year: 184, month: 1, xun: 1 } });
assert.ok(msg.startsWith('【拜訪】'));
assert.ok(msg.includes('[[SGS]]') && msg.includes('[[/SGS]]'));

const state = { date: { year: 184, month: 1, xun: 1 },
  player: { fame: 5 }, relations: [], quests: [{ id: 'q1', type: '護送', stage: 0, stages: 3 }], items: [] };
const aiBody = '荀彧撫掌而笑，舉杯相敬。又低聲道：太平道近日在鄰縣聚眾。';
const evText = '```json\n' + JSON.stringify({ protocol: 'sangoku/v1', events: [
  { type: 'bond', name: '荀彧', dir: 1, quote: '荀彧撫掌而笑' },
  { type: 'note', text: '太平道在鄰縣聚眾', quote: '太平道近日在鄰縣聚眾' },
  { type: 'rep', points: 3, quote: '舉杯相敬' },
  { type: 'clue', questId: 'q1', quote: '舉杯相敬' },
  { type: 'money', points: 9999, quote: '舉杯相敬' }
]}) + '\n```';
const r = B.ingest(state, evText, aiBody, E);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.rejected.length, 1);
assert.strictEqual(state.relations[0].affinity, 1);
assert.strictEqual(state.player.fame, 8);
assert.strictEqual(state.notes.length, 1);
assert.strictEqual(state.quests[0].stage, 1);

assert.strictEqual(B.ingest(state, '沒有事件區塊', aiBody, E).ok, false);
console.log('bridge tests passed');
