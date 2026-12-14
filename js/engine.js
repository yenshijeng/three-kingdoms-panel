/* 三國立志傳 判定引擎：純函式，可在瀏覽器與 Node 測試共用。
 * 原則：面板判定、AI 演出。所有隨機走可注入的 rng，方便測試與重現。 */
(function (root) {
  'use strict';
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* 技能判定：技能值 0-100，難度同尺度。
   * 成功率 = 50% + (技能-難度)*1.2%，夾在 5%-95%。
   * 回傳 {success, chance, roll, margin, crit}，crit 為大成功/大失敗。 */
  function skillCheck(skill, difficulty, rng, bonus) {
    rng = rng || Math.random;
    var chance = clamp(0.5 + (skill - difficulty) * 0.012 + (bonus || 0), 0.05, 0.95);
    var roll = rng();
    var success = roll < chance;
    return {
      success: success, chance: Math.round(chance * 100),
      roll: Math.round(roll * 100), margin: Math.round((chance - roll) * 100),
      crit: success ? roll < chance * 0.15 : roll > 0.97
    };
  }

  /* 三回合對抗判定（單挑／舌戰共用）：
   * choices 為玩家每回合抉擇的加權（-0.15..0.15），
   * 對手技能 oppSkill。先勝兩回合者勝；回傳逐回合明細供 AI 演出。 */
  function contest(playerSkill, oppSkill, choices, rng) {
    rng = rng || Math.random;
    var rounds = [], wins = 0, losses = 0;
    for (var i = 0; i < 3 && wins < 2 && losses < 2; i++) {
      var bonus = clamp(choices[i] || 0, -0.15, 0.15);
      var r = skillCheck(playerSkill, oppSkill, rng, bonus);
      rounds.push(r);
      if (r.success) wins++; else losses++;
    }
    return { win: wins > losses, wins: wins, losses: losses, rounds: rounds };
  }

  var DUEL_CHOICES = [
    { id: 'thrust', name: '挺槍直刺', bonus: 0.05, risk: '中' },
    { id: 'guard',  name: '守勢待變', bonus: 0.02, risk: '低' },
    { id: 'feint',  name: '詐敗誘敵', bonus: 0.12, risk: '高' }
  ];
  var DEBATE_CHOICES = [
    { id: 'cite',  name: '引經據典', bonus: 0.05, risk: '中' },
    { id: 'probe', name: '探其虛實', bonus: 0.02, risk: '低' },
    { id: 'strike',name: '直指要害', bonus: 0.12, risk: '高' }
  ];

  /* 修練成長：越接近上限越慢；拜師/書院/軍營有倍率；領悟小機率跳級附課題旗標。 */
  function train(current, method, rng) {
    rng = rng || Math.random;
    var mult = { '自修': 1, '拜師': 1.6, '書院': 1.4, '軍營': 1.4, '實戰': 1.8 }[method] || 1;
    var base = (100 - current) / 100 * 3 * mult;
    var gain = Math.max(0, Math.round(base * (0.6 + rng() * 0.8)));
    var insight = current < 90 && rng() < 0.04;
    if (insight) gain += 5;
    return { gain: gain, next: clamp(current + gain, 0, 100), insight: insight };
  }

  /* 日期推進：一旬一回合；跨年回傳 newYear 供年記與年齡結算。 */
  function advanceXun(date) {
    var d = { year: date.year, month: date.month, xun: date.xun + 1 }, newYear = false;
    if (d.xun > 3) { d.xun = 1; d.month++; }
    if (d.month > 12) { d.month = 1; d.year++; newYear = true; }
    return { date: d, newYear: newYear };
  }

  /* 本旬結算：行動清單 → 成長/收支/健康變化明細，不直接改 state。
   * actions: [{type:'修練', skill:'武藝', method:'自修'} | {type:'經商'} | {type:'休息'} | ...] */
  function settleXun(state, actions, rng) {
    rng = rng || Math.random;
    var p = state.player, out = { skillGains: {}, moneyDelta: 0, healthDelta: 0, notes: [] };
    actions.forEach(function (a) {
      if (a.type === '修練' && a.skill) {
        var cur = (p.skills[a.skill] || 0) + (out.skillGains[a.skill] || 0);
        var t = train(cur, a.method, rng);
        out.skillGains[a.skill] = (out.skillGains[a.skill] || 0) + t.gain;
        if (t.insight) out.notes.push('領悟：' + a.skill + '（附課題，待 AI 演出）');
        out.healthDelta -= 2;
      } else if (a.type === '經商') {
        var r = skillCheck(p.skills['商才'] || 0, 40, rng);
        var delta = r.success ? 30 + Math.round(r.margin) : -20;
        out.moneyDelta += delta;
        out.notes.push('經商' + (r.success ? '獲利 ' + delta : '虧損 ' + (-delta)) + ' 金');
      } else if (a.type === '行醫') {
        var h = skillCheck(p.skills['醫術'] || 0, 35, rng);
        if (h.success) { out.moneyDelta += 25; out.notes.push('行醫得酬 25 金'); }
        else out.notes.push('行醫未果');
      } else if (a.type === '休息') {
        out.healthDelta += 12;
      } else if (a.type === '從軍') {
        out.healthDelta -= 6;
        out.notes.push('從軍操練（戰功由合戰判定另計）');
      }
    });
    /* 生活開銷與俸祿：每旬基本開銷，仕官者領俸（月俸/3 粗算）。 */
    out.moneyDelta -= 10;
    if (p.office && p.salary) out.moneyDelta += Math.round(p.salary / 3);
    out.healthAfter = clamp(p.health + out.healthDelta, 0, 100);
    out.moneyAfter = p.money + out.moneyDelta;
    return out;
  }

  /* 升格條件檢查：回傳逐項 {label, ok}，UI 直接打勾顯示。 */
  var LADDERS = {
    '武將': [
      { status: '鄉勇', req: [['名聲', 20], ['武藝', 30]] },
      { status: '屯長', req: [['名聲', 40], ['統率', 30], ['功績', 30]] },
      { status: '校尉', req: [['名聲', 70], ['統率', 50], ['功績', 100]] },
      { status: '中郎將', req: [['名聲', 120], ['統率', 65], ['功績', 250]] }
    ],
    '謀士': [
      { status: '書佐', req: [['名聲', 15], ['文學', 30]] },
      { status: '縣令', req: [['名聲', 50], ['政治', 45], ['功績', 60]] },
      { status: '太守', req: [['名聲', 100], ['政治', 65], ['功績', 200]] }
    ]
  };
  function promotionCheck(state, track) {
    var ladder = LADDERS[track] || LADDERS['武將'];
    var idx = ladder.findIndex(function (s) { return s.status === state.player.status; });
    var next = ladder[idx + 1] || (idx === -1 ? ladder[0] : null);
    if (!next) return { next: null, items: [], ready: false };
    var vals = { '名聲': state.player.fame, '功績': state.player.merit };
    var items = next.req.map(function (r) {
      var cur = vals[r[0]] != null ? vals[r[0]] : (state.player.skills[r[0]] || 0);
      return { label: r[0] + ' ' + cur + '/' + r[1], ok: cur >= r[1] };
    });
    return { next: next.status, items: items, ready: items.every(function (i) { return i.ok; }) };
  }

  /* 委託生成：面板給參數，AI 接取時套故事。難度隨名聲上升。 */
  var QUEST_TYPES = ['護送', '討賊', '尋人', '送信', '醫治', '鑑寶', '議價', '打探'];
  function genQuest(state, rng) {
    rng = rng || Math.random;
    var tier = state.player.fame >= 100 ? 3 : state.player.fame >= 40 ? 2 : 1;
    var type = QUEST_TYPES[Math.floor(rng() * QUEST_TYPES.length)];
    return {
      id: 'q' + Math.floor(rng() * 1e9).toString(36),
      type: type, tier: tier, stage: 0, stages: 2 + tier,
      difficulty: 20 + tier * 15 + Math.floor(rng() * 10),
      rewardMoney: tier * 40 + Math.floor(rng() * 40),
      rewardFame: tier * 3,
      deadlineXun: 3 + Math.floor(rng() * 4)
    };
  }

  /* AI 事件白名單驗證：quote 必須是 AI 原文子字串，數值夾上限，
   * 金錢/技能/官職不在白名單，出現即整批拒收該條。 */
  var EVENT_CAPS = { note: { text: 120 }, bond: { dir: 1 }, rep: { points: 10 }, clue: {}, item: {}, npc: {} };
  /* quote 比對正規化：全半形標點與空白差異不算造假，內容造假才拒。 */
  function normQuote(t) {
    return String(t || '').replace(/[，、]/g, ',').replace(/。/g, '.')
      .replace(/！/g, '!').replace(/？/g, '?').replace(/[：]/g, ':')
      .replace(/[「『]/g, '"').replace(/[」』]/g, '"').replace(/\s+/g, '');
  }
  function validateEvents(events, aiText) {
    var normBody = normQuote(aiText);
    var accepted = [], rejected = [];
    (events || []).forEach(function (e) {
      if (!e || !(e.type in EVENT_CAPS)) { rejected.push({ e: e, why: '不在白名單' }); return; }
      if (!e.quote || normBody.indexOf(normQuote(e.quote)) === -1) { rejected.push({ e: e, why: 'quote 不在原文' }); return; }
      if (e.type === 'note' && (e.text || '').length > EVENT_CAPS.note.text) { rejected.push({ e: e, why: 'note 超長' }); return; }
      if (e.type === 'bond' && e.dir !== 1 && e.dir !== -1) { rejected.push({ e: e, why: 'bond dir 不合法' }); return; }
      if (e.type === 'rep' && Math.abs(e.points || 0) > EVENT_CAPS.rep.points) { rejected.push({ e: e, why: 'rep 超上限' }); return; }
      accepted.push(e);
    });
    return { accepted: accepted, rejected: rejected };
  }

  var api = { mulberry32: mulberry32, skillCheck: skillCheck, contest: contest,
    DUEL_CHOICES: DUEL_CHOICES, DEBATE_CHOICES: DEBATE_CHOICES,
    train: train, advanceXun: advanceXun, settleXun: settleXun,
    promotionCheck: promotionCheck, genQuest: genQuest, validateEvents: validateEvents };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SGEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
