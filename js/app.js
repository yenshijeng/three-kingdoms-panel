/* 三國立志傳 面板接線：創角、狀態保存、行動排程、判定、AI 送出與事件入帳。
 * 狀態真值在 state（SGState.initial 建立），經 SGStore 存本機（鍵 save1）；
 * 結算與事件入帳後自動存檔。面板判定、AI 演出，數字不由 AI 發放。 */
const pages=["人物","交遊","行動","委託","天下"],nav=document.getElementById("nav");
pages.forEach((p,i)=>{let b=document.createElement("button");b.textContent=p;if(!i)b.className="on";
b.onclick=()=>{document.querySelectorAll(".page").forEach(x=>x.classList.remove("on"));document.getElementById("p-"+p).classList.add("on");
document.querySelectorAll("nav button").forEach(x=>x.classList.remove("on"));b.classList.add("on")};nav.append(b)});

const SAVE_KEY="save1";
let state=null;
const XUN=["上旬","中旬","下旬"],MONTHS=["正月","二月","三月","四月","五月","六月","七月","八月","九月","十月","冬月","臘月"];

function saveStatus(msg){const el=document.getElementById("saveStatus");if(el)el.textContent=msg;}
function persist(){
  if(!state)return Promise.resolve(false);
  return SGStore.set(SAVE_KEY,state).then(ok=>{
    const t=new Date(),hh=String(t.getHours()).padStart(2,"0"),mm=String(t.getMinutes()).padStart(2,"0");
    saveStatus("已存檔（"+hh+":"+mm+"，"+(ok?"本機 IndexedDB":"本機備援儲存")+"）。換裝置請用存檔碼搬移。");
    return ok;
  }).catch(()=>{saveStatus("存檔失敗：本頁狀態還在，離開前請匯出存檔碼。");return false;});
}

function render(){
  if(!state)return;
  const p=state.player,d=state.date;
  document.getElementById("subline").textContent=
    (p.name?p.name+(p.zi?"（字"+p.zi+"）":"")+"・":"")+d.year+"年・"+MONTHS[d.month-1]+XUN[d.xun-1]+"・"+p.birthplace;
  document.getElementById("seal").textContent=p.status;
  document.getElementById("statAge").textContent=p.age;
  document.getElementById("statMoney").textContent=p.money;
  document.getElementById("statFame").textContent=p.fame;
  document.getElementById("ap").textContent=3-chosen.length;
  document.getElementById("skills").innerHTML=SGState.SKILLS.map(s=>{
    const v=p.skills[s]||0;
    return `<div class="skill"><span>${s}</span><div class="bar"><i style="width:${v}%"></i></div><span>${v}</span></div>`;
  }).join("");
  const promo=SGEngine.promotionCheck(state, p.origin==="寒門士子"||p.origin==="商家子弟"?"謀士":"武將");
  if(promo.next){
    const done=promo.items.filter(i=>i.ok).length;
    document.getElementById("ladderText").textContent=
      "現為"+p.status+"（"+p.origin+"起步）。下一階「"+promo.next+"」："+promo.items.map(i=>(i.ok?"✓":"○")+i.label).join("、")+(promo.ready?"。條件已齊，待授官演出。":"。");
    document.getElementById("ladderBar").style.width=Math.round(done/promo.items.length*100)+"%";
  }else{
    document.getElementById("ladderText").textContent="現為"+p.status+"，已至此階梯頂點。";
    document.getElementById("ladderBar").style.width="100%";
  }
  const years=(state.chronicle||[]).slice(-3);
  document.getElementById("chronicleText").textContent=years.length
    ? years.map(y=>y.year+" 年："+(y.events||[]).join("；")).join("\n")
    : d.year+" 年：天下將亂，黃巾暗起。"+(p.name?p.name:"你")+"在"+p.birthplace+"聽見了第一聲風雷。";
}

