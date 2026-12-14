/* 三國立志傳 載入器 v0.1
 * 由 LunaTalk 顯示規則在聊天頁載入：全屏 iframe 面板＋懸浮按鈕切換，
 * 面板 postMessage {lt:1,t:'fill'} → 填入輸入框並送出；
 * 掃描 AI 回覆的 sangoku/v1 事件區塊 → postMessage {lt:1,t:'events'} 給面板入帳。
 * 架構沿用修仙大世界載入器的做法，事件去重與回溯處理先做基本版。 */
(function () {
  if (window.SGS) return;
  var PANEL = 'https://yenshijeng.github.io/three-kingdoms-panel/';
  var SEEN = 'sgs.embed.seen.v1';
  var seen = {};
  try { JSON.parse(localStorage.getItem(SEEN) || '[]').forEach(function (k) { seen[k] = 1; }); } catch (e) {}
  function mark(k) {
    if (seen[k]) return; seen[k] = 1;
    var ks = Object.keys(seen); if (ks.length > 300) delete seen[ks[0]];
    try { localStorage.setItem(SEEN, JSON.stringify(Object.keys(seen))); } catch (e) {}
  }
  function djb(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }

  var root = document.createElement('div');
  root.id = 'sgs-root';
  root.innerHTML = '<style>' +
    '#sgs-root{position:fixed;z-index:9999;inset:0;background:#241a12}' +
    '#sgs-root.sgs-min{inset:auto;right:10px;bottom:120px;background:none}' +
    '#sgs-root iframe{display:block;width:100%;height:100%;border:0}' +
    '.sgs-fab{min-width:58px;height:58px;border-radius:29px;background:#2b2118;border:2px solid #a83226;color:#f3ead6;font-size:20px;cursor:pointer}' +
    '.sgs-fab small{display:block;font-size:10px}</style>' +
    '<iframe src="' + PANEL + '"></iframe>' +
    '<button class="sgs-fab" style="display:none">三<small>面板</small></button>';
  document.body.appendChild(root);
  var frame = root.querySelector('iframe'), fab = root.querySelector('.sgs-fab'), open = true;
  function setOpen(v) {
    open = v;
    root.className = open ? '' : 'sgs-min';
    frame.style.display = open ? 'block' : 'none';
    fab.style.display = open ? 'none' : 'block';
  }
  fab.onclick = function () { setOpen(true); };
  window.SGS = { setOpen: setOpen };

  function send(m) { try { frame.contentWindow.postMessage(Object.assign({ lt: 1 }, m), '*'); } catch (e) {} }
  function inputEl() {
    var a = [].slice.call(document.querySelectorAll('textarea.uni-textarea-textarea'));
    return a.filter(function (el) { return el.getClientRects().length > 0; })[0] || a[0] || null;
  }
  function fill(text, go, keep) {
    var ta = inputEl();
    if (!ta) {
      try { navigator.clipboard.writeText(text); } catch (e) {}
      return '找不到聊天輸入框，已複製到剪貼簿，請回聊天自行貼上';
    }
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, text);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (go) {
      setTimeout(function () {
        var b = document.querySelector('[data-lt="send"]');
        if (b) b.click();
        setTimeout(function () {
          if (ta.isConnected && ta.value === text) {
            var b2 = document.querySelector('[data-lt="send"]');
            if (b2) b2.click();
          }
        }, 1200);
      }, 150);
    }
    if (!keep) setOpen(false);
    return go ? '已送出' : '已填入輸入框';
  }

  var RX = /"protocol"\s*:\s*"sangoku\/v1"/;
  function scan() {
    var nodes = document.querySelectorAll('pre code, .sgs-ev');
    nodes.forEach(function (c) {
      if (root.contains(c)) return;
      var t = c.textContent || '';
      if (!RX.test(t)) return;
      var msg = c.closest('.message-item, [data-lt="message"]');
      var body = msg ? (msg.textContent || '').replace(t, '') : '';
      var key = djb(t) + ':' + t.length;
      if (seen[key]) return;
      mark(key);
      send({ t: 'events', id: key, text: t, body: body });
    });
  }
  setInterval(scan, 1500);

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.lt !== 1) return;
    if (d.t === 'fill') {
      var r = fill(d.text || '', !!d.send, !!d.keep);
      if (r.indexOf('已送出') < 0) send({ t: 'fillres', s: r });
    } else if (d.t === 'min') setOpen(false);
    else if (d.t === 'ready') scan();
  });
})();
