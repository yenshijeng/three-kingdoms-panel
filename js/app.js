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
