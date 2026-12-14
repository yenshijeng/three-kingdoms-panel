const pages=["人物","交遊","行動","委託","天下"],nav=document.getElementById("nav");
pages.forEach((p,i)=>{let b=document.createElement("button");b.textContent=p;if(!i)b.className="on";
b.onclick=()=>{document.querySelectorAll(".page").forEach(x=>x.classList.remove("on"));document.getElementById("p-"+p).classList.add("on");
document.querySelectorAll("nav button").forEach(x=>x.classList.remove("on"));b.classList.add("on")};nav.append(b)});
const skills={武藝:42,統率:18,智謀:35,政治:22,魅力:40,辯才:31,醫術:10,商才:15,騎術:28,弓術:24,文學:33,琴藝:12};
document.getElementById("skills").innerHTML=Object.entries(skills).map(([k,v])=>`<div class="skill"><span>${k}</span><div class="bar"><i style="width:${v}%"></i></div><span>${v}</span></div>`).join("");
const acts=["修練武藝","拜訪人物","接委託","從軍","經商","行醫","遊歷","休息"],chosen=[];
acts.forEach(a=>{let b=document.createElement("button");b.className="chip";b.textContent=a;
b.onclick=()=>{let i=chosen.indexOf(a);if(i>=0){chosen.splice(i,1);b.classList.remove("sel")}
else if(chosen.length<3){chosen.push(a);b.classList.add("sel")}
document.getElementById("ap").textContent=3-chosen.length;
document.getElementById("plan").textContent=chosen.length?"本旬排程："+chosen.join(" → "):"尚未排程。"};document.getElementById("actions").append(b)});
function pick(b){document.getElementById("duelResult").textContent="你選了「"+b.textContent+"」。原型示範到此，正式版由面板擲判定並顯示勝負關鍵數字。"}

/* 判定接線：單挑三回合、度過本旬結算。結果先顯示，送 AI 演出是下一步。 */
const demoState={player:{skills:skills,money:120,health:90,office:null,fame:5,merit:0,status:"白身"}};
let duelRound=0,duelWins=0,duelLosses=0,duelLog=[];
function pick(b){
  if(duelWins>=2||duelLosses>=2)return;
  const r=SGEngine.skillCheck(skills["武藝"],38,Math.random,parseFloat(b.dataset.bonus));
  duelRound++; if(r.success)duelWins++; else duelLosses++;
  duelLog.push("第"+duelRound+"回合「"+b.textContent.split("（")[0]+"」成功率 "+r.chance+"%，擲出 "+r.roll+" → "+(r.success?"得手":"失手")+(r.crit?(r.success?"（大成功）":"（大失敗）"):""));
  document.getElementById("duelResult").textContent=duelLog.join("；");
  document.getElementById("duelTitle").textContent=
    (duelWins>=2?"單挑・你勝了":duelLosses>=2?"單挑・你敗了":"單挑・第"+(duelRound+1)+"回合")+"（"+duelWins+"："+duelLosses+"）";
}
function settle(){
  const map={"修練武藝":{type:"修練",skill:"武藝",method:"自修"},"經商":{type:"經商"},
             "行醫":{type:"行醫"},"休息":{type:"休息"},"從軍":{type:"從軍"}};
  const actions=chosen.map(a=>map[a]||{type:a});
  const s=SGEngine.settleXun(demoState,actions,Math.random);
  const gains=Object.entries(s.skillGains).map(([k,v])=>k+" +"+v).join("、")||"無";
  document.getElementById("settleResult").textContent=
    "本旬結算：技能成長 "+gains+"；金錢 "+(s.moneyDelta>=0?"+":"")+s.moneyDelta+"（餘 "+s.moneyAfter+"）；健康 → "+s.healthAfter+
    (s.notes.length?"；"+s.notes.join("；"):"")+"。下一步把最重要的一幕送給 AI 演出。";
}

/* AI 送出與入帳接線：面板在 loader iframe 內時走 postMessage，
 * 直接開 Pages 時沒有 loader，改為複製訊息供檢視。 */
function sendToAI(tag,instruction){
  const summary=SGState.summary({date:{year:184,month:1,xun:1},player:Object.assign({name:"",age:18,status:"白身",lord:null,fame:demoState.player.fame,skills:skills}),relations:[]});
  const text=SGBridge.buildMessage(tag,instruction,summary);
  if(window.parent!==window){parent.postMessage({lt:1,t:"fill",text:text,send:true,keep:true},"*");}
  else{navigator.clipboard&&navigator.clipboard.writeText(text);alert("不在 LunaTalk 面板內，訊息已複製到剪貼簿：\n"+text.slice(0,200)+"…");}
}
function sendDuel(){
  if(duelWins<2&&duelLosses<2){alert("先打完單挑判定");return;}
  sendToAI("單挑","面板判定完成：玩家"+(duelWins>=2?"勝":"敗")+"（"+duelWins+"："+duelLosses+"）。逐回合："+duelLog.join("；")+"。請一次演出全程，不要改寫勝負與數字。");
}
window.addEventListener("message",function(e){
  const d=e.data; if(!d||d.lt!==1)return;
  if(d.t==="events"){
    const r=SGBridge.ingest(demoState,d.text,d.body,SGEngine);
    alert("事件入帳：\n"+(r.log.join("\n")||"無")+(r.rejected.length?"\n拒收 "+r.rejected.length+" 條（"+r.rejected.map(x=>x.why).join("、")+"）":""));
  }else if(d.t==="fillres"){alert(d.s);}
});
parent!==window&&parent.postMessage({lt:1,t:"ready"},"*");
