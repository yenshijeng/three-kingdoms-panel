# 面板 ↔ AI 通訊協定（sangoku/v1）

## 送出（面板 → AI）

玩家訊息格式：

```
【拜訪】演出指示……
[[SGS]]{"date":{...},"player":{...},"relations":[...]}[[/SGS]]
（以上是面板狀態，請照抄數字不要自行計算；演出後在文末附 sangoku/v1 事件區塊。）
```

- 標籤：開局／拜訪／修練／委託／合戰結果／單挑／舌戰／升格／投效／近況／年記／終章。
- `[[SGS]]` 區塊由顯示規則在畫面上隱藏，模型仍讀得到。
- 面板資料只帶本回合需要的摘要，不整包狀態。

## 回傳（AI → 面板）

AI 在回覆文末附事件區塊（code fence，語言標記 sgs）：

```json
{"protocol":"sangoku/v1","events":[
  {"type":"bond","name":"荀彧","dir":1,"quote":"荀彧撫掌而笑"},
  {"type":"note","text":"太平道在鄰縣聚眾","quote":"太平道近日在鄰縣聚眾"}
]}
```

白名單與上限（面板 `engine.validateEvents` 強制）：

| type | 欄位 | 限制 |
|---|---|---|
| note | text | ≤120 字 |
| bond | name, dir | dir 只能 1 / -1 |
| rep | points | 絕對值 ≤10 |
| clue | questId | 委託須存在 |
| item | name | 普通物品 |
| npc | name, where, plan, desc | 人物動向紀錄 |

每條事件必須附 `quote`，且 quote 必須是 AI 回覆正文的子字串，
否則整條拒收。金錢、技能成長、官職、兵力、戰鬥結果不在白名單，
一律面板結算，AI 不發放。終章不附事件區塊。

## 載入

顯示規則在開場觸發時載入 `loader/loader.js`（GitHub Pages），
loader 以全屏 iframe 開面板，負責填入輸入框送出、掃描事件區塊、
事件去重。面板與 loader 以 postMessage `{lt:1, t:...}` 通訊：
`fill`（送出）、`events`（入帳）、`fillres`（送出結果）、`min`（縮小）。
