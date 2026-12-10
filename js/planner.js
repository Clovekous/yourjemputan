/* ==========================================================================
   YourJemputan — wedding planner (Gold package).
   Budget, checklist, vendors, berian baskets, guests and the hall seating
   plan for one invitation. Saved per invitation through SK.Repo
   (Firestore planners/{id}, or localStorage in demo mode).
   planner.html?id=<invitation id>   the couple's own planner
   planner.html?demo=1               read-only sample, not saved
   ========================================================================== */
(function () {
'use strict';
const CATS=[["venue","Venue","#5a6447"],["food","Catering","#c2b06a"],["deco","Pelamin & deco","#8f9a76"],["attire","Attire & make-up","#ab9dcb"],["photo","Photo & video","#6f8580"],["gifts","Berian & doorgift","#b8bdac"],["ent","Entertainment","#7d6aa6"],["misc","Invites & misc","#a3a69a"]];
const PH=["12 months before","9–6 months","6–3 months","3–1 months","Final month","Wedding week"];
const VST=[["enquiring","Enquiring","#e1e3da"],["quoted","Quoted","#dccd8c"],["booked","Booked","#b3be9b"],["paid","Paid in full","#7c8a63"]];
const STAGE=`<svg viewBox="0 0 600 175" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><ellipse cx="300" cy="162" rx="250" ry="10" fill="var(--ink)" opacity=".08"/>
<path d="M120 128V62Q120 8 300 8Q480 8 480 62V128Z" fill="var(--blushbg)" stroke="var(--ol)" stroke-width="2"/><path d="M150 128V70Q150 30 300 30Q450 30 450 70V128" fill="none" stroke="var(--ol)" stroke-width="1" opacity=".5"/>
<path d="M120 62Q120 8 300 8Q480 8 480 62Q430 40 380 58Q340 30 300 52Q260 30 220 58Q170 40 120 62Z" fill="var(--sage)"/>
<path d="M120 62Q150 100 132 128H120Z M480 62Q450 100 468 128H480Z" fill="var(--ol)" opacity=".85"/>
${[150,190,230,270,300,330,370,410,450].map((x,i)=>`<circle cx="${x}" cy="${i%2?50:44}" r="${i===4?10:7}" fill="${i%2?"var(--blush)":"#e4def1"}"/>`).join("")}
<rect x="80" y="126" width="440" height="22" rx="4" fill="var(--ol)"/><rect x="80" y="126" width="440" height="4" fill="#fff" opacity=".25"/><rect x="170" y="148" width="260" height="12" rx="3" fill="var(--sage)"/>
<g fill="#f7f7f3" stroke="#b8bdac" stroke-width="2"><path d="M238 126V82Q238 66 258 66Q278 66 278 82V126Z"/><path d="M322 126V82Q322 66 342 66Q362 66 362 82V126Z"/></g>
<rect x="232" y="108" width="52" height="12" rx="4" fill="var(--blush)"/><rect x="316" y="108" width="52" height="12" rx="4" fill="var(--ol)"/></svg>`;
const FAM0=[["imm","Immediate family"],["father","Father's side"],["mother","Mother's side"],["friends","Friends"],["work","Work"],["neigh","Neighbours"],["other","Other"]];
const TAGS=[["Vendor","#6f8580"],["Family","#ab9dcb"],["Payment","#c2b06a"],["Idea","#8f9a76"],["Other","#a3a69a"]];
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rm=n=>(S.cur||"B$")+" "+Math.round(n).toLocaleString("en-MY");
const num=v=>{const n=parseFloat(String(v).replace(/[^\d.]/g,""));return isFinite(n)?n:0};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const fmtD=s=>{if(!s)return"";const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString("en-GB",{day:"numeric",month:"short"})};
let uid=1;const nid=p=>p+(uid++);
// Sample planner shown at planner.html?demo=1 (compact arrays, expanded by expand()).
const SAMPLE={"v":1,"info":{"names":"Sarah & Adam","date":"2027-06-12","venue":"Dewan Seri Kenanga, Bandar Seri Begawan"},"budget":60000,
"items":[["Dewan hire (reception)","venue",12000,12000,6000],["Akad nikah at masjid","venue",800,800,800],["Catering, 800 pax","food",14400,14400,4000],["Kenduri doa selamat","food",1500,0,0],["Pelamin package","deco",6500,6800,2000],["Fresh flowers","deco",1200,0,0],["Akad and sanding outfits","attire",4000,3600,3600],["Mak andam","attire",2500,2500,1000],["Photographer","photo",3500,3500,1000],["Videographer","photo",2500,0,0],["Doorgifts, 800 pcs","gifts",2400,2240,2240],["Berian trays","gifts",1800,0,0],["Kompang and DJ","ent",1500,0,0],["Digital invitation","misc",150,150,150],["Printing and signage","misc",400,0,0]],
"tasks":[[0,"Set the date and total budget","2026-05-10",1],[0,"Book the dewan","2026-06-15",1],[0,"Book akad nikah slot at masjid","2026-07-01",1],[0,"Attend kursus pra-perkahwinan","2026-08-20",1],[1,"Book caterer after food tasting","2026-09-15",1],[1,"Book photographer","2026-10-01",1],[1,"Choose pelamin vendor","2026-11-15",1],[1,"Submit permohonan nikah","2026-12-05",0],[2,"Order outfits","2027-01-10",1],[2,"Make-up trial with mak andam","2027-02-15",0],[2,"Order doorgifts","2027-02-20",1],[2,"Send digital invitation","2027-03-01",0],[3,"Confirm RSVP numbers with caterer","2027-05-01",0],[3,"Finalise seating plan","2027-05-20",0],[3,"Prepare berian trays","2027-05-25",0],[4,"Settle final vendor payments","2027-06-01",0],[4,"Collect outfits","2027-06-05",0],[5,"Akad nikah rehearsal","2027-06-10",0],[5,"Pack the day-of kit","2027-06-11",0]],
"cur":"B$","limit":600,"gifts":[["G","Berian (wang belanja)",0,"ready",[["Wang berian, in envelope",1],["Card with the amount",1]]],["G","Cincin & barang kemas",0,"bought",[["Cincin",1],["Rantai leher",1],["Gelang tangan",1]]],["G","Pakaian & kain sutera",450,"bought",[["Kain sutera, 2 pasang",1],["Baju kurung",1],["Tudung",1]]],["G","Kasut & beg tangan",380,"buy",[["Kasut",1],["Beg tangan",0]]],["G","Alat solek & wangian",250,"buy",[["Set alat solek",0],["Minyak wangi",1],["Losyen",0]]],["G","Telekung & sejadah",120,"bought",[["Telekung",1],["Sejadah",1]]],["G","Kek",90,"buy",[["Kek lapis",0]]],["G","Buah-buahan",60,"buy",[["Anggur",0],["Epal",0],["Oren",0]]],["G","Coklat",70,"buy",[["Coklat bouquet",0]]],["B","Kain tenunan Brunei",600,"bought",[["Kain tenunan, 1 set",1]]],["B","Baju cara Melayu",350,"buy",[["Baju cara Melayu",0],["Kain samping",1]]],["B","Songkok & capal",120,"buy",[["Songkok",1],["Capal",0]]],["B","Jam tangan",300,"bought",[["Jam tangan",1]]],["B","Minyak wangi",180,"buy",[["Minyak wangi",0],["Deodoran",0]]],["B","Dompet & tali pinggang",150,"buy",[["Dompet",1],["Tali pinggang",0]]],["B","Sejadah & Al-Quran",140,"ready",[["Sejadah",1],["Al-Quran",1],["Tasbih",1]]],["B","Kuih tradisional",80,"buy",[["Kuih penyaram",0],["Kuih cincin",0]]],["B","Buah-buahan",60,"buy",[["Anggur",0],["Epal",0]]],["B","Coklat",70,"buy",[["Coklat",0]]],["B","Kek",90,"buy",[["Kek lapis",0]]]],"tables":[["VIP: parents",10,""],["Bride: father's side",10,"B"],["Bride: mother's side",10,"B"],["Groom: father's side",10,"G"],["Groom: mother's side",10,"G"],["University friends",10,""],["Office",10,""],["Neighbours",10,"B"],["Table 9",10,"B"],["Table 10",10,"G"]],
"guests":[["Ibu & ayah (bride)","B","imm",2,"yes",0],["Ibu & ayah (groom)","G","imm",2,"yes",0],["Pak Long Rahim sekeluarga","B","father",4,"yes",1],["Mak Ngah Siti & Pak Ngah Kamal","B","father",2,"yes",1],["Tok Wan","B","father",1,"yes",1],["Pak Su Hisham sekeluarga","B","father",3,"maybe",1],["Mak Long Ani sekeluarga","B","mother",5,"yes",2],["Kak Yati & Abang Faiz","B","mother",2,"yes",2],["Mak Teh Zura","B","mother",1,"yes",2],["Pak Uda Azman sekeluarga","G","father",5,"yes",3],["Opah","G","father",1,"yes",3],["Abang Hafiz & Kak Mira","G","father",2,"yes",3],["Mak Andak Rosnah sekeluarga","G","mother",6,"yes",4],["Adik Danish","G","mother",1,"yes",4],["Aina","B","friends",1,"yes",5],["Farah","B","friends",1,"yes",5],["Syafiq","G","friends",1,"yes",5],["Irfan","G","friends",1,"maybe",5],["Nadia","B","friends",1,"yes",5],["Wei Ling","B","friends",1,"yes",5],["Arjun","G","friends",1,"yes",5],["En. Zul & isteri","G","work",2,"yes",6],["Puan Rina","B","work",1,"yes",6],["Hakimi","G","work",1,"maybe",6],["Sarah Tan","B","work",1,"yes",6],["Mak Cik Timah & suami","B","neigh",2,"yes",7],["Pak Cik Osman & isteri","B","neigh",2,"yes",7],["Kak Ros","G","neigh",1,"maybe",7],["Mak Lang Hasnah sekeluarga","B","mother",4,"yes",-1],["Pak Ngah Yusof sekeluarga","G","father",5,"maybe",-1],["Amirul","G","friends",1,"yes",-1],["Liyana","B","friends",1,"yes",-1],["Haziq","G","friends",1,"maybe",-1],["Balqis","B","friends",1,"yes",-1],["Cikgu Hamidah","B","other",1,"maybe",-1],["Ustaz Kamil","G","other",1,"yes",-1],["Uncle Lim & family","G","work",3,"no",-1]],
"vendors":[["Dewan Seri Kenanga","venue","Encik Faizal","555 0101","booked","Deposit paid. Hall access from 7am."],["Rasa Kampung Catering","food","Kak Ina","555 0142","booked","Nasi minyak set B, 800 pax."],["Laman Pelamin","deco","Wani","555 0177","booked","Balance $4,800 due 29 May."],["Teratai Bridal","attire","Puan Sal","555 0110","paid","Fitting 2 in March."],["Andam by Liza","attire","Liza","555 0193","booked","Trial booked 15 Feb."],["Lensa Kita Studio","photo","Amir","555 0125","booked","2 photographers, akad and sanding."],["Frame Motion Films","photo","Danial","555 0168","quoted","Quote $2,500. Compare with one more."],["Kompang Warisan","ent","Pak Mat","555 0139","enquiring","Asked about 12-person group."],["Bunga Rampai Florist","deco","Mei","555 0154","enquiring",""]],
"notes":[["Vendor","Caterer: lauk menu final by 1 May. Ask for extra 50 pax buffer at $15.","2026-11-20"],["Family","Tok Wan needs a seat near the exit, close to the bride's family table.","2026-11-28"],["Idea","Doorgift tag: \"Terima kasih\" with the M&H monogram in olive.","2026-12-01"],["Payment","Pelamin balance $4,800 due two weeks before the day.","2026-12-03"]]};
function expand(r){
  if(r.v===2)return r;
  const tables=r.tables.map(([n,cap,sd])=>({id:nid("t"),n,cap,sd:typeof sd==="string"?sd:""}));
  return{v:2,info:r.info,budget:r.budget,
    items:r.items.map(([n,c,e,a,p])=>({id:nid("b"),n,c,e,a,p})),
    tasks:r.tasks.map(([ph,t,d,done])=>({id:nid("k"),ph,t,d,done:!!done})),
    cur:r.cur,gifts:(r.gifts||[]).map(([sd,n,c,st,it])=>({id:nid("x"),s:sd,n,c,st,items:(it||[]).map(([t,d])=>({id:nid("y"),t,done:!!d}))})),limit:r.limit||600,tables,guests:r.guests.map(([n,s,fam,x,r2,t])=>({id:nid("g"),n,s,fam,x,r:r2,t:t>=0?tables[t].id:null})),
    notes:r.notes.map(([tag,t,d])=>({id:nid("n"),tag,t,d})),
    vendors:(r.vendors||[]).map(([n,c,who,ph,st,note])=>({id:nid("v"),n,c,who,ph,st,note}))};
}
let S=null;
const bump=()=>{for(const m of JSON.stringify(S).matchAll(/"id":"[a-z](\d+)"/g))if(+m[1]>=uid)uid=+m[1]+1};
const norm=()=>{S.famx=S.famx||[];S.cur=S.cur||"B$";S.gifts=S.gifts||[];S.gifts.forEach(g=>g.items=g.items||[]);S.tables.forEach(t=>{t.sd=t.sd||"";delete t.head});S.limit=S.limit||600;S.slim=S.slim||{};S.vendors=S.vendors||[];S.guests.forEach(g=>{g.x=Math.max(1,+g.x||1);g.fam=g.fam||"other"})};
let dirty=false,hist=[],sel=null,filt="all",shown=100,armed=0,saveT=0,pid=null,demo=false,role="owner",ownerId=null,lastRev="",shareBy="";
const RO=()=>role==="view"||role==="seat";const canWrite=()=>!demo&&!RO();const F={q:"",s:"",f:"",r:"",t:""};
/** Standard family groups plus the couple's own (e.g. "Pulaie", "Manggis" from an imported sheet). */
const FAMS=()=>FAM0.concat((S&&S.famx)||[]);
const famOpts=(sel,all)=>(all?`<option value="">All families</option>`:"")+FAMS().map(([k,l])=>`<option value="${esc(k)}"${k===sel?" selected":""}>${esc(l)}</option>`).join("");
function fillFamSels(){document.querySelectorAll(".famsel").forEach(e=>{const v=e.value||"father";e.innerHTML=famOpts(v)});["ff","uf"].forEach(i=>{const e=$("#"+i),v=e.value;e.innerHTML=famOpts(v,true)})}
function setStatus(t,bad){const e=$("#st");e.textContent=t;e.classList.toggle("late",!!bad)}
function persist(){if(demo)return;dirty=true;clearTimeout(saveT);setStatus("Saving…");saveT=setTimeout(saveNow,1200)}
async function saveNow(){if(demo||!pid||RO())return;clearTimeout(saveT);lastRev=Math.random().toString(36).slice(2,10);
  const res=await SK.Repo.savePlanner(pid,S,{ownerId,rev:lastRev}).catch(e=>({ok:false,error:e}));
  if(res&&res.ok){dirty=false;setStatus("All changes saved");saveSeat().catch(()=>{})}
  else if(res&&res.error&&String(res.error.code||"").includes("permission")){setStatus(role==="edit"?"You no longer have edit access":"Couldn't save",true)}
  else{setStatus("Couldn't save. Trying again…",true);saveT=setTimeout(saveNow,8000)}}
/* Seating-only copy: just what the hall plan needs, for people with a "seating only" link.
   It lives in its own document so those people never receive the budget, vendors, gifts or notes. */
const seatJSON=()=>JSON.stringify({v:2,info:S.info,tables:S.tables,guests:S.guests.map(({id,n,s,fam,x,r,t})=>({id,n,s,fam,x,r,t})),famx:S.famx,limit:S.limit,slim:S.slim});
const seatState=x=>Object.assign({v:2,cur:"B$",budget:0,items:[],tasks:[],vendors:[],gifts:[],notes:[],tables:[],guests:[]},x,{items:[],tasks:[],vendors:[],gifts:[],notes:[]});
let lastSeat="";
async function saveSeat(force){if(demo||!pid||RO()||SK.Repo.mode!=="cloud"||!SK.Repo.saveSeating)return;const j=seatJSON();if(!force&&j===lastSeat)return;
  const r=await SK.Repo.saveSeating(pid,j,{ownerId});if(r&&r.ok)lastSeat=j;else if(force)throw (r&&r.error)||new Error("Couldn't save the seating copy")}
function remoteSeat(d){try{const x=JSON.parse(d.json);if(!x)return;S=seatState(x);norm();if(!S.tables.some(t=>t.id===sel))sel=S.tables[0]?.id;render();setStatus("Seating plan · up to date")}catch(e){}}
/** Someone else saved: take their version unless this person has unsaved edits (theirs win on the next save). */
function remote(d){if(!d||d.rev===lastRev||dirty)return;try{const x=JSON.parse(d.json);if(!x||x.v!==2)return;S=x;bump();norm();if(!S.tables.some(t=>t.id===sel))sel=S.tables[0]?.id;render();
  if(d.updatedBy!==(SK.Auth.user&&SK.Auth.user.uid))setStatus(`Updated by ${d.updatedByName||"someone"}`)}catch(e){}}
window.addEventListener("beforeunload",e=>{if(dirty&&!demo){saveNow();e.preventDefault();e.returnValue=""}});
function commit(fn){if(!canWrite()&&!demo)return;hist.push(JSON.stringify(S));if(hist.length>60)hist.shift();fn();dirty=true;persist();render()}
const planned=i=>i.a>0?i.a:i.e;

function renderHead(){
  for(const k of["names","date","venue"])if(document.activeElement!==$("#"+k))$("#"+k).value=S.info[k]||"";
  const[y,m,d]=(S.info.date||"").split("-").map(Number);const t=new Date();t.setHours(0,0,0,0);
  const n=y?Math.round((new Date(y,m-1,d)-t)/864e5):null;
  $("#days").textContent=n==null?"–":n>0?n:n===0?"Today":"Married";$("#daysl").textContent=n>0?(n===1?"day to go":"days to go"):n===0?"is the day":"";
}
function renderOverview(){
  const C=2*Math.PI*48,tot=S.items.reduce((s,i)=>s+planned(i),0),scale=Math.max(S.budget,tot)||1;
  let off=0,arcs=`<circle cx="60" cy="60" r="48" fill="none" stroke="var(--panel)" stroke-width="16"/>`;
  const byCat=CATS.map(([k,l,c])=>({k,l,c,v:S.items.filter(i=>i.c===k).reduce((s,i)=>s+planned(i),0)}));
  for(const x of byCat){if(!x.v)continue;const len=x.v/scale*C;arcs+=`<circle cx="60" cy="60" r="48" fill="none" stroke="${x.c}" stroke-width="16" stroke-dasharray="${Math.max(len-1,0)} ${C}" stroke-dashoffset="${-off}"/>`;off+=len}
  $("#dsvg").innerHTML=arcs;
  const left=S.budget-tot;$("#dleft").textContent=rm(Math.abs(left));$("#dleft").className=left<0?"late":"";
  if(!S.budget){$("#dleft").textContent=rm(tot);$("#dleft").className="";$("#dsub").textContent="planned so far · add a total budget below"}else $("#dsub").textContent=left<0?"over budget":`left of ${rm(S.budget)}`;
  $("#leg").innerHTML=byCat.map(x=>`<li><i class="sw" style="background:${x.c}"></i><span>${x.l}</span><span class="num">${rm(x.v)}</span></li>`).join("");
  const paid=S.items.reduce((s,i)=>s+(+i.p||0),0),done=S.tasks.filter(t=>t.done).length,td=today();
  const coming=S.guests.filter(g=>g.r!=="no"),hc=coming.reduce((s,g)=>s+(+g.x||1),0),seated=coming.filter(g=>g.t).reduce((s,g)=>s+(+g.x||1),0);
  const late=S.tasks.filter(t=>!t.done&&t.d&&t.d<td).length;
  const nx=S.tasks.filter(t=>!t.done).sort((a,b)=>(a.d||"9")<(b.d||"9")?-1:1).slice(0,3);
  const pc=(a,b)=>b?Math.min(100,a/b*100):0;
  $("#meters").innerHTML=`
  <div class="mt"><div class="row"><span>Paid so far</span><b>${rm(paid)}</b></div><div class="bar"><i style="width:${pc(paid,tot)}%;background:var(--ol)"></i></div><div class="sm mut">${Math.round(pc(paid,tot))}% of ${rm(tot)} planned spend · ${rm(tot-paid)} still to pay</div></div>
  <div class="mt"><div class="row"><span>Checklist</span><b>${done} / ${S.tasks.length}</b></div><div class="bar"><i style="width:${pc(done,S.tasks.length)}%;background:var(--ol)"></i></div><div class="sm ${late?"late":"mut"}">${late?`${late} task${late>1?"s":""} past due`:"Nothing overdue"}</div></div>
  <div class="mt"><div class="row"><span>Guests seated (pax)</span><b>${seated} / ${hc}</b></div><div class="bar"><i style="width:${pc(seated,hc)}%;background:var(--blush)"></i></div><div class="sm ${hc>S.limit?"late":"mut"}">${hc} pax coming against a limit of ${S.limit} · ${hc-seated} still to seat</div></div>
  <div class="mt"><div class="row"><span>Berian baskets decorated</span><b>${S.gifts.filter(g=>g.st==="ready").length} / ${S.gifts.length}</b></div><div class="bar"><i style="width:${pc(S.gifts.filter(g=>g.st==="ready").length,S.gifts.length)}%;background:var(--blush)"></i></div><div class="sm mut">${S.gifts.filter(g=>g.s==="G").length} from the groom's side · ${S.gifts.filter(g=>g.s==="B").length} from the bride's side</div></div>
  <div class="mt"><span>Next up</span><ul class="next">${nx.map(t=>`<li><span>${esc(t.t)}</span><span class="nw ${t.d&&t.d<td?"late":"mut"}">${esc(fmtD(t.d))}</span></li>`).join("")||"<li class='mut'>All done</li>"}</ul></div>`;
}
// what an item will cost: the actual price once known, else the estimate
const price=i=>(+i.a||0)>0?+i.a:(+i.e||0);
function balCell(i){const pr=price(i),p=+i.p||0;if(!pr&&!p)return"";if(p>pr)return`<span class="late">Overpaid ${rm(p-pr)}</span>`;if(p===pr)return`<span class="paid">Settled</span>`;return rm(pr-p)}
// vendor picker for a budget item: same-category vendors first, then the rest, then "new vendor"
function vendOpts(i){const cur=i.vd&&find("vendors",i.vd)?i.vd:"",o=v=>`<option value="${v.id}"${v.id===cur?" selected":""}>${esc(v.n)}</option>`;
  const same=S.vendors.filter(v=>v.c===i.c),rest=S.vendors.filter(v=>v.c!==i.c);
  return`<option value=""${cur?"":" selected"}>No vendor</option>${same.length?`<optgroup label="${esc((CATS.find(c=>c[0]===i.c)||CATS[7])[1])}">${same.map(o).join("")}</optgroup>`:""}${rest.length?`<optgroup label="${same.length?"Other vendors":"Vendors"}">${rest.map(o).join("")}</optgroup>`:""}<option value="+new">+ New vendor…</option>`}
// textareas that grow to fit their text, so names and notes are never cut off
const grow=t=>{t.style.height="auto";t.style.height=t.scrollHeight+2+"px"};
const growAll=r=>r.querySelectorAll("textarea.grow").forEach(grow);
function renderBudget(){
  $("#cur").value=S.cur;if(document.activeElement!==$("#bud"))$("#bud").value=S.budget.toLocaleString("en-MY");
  const opts=c=>CATS.map(([k,l])=>`<option value="${k}"${k===c?" selected":""}>${l}</option>`).join("");
  $("#bc").innerHTML=opts("food");
  const max=Math.max(1,...CATS.map(([k])=>S.items.filter(i=>i.c===k).reduce((s,i)=>s+Math.max(i.e,i.a||0),0)));
  $("#cats").innerHTML=CATS.map(([k,l])=>{const it=S.items.filter(i=>i.c===k);const p=it.reduce((s,i)=>s+(+i.p||0),0),a=it.reduce((s,i)=>s+(+i.a||0),0),e=it.reduce((s,i)=>s+(i.a>0?0:+i.e||0),0);
    if(!it.length)return"";return`<div class="cat"><div class="row"><span>${l}</span><span class="num">${rm(a+e)}</span></div><div class="bar"><i style="width:${p/max*100}%;background:var(--ol)"></i><i style="width:${Math.max(a-p,0)/max*100}%;background:var(--sage)"></i><i style="width:${e/max*100}%;background:var(--line)"></i></div></div>`}).join("");
  $("#btab tbody").innerHTML=S.items.map(i=>`<tr data-row="${i.id}"><td class="bhc"><button type="button" class="bh" data-bh="${i.id}" aria-label="Move ${esc(i.n)}: drag, or use the up and down arrow keys" title="Drag to reorder">⠿</button></td><td class="bn"><textarea rows="1" class="grow" id="b-${i.id}-n" data-b="${i.id}" data-f="n" aria-label="Item">${esc(i.n)}</textarea></td><td class="bcv"><select id="b-${i.id}-c" data-b="${i.id}" data-f="c" aria-label="Category">${opts(i.c)}</select><select class="bvend${i.vd&&find("vendors",i.vd)?"":" none"}" id="b-${i.id}-vd" data-b="${i.id}" data-f="vd" aria-label="Vendor for ${esc(i.n)}">${vendOpts(i)}</select></td><td><select class="bside ${i.s||"both"}" id="b-${i.id}-s" data-b="${i.id}" data-f="s" aria-label="Side">${[["","Both"],["B","Bride"],["G","Groom"]].map(([k,l])=>`<option value="${k}"${(i.s||"")===k?" selected":""}>${l}</option>`).join("")}</select></td>
   ${["e","a","p"].map(f=>`<td><input class="n" inputmode="numeric" id="b-${i.id}-${f}" data-b="${i.id}" data-f="${f}" value="${i[f]?(+i[f]).toLocaleString("en-MY"):""}" aria-label="${f}"></td>`).join("")}
   <td class="num bal">${balCell(i)}</td><td class="bnc"><textarea rows="1" class="grow bnote" id="b-${i.id}-note" data-b="${i.id}" data-f="note" placeholder="Add a note" aria-label="Notes for ${esc(i.n)}">${esc(i.note||"")}</textarea></td>
   <td><button class="x" data-del="items" data-id="${i.id}" aria-label="Delete ${esc(i.n)}">×</button></td></tr>`).join("");
  $("#bsides").innerHTML=[["B","Bride's side"],["G","Groom's side"],["","Both sides"]].map(([k,l])=>{const it=S.items.filter(i=>(i.s||"")===k),tot=it.reduce((s,i)=>s+price(i),0),pd=it.reduce((s,i)=>s+(+i.p||0),0),bl=it.reduce((s,i)=>s+Math.max(0,price(i)-(+i.p||0)),0);
    return`<div class="bsd ${k||"both"}"><span class="sm">${l} <span class="mut">· ${it.length} item${it.length===1?"":"s"}</span></span><b>${rm(tot)}</b><span class="sm mut">${rm(pd)} paid · ${bl?`${rm(bl)} to pay`:"nothing to pay"}</span></div>`}).join("");
  const sum=f=>S.items.reduce((s,i)=>s+(+i[f]||0),0),bal=S.items.reduce((s,i)=>s+Math.max(0,price(i)-(+i.p||0)),0);
  $("#btab tfoot").innerHTML=`<tr><td colspan="4">Total</td><td class="num">${rm(sum("e"))}</td><td class="num">${rm(sum("a"))}</td><td class="num">${rm(sum("p"))}</td><td class="num">${rm(bal)}</td><td></td><td></td></tr>`;
  growAll($("#btab"));
}
function renderTasks(){
  const td=today();$("#tp").innerHTML=PH.map((p,i)=>`<option value="${i}">${p}</option>`).join("");
  document.querySelectorAll("#flt button").forEach(b=>b.classList.toggle("on",b.dataset.f===filt));
  $("#phases").innerHTML=PH.map((p,pi)=>{const all=S.tasks.filter(t=>t.ph===pi),dn=all.filter(t=>t.done).length;
    const ls=all.filter(t=>filt==="all"||(filt==="done")===t.done).sort((a,b)=>(a.d||"9")<(b.d||"9")?-1:1);
    return`<div class="ph"><header><span class="disp">${p}</span><span class="sm mut nw">${dn} of ${all.length}</span></header><div class="bar"><i style="width:${all.length?dn/all.length*100:0}%;background:var(--ol)"></i></div>
    ${ls.map(t=>`<div class="tk${t.done?" done":""}${!t.done&&t.d&&t.d<td?" late":""}"><input type="checkbox" data-tog="${t.id}" ${t.done?"checked":""} aria-label="Done"><input type="text" id="k-${t.id}-t" data-k="${t.id}" data-f="t" value="${esc(t.t)}" aria-label="Task"><input type="date" id="k-${t.id}-d" data-k="${t.id}" data-f="d" value="${esc(t.d)}" aria-label="Due"><button class="x" data-del="tasks" data-id="${t.id}" aria-label="Delete task">×</button></div>`).join("")||`<p class="sm mut" style="margin:6px 0 0">Nothing here.</p>`}</div>`}).join("");
}
const ini=n=>n.replace(/\(.*?\)/g,"").split(/\s+/).filter(w=>/^[A-Za-z]/.test(w)&&!/^(Mak|Pak|Kak|Abang|Adik|En\.|Puan|Cik|Tok|Uncle|Cikgu|Jiran|Ustaz|Long|Ngah|Uda|Su|Teh|Lang|Andak|sekeluarga|isteri|suami|family|dan)$/i.test(w)).map(w=>w[0]).join("").slice(0,2).toUpperCase()||n[0].toUpperCase();
const pax=gs=>gs.reduce((s,g)=>s+(+g.x||1),0);
const famL=k=>(FAMS().find(f=>f[0]===k)||FAM0[6])[1];
const used=id=>pax(S.guests.filter(g=>g.t===id));
const GST=[["buy","To buy"],["bought","Bought"],["ready","Decorated"]];
const tray=(st,n)=>`<svg class="tray ${st}" viewBox="0 0 44 32" role="img" aria-label="${esc(n)}"><title>${esc(n)}</title><ellipse cx="22" cy="27" rx="20" ry="4.5" class="tb"/><path d="M7 26Q7 7 22 7Q37 7 37 26Z" class="td"/><circle cx="22" cy="5" r="2.6" class="tk"/></svg>`;
function renderGifts(){
  const card=g=>{const n=g.items.length,d=g.items.filter(i=>i.done).length;return`<article class="bk ${g.st}">
    <div class="bkh">${tray(g.st,g.n)}<input class="bkn" type="text" id="x-${g.id}-n" data-x="${g.id}" data-f="n" value="${esc(g.n)}" aria-label="Basket name"><button class="x" data-del="gifts" data-id="${g.id}" aria-label="Delete basket">×</button></div>
    <div class="bkm"><select id="x-${g.id}-st" data-x="${g.id}" data-f="st" aria-label="Status" class="gs ${g.st}">${GST.map(([k,l])=>`<option value="${k}"${g.st===k?" selected":""}>${l}</option>`).join("")}</select><input class="n" inputmode="numeric" id="x-${g.id}-c" data-x="${g.id}" data-f="c" value="${g.c?(+g.c).toLocaleString("en-MY"):""}" placeholder="Cost" aria-label="Cost"></div>
    <div class="bkc"><span class="sm mut">Inside</span><span class="sm ${n&&d===n?"ok":"mut"}">${n?`${d} of ${n} ready`:"Empty"}</span></div>
    <ul class="bki">${g.items.map(i=>`<li class="${i.done?"done":""}"><input type="checkbox" data-yt="${g.id}" data-yi="${i.id}" ${i.done?"checked":""} aria-label="Ready"><input type="text" id="y-${i.id}" data-y="${g.id}" data-yi="${i.id}" value="${esc(i.t)}" aria-label="Item"><button class="x" data-ydel="${g.id}" data-yi="${i.id}" aria-label="Remove item">×</button></li>`).join("")}</ul>
    <form class="bka" data-ybasket="${g.id}"><input type="text" id="ya-${g.id}" placeholder="Add what's inside" required aria-label="Add item to ${esc(g.n)}"><button aria-label="Add item">Add</button></form></article>`};
  const col=(sd,h,sub)=>{const ls=S.gifts.filter(g=>g.s===sd),rd=ls.filter(g=>g.st==="ready").length,cost=ls.reduce((a,g)=>a+(+g.c||0),0),it=ls.flatMap(g=>g.items);
    return`<div class="gcol z${sd}"><header><div><h3>${h}</h3><span class="sm mut">${sub}</span></div><div class="gbig"><b>${ls.length}</b><span class="sm">baskets</span></div></header>
    <div class="trays">${ls.map(g=>tray(g.st,g.n)).join("")||`<span class="sm mut">No baskets yet</span>`}</div>
    <div class="sm mut" style="margin-bottom:10px">${rd} of ${ls.length} decorated · ${it.filter(i=>i.done).length} of ${it.length} items ready · ${rm(cost)} spent</div>
    <div class="bks">${ls.map(card).join("")}</div>
    <form class="add" data-gside="${sd}"><input type="text" id="xa-${sd}" placeholder="New basket, e.g. Kain songket" required><button>Add basket</button></form></div>`};
  $("#gx").innerHTML=col("G","From the groom's side","Berian taken to the bride's family")+col("B","From the bride's side","Return gifts for the groom's family");
  const all=S.gifts.length,rd=S.gifts.filter(g=>g.st==="ready").length;$("#gxsum").textContent=`${rd} of ${all} baskets decorated`;
}
// side pax limits: S.slim.B / S.slim.G (null = takes the rest of the total)
function sideLim(s){const o=S.slim||{},t=s==="B"?"G":"B";if(o[s]!=null)return o[s];return o[t]!=null?Math.max(0,S.limit-o[t]):null}
function renderMix(){
  if(document.activeElement!==$("#lim"))$("#lim").value=S.limit;
  for(const s of["B","G"]){const el=$("#lim"+s),fx=S.slim[s]!=null,L=sideLim(s);if(document.activeElement!==el)el.value=fx?S.slim[s]:"";el.placeholder=L!=null?`${L} (rest)`:"No limit";el.classList.toggle("auto",!fx&&L!=null)}
  const inv=S.guests.filter(g=>g.r!=="no"),B=pax(inv.filter(g=>g.s==="B")),G=pax(inv.filter(g=>g.s==="G")),all=B+G;
  const cell=(s,k)=>pax(inv.filter(g=>g.s===s&&g.fam===k));const std=k=>FAM0.some(f=>f[0]===k);const mx=Math.max(1,...FAMS().flatMap(([k])=>[cell("B",k),cell("G",k)]));
  const col=(s,l,c)=>`<div><h3>${l}</h3>${FAMS().map(([k,fl])=>{const v=cell(s,k);if(!v&&!std(k))return"";return`<div class="fr"><span>${esc(fl)}</span><div class="bar"><i style="width:${v/mx*100}%;background:${c}"></i></div><span class="num">${v}</span></div>`}).join("")}</div>`;
  const yes=pax(S.guests.filter(g=>g.r==="yes")),may=pax(S.guests.filter(g=>g.r==="maybe")),no=pax(S.guests.filter(g=>g.r==="no")),L=Math.max(S.limit,all)||1;
  const sl=(s,v)=>{const L=sideLim(s);if(L==null)return"";const over=v-L;return`<span class="sl ${over>0?"late":"mut"}">of ${L}${S.slim[s]!=null?" fixed":""} · ${over>0?`${over} over`:`${-over} to spare`}</span><span class="slbar"><i style="width:${Math.min(100,L?v/L*100:100)}%;background:${over>0?"var(--warn)":s==="B"?"var(--blush)":"var(--ol)"}"></i></span>`};
  const both=S.slim.B!=null&&S.slim.G!=null&&S.slim.B+S.slim.G!==S.limit;
  $("#mix").innerHTML=`<div><div class="mixtop"><div><b>${B}</b>Bride's side${sl("B",B)}</div><div style="text-align:right"><b>${G}</b>Groom's side${sl("G",G)}</div></div>${both?`<p class="sm late" style="margin:6px 0 0">Side limits add up to ${S.slim.B+S.slim.G}, but the guest limit is ${S.limit}.</p>`:""}
   <div class="split">${all?`<i style="flex:${B};background:var(--blush)"></i><i style="flex:${G};background:var(--ol)"></i>`:""}</div>
   <div class="mixcols">${col("B","Bride's side by family","var(--blush)")}${col("G","Groom's side by family","var(--ol)")}</div></div>
   <div class="meters"><div class="mt"><div class="row"><span>Invited against limit</span><b class="${all>S.limit?"late":""}">${all} / ${S.limit}</b></div><div class="bar"><i style="width:${all/L*100}%;background:var(--ol)"></i></div><div class="sm ${all>S.limit?"late":"mut"}">${all>S.limit?`${all-S.limit} pax over the limit`:`${S.limit-all} pax to spare`} · ${S.guests.length} entries</div></div>
   <div class="mt"><div class="row"><span>RSVP</span><b>${yes} attending</b></div><div class="bar">${[[yes,"var(--ol)"],[may,"var(--sage)"],[no,"var(--blush)"]].map(([v,c])=>`<i style="width:${v/((yes+may+no)||1)*100}%;background:${c}"></i>`).join("")}</div><div class="sm mut">${yes} attending · ${may} not replied · ${no} can't make it (pax)</div></div></div>`;
}
function renderSeating(){
  const coming=S.guests.filter(g=>g.r!=="no");
  $("#seatsum").textContent=`${S.tables.length} tables · ${S.tables.reduce((s,t)=>s+(+t.cap||0),0)} seats · ${pax(coming)} pax coming`;
  const tb=t=>{const gs=S.guests.filter(g=>g.t===t.id),dots=gs.flatMap(g=>Array.from({length:+g.x||1},(_,k)=>({g,k}))),cap=Math.max(+t.cap||0,dots.length);
    const seats=Array.from({length:cap},(_,i)=>{const d=dots[i];return`<span class="st8 ${d?d.g.s:""}${d&&d.k?" more":""}" style="--a:${i*360/cap-90}deg" title="${d?esc(d.g.n):"Empty seat"}">${d&&!d.k?esc(ini(d.g.n)):""}</span>`}).join("");
    return`<div class="tbl${pick?(pick.has(t.id)?" picked":" pickable"):t.id===sel?" sel":""}" tabindex="0" data-tbl="${t.id}"${pick?` role="checkbox" aria-checked="${pick.has(t.id)}"`:""}>${pick?`<span class="tick" aria-hidden="true">${pick.has(t.id)?"✓":""}</span>`:""}<div class="disc"><b>${esc(t.n)}</b><small class="${dots.length>t.cap?"late":""}">${dots.length}/${t.cap}</small></div>${seats}</div>`};
  const zone=(sd,l)=>{const ts=S.tables.filter(t=>(t.sd||"")===sd);return ts.length||sd?`<div class="zone ${sd?"z"+sd:"zC"}"><header><h3>${l} <span class="mut sm">${ts.length} table${ts.length===1?"":"s"} · ${ts.reduce((a,t)=>a+used(t.id),0)}/${ts.reduce((a,t)=>a+(+t.cap||0),0)} seats</span></h3><span class="zbtns">${pick?(ts.length?`<button type="button" class="zadd" data-pall="${sd||"C"}">${ts.every(t=>pick.has(t.id))?"Unselect all":"Select all"}</button>`:""):`${ts.some(t=>GENERIC.test(t.n))?`<button type="button" class="zadd" data-zren="${sd||"C"}" title="Rename Table/Bride/Groom/Centre N tables in order">Renumber</button>`:""}<button type="button" class="zadd" data-zadd="${sd||"C"}">+ Add table</button>`}</span></header><div class="tg">${ts.map(tb).join("")||`<p class="sm mut">No tables on this side yet.</p>`}</div></div>`:""};
  renderPick();
  $("#floor").innerHTML=`<div class="stage">${STAGE}<p class="sm"><b>Pelamin</b> · ${esc(S.info.names||"Bride & groom")} sit here for the bersanding</p></div>${zone("","Centre, in front of the pelamin")}<div class="zones">${zone("B","Bride's side of the hall")}${zone("G","Groom's side of the hall")}</div>`;
  const t=S.tables.find(x=>x.id===sel);
  $("#tpanel").innerHTML=t?`<div style="display:grid;grid-template-columns:minmax(0,1fr) 5.5em;gap:8px"><label class="sm mut">Table name<input type="text" id="tn" data-t="${t.id}" data-f="n" value="${esc(t.n)}" style="width:100%"></label><label class="sm mut">Seats<input id="tc" type="number" min="1" max="20" data-t="${t.id}" data-f="cap" value="${t.cap}" style="width:100%"></label></div>
    <h3 style="margin-top:14px">Seated here <span class="mut">${used(t.id)}/${t.cap}</span></h3>
    <div class="chips">${S.guests.filter(g=>g.t===t.id).map(g=>`<span class="chip" draggable="true" data-g="${g.id}"><i class="${g.s}"></i>${esc(g.n)}${g.x>1?`<span class="pax">${g.x}</span>`:""}<button class="ghost" data-unseat="${g.id}" aria-label="Remove ${esc(g.n)}">Remove</button></span>`).join("")||`<span class="sm mut">Empty. Seat guests from the list below.</span>`}</div>
    <div class="add" style="justify-content:space-between;align-items:end"><label class="sm mut" style="display:grid">Place in hall<select id="tsd" data-t="${t.id}" data-f="sd"><option value=""${!t.sd?" selected":""}>Centre</option><option value="B"${t.sd==="B"?" selected":""}>Bride's side</option><option value="G"${t.sd==="G"?" selected":""}>Groom's side</option></select></label><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="ghost" data-tempty="${t.id}" ${used(t.id)?"":"disabled"}>Empty table</button><button class="ghost" data-del="tables" data-id="${t.id}">Delete table</button></span></div>`
    :`<p class="mut sm">Tap a table to edit it.</p>`;
  renderUnseat();
}
function renderPick(){const bar=$("#pickbar"),pb=$("#pickmode");if(pick)for(const id of[...pick])if(!S.tables.some(t=>t.id===id))pick.delete(id);
  pb.textContent=pick?"Done selecting":"Select tables";pb.setAttribute("aria-pressed",!!pick);bar.hidden=!pick;if(!pick)return;
  const n=pick.size,seated=S.guests.filter(g=>g.t&&pick.has(g.t)),empty=S.tables.filter(t=>!used(t.id)).length;
  bar.innerHTML=`<span class="pk__l"><b>${n} table${n===1?"":"s"} selected</b>${seated.length?` <span class="sm mut">· ${pax(seated)} pax seated at them</span>`:n?` <span class="sm mut">· all empty</span>`:` <span class="sm mut">· tap tables to select</span>`}</span>
    <span class="pk__b"><button type="button" class="ghost" data-pk="all">${n===S.tables.length&&n?"Unselect all":"Select all"}</button><button type="button" class="ghost" data-pk="empty" ${empty?"":"disabled"}>Select empty (${empty})</button><button type="button" class="warnb" id="pickdel" ${n?"":"disabled"}>Delete ${n||""} table${n===1?"":"s"}</button><button type="button" class="ghost" data-pk="done">Done</button></span>`;
}
function unseatList(){const q=$("#uq").value.toLowerCase(),s=$("#us").value,f=$("#uf").value;return S.guests.filter(g=>g.r!=="no"&&!g.t&&(!q||g.n.toLowerCase().includes(q))&&(!s||g.s===s)&&(!f||g.fam===f))}
function renderUnseat(){
  const all=S.guests.filter(g=>g.r!=="no"&&!g.t),ls=unseatList(),t=S.tables.find(x=>x.id===sel),free=t?t.cap-used(t.id):0;
  $("#ucount").textContent=`${ls.length} of ${all.length} entries · ${pax(all)} pax`;
  $("#unseat").innerHTML=ls.slice(0,60).map(g=>`<span class="chip" draggable="true" data-g="${g.id}"><i class="${g.s}"></i>${esc(g.n)}${g.x>1?`<span class="pax">${g.x}</span>`:""}${t?`<button data-seat="${g.id}" ${(+g.x||1)>free?"disabled":""} aria-label="Seat ${esc(g.n)} at ${esc(t.n)}">Seat</button>`:""}</span>`).join("")+(ls.length>60?`<span class="sm mut">+${ls.length-60} more. Search or filter to narrow.</span>`:"")||`<span class="sm mut">${all.length?"No one matches.":"Everyone coming has a seat."}</span>`;
  $("#fill").disabled=!t||free<=0||!ls.length;$("#fill").textContent=t?`Fill ${t.n} (${Math.max(free,0)} seats free)`:"Fill this table";
}
function guestList(){return S.guests.filter(g=>(!F.q||g.n.toLowerCase().includes(F.q))&&(!F.s||g.s===F.s)&&(!F.f||g.fam===F.f)&&(!F.r||g.r===F.r)&&(!F.t||(F.t==="none"?!g.t:g.t===F.t)))}
function renderGuests(){
  const ft=$("#ft"),fv=ft.value;ft.innerHTML=`<option value="">Any table</option><option value="none">Not seated</option>`+S.tables.map(t=>`<option value="${t.id}">${esc(t.n)}</option>`).join("");ft.value=S.tables.some(t=>t.id===fv)||fv==="none"?fv:"";F.t=ft.value;
  const tops=S.tables.map(t=>`<option value="${t.id}">${esc(t.n)}</option>`).join(""),rs={yes:"Attending",maybe:"Not replied",no:"Can't make it"};
  const ls=guestList(),rows=ls.slice(0,shown);
  $("#gtab").innerHTML=rows.map(g=>`<tr><td><input type="text" id="g-${g.id}-n" data-g2="${g.id}" data-f="n" value="${esc(g.n)}" aria-label="Name"></td>
   <td><input class="n" type="number" min="1" max="99" id="g-${g.id}-x" data-g2="${g.id}" data-f="x" value="${+g.x||1}" aria-label="Pax" style="width:4.2em"></td>
   <td><select id="g-${g.id}-s" data-g2="${g.id}" data-f="s" aria-label="Side"><option value="B"${g.s==="B"?" selected":""}>Bride</option><option value="G"${g.s==="G"?" selected":""}>Groom</option></select></td>
   <td><select id="g-${g.id}-fam" data-g2="${g.id}" data-f="fam" aria-label="Family">${famOpts(g.fam)}</select></td>
   <td><select id="g-${g.id}-r" data-g2="${g.id}" data-f="r" aria-label="RSVP" class="${g.r==="no"?"late":""}">${Object.entries(rs).map(([k,v])=>`<option value="${k}"${g.r===k?" selected":""}>${v}</option>`).join("")}</select></td>
   <td><select id="g-${g.id}-t" data-g2="${g.id}" data-f="t" aria-label="Table"><option value="">Not seated</option>${g.t?tops.replace(`value="${g.t}"`,`value="${g.t}" selected`):tops}</select></td><td><button class="x" data-del="guests" data-id="${g.id}" aria-label="Delete guest">×</button></td></tr>`).join("")||`<tr><td colspan="7" class="mut sm">${S.guests.length?"No guests match.":"No guests yet. Add them above, or paste a list with Add many at once."}</td></tr>`;
  $("#gshow").textContent=`Showing ${rows.length} of ${ls.length} entries (${pax(ls)} pax)`;
  $("#more").hidden=ls.length<=shown;$("#clearg").hidden=!S.guests.length;
}
function renderVendors(){
  const cat=k=>(CATS.find(c=>c[0]===k)||CATS[7]);
  $("#vc").innerHTML=CATS.map(([k,l])=>`<option value="${k}">${l}</option>`).join("");
  const n=S.vendors.length,cnt=VST.map(([k,l,c])=>({k,l,c,v:S.vendors.filter(v=>v.st===k).length}));
  $("#vcount").textContent=`${cnt[2].v+cnt[3].v} of ${n} booked`;
  $("#vsum").innerHTML=n?cnt.filter(x=>x.v).map(x=>`<i style="flex:${x.v};background:${x.c}" title="${x.l}: ${x.v}">${x.v} ${x.l.toLowerCase()}</i>`).join(""):`<i style="flex:1;background:var(--panel);color:var(--mut)">No vendors yet</i>`;
  const order=k=>VST.findIndex(x=>x[0]===k);
  $("#vlist").innerHTML=S.vendors.slice().sort((a,b)=>CATS.indexOf(cat(a.c))-CATS.indexOf(cat(b.c))||order(a.st)-order(b.st)).map(v=>{const st=VST.find(x=>x[0]===v.st)||VST[0];return`<article class="vd" style="--k:${cat(v.c)[2]}">
   <div class="top"><input class="nm" type="text" id="v-${v.id}-n" data-v="${v.id}" data-f="n" value="${esc(v.n)}" aria-label="Vendor name"><button class="x" data-del="vendors" data-id="${v.id}" aria-label="Delete vendor">×</button></div>
   <div class="two"><select id="v-${v.id}-c" data-v="${v.id}" data-f="c" aria-label="Category">${CATS.map(([k,l])=>`<option value="${k}"${k===v.c?" selected":""}>${l}</option>`).join("")}</select>
   <select id="v-${v.id}-st" data-v="${v.id}" data-f="st" aria-label="Status" class="pill" style="--k:${st[2]}">${VST.map(([k,l])=>`<option value="${k}"${k===v.st?" selected":""}>${l}</option>`).join("")}</select></div>
   <div class="two"><input type="text" id="v-${v.id}-who" data-v="${v.id}" data-f="who" value="${esc(v.who)}" placeholder="Contact person" aria-label="Contact person"><input type="text" id="v-${v.id}-ph" data-v="${v.id}" data-f="ph" value="${esc(v.ph)}" placeholder="Phone or email" aria-label="Phone or email"></div>
   <input type="text" id="v-${v.id}-note" data-v="${v.id}" data-f="note" value="${esc(v.note)}" placeholder="Notes" aria-label="Notes" class="sm"></article>`}).join("")||`<p class="mut">No vendors yet. Add your first below.</p>`;
}
function renderNotes(){
  $("#ng").innerHTML=TAGS.map(([t])=>`<option>${t}</option>`).join("");
  $("#notes").innerHTML=S.notes.slice().reverse().map(n=>{const c=(TAGS.find(x=>x[0]===n.tag)||TAGS[4])[1];return`<article class="note" style="--t:${c}"><header><span><b style="color:var(--ink);font-weight:600">${esc(n.tag)}</b> · ${esc(fmtD(n.d))}</span><button class="x" data-del="notes" data-id="${n.id}" aria-label="Delete note">×</button></header><p>${esc(n.t)}</p></article>`}).join("")||`<p class="mut">No remarks yet.</p>`;
}
function renderSave(){$("#undo").disabled=!hist.length}
/** Viewers: every field read-only, except searching and filtering. */
function lockRO(){if(!RO())return;document.querySelectorAll("#app input,#app select,#app textarea").forEach(e=>{if(!e.classList.contains("keep"))e.disabled=true});document.querySelectorAll("#app [draggable]").forEach(e=>e.draggable=false)}
/* ---------- Sharing (owner) ---------- */
let shares=[],members=[];
const shareUrl=t=>location.href.split(/[?#]/)[0]+"?s="+encodeURIComponent(t);
async function loadShare(){try{[shares,members]=await Promise.all([SK.Repo.listPlannerShares(pid),SK.Repo.listPlannerMembers(pid)])}catch(e){console.error(e);$("#sh-msg").textContent="Couldn't load sharing. Check your connection."}renderShare()}
function renderShare(){
  const row=(rl,l,d)=>{const t=shares.find(x=>x.role===rl);return`<div class="shr"><div><b>${l}</b><span class="sm mut">${d}</span></div>
    ${t?`<div class="shl"><input readonly class="keep" value="${esc(shareUrl(t.token))}" id="shu-${rl}" aria-label="${l} link"><button type="button" data-sh="copy" data-t="${esc(t.token)}" data-r="${rl}">Copy</button><button type="button" class="ghost" data-sh="off" data-t="${esc(t.token)}">Turn off</button></div>`
      :`<div class="shl"><button type="button" class="ghost" data-sh="make" data-r="${rl}">Create link</button></div>`}</div>`};
  $("#sh-links").innerHTML=row("view","Can view","They see everything but can't change it.")+row("edit","Can edit","They can change anything, like you.")+row("seat","Seating only","They see the hall plan and who sits where, and can't change it. No budget, vendors, gifts, checklist or remarks.");
  $("#sh-people").innerHTML=members.length?members.map(m=>`<li><span><b>${esc(m.name||m.email||"Someone")}</b><span class="sm mut">${esc(m.email||"")}</span></span>
    <select data-mrole="${esc(m.uid)}" aria-label="Access for ${esc(m.name||m.email)}"><option value="view"${m.role==="view"?" selected":""}>Can view</option><option value="edit"${m.role==="edit"?" selected":""}>Can edit</option><option value="seat"${m.role==="seat"?" selected":""}>Seating only</option></select>
    <button type="button" class="ghost" data-mrm="${esc(m.uid)}">Remove</button></li>`).join(""):`<li class="mut sm">No one yet. Send a link above.</li>`;
}
async function shareAct(e){const b=e.target.closest("button[data-sh],button[data-mrm]");if(!b)return;const d=b.dataset,R=SK.Repo;b.disabled=true;$("#sh-msg").textContent="";
  try{
    if(d.sh==="make"){if(dirty||!S)await saveNow();if(d.r==="seat")await saveSeat(true);const t=await R.createPlannerShare(pid,d.r);shares.push({token:t,role:d.r})}
    else if(d.sh==="off"){await R.deletePlannerShare(d.t);shares=shares.filter(x=>x.token!==d.t);$("#sh-msg").textContent="Link turned off. People who already joined keep access until you remove them."}
    else if(d.sh==="copy"){const u=shareUrl(d.t);try{await navigator.clipboard.writeText(u);$("#sh-msg").textContent="Link copied."}catch(_){const i=$("#shu-"+d.r);i.select();$("#sh-msg").textContent="Select the link and copy it."}}
    else if(d.mrm){await R.removePlannerMember(pid,d.mrm);members=members.filter(m=>m.uid!==d.mrm)}
  }catch(err){console.error(err);$("#sh-msg").textContent="That didn't work. Check your connection and try again."}
  b.disabled=false;renderShare()}
async function roleAct(e){const el=e.target.closest("[data-mrole]");if(!el)return;try{await SK.Repo.setPlannerMemberRole(pid,el.dataset.mrole,el.value);const m=members.find(x=>x.uid===el.dataset.mrole);if(m)m.role=el.value;$("#sh-msg").textContent="Access updated."}catch(err){$("#sh-msg").textContent="Couldn't change access.";renderShare()}}

function render(){const f=document.activeElement?.id;renderHead();renderOverview();renderBudget();renderTasks();renderVendors();renderGifts();renderMix();renderSeating();renderGuests();renderNotes();renderSave();fillFamSels();renderBulk();lockRO();if(f&&document.getElementById(f)&&document.activeElement!==document.getElementById(f))document.getElementById(f).focus()}

const find=(k,id)=>S[k].find(o=>o.id===id);
document.addEventListener("change",e=>{const el=e.target,d=el.dataset,v=el.value;
  if(["names","date","venue"].includes(el.id))return commit(()=>S.info[el.id]=v);
  if(el.id==="bud")return commit(()=>S.budget=num(v));
  if(d.b&&d.f==="vd"&&v==="+new"){const i=find("items",d.b),n=(prompt("Vendor name",i.n)||"").trim();if(!n){el.value=i.vd||"";return}
    return commit(()=>{const vd={id:nid("v"),n,c:i.c,who:"",ph:"",st:"enquiring",note:""};S.vendors.push(vd);i.vd=vd.id})}
  if(d.b)return commit(()=>{const i=find("items",d.b);i[d.f]=["e","a","p"].includes(d.f)?num(v):d.f==="n"||d.f==="note"?v.replace(/\s*\n\s*/g," ").trim()||(d.f==="n"?i.n:""):v});
  if(d.v)return commit(()=>find("vendors",d.v)[d.f]=v);
  if(d.yt)return commit(()=>{find("gifts",d.yt).items.find(i=>i.id===d.yi).done=el.checked});
  if(d.y)return commit(()=>{find("gifts",d.y).items.find(i=>i.id===d.yi).t=v});
  if(d.x)return commit(()=>{const g=find("gifts",d.x);g[d.f]=d.f==="c"?num(v):v});
  if(el.id==="cur")return commit(()=>S.cur=v);
  if(d.tog)return commit(()=>{const t=find("tasks",d.tog);t.done=el.checked});
  if(d.k)return commit(()=>find("tasks",d.k)[d.f]=v);
  if(el.id==="th")return commit(()=>find("tables",d.t).head=el.checked);
  if(d.t)return commit(()=>{const t=find("tables",d.t);t[d.f]=d.f==="cap"?Math.max(1,Math.min(20,Math.round(num(v))||1)):v});
  if(d.g2)return commit(()=>{const g=find("guests",d.g2);g[d.f]=d.f==="t"?(v||null):d.f==="x"?Math.max(1,Math.min(99,Math.round(num(v))||1)):v;if(d.f==="r"&&v==="no")g.t=null});
  if(el.id==="lim")return commit(()=>S.limit=Math.max(1,Math.round(num(v))||600));
  if(el.id==="limB"||el.id==="limG")return commit(()=>{const s=el.id.slice(3),t=String(v).trim();S.slim[s]=t===""?null:Math.max(0,Math.min(S.limit,Math.round(num(t))||0))});
  if(["fs","ff","fr","ft"].includes(el.id)){F[el.id[1]]=v;shown=100;return renderGuests()}
  if(el.id==="us"||el.id==="uf")return renderUnseat();
});
document.addEventListener("click",e=>{const b=e.target.closest("button,[data-tbl]");if(!b)return;const d=b.dataset;
  if(d.del)return commit(()=>{S[d.del]=S[d.del].filter(o=>o.id!==d.id);if(d.del==="tables"){S.guests.forEach(g=>{if(g.t===d.id)g.t=null});sel=S.tables[0]?.id}});
  if(d.ydel)return commit(()=>{const g=find("gifts",d.ydel);g.items=g.items.filter(i=>i.id!==d.yi)});
  if(d.zadd)return commit(()=>{const t=newTable(d.zadd==="C"?"":d.zadd);sel=t.id});
  if(d.zren)return commit(()=>{const sd=d.zren==="C"?"":d.zren,pre=ZPRE[sd];const gen=S.tables.filter(t=>(t.sd||"")===sd&&GENERIC.test(t.n));gen.forEach(t=>t.n="\u0000");let n=1;
    for(const t of gen){while(S.tables.some(x=>x.n.toLowerCase()===`${pre} ${n}`.toLowerCase()))n++;t.n=`${pre} ${n}`;n++}});
  if(d.tempty)return commit(()=>S.guests.forEach(g=>{if(g.t===d.tempty)g.t=null}));
  if(d.seat)return commit(()=>find("guests",d.seat).t=sel);
  if(d.unseat)return commit(()=>find("guests",d.unseat).t=null);
  if(d.f&&b.closest("#flt")){filt=d.f;return renderTasks()}
  if(d.pall)return(()=>{const sd=d.pall==="C"?"":d.pall,ts=S.tables.filter(t=>(t.sd||"")===sd),on=ts.every(t=>pick.has(t.id));ts.forEach(t=>on?pick.delete(t.id):pick.add(t.id));renderSeating()})();
  if(d.pk){if(d.pk==="done")pick=null;else if(d.pk==="all"){const on=pick.size===S.tables.length;pick=new Set(on?[]:S.tables.map(t=>t.id))}else if(d.pk==="empty")pick=new Set(S.tables.filter(t=>!used(t.id)).map(t=>t.id));return renderSeating()}
  if(d.tbl&&pick){pick.has(d.tbl)?pick.delete(d.tbl):pick.add(d.tbl);return renderSeating()}
  if(d.tbl){sel=d.tbl;renderSeating();if(innerWidth<900)$("#tpanel").scrollIntoView({behavior:"smooth",block:"nearest"})}
});
document.addEventListener("input",e=>{if(e.target.matches?.("textarea.grow"))grow(e.target)});
// reorder budget items: drag the handle (mouse or touch), or arrow keys on it
function moveItem(id,to){const from=S.items.findIndex(i=>i.id===id);if(from<0||to===from||to===from+1||to<0||to>S.items.length)return;
  commit(()=>{const [it]=S.items.splice(from,1);S.items.splice(to>from?to-1:to,0,it)})}
let bDrag=null;
document.addEventListener("pointerdown",e=>{const h=e.target.closest?.(".bh");if(!h||RO())return;e.preventDefault();try{h.setPointerCapture(e.pointerId)}catch(_){}
  bDrag={id:h.dataset.bh,row:h.closest("tr"),to:null};bDrag.row.classList.add("dragging");document.body.classList.add("bdrag")});
document.addEventListener("pointermove",e=>{if(!bDrag)return;const rows=[...document.querySelectorAll("#btab tbody tr")];rows.forEach(r=>r.classList.remove("dropb","dropa"));
  let to=rows.length;for(let k=0;k<rows.length;k++){const b=rows[k].getBoundingClientRect();if(e.clientY<b.top+b.height/2){to=k;break}}
  bDrag.to=to;if(to<rows.length)rows[to].classList.add("dropb");else rows[rows.length-1]?.classList.add("dropa");
  const sc=document.scrollingElement,m=60;if(e.clientY<m)sc.scrollTop-=12;else if(e.clientY>innerHeight-m)sc.scrollTop+=12});
const endDrag=()=>{if(!bDrag)return;const d=bDrag;bDrag=null;document.body.classList.remove("bdrag");document.querySelectorAll("#btab tr").forEach(r=>r.classList.remove("dragging","dropb","dropa"));if(d.to!=null)moveItem(d.id,d.to)};
document.addEventListener("pointerup",endDrag);document.addEventListener("pointercancel",()=>{if(bDrag)bDrag.to=null;endDrag()});
document.addEventListener("keydown",e=>{const h=e.target.closest?.(".bh");if(!h||RO()||!["ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();
  const id=h.dataset.bh,i=S.items.findIndex(x=>x.id===id);moveItem(id,e.key==="ArrowUp"?i-1:i+2);$(`[data-bh="${id}"]`)?.focus()});
let growT=0;addEventListener("resize",()=>{clearTimeout(growT);growT=setTimeout(()=>growAll(document),150)});document.fonts?.ready.then(()=>growAll(document));
document.addEventListener("keydown",e=>{if(e.target.matches?.("textarea.grow")&&e.key==="Enter"){e.preventDefault();e.target.blur();return}});
document.addEventListener("keydown",e=>{const t=e.target.closest?.("[data-tbl]");if(t&&(e.key==="Enter"||e.key===" ")&&e.target===t){e.preventDefault();t.click()}});
// drag a guest chip onto a table
document.addEventListener("dragstart",e=>{const c=e.target.closest?.("[data-g]");if(c)e.dataTransfer.setData("text/plain",c.dataset.g)});
document.addEventListener("dragover",e=>{const t=e.target.closest?.("[data-tbl]");if(t){e.preventDefault();t.classList.add("over")}});
document.addEventListener("dragleave",e=>{const t=e.target.closest?.("[data-tbl]");if(t&&!t.contains(e.relatedTarget))t.classList.remove("over")});
document.addEventListener("drop",e=>{if(!canWrite())return;const t=e.target.closest?.("[data-tbl]");if(!t)return;e.preventDefault();const id=e.dataTransfer.getData("text/plain");if(find("guests",id)){sel=t.dataset.tbl;commit(()=>find("guests",id).t=t.dataset.tbl)}});
$("#gq").addEventListener("input",e=>{F.q=e.target.value.toLowerCase();shown=100;renderGuests()});
$("#uq").addEventListener("input",renderUnseat);
document.addEventListener("submit",e=>{const y=e.target.closest("[data-ybasket]");if(y){e.preventDefault();const id=y.dataset.ybasket,t=$("#ya-"+id).value.trim();if(!t)return;commit(()=>find("gifts",id).items.push({id:nid("y"),t,done:false}));setTimeout(()=>$("#ya-"+id)?.focus());return}const f=e.target.closest("[data-gside]");if(!f)return;e.preventDefault();const sd=f.dataset.gside,n=$("#xa-"+sd).value.trim();if(!n)return;commit(()=>S.gifts.push({id:nid("x"),s:sd,n,c:0,st:"buy",items:[]}));setTimeout(()=>$("#xa-"+sd)?.focus())});
$("#more").addEventListener("click",()=>{shown+=100;renderGuests()});
$("#clearg").addEventListener("click",e=>{const b=e.currentTarget;if(!armed){armed=setTimeout(()=>{armed=0;b.textContent="Remove all guests"},4000);b.textContent=`Tap again to remove all ${S.guests.length}`;return}clearTimeout(armed);armed=0;b.textContent="Remove all guests";commit(()=>S.guests=[])});
$("#fill").addEventListener("click",()=>{const t=S.tables.find(x=>x.id===sel);if(!t)return;commit(()=>{let free=t.cap-used(t.id);for(const g of unseatList()){if(free<=0)break;if(g.x<=free){g.t=t.id;free-=g.x}}})});
/* ---------- Add many at once: paste names or rows from Excel / Google Sheets ---------- */
let bSide="B",bOv={},bMap={},bRows=[];
const FAMWORDS=[[/immediate|parents|ibu ?bapa|mak ?ayah|ibu & ayah/,"imm"],[/father|ayah|bapa|abah/,"father"],[/mother|\bibu\b|\bmak\b|\bmama\b/,"mother"],[/friend|kawan|rakan/,"friends"],[/work|kerja|office|pejabat|colleague/,"work"],[/neighbo|jiran/,"neigh"],[/\bother|lain/,"other"]];
const famWord=t=>{for(const[re,k]of FAMWORDS)if(re.test(t))return k;return""};
const sideWord=t=>/bride|perempuan|\bpp\b|isteri/.test(t)?"B":/groom|lelaki|\bpl\b|suami/.test(t)?"G":"";
function splitRow(l){if(l.includes("\t"))return l.split("\t");if(/^".*"|,/.test(l)&&l.split(",").length>2){const out=[];let cur="",q=false;for(const ch of l){if(ch==='"'){q=!q;continue}if(ch===","&&!q){out.push(cur);cur="";continue}cur+=ch}out.push(cur);return out}return[l]}
/** Text → rows {n,x,s,fam,label}. Headings like "Groom – mother's side:" switch the side/family for the lines under them. */
function parseBulk(){
  let side=bSide,fam=$("#bf").value||"father";const rows=[];
  for(const raw of $("#bt").value.split(/\r?\n/)){
    const cells=splitRow(raw).map(c=>c.trim());
    if(!cells.some(Boolean))continue;
    if(cells.length===1){
      const l=cells[0],h=l.match(/^(.{2,60}):\s*$/);
      if(h){const t=h[1].toLowerCase(),sd=sideWord(t),f=famWord(t);if(sd||f){if(sd&&sd!==side){side=sd;fam=$("#bf").value||"father"}if(f)fam=f;continue}}
      const m=l.match(/^(.*?)[,\s]+(\d{1,2})\s*(pax|orang)?$/i);
      const n=(m?m[1]:l).replace(/^\s*(?:[-•*]|\d+[.)])\s+/,"").replace(/[,\s]+$/,"");
      if(n)rows.push({n,x:m?Math.max(1,+m[2]):1,s:side,fam,label:""});continue;
    }
    // a spreadsheet row: name, then any of group label / pax / RSVP
    if(cells.length>2&&/^\d+$/.test(cells[0]))cells.shift(); // copied with row numbers
    const n=cells[0];if(!n||/^(name|nama|guest)s?$/i.test(n))continue;
    let x=1,label="";for(const c of cells.slice(1)){if(!c)continue;if(/^\d{1,3}$/.test(c))x=Math.max(1,+c);else if(!label)label=c}
    const t=label.toLowerCase(),sd=sideWord(t);
    rows.push({n,x,s:sd||side,fam:famWord(t)||fam,label:sd?"":label});
  }
  // groups from the sheet's side column: one choice per group
  for(const r of rows)if(r.label){const k=r.label.toLowerCase();if(!bMap[k])bMap[k]={label:r.label,s:bSide,fam:"new"};const g=bMap[k];r.s=g.s;r.fam=g.fam==="new"?"new:"+g.label:g.fam}
  rows.forEach((r,i)=>{const o=bOv[r.n.toLowerCase()+"|"+i];if(o)Object.assign(r,o)});
  return rows;
}
function renderBulk(){
  if(!$("#bprev"))return;
  document.querySelectorAll("#bseg button").forEach(b=>{const on=b.dataset.bside===bSide;b.classList.toggle("on",on);b.classList.toggle(b.dataset.bside==="B"?"b":"g",on);b.setAttribute("aria-pressed",String(on))});
  bRows=parseBulk();const live=bRows.filter(r=>!r.skip);
  const labels=[...new Set(bRows.filter(r=>r.label).map(r=>r.label.toLowerCase()))];
  const famSel=(v,attr)=>`<select ${attr} aria-label="Family">${v.startsWith("new:")?`<option value="${esc(v)}" selected>${esc(v.slice(4))} (new group)</option>`:""}${famOpts(v)}</select>`;
  $("#bmap").innerHTML=labels.length?`<h3>Groups in your list</h3><p class="sm mut">Choose which side each group belongs to. Its name is kept as a family group.</p>`+labels.map(k=>{const g=bMap[k],rs=bRows.filter(r=>r.label&&r.label.toLowerCase()===k&&!r.skip);
    return`<div class="bmr"><span><b>${esc(g.label)}</b><span class="sm mut">${rs.length} ${rs.length===1?"row":"rows"} · ${pax(rs)} pax</span></span><span class="sg"><button type="button" data-gm="${esc(k)}" data-v="B" class="${g.s==="B"?"on b":""}">Bride</button><button type="button" data-gm="${esc(k)}" data-v="G" class="${g.s==="G"?"on g":""}">Groom</button></span>${famSel(g.fam==="new"?"new:"+g.label:g.fam,`data-gmf="${esc(k)}"`)}</div>`}).join(""):"";
  const B=pax(live.filter(r=>r.s==="B")),G=pax(live.filter(r=>r.s==="G"));
  const inv=$("#br").value==="no"?[]:S.guests.filter(g=>g.r!=="no"),warn=[["B",B,"Bride's"],["G",G,"Groom's"]].map(([s,v,l])=>{const L=sideLim(s),now=pax(inv.filter(g=>g.s===s));return L!=null&&v&&now+v>L?`${l} side would be ${now+v} of ${L} (${now+v-L} over)`:""}).filter(Boolean);
  $("#bsum").innerHTML=live.length?`${live.length} entries · ${pax(live)} pax · Bride's side ${B} · Groom's side ${G}${warn.length?`<br><span class="late">${warn.join(" · ")}</span>`:""}`:"Nothing to add yet";
  $("#bprev").innerHTML=bRows.map((r,i)=>r.skip?"":`<li><span class="bn"><b>${esc(r.n)}</b>${r.label?`<span class="sm mut">${esc(r.label)}</span>`:""}</span><span class="pax">${r.x}</span>
    <span class="sg"><button type="button" data-bo="${i}" data-v="B" class="${r.s==="B"?"on b":""}">Bride</button><button type="button" data-bo="${i}" data-v="G" class="${r.s==="G"?"on g":""}">Groom</button></span>
    ${famSel(r.fam,`data-bof="${i}"`)}<button type="button" class="x" data-bx="${i}" aria-label="Leave out ${esc(r.n)}">×</button></li>`).join("");
  $("#bulkgo").disabled=!live.length;$("#bulkgo").textContent=live.length?`Add ${live.length} ${live.length===1?"entry":"entries"} (${pax(live)} pax)`:"Add guests";
}
const ovKey=i=>bRows[i].n.toLowerCase()+"|"+i;
$("#bt").addEventListener("input",()=>{bOv={};renderBulk()});
$("#bulk").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.bside){bSide=d.bside;Object.values(bMap).forEach(g=>g.s=bSide);bOv={}}
  else if(d.gm){bMap[d.gm].s=d.v;for(const k in bOv)delete bOv[k].s}
  else if(d.bo!=null){const k=ovKey(+d.bo);bOv[k]=Object.assign(bOv[k]||{},{s:d.v})}
  else if(d.bx!=null){const k=ovKey(+d.bx);bOv[k]=Object.assign(bOv[k]||{},{skip:true})}
  else if(d.ball){bRows.forEach((r,i)=>{const k=ovKey(i);bOv[k]=Object.assign(bOv[k]||{},{s:d.ball})})}
  else return;renderBulk()});
$("#bulk").addEventListener("change",e=>{const el=e.target,d=el.dataset;
  if(el.id==="bf"){bOv={};}
  else if(d.gmf){bMap[d.gmf].fam=el.value.startsWith("new:")?"new":el.value}
  else if(d.bof!=null){const k=ovKey(+d.bof);bOv[k]=Object.assign(bOv[k]||{},{fam:el.value})}
  else if(el.id==="bfile"){const f=el.files&&el.files[0];if(!f)return;f.text().then(t=>{$("#bt").value=t;bOv={};renderBulk()});el.value="";return}
  else return;renderBulk()});
$("#bulkgo").addEventListener("click",()=>{const live=bRows.filter(r=>!r.skip);if(!live.length)return;
  commit(()=>{const keyFor=v=>{if(!v.startsWith("new:"))return v;const l=v.slice(4).trim().slice(0,40),ex=FAMS().find(f=>f[1].toLowerCase()===l.toLowerCase());if(ex)return ex[0];const k=nid("f");S.famx.push([k,l]);return k};
    S.guests.push(...live.map(r=>({id:nid("g"),n:r.n.slice(0,80),x:r.x,s:r.s,fam:keyFor(r.fam),r:$("#br").value,t:null})))});
  $("#bt").value="";bOv={};bMap={};$("#bmsg").textContent=`Added ${live.length} entries (${pax(live)} pax).`;renderBulk()});
$("#badd").addEventListener("submit",e=>{e.preventDefault();const n=$("#bn").value.trim();if(!n)return;commit(()=>S.items.push({id:nid("b"),n,c:$("#bc").value,s:$("#bsd").value,e:num($("#be").value),a:0,p:0}));$("#bn").value=$("#be").value=""});
$("#tadd").addEventListener("submit",e=>{e.preventDefault();const t=$("#tt").value.trim();if(!t)return;commit(()=>S.tasks.push({id:nid("k"),ph:+$("#tp").value,t,d:$("#td").value,done:false}));$("#tt").value=""});
$("#gadd").addEventListener("submit",e=>{e.preventDefault();const n=$("#gn").value.trim();if(!n)return;commit(()=>S.guests.push({id:nid("g"),n,x:Math.max(1,Math.round(num($("#gx").value))||1),s:$("#gs").value,fam:$("#gf").value,r:$("#gr").value,t:null}));$("#gx").value=1;$("#gn").value=""});
$("#vadd").addEventListener("submit",e=>{e.preventDefault();const n=$("#vn").value.trim();if(!n)return;commit(()=>S.vendors.push({id:nid("v"),n,c:$("#vc").value,who:"",ph:$("#vp").value.trim(),st:"enquiring",note:""}));$("#vn").value=$("#vp").value=""});
$("#nadd").addEventListener("submit",e=>{e.preventDefault();const t=$("#nt").value.trim();if(!t)return;commit(()=>S.notes.push({id:nid("n"),tag:$("#ng").value,t,d:today()}));$("#nt").value=""});
const seatCap=()=>Math.max(1,Math.min(20,Math.round(num($("#tcap").value))||10));
/** Next free "Table N" name, so numbers don't repeat after deleting tables. */
const ZPRE={"":"Centre",B:"Bride",G:"Groom"};
const GENERIC=/^(table|bride|groom|centre|center)\s*\d+$/i;
function newTable(sd,name,cap){const has=x=>S.tables.some(t=>t.n.toLowerCase()===x.toLowerCase());if(!name){const pre=ZPRE[sd||""];let n=1;while(has(`${pre} ${n}`))n++;name=`${pre} ${n}`}const t={id:nid("t"),n:name,cap:cap||seatCap(),sd};S.tables.push(t);return t}
$("#addtbl").addEventListener("click",()=>{const n=Math.max(1,Math.min(80,Math.round(num($("#tcount").value))||1));commit(()=>{for(let i=0;i<n;i++){const t=newTable($("#tside").value);if(!i)sel=t.id}})});
/** Seat every unseated guest: own side of the hall first (immediate family in the centre), families together, new tables when full. */
function autoSeat(){
  const cap0=seatCap(),wait=S.guests.filter(g=>g.r!=="no"&&!g.t);if(!wait.length)return{seated:0,added:0,pax:0};
  const load={};S.tables.forEach(t=>load[t.id]=used(t.id));
  const key=g=>g.s+"|"+g.fam,groups={};wait.forEach(g=>(groups[key(g)]=groups[key(g)]||[]).push(g));
  const order=Object.values(groups).sort((a,b)=>(b[0].fam==="imm")-(a[0].fam==="imm")||a[0].s.localeCompare(b[0].s)||pax(b)-pax(a));
  let added=0,seated=0,px=0;
  for(const grp of order){
    const g0=grp[0],zones=g0.fam==="imm"?["",g0.s]:[g0.s],count={};
    const label=(FAM0.some(f=>f[0]===g0.fam)?(g0.s==="B"?"Bride":"Groom")+" · ":"")+famL(g0.fam);
    for(const g of grp.sort((a,b)=>b.x-a.x)){
      const inZone=S.tables.filter(t=>zones.includes(t.sd||"")).sort((a,b)=>zones.indexOf(a.sd||"")-zones.indexOf(b.sd||""));
      const free=t=>t.cap-load[t.id],fits=t=>free(t)>=g.x;
      const same=t=>S.guests.some(o=>o.t===t.id&&key(o)===key(g));
      let t=inZone.find(t=>same(t)&&fits(t))||inZone.find(t=>!load[t.id]&&fits(t))||inZone.find(fits);
      if(!t){const nth=S.tables.filter(x=>x.n.startsWith(label)).length+1;t=newTable(zones[0],`${label} ${nth}`.slice(0,40),Math.max(cap0,g.x));load[t.id]=0;added++}
      g.t=t.id;load[t.id]+=g.x;seated++;px+=g.x;
    }
  }
  return{seated,added,pax:px};
}
let armedSeats=0,pick=null,armedPick=0;
$("#autoseat").addEventListener("click",()=>{let r;commit(()=>{r=autoSeat()});$("#seatmsg").textContent=r&&r.seated?`Seated ${r.seated} ${r.seated===1?"entry":"entries"} (${r.pax} pax)${r.added?`, added ${r.added} table${r.added===1?"":"s"}`:""}. Undo puts everything back.`:"Everyone coming already has a seat."});
$("#clearseats").addEventListener("click",e=>{const b=e.currentTarget,n=S.guests.filter(g=>g.t).length;if(!n){$("#seatmsg").textContent="No one is seated yet.";return}
  if(!armedSeats){armedSeats=setTimeout(()=>{armedSeats=0;b.textContent="Clear all seats"},4000);b.textContent=`Tap again to unseat ${n}`;return}
  clearTimeout(armedSeats);armedSeats=0;b.textContent="Clear all seats";commit(()=>S.guests.forEach(g=>g.t=null));$("#seatmsg").textContent="All seats cleared. Undo brings them back."});
$("#pickmode").addEventListener("click",()=>{pick=pick?null:new Set();renderSeating()});
document.addEventListener("click",e=>{const b=e.target.closest("#pickdel");if(!b||!pick||!pick.size)return;const n=pick.size,seated=S.guests.filter(g=>g.t&&pick.has(g.t));
  if(seated.length&&!armedPick){armedPick=setTimeout(()=>{armedPick=0;renderPick()},4000);b.textContent=`Tap again: ${pax(seated)} pax lose their seat`;return}
  clearTimeout(armedPick);armedPick=0;const ids=new Set(pick);commit(()=>{S.tables=S.tables.filter(t=>!ids.has(t.id));S.guests.forEach(g=>{if(g.t&&ids.has(g.t))g.t=null});if(ids.has(sel))sel=S.tables[0]?.id});
  pick=new Set();renderSeating();$("#seatmsg").textContent=`Deleted ${n} table${n===1?"":"s"}${seated.length?`, ${pax(seated)} pax moved back to not seated`:""}. Undo brings them back.`});
$("#undo").addEventListener("click",()=>{if(!hist.length)return;S=JSON.parse(hist.pop());if(!S.tables.some(t=>t.id===sel))sel=S.tables[0]?.id;persist();render()});

const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const STARTER_ITEMS=[["Dewan hire","venue"],["Akad nikah at masjid","venue"],["Catering","food"],["Pelamin & deco","deco"],["Flowers","deco"],["Outfits","attire"],["Mak andam","attire"],["Photographer","photo"],["Videographer","photo"],["Berian baskets","gifts"],["Doorgifts","gifts"],["Kompang / entertainment","ent"],["Digital invitation (YourJemputan)","misc"]];
const STARTER_TASKS=[[0,"Set the date and total budget",-360],[0,"Book the dewan",-330],[0,"Book akad nikah slot at masjid",-300],[0,"Attend kursus pra-perkahwinan",-270],[1,"Book caterer after a food tasting",-240],[1,"Book photographer and videographer",-220],[1,"Choose pelamin vendor",-200],[1,"Submit permohonan nikah",-180],[2,"Order outfits",-150],[2,"Make-up trial with mak andam",-120],[2,"Order doorgifts",-110],[2,"Send the digital invitation",-90],[3,"Prepare berian baskets",-40],[3,"Confirm RSVP numbers with caterer",-30],[3,"Finalise seating plan",-21],[4,"Settle final vendor payments",-14],[4,"Collect outfits",-7],[5,"Akad nikah rehearsal",-2],[5,"Pack the day-of kit",-1]];
/** A fresh planner for an invitation: names, date and venue come from the invitation. */
function starter(p){
  const c=(p&&p.content)||{},cp=c.couple||{},dt=(c.details&&c.details.date)||"",ev=((c.events&&c.events.items)||[]).find(e=>e&&e.venue);
  const due=off=>{if(!/^\d{4}-\d\d-\d\d$/.test(dt))return"";const[y,m,d]=dt.split("-").map(Number);return ymd(new Date(y,m-1,d+off))};
  const tables=[["VIP: parents",10,""],["Bride's family 1",10,"B"],["Bride's family 2",10,"B"],["Groom's family 1",10,"G"],["Groom's family 2",10,"G"]].map(([n,cap,sd])=>({id:nid("t"),n,cap,sd}));
  return{v:2,info:{names:[cp.brideNick,cp.groomNick].filter(Boolean).join(" & ")||"Our wedding",date:dt,venue:ev?ev.venue:""},cur:"B$",budget:0,limit:600,
    items:STARTER_ITEMS.map(([n,cat])=>({id:nid("b"),n,c:cat,e:0,a:0,p:0})),
    tasks:STARTER_TASKS.map(([ph,t,off])=>({id:nid("k"),ph,t,d:due(off),done:false})),
    vendors:[],tables,guests:[],notes:[],
    gifts:SAMPLE.gifts.map(([sd,n,,,it])=>({id:nid("x"),s:sd,n,c:0,st:"buy",items:(it||[]).map(([t])=>({id:nid("y"),t,done:false}))}))};
}
function gate(kind,p,err){
  const G={signin:["Sign in to open your planner","Your wedding planner is saved to your YourJemputan account."],
    none:["Open the planner from your invitation","Choose an invitation on the Gold package, then open its planner from the studio."],
    missing:["We couldn't find this invitation","It may have been deleted, or it belongs to another account."],
    locked:["The wedding planner comes with Gold","Plan your budget, checklist, vendors, berian baskets, guests and seating in one place. Upgrade this invitation to the Gold package to use it. You only pay when you publish."],
    error:["The planner couldn't load","Check your connection and try again."],
    shared:["Sign in to open this planner","Someone shared their wedding planner with you. Sign in with Google to open it."],
    revoked:["This link no longer works","The owner may have turned it off or removed your access. Ask them for a new link."],
    nolocal:["Sharing works on the live site","Open this link on the YourJemputan website."],
    seatwait:["The seating plan isn't ready yet","Ask the couple to open their planner once, then open this link again."]}[kind];
  $("#gate-t").textContent=G[0];$("#gate-p").textContent=G[1]+(err?` (${String(err.code||err.message||err).slice(0,120)})`:"");
  const b=[];
  if(kind==="signin"||kind==="shared")b.push(`<button type="button" id="gate-signin">Sign in with Google</button>`);
  if(kind==="locked")b.push(`<a class="btn" href="studio.html?id=${encodeURIComponent(p.id)}">Upgrade in the studio</a>`);
  if(kind==="error")b.push(`<button type="button" onclick="location.reload()">Try again</button>`);
  if(kind==="shared"||kind==="revoked"||kind==="nolocal"||kind==="seatwait"){$("#gate-b").innerHTML=b.join("");$("#gate").hidden=false;$("#boot").remove();const si=$("#gate-signin");if(si)si.addEventListener("click",async()=>{try{await SK.Auth.signIn();location.reload()}catch(e){$("#gate-p").textContent=SK.Auth.message(e)}});return}
  if(kind==="none"||kind==="missing")b.push(`<a class="btn" href="studio.html">Open the studio</a>`);
  b.push(`<a class="btn ghost" href="planner.html?demo=1">See a sample planner</a>`);
  $("#gate-b").innerHTML=b.join("");
  $("#gate").hidden=false;$("#boot").remove();
  const si=$("#gate-signin");if(si)si.addEventListener("click",async()=>{try{await SK.Auth.signIn();location.reload()}catch(e){$("#gate-p").textContent=SK.Auth.message(e)}});
}
function start(){
  sel=S.tables[0]?.id;
  if(demo){$("#demo").hidden=false;$("#samplenote").hidden=false;$("#to-studio").href="index.html#packages";$("#to-studio").textContent="See packages"}
  else if(role!=="owner"){$("#to-studio").hidden=true;$("#ptag").textContent=`Shared by ${shareBy||"the couple"} · ${role==="edit"?"you can edit":role==="seat"?"seating plan only":"view only"}`;document.body.classList.toggle("ro",RO());document.body.classList.toggle("seatonly",role==="seat");setStatus(role==="seat"?"Seating plan · view only":RO()?"View only":"All changes saved")}
  else{$("#to-studio").href="studio.html?id="+encodeURIComponent(pid);setStatus("All changes saved");if(SK.Repo.mode==="cloud"){$("#share-btn").hidden=false;$("#share-btn2").hidden=false}}
  if(!demo&&SK.Repo.mode==="cloud"){try{role==="seat"?SK.Repo.watchSeating(pid,remoteSeat):SK.Repo.watchPlanner(pid,remote)}catch(e){console.error(e)}}
  document.title=(S.info.names?S.info.names+" · ":"")+(role==="seat"?"Seating plan":"Wedding planner")+" · YourJemputan";
  $("#app").hidden=false;render();$("#boot").remove();
}
async function boot(){
  let q=new URLSearchParams();try{q=new URLSearchParams(location.search)}catch(e){}
  demo=q.get("demo")==="1";
  if(demo){S=expand(SAMPLE);bump();norm();return start()}
  const{Auth,Repo,Plans}=SK;
  const tok=q.get("s");
  if(Auth&&Auth.enabled){await Auth.ready();if(!Auth.user)return gate(tok?"shared":"signin")}
  if(tok){
    if(!Auth||!Auth.enabled)return gate("nolocal");
    if(!Auth.user)return gate("shared");
    const sh=await Repo.getPlannerShare(tok);
    if(!sh)return gate("revoked");
    pid=sh.plannerId;shareBy=sh.ownerName||"";
    if(sh.ownerId===Auth.user.uid){location.replace("planner.html?id="+encodeURIComponent(pid));return}
    // keep the access the owner last set (they may have changed it since this link was made)
    let r=await Repo.myPlannerRole(pid);
    if(!r){try{await Repo.joinPlanner(pid,tok,sh.role)}catch(e){console.error(e);return gate("revoked")}r=sh.role}
    role=r;
    if(role==="seat"){let sd=null;try{sd=await Repo.getSeating(pid)}catch(e){console.error(e);return gate("revoked")}
      if(!sd.exists||!sd.state)return gate("seatwait");
      ownerId=sd.ownerId;S=seatState(sd.state);bump();norm();return start()}
    let doc=null;try{doc=await Repo.plannerDoc(pid)}catch(e){console.error(e);return gate("revoked")}
    if(!doc.exists||!doc.state)return gate("revoked");ownerId=doc.ownerId;S=doc.state.v===2?doc.state:expand(doc.state);bump();norm();
    return start();
  }
  pid=q.get("id")||Repo.getLastId();
  if(!pid)return gate("none");
  const p=await Repo.get(pid);
  if(!p)return gate("missing");
  if(!Plans.get(p.plan)||!Plans.has(p.plan,"planner"))return gate("locked",p);
  let st=null;
  try{st=await Repo.getPlanner(pid)}catch(e){console.error(e);return gate("error",null,e)}
  ownerId=Auth&&Auth.user?Auth.user.uid:null;
  S=st&&st.v===2?st:starter(p);bump();norm();
  start();
  if(!st)saveNow();
}
["gq","fs","ff","fr","ft","uq","us","uf"].forEach(i=>{const e=document.getElementById(i);if(e)e.classList.add("keep")});
const openShare=()=>{const d=$("#share");if(!d)return;renderShare();d.showModal?d.showModal():d.setAttribute("open","");loadShare()};
$("#share-btn").addEventListener("click",openShare);$("#share-btn2").addEventListener("click",openShare);
$("#share").addEventListener("click",e=>{if(e.target.closest("[data-close]")||e.target===e.currentTarget)$("#share").close();else shareAct(e)});
$("#share").addEventListener("change",roleAct);
boot().catch(e=>{console.error(e);gate("error",null,e)});
})();
