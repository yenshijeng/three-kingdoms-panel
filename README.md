# three-kingdoms-panel

《三國立志傳》LunaTalk 面板卡的前端面板。184 年黃巾之亂前夕，
玩家以鄉勇／寒門士子／商家子弟／遊俠身分起步，在亂世中度過一生。

## 架構

- 面板負責計算與判定：日期、行動點、技能成長、單挑／舌戰判定、
  委託結算、升格條件、勢力消長、結局結算。
- AI 負責敘事與扮演 NPC：拜訪對話、委託故事、時代事件演出、年記與傳記。
- 玩家行動以標籤訊息送出並附面板資料摘要；AI 回傳事件區塊，
  面板以白名單＋quote 原文驗證入帳。金錢、技能、官職不由 AI 發放。
- 遊玩全在面板，不回原生聊天窗。

## 存檔

沿用修仙大世界（xiuxian-panel）的方式：

- 本機：IndexedDB（`lt-store`），鍵名前綴 `sangoku:`；
  失敗退回 localStorage，再不行用記憶體快取保住當頁。
- 存檔碼：`SZ1.` 開頭的壓縮格式（JSON → deflate-raw → base64）。
- 雲端：共用模組 LTCloud（後端 Cloudflare Worker lt-save），
  同步碼認證、存檔綁卡 roleId。接入前需確認後端放行本面板來源。

## 結構

- `index.html`：面板入口（五頁：人物／交遊／行動／委託／天下）
- `css/panel.css`：水墨宣紙視覺
- `js/state.js`：狀態模型與初始狀態
- `js/store.js`：存檔層
- `js/engine.js`：判定引擎（技能判定、三回合對抗、修練成長、本旬結算、升格條件、委託生成、AI 事件白名單驗證）
- `js/engine.test.js`：引擎測試，`node js/engine.test.js`
- `js/bridge.js`：AI 訊息組裝、事件區塊解析與入帳（附測試）
- `loader/loader.js`：聊天頁載入器（iframe 面板、填入送出、事件掃描去重）
- `js/app.js`：頁面切換、行動排程、判定與 AI 送出接線
- `docs/protocol.md`：sangoku/v1 通訊協定
- `docs/`：藍圖與面板頁面設計

## 狀態

骨架＋判定引擎＋AI 通訊階段：單挑與本旬結算可玩，標籤訊息送出與事件入帳已接線；下一步 LunaTalk 卡與世界書。
