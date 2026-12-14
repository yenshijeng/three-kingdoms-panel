/* Node 測試：node js/engine.test.js */
const assert = require('assert');
const E = require('./engine.js');

// skillCheck：技能碾壓難度時成功率夾在 95%，且種子可重現
let r = E.skillCheck(100, 0, E.mulberry32(1));
assert.strictEqual(r.chance, 95);
r = E.skillCheck(0, 100, E.mulberry32(1));
assert.strictEqual(r.chance, 5);
assert.strictEqual(E.skillCheck(50, 50, E.mulberry32(42)).roll,
                   E.skillCheck(50, 50, E.mulberry32(42)).roll);

// contest：強者多半勝，回合數不超過 3
let c = E.contest(90, 20, [0.12, 0.12, 0.12], E.mulberry32(7));
assert.ok(c.rounds.length <= 3 && c.wins + c.losses === c.rounds.length);

// train：不超過 100，拜師比自修平均成長高
let sumSelf = 0, sumMaster = 0;
for (let i = 0; i < 200; i++) {
  sumSelf += E.train(30, '自修', E.mulberry32(i)).gain;
  sumMaster += E.train(30, '拜師', E.mulberry32(i)).gain;
  assert.ok(E.train(99, '實戰', E.mulberry32(i)).next <= 100);
}
assert.ok(sumMaster > sumSelf);

// advanceXun：跨月跨年
assert.deepStrictEqual(E.advanceXun({year:184,month:1,xun:3}).date, {year:184,month:2,xun:1});
let ny = E.advanceXun({year:184,month:12,xun:3});
assert.deepStrictEqual(ny.date, {year:185,month:1,xun:1});
assert.strictEqual(ny.newYear, true);

// settleXun：休息回血、開銷扣錢、修練有成長
const state = { player: { skills: { '武藝': 40, '商才': 30, '醫術': 30 },
  money: 120, health: 80, office: null, fame: 5, merit: 0, status: '白身' } };
let s = E.settleXun(state, [{type:'修練',skill:'武藝',method:'自修'},{type:'休息'}], E.mulberry32(3));
assert.ok(s.skillGains['武藝'] >= 0 && s.healthAfter > 80 && s.moneyAfter === 110);

// promotionCheck：條件逐項
let pc = E.promotionCheck(state, '武將');
assert.strictEqual(pc.next, '鄉勇');
assert.strictEqual(pc.ready, false);

// genQuest：參數齊全
let q = E.genQuest(state, E.mulberry32(5));
assert.ok(q.type && q.difficulty > 0 && q.rewardMoney > 0);

// validateEvents：白名單與 quote 驗證
let v = E.validateEvents([
  { type: 'bond', dir: 1, quote: '荀彧撫掌而笑' },
  { type: 'money', points: 9999, quote: '荀彧撫掌而笑' },
  { type: 'rep', points: 50, quote: '荀彧撫掌而笑' },
  { type: 'note', text: '情報', quote: '原文沒有這句' }
], '席間荀彧撫掌而笑，舉杯相敬。');
assert.strictEqual(v.accepted.length, 1);
assert.strictEqual(v.rejected.length, 3);

console.log('engine tests passed');