/* ---- 創角 ---- */
let chosenOrigin="鄉勇";
function originPreview(name){
  const o=SGState.ORIGINS[name];
  const sk=Object.entries(o.skills).map(([k,v])=>k+" "+v).join("、");
  return name+"："+sk+"，盤纏 "+(o.money||120)+" 金，其餘技能 10。";
}
function buildCreation(){
  const box=document.getElementById("cOrigins");box.innerHTML="";
  Object.keys(SGState.ORIGINS).forEach(name=>{
    const b=document.createElement("button");b.className="chip"+(name===chosenOrigin?" sel":"");b.textContent=name;
    b.onclick=()=>{chosenOrigin=name;buildCreation();};
    box.append(b);
  });
  document.getElementById("cPreview").textContent=originPreview(chosenOrigin);
}
function openCreation(){buildCreation();document.getElementById("cError").textContent="";
  const dlg=document.getElementById("creation");if(!dlg.open)dlg.showModal();}
function confirmCreation(){
  const name=document.getElementById("cName").value.trim();
  if(!name){document.getElementById("cError").textContent="先給自己一個名字，亂世才記得住你。";return;}
  let age=parseInt(document.getElementById("cAge").value,10);
  if(!age||age<14)age=14;if(age>40)age=40;
  state=SGState.initial({name:name,zi:document.getElementById("cZi").value.trim(),age:age,
    birthplace:document.getElementById("cBirth").value,origin:chosenOrigin});
  document.getElementById("creation").close();
  chosen.length=0;syncPlan();render();persist();
  sendToAI("開局","創角完成："+name+"，"+age+"歲，"+state.player.birthplace+"人，"+chosenOrigin+"起步，中平元年正月。請演出開場一幕，交代身分處境與第一個抉擇，不要替玩家決定志向。");
}

/* ---- 存檔碼與重置 ---- */
function exportSave(){
  if(!state){alert("尚未創角");return;}
  SGStore.exportCodeZ(state).then(code=>{
    if(navigator.clipboard)navigator.clipboard.writeText(code);
    prompt("存檔碼已複製（也可手動複製下面這串）：",code);
  }).catch(e=>alert("匯出失敗："+e.message));
}
function importSave(){
  const code=prompt("貼上 SZ1. 開頭的存檔碼：");if(!code)return;
  SGStore.importCodeZ(code.trim()).then(s=>{
    if(!s||!s.player||!s.date||!s.player.skills)throw new Error("存檔內容不完整");
    state=s;chosen.length=0;syncPlan();render();persist();
    alert("匯入完成："+state.player.name+"，"+state.date.year+"年。");
  }).catch(e=>alert("匯入失敗："+e.message));
}
function resetSave(){
  if(!confirm("重新創角會覆蓋目前存檔（先匯出存檔碼可保留）。確定？"))return;
  SGStore.del(SAVE_KEY).then(()=>{state=null;openCreation();});
}

/* ---- 行動排程與本旬結算 ---- */
const acts=["修練武藝","拜訪人物","接委託","從軍","經商","行醫","遊歷","休息"],chosen=[];
function syncPlan(){
  document.querySelectorAll("#actions .chip").forEach(b=>b.classList.toggle("sel",chosen.includes(b.textContent)));
  document.getElementById("ap").textContent=3-chosen.length;
  document.getElementById("plan").textContent=chosen.length?"本旬排程："+chosen.join(" → "):"尚未排程。";
}
acts.forEach(a=>{let b=document.createElement("button");b.className="chip";b.textContent=a;
b.onclick=()=>{let i=chosen.indexOf(a);if(i>=0)chosen.splice(i,1);
else if(chosen.length<3)chosen.push(a);syncPlan();};document.getElementById("actions").append(b)});

