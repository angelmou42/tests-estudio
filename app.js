"use strict";
/* ===================== UTILIDADES ===================== */
const $ = id => document.getElementById(id);
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9ñ ]/g," ").replace(/\s+/g," ");
const shuffle = a => { a = a.slice(); for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const fmt = n => (Math.round(n*10)/10).toString().replace(".",",");
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function el(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})){
    if (k==="class") e.className=v; else if (k.startsWith("on")) e[k]=v; else if (v!==undefined && v!==null) e.setAttribute(k,v);
  }
  kids.flat().forEach(c => { if (c!==null && c!==undefined && c!==false) e.append(c instanceof Node?c:String(c)); });
  return e;
}

/* ===================== ALMACENAMIENTO (localStorage siempre en try/catch) ===================== */
const KEY_TEMAS = "tests-estudio:temas";
const store = {
  ok: (() => { try { const k="tests-estudio:test"; localStorage.setItem(k,"1"); localStorage.removeItem(k); return true; } catch(e){ return false; } })(),
  get(k, def){ try { const v = localStorage.getItem(k); return v===null?def:JSON.parse(v); } catch(e){ return def; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } }
};

/* ===================== VALIDACIÓN DE TEMAS ===================== */
const isStr = s => typeof s==="string" && s.trim()!=="";
/* Devuelve un tema limpio o lanza un Error con un mensaje claro. */
function validateTema(t){
  if (!t || typeof t!=="object" || Array.isArray(t)) throw new Error("no es un objeto de tema");
  const titulo = isStr(t.titulo) ? t.titulo.trim().slice(0,120) : "";
  if (!titulo) throw new Error("falta el título del tema");
  let bl = t.bloques;
  if (Array.isArray(bl)) { const o={}; bl.forEach(x=>{ if (x && isStr(x.id) && isStr(x.nombre)) o[x.id.trim()]=x.nombre.trim(); }); bl=o; }
  if (!bl || typeof bl!=="object") throw new Error("faltan los bloques");
  const bloques = {};
  Object.entries(bl).forEach(([k,v]) => { if (isStr(k) && isStr(v)) bloques[k.trim()] = v.trim(); });
  if (!Object.keys(bloques).length) throw new Error("no hay bloques válidos");
  const okTest = x => x && bloques[x.b]!==undefined && isStr(x.q) && Array.isArray(x.o) && x.o.length===4 && x.o.every(isStr)
    && new Set(x.o.map(norm)).size===4 && Number.isInteger(x.a) && x.a>=0 && x.a<4 && isStr(x.e);
  const okCorta = x => x && bloques[x.b]!==undefined && isStr(x.q) && Array.isArray(x.k) && x.k.length>0
    && x.k.every(g => Array.isArray(g) && g.length>0 && g.every(isStr) && g.some(w=>norm(w).trim()!=="")) && isStr(x.r);
  const rawT = Array.isArray(t.test)?t.test:[], rawC = Array.isArray(t.cortas)?t.cortas:[];
  const test = rawT.filter(okTest).map(x=>({b:x.b,q:x.q.trim(),o:x.o.map(s=>s.trim()),a:x.a,e:x.e.trim()}));
  const cortas = rawC.filter(okCorta).map(x=>({b:x.b,q:x.q.trim(),k:x.k.map(g=>g.map(s=>s.trim()).filter(Boolean)),r:x.r.trim()}));
  if (!test.length && !cortas.length) throw new Error("no contiene preguntas válidas");
  const used = new Set(test.concat(cortas).map(x=>x.b));
  Object.keys(bloques).forEach(k => { if (!used.has(k)) delete bloques[k]; });
  return {
    titulo, bloques, test, cortas,
    descripcion: isStr(t.descripcion) ? t.descripcion.trim().slice(0,300) : "",
    descartadas: (rawT.length-test.length) + (rawC.length-cortas.length)
  };
}

/* ===================== BIBLIOTECA ===================== */
/* Temas de la web: los cargan los archivos data/*.js enlazados en index.html.
   Temas importados: los añade el usuario desde un .json y se guardan en este navegador. */
