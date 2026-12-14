/* 存檔層：沿用修仙大世界（xiuxian-panel）的方式。
 * 本機 IndexedDB（lt-store/kv），鍵名前綴 sangoku:；
 * 失敗退回 localStorage，再不行用記憶體快取保住當頁。
 * 存檔碼 SZ1.：JSON → UTF-8 → deflate-raw → base64。
 * 雲端存檔走共用模組 LTCloud（另行接入，見 README）。 */
window.SGStore = (function () {
  var DB = 'lt-store', OS = 'kv', GAME = 'sangoku', dbp = null, mem = {};
  function k(key) { return GAME + ':' + key; }
  function openDb() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no idb'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(OS); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(OS, mode), req = fn(tx.objectStore(OS));
        req.onsuccess = function () { res(req.result); };
        req.onerror = function () { rej(req.error); };
      });
    });
  }
  function lsGet(key) { try { var t = localStorage.getItem(k(key)); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function lsSet(key, v) { try { localStorage.setItem(k(key), JSON.stringify(v)); } catch (e) {} }
  function get(key) {
    if (key in mem) return Promise.resolve(mem[key]);
    return idb('readonly', function (os) { return os.get(k(key)); })
      .then(function (v) { return v != null ? v : lsGet(key); })
      .catch(function () { return lsGet(key); });
  }
  function set(key, v) {
    mem[key] = v;
    return idb('readwrite', function (os) { return os.put(v, k(key)); })
      .then(function () { return true; })
      .catch(function () { lsSet(key, v); return false; });
  }
  function del(key) {
    delete mem[key];
    return idb('readwrite', function (os) { return os.delete(k(key)); })
      .then(function () { return true; })
      .catch(function () { try { localStorage.removeItem(k(key)); } catch (e) {} return false; });
  }
  /* 列出以 prefix 開頭的鍵（不含遊戲前綴），三處合併，找回舊角色用。 */
  function keys(prefix) {
    var out = {};
    Object.keys(mem).forEach(function (x) { if (x.indexOf(prefix) === 0) out[x] = 1; });
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var lk = localStorage.key(i);
        if (lk && lk.indexOf(k(prefix)) === 0) out[lk.slice(GAME.length + 1)] = 1;
      }
    } catch (e) {}
    return idb('readonly', function (os) { return os.getAllKeys(); })
      .then(function (all) {
        (all || []).forEach(function (x) {
          x = String(x);
          if (x.indexOf(k(prefix)) === 0) out[x.slice(GAME.length + 1)] = 1;
        });
        return Object.keys(out);
      })
      .catch(function () { return Object.keys(out); });
  }
  /* 儲存可用性探測：IndexedDB 或 localStorage 任一可寫入讀回即可。 */
  function probe() {
    var t = String(Date.now());
    return set('_probe', t).then(function () { return get('_probe'); })
      .then(function (v) { return v === t; })
      .catch(function () { return false; });
  }
  function b64(bytes) {
    var s = '';
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s);
  }
  function unb64(str) {
    var s = atob(str), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function exportCodeZ(state) {
    if (typeof CompressionStream === 'undefined') return Promise.reject(new Error('這個瀏覽器不能產生壓縮存檔碼'));
    var clean = JSON.parse(JSON.stringify(state));
    delete clean.images; /* 匯出剝除圖片資料，存檔碼才不會太長 */
    var raw = new TextEncoder().encode(JSON.stringify(clean));
    var cs = new CompressionStream('deflate-raw');
    return new Response(new Blob([raw]).stream().pipeThrough(cs)).arrayBuffer()
      .then(function (buf) { return 'SZ1.' + b64(new Uint8Array(buf)); });
  }
  function importCodeZ(code) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('這個瀏覽器不能讀壓縮存檔碼'));
    if (!code || code.indexOf('SZ1.') !== 0) return Promise.reject(new Error('存檔碼格式不對'));
    var bytes = unb64(code.slice(4).trim());
    var ds = new DecompressionStream('deflate-raw');
    return new Response(new Blob([bytes]).stream().pipeThrough(ds)).text()
      .then(function (text) { return JSON.parse(text); });
  }
  return { get: get, set: set, del: del, keys: keys, probe: probe,
           exportCodeZ: exportCodeZ, importCodeZ: importCodeZ };
})();
