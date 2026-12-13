"use strict";
/* ===================== UTILIDADES ===================== */
const $ = id => document.getElementById(id);
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9ñ ]/g," ").replace(/\s+/g," ");
const shuffle = a => { a = a.slice(); for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const fmt = n => (Math.round(n*10)/10).toString().replace(".",",");
const pct = (a,b) => b ? Math.round(a/b*100) : 0;
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const plural = (n, uno, varios) => `${n} ${n===1?uno:varios}`;
const fecha = t => new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"long"});
function el(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})){
    if (k==="class") e.className=v; else if (k==="style") e.style.cssText=v; else if (k.startsWith("on")) e[k]=v; else if (v!==undefined && v!==null && v!==false) e.setAttribute(k,v);
  }
  kids.flat().forEach(c => { if (c!==null && c!==undefined && c!==false) e.append(c instanceof Node?c:String(c)); });
  return e;
}
/* Identificador estable de una pregunta: hash de su tipo y enunciado */
function qid(q){ const s=(q.type||(q.o?"test":"corta"))+"|"+q.q; let h=5381; for (let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return (h>>>0).toString(36); }

/* ===================== ALMACENAMIENTO (localStorage siempre en try/catch) ===================== */
const KEY_TEMAS = "tests-estudio:temas", KEY_PROG = "tests-estudio:progreso";
const store = {
  ok: (() => { try { const k="tests-estudio:test"; localStorage.setItem(k,"1"); localStorage.removeItem(k); return true; } catch(e){ return false; } })(),
  get(k, def){ try { const v = localStorage.getItem(k); return v===null?def:JSON.parse(v); } catch(e){ return def; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } }
};

/* ===================== PROGRESO =====================
   progreso[temaId] = { q: { [qid]: [último resultado 0|0.5|1, intentos, fecha] }, h: [[fecha, nota, nº preguntas], ...] } */
let progreso = store.get(KEY_PROG, {});
if (!progreso || typeof progreso!=="object" || Array.isArray(progreso)) progreso = {};
const progOf = id => (progreso[id] = progreso[id] && typeof progreso[id]==="object" ? progreso[id] : {q:{},h:[]}, progreso[id].q ||= {}, progreso[id].h ||= [], progreso[id]);
const saveProg = () => store.set(KEY_PROG, progreso);
function record(q, val){
  const p = progOf(tema.id).q, k = qid(q), prev = p[k];
  p[k] = [val, (prev?prev[1]:0)+1, Date.now()];
  saveProg();
}
function correctRecord(q, val){ const p = progOf(tema.id).q[qid(q)]; if (p){ p[0]=val; saveProg(); } }
/* Resumen de un tema: total, vistas, dominadas (último intento correcto), por bloque */
function resumen(t){
  const p = (progreso[t.id]&&progreso[t.id].q)||{};
  const all = t.test.map(x=>({...x,type:"test"})).concat(t.cortas.map(x=>({...x,type:"corta"})));
  const por = {}; Object.keys(t.bloques).forEach(b=>por[b]={total:0,dom:0,vistas:0});
  let dom=0, vistas=0;
  all.forEach(x=>{ const r=p[qid(x)], b=por[x.b]; if(!b) return; b.total++; if(r){ b.vistas++; vistas++; if(r[0]===1){ b.dom++; dom++; } } });
  return {total:all.length, dom, vistas, por};
}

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

function strip(t, r){
  return el("div",{class:"strip", role:"img", "aria-label":`Dominas el ${pct(r.dom,r.total)} % del tema`},
    Object.entries(t.bloques).map(([b,nombre]) => { const s=r.por[b]; return el("span",{class:"seg", style:`flex:${s.total} 1 0`, title:`${nombre}: ${s.dom} de ${s.total} dominadas`},
      el("i",{style:`width:${pct(s.dom,s.total)}%`})); }));
}
function renderHome(){
  const list = $("temaList"); list.innerHTML = "";
  allTemas().forEach(t => list.appendChild(temaItem(t)));
  if (!allTemas().length) list.appendChild(el("p",{class:"lede",style:"padding:24px 0"},"Todavía no hay temas. Importa uno desde un archivo .json."));
  if (!store.ok) $("storageWarn").textContent = "Este navegador no permite guardar datos: tu progreso y los temas importados se perderán al cerrar la página.";
}
function temaItem(t){
  const r = resumen(t), h = (progreso[t.id]&&progreso[t.id].h)||[], last = h[h.length-1];
  const h3 = el("h3", {}, t.titulo);
  const estado = r.vistas ? el("span",{},el("b",{},pct(r.dom,r.total)+" %")," dominado") : el("span",{},"Aún sin empezar");
  const info = el("span",{}, last ? `Último test el ${fecha(last[0])}: ${fmt(last[1])}` : `${plural(t.test.length,"tipo test","tipo test")} y ${plural(t.cortas.length,"corta","cortas")}`);
  const actions = el("div", {class:"actions"},
    el("button", {class:"main", onclick:()=>openTema(t.id)}, r.vistas?"Seguir practicando":"Empezar"),
    el("button", {class:"quiet", onclick:()=>exportTemas([t], slug(t.titulo))}, "Exportar")
  );
  const item = el("article", {class:"tema"}, h3, t.descripcion?el("p",{class:"desc"},t.descripcion):null,
    strip(t,r), el("div",{class:"strip-legend"}, estado, info), actions);
  if (!t.builtin){
    const ren = el("button", {class:"quiet"}, "Renombrar");
    ren.onclick = () => {
      const inp = el("input", {class:"txt", value:t.titulo, maxlength:"120", "aria-label":"Nuevo nombre del tema"});
      const save = () => { const v = inp.value.trim(); if (v){ t.titulo = v.slice(0,120); saveTemas(); } renderHome(); };
      inp.onkeydown = e => { if (e.key==="Enter") save(); if (e.key==="Escape") renderHome(); };
      h3.replaceWith(inp); inp.focus(); inp.select();
      actions.replaceChildren(el("button",{class:"main",onclick:save},"Guardar nombre"), el("button",{class:"sec",onclick:renderHome},"Cancelar"));
    };
    const del = el("button", {class:"chip danger"}, "Borrar");
    let armed = null;
    del.onclick = () => {
      if (!armed){ del.textContent = "Pulsa otra vez para borrarlo"; armed = setTimeout(()=>{ armed=null; del.textContent="Borrar"; }, 4000); return; }
      clearTimeout(armed);
      userTemas = userTemas.filter(x => x.id!==t.id); delete progreso[t.id]; saveProg(); saveTemas(); renderHome();
      msg($("homeMsg"), "ok", `Borrado: «${t.titulo}».`);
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
  if (bad.length) box.appendChild(el("div",{class:"err"}, "No se pudo importar. "+bad.join(". ")+"."));
}

/* ===================== NAVEGACIÓN ===================== */
const VIEWS = ["home","setup","quiz","result"];
let tema = null;
function view(name){
  VIEWS.forEach(v => $(v).classList.toggle("hide", v!==name));
  $("crumb").textContent = name==="home" || !tema ? "" : tema.titulo;
  document.title = name==="home" || !tema ? "Tests de estudio" : tema.titulo+" · Tests de estudio";
  window.scrollTo(0,0);
}
function goHome(){
  if (!$("quiz").classList.contains("hide") && log.length && !confirm("¿Salir del test? Las respuestas que ya has dado quedan guardadas en tu progreso.")) return;
  renderHome(); view("home");
}
function openTema(id){
  tema = findTema(id); if (!tema) return;
  mode = "mix"; filtro = "todas"; blocks = new Set(Object.keys(tema.bloques)); count = 20;
  render(); view("setup");
}

/* ===================== PREPARAR EL TEST ===================== */
let mode = "mix", filtro = "todas", blocks = new Set(), count = 20;
let deck = [], idx = 0, pts = 0, log = [];

function chips(box, items, isOn, onClick){
  box.replaceChildren(...items.map(([v,l]) => el("button",{class:"chip"+(isOn(v)?" on":""), "aria-pressed":isOn(v)?"true":"false", onclick:()=>{onClick(v); render();}}, l)));
}
function pool(){
  const p = progOf(tema.id).q;
  const pass = x => { const r = p[qid(x)]; return filtro==="nuevas" ? !r : filtro==="falladas" ? (r && r[0]<1) : true; };
  const t = tema.test.filter(x=>blocks.has(x.b)).map(x=>({...x,type:"test"}));
  const c = tema.cortas.filter(x=>blocks.has(x.b)).map(x=>({...x,type:"corta"}));
  return (mode==="test"?t:mode==="corta"?c:t.concat(c)).filter(pass);
}
function render(){
  const keys = Object.keys(tema.bloques), r = resumen(tema), h = progOf(tema.id).h;
  $("setupTitle").textContent = tema.titulo;
  $("setupDesc").textContent = tema.descripcion || "";
  $("setupDesc").classList.toggle("hide", !tema.descripcion);
  const falladas = r.vistas - r.dom;
  $("temaStats").replaceChildren(
    el("div",{class:"stat"}, el("b",{}, pct(r.dom,r.total)+" %"), el("span",{},"dominado")),
    el("div",{class:"stat"}, el("b",{}, `${r.vistas}/${r.total}`), el("span",{},"preguntas vistas")),
    el("div",{class:"stat"}, el("b",{}, falladas), el("span",{},"por repasar")),
    el("div",{class:"stat"}, el("b",{}, h.length?fmt(h[h.length-1][1]):"—"), el("span",{},"última nota"))
  );
  chips($("modes"),[["mix","Mixto"],["test","Tipo test"],["corta","Preguntas cortas"]],v=>v===mode,v=>mode=v);
  chips($("filters"),[["todas","Todas"],["nuevas","Las que no he hecho"],["falladas",`Las que fallé (${falladas})`]],v=>v===filtro,v=>filtro=v);
  $("blocks").replaceChildren(...Object.entries(tema.bloques).map(([b,nombre]) => {
    const s = r.por[b], on = blocks.has(b);
    return el("button",{class:"blk"+(on?" on":""), role:"checkbox", "aria-checked":on?"true":"false",
      onclick:()=>{ on?blocks.delete(b):blocks.add(b); render(); }},
      el("span",{class:"box"}), el("span",{class:"name"},nombre),
      el("span",{class:"mini", title:`${s.dom} de ${s.total} dominadas`}, el("i",{style:`width:${pct(s.dom,s.total)}%`})),
      el("span",{class:"pct"}, pct(s.dom,s.total)+" %"));
  }));
  const allOn = blocks.size===keys.length;
  $("allBlocks").textContent = allOn ? "Quitar todos" : "Marcar todos";
  $("allBlocks").onclick = () => { blocks = allOn ? new Set() : new Set(keys); render(); };
  chips($("counts"),[[10,"10"],[20,"20"],[40,"40"],[0,"Todas"]],v=>v===count,v=>count=v);
  const n = pool().length, usar = count ? Math.min(count,n) : n;
  $("avail").textContent = n===0 ? (filtro==="falladas" ? "No tienes fallos pendientes en estos bloques." : filtro==="nuevas" ? "Ya has hecho todas las preguntas de estos bloques." : "Elige al menos un bloque.")
    : `${plural(usar,"pregunta","preguntas")} de ${n} disponibles.`;
  $("start").disabled = n===0;
  $("history").replaceChildren(...(h.length ? h.slice(-8).reverse().map(([t,nota,nq]) =>
      el("li",{}, el("span",{}, `${fecha(t)}, ${plural(nq,"pregunta","preguntas")}`), el("span",{class:"n"}, fmt(nota))))
    : [el("li",{class:"empty"},"Cuando termines tu primer test, tus notas aparecerán aquí.")]));
  $("resetProg").classList.toggle("hide", !r.vistas && !h.length);
}
let resetArmed = null;
$("resetProg").onclick = () => {
  const b = $("resetProg");
  if (!resetArmed){ b.textContent = "Pulsa otra vez para borrar tu progreso de este tema"; resetArmed = setTimeout(()=>{ resetArmed=null; b.textContent="Borrar mi progreso de este tema"; }, 4000); return; }
  clearTimeout(resetArmed); resetArmed = null; b.textContent = "Borrar mi progreso de este tema";
  delete progreso[tema.id]; saveProg(); render();
};

/* ===================== TEST ===================== */
function start(list){
  deck = list || shuffle(pool()).slice(0, count||undefined);
  if (!deck.length) return;
  idx=0; pts=0; log=[];
  view("quiz");
  showQ();
}
function showQ(){
  const q = deck[idx];
  $("pos").textContent = `Pregunta ${idx+1} de ${deck.length}`;
  $("score").textContent = `${fmt(pts)} ${pts===1?"punto":"puntos"}`;
  $("prog").style.width = (idx/deck.length*100)+"%";
  $("qtag").textContent = `${q.type==="test"?"Tipo test":"Pregunta corta"}, ${tema.bloques[q.b]||q.b}`;
  $("qtext").textContent = q.q;
  $("feedback").innerHTML=""; $("qactions").innerHTML="";
  const body = $("qbody"); body.innerHTML="";
  if(q.type==="test"){
    const opts = shuffle(q.o.map((t,i)=>({t,ok:i===q.a})));
    opts.forEach((o,i)=>{ const b = el("button",{class:"opt"}, el("span",{class:"k","aria-hidden":"true"},i+1), el("span",{},o.t)); b.onclick=()=>answerTest(o,opts,b); body.appendChild(b); });
    $("keys").innerHTML = "Atajos: <kbd>1</kbd>–<kbd>4</kbd> para responder, <kbd>Intro</kbd> para seguir.";
  } else {
    const ta = el("textarea",{placeholder:"Escribe tu respuesta…", "aria-label":"Tu respuesta"}); body.appendChild(ta);
    $("qactions").appendChild(el("button",{class:"main", onclick:()=>answerShort(ta.value)},"Corregir"));
    $("keys").innerHTML = "Atajos: <kbd>Ctrl</kbd> + <kbd>Intro</kbd> para corregir, <kbd>Intro</kbd> para seguir.";
    ta.focus();
  }
}
function answerTest(o,opts,btn){
  const q=deck[idx];
  [...$("qbody").children].forEach((b,i)=>{ b.disabled=true; if(opts[i].ok) b.classList.add("ok"); else if(b!==btn) b.classList.add("dim"); });
  if(!o.ok) btn.classList.add("ko");
  if(o.ok) pts++;
  log.push({q,ok:o.ok?1:0,given:o.t});
  record(q, o.ok?1:0);
  $("feedback").innerHTML = `<div class="fb ${o.ok?"ok":"ko"}"><span class="v">${o.ok?"Correcto":"Incorrecto"}</span>${o.ok?"":"La respuesta correcta es <b>"+esc(q.o[q.a])+"</b>.<br><br>"}${esc(q.e)}</div>`;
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
  record(q, val);
  $("qbody").querySelector("textarea").disabled=true;
  const verdict = level==="ok"?"Bien, has cubierto lo esencial":level==="mid"?"Incompleta: te faltan ideas clave":"Incorrecta o insuficiente";
  const kws = q.k.map((g,i)=>`<span class="kw ${hits[i]?"y":"n"}">${esc(g[0])}</span>`).join("");
  $("feedback").innerHTML = `<div class="fb ${level}"><span class="v">${verdict} (${got} de ${tot} ideas clave)</span>
    <div class="small">Ideas clave que buscaba:</div><div class="kws">${kws}</div>
    <div class="ma"><b>Respuesta modelo.</b> ${esc(q.r)}</div></div>`;
  $("qactions").innerHTML="";
  if(level!=="ok"){
    const ov = el("button",{class:"sec"},"La tenía bien");
    ov.title = "Cuenta esta respuesta como correcta";
    ov.onclick=()=>{ pts+=1-entry.ok; entry.ok=1; correctRecord(q,1); ov.disabled=true; ov.textContent="Contada como correcta"; $("score").textContent=`${fmt(pts)} puntos`; };
    $("qactions").appendChild(ov);
  }
  next(true);
}
function next(append){
  const b = el("button",{class:"main", id:"nextBtn"}, idx+1<deck.length?"Siguiente pregunta":"Ver mi nota");
  b.onclick=()=>{ idx++; idx<deck.length?showQ():finish(); };
  if(!append) $("qactions").innerHTML="";
  $("qactions").appendChild(b);
  $("score").textContent=`${fmt(pts)} ${pts===1?"punto":"puntos"}`;
  b.focus({preventScroll:true});
}
function finish(){
  const nota = deck.length? pts/deck.length*10 : 0;
  const ph = progOf(tema.id).h; ph.push([Date.now(), Math.round(nota*10)/10, deck.length]); if (ph.length>30) ph.splice(0, ph.length-30); saveProg();
  view("result");
  const lvl = nota>=7?"ok":nota>=5?"mid":"ko";
  $("final").className = "big "+lvl;
  $("final").innerHTML = `${fmt(nota)}<small>/10</small>`;
  $("finalmsg").textContent = `${fmt(pts)} puntos en ${plural(deck.length,"pregunta","preguntas")}. `+(nota>=9?"Lo dominas.":nota>=7?"Muy bien: repasa los fallos y estará redondo.":nota>=5?"Aprobado, pero conviene repasar los bloques más flojos.":"Toca repasar este tema: empieza por los fallos de abajo.");
  // Desglose por bloque de este test
  const por = {}; log.forEach(l => { const b=l.q.b; (por[b] ||= {n:0,p:0}); por[b].n++; por[b].p+=l.ok; });
  const rows = Object.entries(por).sort((a,b)=>a[1].p/a[1].n-b[1].p/b[1].n).map(([b,s]) => {
    const r = s.p/s.n, c = r>=.7?"var(--ok)":r>=.5?"var(--mid)":"var(--ko)";
    return el("div",{class:"bd"}, el("span",{}, tema.bloques[b]||b), el("span",{class:"mini"},el("i",{style:`width:${Math.round(r*100)}%;background:${c}`})), el("span",{class:"n"}, `${fmt(s.p)}/${s.n}`));
  });
  $("breakdown").replaceChildren(...(rows.length>1 ? [el("h2",{},"Por bloques, de más flojo a más fuerte"), ...rows] : []));
  const fails = log.filter(l=>l.ok<1);
  $("retry").disabled = fails.length===0;
  $("retry").onclick = ()=>start(shuffle(fails.map(f=>f.q)));
  $("review").innerHTML = fails.length ? `<h2>Repaso de fallos (${fails.length})</h2>`+fails.map(f=>`<div class="rev"><p class="rq">${esc(f.q.q)}</p>
     <p class="yours">Tu respuesta: ${esc(f.given||"(en blanco)")}</p>
     <p class="fix">${f.q.type==="test"?"Correcta: <b>"+esc(f.q.o[f.q.a])+"</b>. "+esc(f.q.e):"<b>Respuesta modelo.</b> "+esc(f.q.r)}</p></div>`).join("") : `<p class="lede">Sin fallos en este test.</p>`;
}

/* ===================== EVENTOS ===================== */
$("start").onclick = () => start();
$("again").onclick = () => { render(); view("setup"); };
$("navHome").onclick = goHome;
$("goImport").onclick = () => $("importFile").click();
$("importFile").onchange = e => { const f=[...e.target.files]; e.target.value=""; if (f.length) importFiles(f); };
document.addEventListener("keydown", e => {
  if ($("quiz").classList.contains("hide") || e.altKey || e.metaKey) return;
  const inText = e.target.tagName==="TEXTAREA";
  if (inText && e.key==="Enter" && e.ctrlKey){ e.preventDefault(); const c=$("qactions").querySelector(".main"); if (c && !$("nextBtn")) c.click(); return; }
  if (inText || e.ctrlKey) return;
  if (/^[1-4]$/.test(e.key)){ const o=$("qbody").querySelectorAll(".opt")[+e.key-1]; if (o && !o.disabled){ e.preventDefault(); o.click(); } }
  else if (e.key==="Enter" && $("nextBtn") && e.target.tagName!=="BUTTON"){ e.preventDefault(); $("nextBtn").click(); }
});

renderHome();
view("home");
