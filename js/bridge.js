/* AI 訊息送出與事件入帳（面板端）。
 * 送出：組標籤訊息（標籤＋演出指示＋[[SGS]]面板資料摘要[[/SGS]]），
 *       postMessage 給 loader，由 loader 填入聊天輸入框並送出。
 * 入帳：loader 掃到 AI 回覆的事件區塊（protocol: sangoku/v1）後送進面板，
 *       面板解析、白名單＋quote 驗證（engine.validateEvents），通過才入帳。 */
(function (root) {
  'use strict';
  var OPEN = '[[SGS]]', CLOSE = '[[/SGS]]';

  function buildMessage(tag, instruction, summary) {
    return '【' + tag + '】' + instruction + '\n' +
      OPEN + JSON.stringify(summary) + CLOSE + '\n' +
      '（以上是面板狀態，請照抄數字不要自行計算；演出後在文末附 sangoku/v1 事件區塊。）';
  }

  /* 從 AI 回覆文字抽事件區塊 JSON；容忍 code fence 與前後雜訊。 */
  function parseEventBlock(text) {
    if (!text) return null;
    var m = String(text).match(/\{[\s\S]*"protocol"\s*:\s*"sangoku\/v1"[\s\S]*\}/);
    if (!m) return parseYamlEvents(text);
    try {
      var j = JSON.parse(m[0]);
      return Array.isArray(j.events) ? j.events : null;
    } catch (e) { return null; }
  }

  /* YAML 容錯：AI 偶爾把事件區塊寫成 YAML（type/content/quote），
   * 寬容解析並正規化欄位（content→text），驗證規則不變。 */
  function parseYamlEvents(text) {
    var block = String(text).match(/```sgs\s*([\s\S]*?)```/);
    if (!block || block[1].indexOf('events:') === -1) return null;
    var events = [], cur = null;
    block[1].split('\n').forEach(function (line) {
      var item = line.match(/^\s*-\s*type:\s*(\S+)\s*$/);
      if (item) { cur = { type: item[1] }; events.push(cur); return; }
      var kv = line.match(/^\s+(\w+):\s*(.*?)\s*$/);
      if (cur && kv) {
        var v = kv[2].replace(/^"|"$/g, '');
        if (kv[1] === 'content') cur.text = v;
        else if (kv[1] === 'dir' || kv[1] === 'points') cur[kv[1]] = parseInt(v, 10);
        else cur[kv[1]] = v;
      }
    });
    return events.length ? events : null;
  }

  /* 入帳：只套用已驗證事件。回傳每條的結果說明供 UI 顯示。 */
  function applyEvents(state, events) {
    var log = [];
    events.forEach(function (e) {
      if (e.type === 'note') {
        state.notes = state.notes || [];
        state.notes.push({ text: e.text, date: Object.assign({}, state.date) });
        log.push('情報入帳：' + e.text);
      } else if (e.type === 'bond') {
        var r = state.relations.find(function (x) { return x.name === e.name; });
        if (!r) { r = { name: e.name, affinity: 0, tags: [], where: '', plan: '', lastMeet: '' }; state.relations.push(r); }
        r.affinity = Math.max(-5, Math.min(5, r.affinity + e.dir));
        log.push('交遊：' + e.name + ' 好感 ' + (e.dir > 0 ? '+1' : '-1') + '（現 ' + r.affinity + '）');
      } else if (e.type === 'rep') {
        state.player.fame += e.points;
        log.push('名聲 ' + (e.points >= 0 ? '+' : '') + e.points + '（現 ' + state.player.fame + '）');
      } else if (e.type === 'clue') {
        var q = state.quests.find(function (x) { return x.id === e.questId; });
        if (q) { q.stage = Math.min(q.stages, (q.stage || 0) + 1); log.push('委託進度：' + q.type + ' ' + q.stage + '/' + q.stages); }
        else log.push('委託進度略過（找不到委託）');
      } else if (e.type === 'item') {
        state.items.push(e.name);
        log.push('物品入帳：' + e.name);
      } else if (e.type === 'npc') {
        var n = state.relations.find(function (x) { return x.name === e.name; });
        if (!n) { n = { name: e.name, affinity: 0, tags: [] }; state.relations.push(n); }
        if (e.where) n.where = e.where;
        if (e.plan) n.plan = e.plan;
        if (e.desc) n.lastMeet = e.desc;
        log.push('人物動向更新：' + e.name);
      }
    });
    return log;
  }

  /* 完整入帳流程：解析 → 驗證 → 套用。aiBody 為 AI 回覆正文（quote 驗證用）。 */
  function ingest(state, eventText, aiBody, engine) {
    var events = parseEventBlock(eventText);
    if (!events) return { ok: false, log: ['事件區塊無法解析，已略過'], rejected: [] };
    var v = engine.validateEvents(events, aiBody || '');
    var log = applyEvents(state, v.accepted);
    return { ok: true, log: log, rejected: v.rejected };
  }

  var api = { OPEN: OPEN, CLOSE: CLOSE, buildMessage: buildMessage,
              parseEventBlock: parseEventBlock, applyEvents: applyEvents, ingest: ingest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SGBridge = api;
})(typeof window !== 'undefined' ? window : globalThis);