function settle(){
  if(!state){openCreation();return;}
  if(!chosen.length){document.getElementById("settleResult").textContent="先排至少一個行動，再度過本旬。";return;}
  const map={"修練武藝":{type:"修練",skill:"武藝",method:"自修"},"經商":{type:"經商"},
             "行醫":{type:"行醫"},"休息":{type:"休息"},"從軍":{type:"從軍"}};
  const actions=chosen.map(a=>map[a]||{type:a});
  const s=SGEngine.settleXun(state,actions,Math.random);
  Object.entries(s.skillGains).forEach(([k,v])=>{
    state.player.skills[k]=Math.max(0,Math.min(100,(state.player.skills[k]||0)+v));});
  state.player.money=s.moneyAfter;
  state.player.health=s.healthAfter;
  const adv=SGEngine.advanceXun(state.date);state.date=adv.date;
  if(adv.newYear){state.player.age++;
    state.chronicle.push({year:state.date.year-1,events:["歲末結算：名聲 "+state.player.fame+"，身分 "+state.player.status]});}
  const gains=Object.entries(s.skillGains).map(([k,v])=>k+" +"+v).join("、")||"無";
  const planText=chosen.join("、");
  document.getElementById("settleResult").textContent=
    "本旬結算（"+planText+"）：技能成長 "+gains+"；金錢 "+(s.moneyDelta>=0?"+":"")+s.moneyDelta+"（餘 "+s.moneyAfter+"）；健康 → "+s.healthAfter+
    (s.notes.length?"；"+s.notes.join("；"):"")+"。已推進至"+state.date.year+"年"+MONTHS[state.date.month-1]+XUN[state.date.xun-1]+"並存檔。";
  chosen.length=0;syncPlan();render();persist();
}

/* ---- 單挑判定 ---- */
let duelRound=0,duelWins=0,duelLosses=0,duelLog=[];
function pick(b){
  if(!state){openCreation();return;}
  if(duelWins>=2||duelLosses>=2)return;
  const r=SGEngine.skillCheck(state.player.skills["武藝"],38,Math.random,parseFloat(b.dataset.bonus));
  duelRound++;if(r.success)duelWins++;else duelLosses++;
  duelLog.push("第"+duelRound+"回合「"+b.textContent.split("（")[0]+"」成功率 "+r.chance+"%，擲出 "+r.roll+" → "+(r.success?"得手":"失手")+(r.crit?(r.success?"（大成功）":"（大失敗）"):""));
  document.getElementById("duelResult").textContent=duelLog.join("；");
  document.getElementById("duelTitle").textContent=
    (duelWins>=2?"單挑・你勝了":duelLosses>=2?"單挑・你敗了":"單挑・第"+(duelRound+1)+"回合")+"（"+duelWins+"："+duelLosses+"）";
}

/* ---- AI 送出與事件入帳 ---- */
function sendToAI(tag,instruction){
  if(!state){openCreation();return;}
  const text=SGBridge.buildMessage(tag,instruction,SGState.summary(state));
  if(window.parent!==window){parent.postMessage({lt:1,t:"fill",text:text,send:true,keep:true},"*");}
  else{navigator.clipboard&&navigator.clipboard.writeText(text);alert("不在 LunaTalk 面板內，訊息已複製到剪貼簿：\n"+text.slice(0,200)+"…");}
}
function sendDuel(){
  if(duelWins<2&&duelLosses<2){alert("先打完單挑判定");return;}
  sendToAI("單挑","面板判定完成：玩家"+(duelWins>=2?"勝":"敗")+"（"+duelWins+"："+duelLosses+"）。逐回合："+duelLog.join("；")+"。請一次演出全程，不要改寫勝負與數字。");
}
window.addEventListener("message",function(e){
  const d=e.data;if(!d||d.lt!==1)return;
  if(d.t==="events"){
    if(!state)return;
    const r=SGBridge.ingest(state,d.text,d.body,SGEngine);
    render();persist();
    alert("事件入帳：\n"+(r.log.join("\n")||"無")+(r.rejected.length?"\n拒收 "+r.rejected.length+" 條（"+r.rejected.map(x=>x.why).join("、")+"）":""));
  }else if(d.t==="fillres"){alert(d.s);}
});

/* ---- 啟動：有存檔就讀，沒有就創角 ---- */
SGStore.get(SAVE_KEY).then(s=>{
  if(s&&s.player&&s.date){state=s;render();saveStatus("已讀取存檔："+s.player.name+"，"+s.date.year+"年"+MONTHS[s.date.month-1]+XUN[s.date.xun-1]+"。");}
  else{saveStatus("尚無存檔，先創角。");openCreation();}
}).catch(()=>{saveStatus("讀檔失敗，先創角（存檔碼可匯入舊進度）。");openCreation();});
parent!==window&&parent.postMessage({lt:1,t:"ready"},"*");
