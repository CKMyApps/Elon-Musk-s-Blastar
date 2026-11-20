"use strict";
const $ = id => document.getElementById(id);
const field = $("field").getContext("2d");
const keys = new Set();
const saveKey = "ck-blastar-run-v1";
let page, run, last = 0, storageOK = true, audio;
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { storageOK = false; $("status").textContent = "SAVE UNAVAILABLE"; }
}
let sounds = read("ck-blastar-sound") !== false;
function tone(notes) {
  if (!sounds) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(()=>{});
    notes.forEach((hz,i) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const t = audio.currentTime + i * .09;
      osc.type = "square"; osc.frequency.value = hz;
      gain.gain.setValueAtTime(.035,t); gain.gain.exponentialRampToValueAtTime(.001,t+.09);
      osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t+.1);
    });
  } catch {}
}
const masks = { ship:["10011001","10011001","10011001","11100111","11000011","11000011","11000011","11000011"], alien:["00011000","01000010","11100111","10111101","01011010","00100100","00111100","01100110"], shot:["01000010","10100101","01000010"], beam:["00100","01110","11111","01110","00100"] };
function sprite(ctx,name,x,y,color) {
  ctx.fillStyle=color;
  masks[name].forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==="1")ctx.fillRect(Math.round(x)+i,Math.round(y)+j,1,1);}));
}
const emblem=$("emblem").getContext("2d"); sprite(emblem,"ship",7,8,"#ebeee8"); sprite(emblem,"alien",30,1,"#e9cb89");
function valid(s) {
  return s && ["x","y","ex","ey","score","ships","cool","grace","reload"].every(k=>Number.isFinite(s[k])) && s.ships>0 && s.ships<=5 && [s.shots,s.beams].every(a=>Array.isArray(a)&&a.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)));
}
function show(id) {
  page=id; keys.clear(); last=0;
  for(const el of document.querySelectorAll("main>section")) el.hidden=el.id!==id;
  $("load").disabled=!valid(read(saveKey));
  $("sound").textContent="Sounds "+(sounds?"ON":"OFF");
  $("sound").setAttribute("aria-pressed",String(sounds));
  $("status").textContent=storageOK?(id==="play"?"ESC · PAUSE":""):"SAVE UNAVAILABLE";
}
function fresh() {
  run={x:156,y:181,ex:12,ey:28,score:0,ships:5,cool:0,grace:1,reload:.4,shots:[],beams:[]};
  write(saveKey,run); show("play"); draw();
}
$("start").onclick=()=>{if(valid(read(saveKey))){$("message").textContent="Start a new run?";$("summary").textContent="This will replace your saved game.";$("resume").textContent="START NEW GAME";show("breakScreen");}else fresh();};
$("load").onclick=()=>{const saved=read(saveKey);if(valid(saved)){run=saved;show("play");draw();}};
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));
$("sound").onclick=()=>{sounds=!sounds;write("ck-blastar-sound",sounds);show("settings");tone([500]);};
function pause() {if(page!=="play")return;write(saveKey,run);$("message").textContent="Paused";$("summary").textContent="Score "+run.score+" · Ships "+run.ships;$("resume").textContent="RESUME";show("breakScreen");}
$("pause").onclick=pause;
$("resume").onclick=()=>{if($("resume").textContent==="RESUME"){show("play");draw();}else fresh();};
const controls=["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"];
for(const [i,key] of controls.entries()){
  const b=document.createElement("button");b.textContent=["←","→","↑","↓","FIRE"][i];
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);};
  b.onlostpointercapture=()=>keys.delete(key);document.querySelector(".touch").append(b);
}
onkeydown=e=>{if(page!=="play")return;if(e.code==="Escape"){pause();return;}if([...controls,"KeyA","KeyD"].includes(e.code)){e.preventDefault();keys.add(e.code);}};
onkeyup=e=>keys.delete(e.code);onblur=pause;document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});onpagehide=()=>{if(page==="play")write(saveKey,run);};
function hit(a,b,w=8,h=8){return a.x<b.x+8&&a.x+w>b.x&&a.y<b.y+8&&a.y+h>b.y;}
function spawn(){run.ex=0;run.ey=16+Math.random()*74;run.reload=.45;}
function tick(dt){
  const s=run;
  let dx=Number(keys.has("ArrowRight")||keys.has("KeyD"))-Number(keys.has("ArrowLeft")||keys.has("KeyA"));
  let dy=Number(keys.has("ArrowDown"))-Number(keys.has("ArrowUp"));const scale=116*dt/(Math.hypot(dx,dy)||1);
  s.x=Math.max(0,Math.min(312,s.x+dx*scale));s.y=Math.max(4,Math.min(200,s.y+dy*scale));
  s.ex=(s.ex+57*dt)%320;s.cool-=dt;s.grace-=dt;s.reload-=dt;
  if(keys.has("Space")&&s.cool<=0){s.shots.push({x:s.x,y:s.y-4});s.cool=.22;tone([570]);}
  if(s.reload<=0&&Math.abs(s.ex-s.x)<9&&s.ey<s.y){s.beams.push({x:s.ex+2,y:s.ey+8});s.reload=.8;}
  for(const p of s.shots)p.y-=210*dt;
  for(const p of s.beams)p.y+=118*dt;
  const enemy={x:s.ex,y:s.ey};
  const idx=s.shots.findIndex(p=>hit(p,enemy,8,3));
  if(idx>=0){s.shots.splice(idx,1);s.score+=80;spawn();tone([440,660,880]);write(saveKey,s);}
  if(s.grace<=0&&(hit(s,{x:s.ex,y:s.ey})||s.beams.some(p=>hit(p,s,5,5)))){
    s.ships--;s.beams=[];s.shots=[];s.x=156;s.y=181;s.grace=1.2;spawn();tone(s.ships?[210,120]:[310,220,150,80]);write(saveKey,s);
    if(!s.ships){$("message").textContent="FLEET DESTROYED";$("summary").textContent="Final score · "+s.score;$("resume").textContent="PLAY AGAIN";show("breakScreen");return;}
  }
  s.shots=s.shots.filter(p=>p.y>-5);s.beams=s.beams.filter(p=>p.y<208);
}
function draw(){
  const s=run;field.fillStyle="#000";field.fillRect(0,0,320,208);
  sprite(field,"alien",s.ex,s.ey,"#dce9dc");
  if(s.grace<=0||Math.floor(s.grace*10)%2===0)sprite(field,"ship",s.x,s.y,"#dce9dc");
  s.shots.forEach(p=>sprite(field,"shot",p.x,p.y,"#ff996a"));s.beams.forEach(p=>sprite(field,"beam",p.x,p.y,"#7986ff"));
  if(s.beams.length){field.fillStyle="#b0b4ff";field.font="9px monospace";field.fillText("STATUS BEAM",126,10);}
  $("score").textContent="SCORE "+s.score;$("ships").textContent="SHIPS "+s.ships;
}
let savedAt=0;
function frame(now){if(page==="play"){tick(last?Math.min(.033,(now-last)/1000):0);if(page==="play"){draw();last=now;if(now-savedAt>1000){write(saveKey,run);savedAt=now;}}}requestAnimationFrame(frame);}
show("home");requestAnimationFrame(frame);