const builtins = [];
(window.TEMAS_INCLUIDOS || []).forEach(t => {
  try { const v = validateTema(t); builtins.push({...v, id:t.id, builtin:true}); if (v.descartadas) console.warn(`«${v.titulo}»: ${v.descartadas} preguntas mal formadas descartadas`); }
  catch(e){ console.error("Tema incluido no válido:", t && t.titulo, e.message); }
});
let userTemas = [];
(function loadTemas(){
  const raw = store.get(KEY_TEMAS, []);
  if (!Array.isArray(raw)) return;
  raw.forEach(t => { try { const v = validateTema(t); userTemas.push({...v, id: isStr(t.id)?t.id:newId(), creado: t.creado||Date.now()}); } catch(e){ /* tema dañado: se ignora */ } });
})();
function newId(){ return "tema-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7); }
function saveTemas(){
  const ok = store.set(KEY_TEMAS, userTemas.map(({descartadas, ...t}) => t));
  if (!ok) $("storageWarn").textContent = "No se han podido guardar los temas importados en este navegador (almacenamiento lleno o bloqueado).";
  return ok;
}
const allTemas = () => builtins.concat(userTemas);
const findTema = id => allTemas().find(t => t.id===id);

function renderHome(){
  const list = $("temaList"); list.innerHTML = "";
  allTemas().forEach(t => list.appendChild(temaItem(t)));
  if (!store.ok) $("storageWarn").textContent = "Este navegador no permite guardar datos: los temas que importes se perderán al cerrar la página.";
}
function temaItem(t){
  const nB = Object.keys(t.bloques).length;
  const origen = t.builtin ? "" : " · Importado el "+new Date(t.creado).toLocaleDateString("es-ES");
  const h3 = el("h3", {}, t.titulo);
  const info = el("p", {class:"small"}, `${t.test.length} tipo test · ${t.cortas.length} cortas · ${nB} bloque${nB===1?"":"s"}${origen}`);
  const actions = el("div", {class:"actions"},
    el("button", {class:"main", onclick:()=>openTema(t.id)}, "Hacer test"),
    el("button", {class:"chip", onclick:()=>exportTemas([t], slug(t.titulo))}, "Exportar")
  );
  const item = el("div", {class:"tema"}, h3, t.descripcion?el("p",{class:"small"},t.descripcion):null, info, actions);
  if (!t.builtin){
    const ren = el("button", {class:"chip"}, "Renombrar");
    ren.onclick = () => {
      const inp = el("input", {class:"txt", value:t.titulo, maxlength:"120", "aria-label":"Nuevo nombre"});
      const save = () => { const v = inp.value.trim(); if (v){ t.titulo = v.slice(0,120); saveTemas(); } renderHome(); };
      inp.onkeydown = e => { if (e.key==="Enter") save(); if (e.key==="Escape") renderHome(); };
      h3.replaceWith(inp); inp.focus(); inp.select();
      actions.replaceChildren(el("button",{class:"main",onclick:save},"Guardar"), el("button",{class:"sec",onclick:renderHome},"Cancelar"));
    };
    const del = el("button", {class:"chip danger"}, "Borrar");
    let armed = null;
    del.onclick = () => {
      if (!armed){ del.textContent = "¿Seguro? Pulsa otra vez para borrar"; armed = setTimeout(()=>{ armed=null; del.textContent="Borrar"; }, 4000); return; }
      clearTimeout(armed);
      userTemas = userTemas.filter(x => x.id!==t.id); saveTemas(); renderHome();
      msg($("homeMsg"), "ok", `Se ha borrado «${t.titulo}».`);
    };
    actions.append(ren, del);
  }
  return item;
}
function msg(box, kind, text){ box.replaceChildren(el("div",{class:kind==="ok"?"okmsg":kind==="warn"?"warn":"err"}, text)); }
const slug = s => norm(s).trim().replace(/ /g,"-").slice(0,60) || "tema";

/* Exportar / importar (.json) */
function exportTemas(list, name){
  const data = { app:"tests-estudio", version:1, exportado:new Date().toISOString(),
    temas: list.map(t => ({ titulo:t.titulo, descripcion:t.descripcion||"", bloques:t.bloques, test:t.test, cortas:t.cortas })) };
  const blob = new Blob([JSON.stringify(data, null, 1)], {type:"application/json"});
  const a = el("a", {href:URL.createObjectURL(blob), download:name+".json"});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
async function importFiles(files){
  const ok = [], bad = [];
  for (const f of files){
    try {
      let data;
      try { data = JSON.parse(await f.text()); } catch(e){ throw new Error("no es un JSON válido"); }
      const list = Array.isArray(data) ? data : Array.isArray(data.temas) ? data.temas : [data];
      if (!list.length) throw new Error("no contiene temas");
      list.forEach((t,i) => {
        try { const v = validateTema(t); userTemas.push({...v, id:newId(), creado:Date.now()}); ok.push(v.titulo); }
        catch(e){ bad.push(`${f.name}${list.length>1?" (tema "+(i+1)+")":""}: ${e.message}`); }
      });
    } catch(e){ bad.push(`${f.name}: ${e.message}`); }
  }
  if (ok.length) saveTemas();
  renderHome();
  const box = $("homeMsg"); box.innerHTML = "";
  if (ok.length) box.appendChild(el("div",{class:"okmsg"}, `Importado${ok.length>1?"s":""}: ${ok.join(", ")}.`));
  if (bad.length) box.appendChild(el("div",{class:"err"}, "No se pudo importar: "+bad.join(" · ")));
}

/* ===================== NAVEGACIÓN ===================== */
const VIEWS = ["home","setup","quiz","result"];
const SUBTITLE = "Tests de autoevaluación: tipo test y preguntas cortas, con la explicación de cada respuesta.";
let tema = null;
function view(name){
  VIEWS.forEach(v => $(v).classList.toggle("hide", v!==name));
  $("navHome").classList.toggle("hide", name==="home");
  if (name==="home"){ $("title").textContent = "Tests de estudio"; $("subtitle").textContent = SUBTITLE; }
  else if (tema){ $("title").textContent = tema.titulo; $("subtitle").textContent = tema.descripcion || SUBTITLE; }
  window.scrollTo(0,0);
}
function goHome(){ renderHome(); view("home"); }
function openTema(id){
  tema = findTema(id); if (!tema) return;
  mode = "mix"; blocks = new Set(Object.keys(tema.bloques)); count = 20;
  render(); view("setup");
}

/* ===================== TEST ===================== */
let mode = "mix", blocks = new Set(), count = 20;
let deck = [], idx = 0, pts = 0, log = [];

function chips(box, items, isOn, onClick){
  box.innerHTML = "";
  items.forEach(([v,l]) => { const b=document.createElement("button"); b.className="chip"+(isOn(v)?" on":""); b.textContent=l; b.onclick=()=>{onClick(v); render();}; box.appendChild(b); });
}
function pool(){
  const t = tema.test.filter(x=>blocks.has(x.b)).map(x=>({...x,type:"test"}));
  const c = tema.cortas.filter(x=>blocks.has(x.b)).map(x=>({...x,type:"corta"}));
  return mode==="test"?t:mode==="corta"?c:t.concat(c);
}
function render(){
  const keys = Object.keys(tema.bloques);
  chips($("modes"),[["mix","Mixto"],["test","Tipo test"],["corta","Preguntas cortas"]],v=>v===mode,v=>mode=v);
  chips($("blocks"),[["all","Todos"],...Object.entries(tema.bloques)],v=>v==="all"?blocks.size===keys.length:blocks.has(v),v=>{
    if(v==="all") blocks = blocks.size===keys.length?new Set():new Set(keys);
    else blocks.has(v)?blocks.delete(v):blocks.add(v);
  });
  chips($("counts"),[[10,"10"],[20,"20"],[40,"40"],[0,"Todas"]],v=>v===count,v=>count=v);
  const n = pool().length;
  $("avail").textContent = n+" preguntas disponibles con esta selección.";
  $("start").disabled = n===0;
}
function start(list){
  deck = list || shuffle(pool()).slice(0, count||undefined);
  idx=0; pts=0; log=[];
  view("quiz");
  showQ();
}
function showQ(){
  const q = deck[idx];
  $("pos").textContent = "Pregunta "+(idx+1)+" de "+deck.length;
  $("score").textContent = "Puntos: "+fmt(pts);
  $("prog").style.width = (idx/deck.length*100)+"%";
  $("qtag").textContent = (q.type==="test"?"Tipo test":"Pregunta corta")+" · "+(tema.bloques[q.b]||q.b);
  $("qtext").textContent = q.q;
  $("feedback").innerHTML=""; $("qactions").innerHTML="";
  const body = $("qbody"); body.innerHTML="";
  if(q.type==="test"){
    const opts = shuffle(q.o.map((t,i)=>({t,ok:i===q.a})));
    opts.forEach(o=>{ const b=document.createElement("button"); b.className="opt"; b.textContent=o.t; b.onclick=()=>answerTest(o,opts,b); body.appendChild(b); });
  } else {
    const ta=document.createElement("textarea"); ta.placeholder="Escribe tu respuesta…"; body.appendChild(ta);
    const go=document.createElement("button"); go.className="main"; go.textContent="Corregir"; go.onclick=()=>answerShort(ta.value);
    $("qactions").appendChild(go); ta.focus();
  }
}
function answerTest(o,opts,btn){
  const q=deck[idx];
  [...$("qbody").children].forEach((b,i)=>{ b.disabled=true; if(opts[i].ok) b.classList.add("ok"); });
  if(!o.ok) btn.classList.add("ko");
  const right = q.o[q.a];
  if(o.ok) pts++;
  log.push({q,ok:o.ok?1:0,given:o.t});
  $("feedback").innerHTML = `<div class="fb ${o.ok?"ok":"ko"}"><b class="v">${o.ok?"¡Correcto!":"Incorrecto."}</b>${o.ok?"":"La respuesta correcta es: <b>"+esc(right)+"</b>.<br><br>"}${esc(q.e)}</div>`;
  next();
}
function answerShort(txt){
  const q=deck[idx], n=norm(txt);
  const hits = q.k.map(g=>g.some(w=>{ const nw=norm(w).trim(); return nw!=="" && n.includes(nw); }));
  const got = hits.filter(Boolean).length, tot=q.k.length, ratio=got/tot;
  const level = txt.trim()===""?"ko":ratio>=0.75?"ok":ratio>=0.4?"mid":"ko";
  const val = level==="ok"?1:level==="mid"?0.5:0;
  pts+=val;
  const entry={q,ok:val,given:txt}; log.push(entry);
  $("qbody").querySelector("textarea").disabled=true;
  const verdict = level==="ok"?"¡Bien! Has cubierto lo esencial.":level==="mid"?"Incompleta: te faltan ideas clave.":"Incorrecta o insuficiente.";
  const kws = q.k.map((g,i)=>`<span class="kw ${hits[i]?"y":"n"}">${esc(g[0])}</span>`).join("");
  $("feedback").innerHTML = `<div class="fb ${level}"><b class="v">${verdict} (${got}/${tot} ideas clave)</b>
    <div class="small">Ideas clave que buscaba: ${kws}</div>
    <div class="ma"><b>Respuesta modelo:</b> ${esc(q.r)}</div></div>`;
  $("qactions").innerHTML="";
  if(level!=="ok"){
    const ov=document.createElement("button"); ov.className="sec"; ov.textContent="La tenía bien (darla por buena)";
    ov.onclick=()=>{ pts+=1-entry.ok; entry.ok=1; ov.disabled=true; ov.textContent="Contada como correcta"; $("score").textContent="Puntos: "+fmt(pts); };
    $("qactions").appendChild(ov);
  }
  next(true);
}
function next(append){
  const b=document.createElement("button"); b.className="main"; b.textContent = idx+1<deck.length?"Siguiente":"Ver resultado";
  b.onclick=()=>{ idx++; idx<deck.length?showQ():finish(); };
  if(!append) $("qactions").innerHTML="";
  $("qactions").appendChild(b);
  $("score").textContent="Puntos: "+fmt(pts);
}
function finish(){
  view("result");
  const nota = deck.length? pts/deck.length*10 : 0;
  $("final").textContent = fmt(nota)+" / 10";
  $("finalmsg").textContent = `${fmt(pts)} puntos de ${deck.length} preguntas. `+(nota>=9?"¡Excelente, lo dominas!":nota>=7?"Muy bien, repasa los fallos.":nota>=5?"Aprobado, pero conviene repasar.":"Toca repasar el tema.");
  const fails = log.filter(l=>l.ok<1);
  $("retry").disabled = fails.length===0;
  $("retry").onclick = ()=>start(shuffle(fails.map(f=>f.q)));
  $("review").innerHTML = fails.length? "<h2>Repaso de fallos</h2>"+fails.map(f=>`<div class="rev"><p><b>${esc(f.q.q)}</b></p>
     <p class="small">Tu respuesta: ${esc(f.given||"(en blanco)")}</p>
     <p>${f.q.type==="test"?"Correcta: <b>"+esc(f.q.o[f.q.a])+"</b>. "+esc(f.q.e):"<b>Modelo:</b> "+esc(f.q.r)}</p></div>`).join("") : "<p>Sin fallos. 🎉</p>";
}

/* ===================== EVENTOS ===================== */
$("start").onclick = () => start();
$("again").onclick = () => { render(); view("setup"); };
$("navHome").onclick = goHome;
$("goImport").onclick = () => $("importFile").click();
$("importFile").onchange = e => { const f=[...e.target.files]; e.target.value=""; if (f.length) importFiles(f); };

renderHome();
view("home");
