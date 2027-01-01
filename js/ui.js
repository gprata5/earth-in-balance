/* =============================================================================
   EARTH IN THE BALANCE : USER INTERFACE
   Renders the game state into the page. All game rules live in the engine;
   this file only reads the state, calls engine functions and redraws.
   ============================================================================= */
let S=null;
const UI={screen:'start', tab:'turn', sel:null, mapMode:'blocs', votes:{}, setupSel:null, opts:{rounds:5,diff:'normal',seed:'',real:true}, lobbyTarget:{}, prevTimer:null};
const PHASES=[['briefing','Global briefing'],['planning','National planning'],['diplomacy','Diplomacy'],['summit','Global summit'],['events','Events'],['outcome','Outcome review']];
const IND=[
 ['prosperity','Prosperity','Income, jobs and economic output.'],['wellbeing','Wellbeing','Health, education and quality of life.'],
 ['equality','Equality','How fairly income and opportunity are shared. Higher means fairer.'],['stability','Stability','Public trust and political stability.'],
 ['energySec','Energy security','Reliable, affordable energy. Falls if demand outgrows supply or import prices spike.'],['foodSec','Food security','Reliable access to enough nutritious food.'],
 ['waterSec','Water security','Enough clean water for people, farms and industry.'],['tech','Tech and AI','Technological and AI capability.'],
 ['digital','Digital infrastructure','Networks, cloud and data centres.'],['sovereignty','Digital sovereignty','How much control you have over your own data and digital infrastructure.'],
 ['resilience','Climate resilience','Ability to withstand climate hazards.'],['influence','Influence','Diplomatic and economic weight in the world.'],
 ['trust','International trust','Your reputation for keeping promises and helping others.'],['skills','Skills','Education and workforce skills.'],
 ['security','Security','Defence and cybersecurity capability.'],['prep','Preparedness','Early warning and emergency response.']];
const INAME=Object.fromEntries(IND.map(x=>[x[0],x[1]]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const fmt=(x,d=1)=>(Math.round(x*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);
const sgn=(x,d=1)=>(x>0?'+':x<0?'−':'')+fmt(Math.abs(x),d);
const lab=l=>{const t=/real|verified|scientific/i.test(l)?'real':/hypo/i.test(l)?'hyp':'game';return '<span class="tag '+t+'">'+esc(l)+'</span>';};
/* Wrapping choice buttons (used instead of dropdowns so long text wraps on narrow screens). */
const chips=(act,cur,opts,label,extra)=>'<div class="chips" role="radiogroup" aria-label="'+esc(label)+'">'+opts.map(o=>'<button type="button" class="chip" role="radio" data-act="'+act+'" data-v="'+o[0]+'"'+(extra||'')+' aria-checked="'+(o[0]===cur)+'">'+o[1]+'</button>').join('')+'</div>';
const tk=n=>n+' token'+(n===1?'':'s');
const term=(k,txt)=>'<button type="button" class="term" data-g="'+esc(k)+'">'+esc(txt||k)+'</button>';
const barCol=v=>v<35?'var(--bad)':v<60?'var(--warn)':'var(--good)';
const P=()=>S.C[S.player];

/* ---- Storage (guarded: some embeds block it) ------------------------------ */
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);return true;}catch(e){return false;}},del(k){try{localStorage.removeItem(k);}catch(e){}}};
function serial(){ if(S.phase==='events'&&S._snap) return S._snap; return JSON.stringify(S,(k,v)=>k==='_snap'?undefined:v); }
function autosave(){ if(S) store.set('eib-auto',serial()); }
function loadState(json){
  const st=JSON.parse(json); if(!st||!st.C||!st.player) throw new Error('bad');
  S=st; if(S.phase==='events'&&(!S.R.events||!S.R.events.length||S.R.events.some(e=>!e.done&&e.choice&&!e.choice[0].fx))){ const snap=JSON.stringify(S); S.R.events=[]; buildEvents(S); S._snap=snap; }
  UI.screen='game'; UI.tab='turn'; UI.sel=null; render();
}
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),2600);}
function say(t){$('#live').textContent=t;}

/* ---- Theme ----------------------------------------------------------------- */
(function(){const t=store.get('eib-theme')||(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t;})();

/* ---- Main render ----------------------------------------------------------- */
function render(){
  const inGame=S&&UI.screen==='game';
  $('#gbar').hidden=!inGame; $('#stepper').hidden=!inGame||S.phase==='end'; $('#bSave').hidden=!S;
  $('#when').textContent=inGame?(S.phase==='end'?'2050: final report':'Round '+(S.round+1)+' of '+S.cfg.rounds+': '+S.years[S.round]+'–'+S.years[S.round+1]):'';
  if(!inGame){ $('#app').innerHTML=UI.screen==='setup'?setupView():startView(); return; }
  renderBar(); renderStepper();
  if(S.phase==='end'){ $('#app').innerHTML=reportView(); return; }
  const tabs=[['turn','This round'],['nation','My nation'],['world','World'],['relations','Relations'],['tree','Development'],['log','Decision log']];
  $('#app').innerHTML='<div class="tabs" role="tablist" aria-label="Game views">'+tabs.map(t=>'<button class="tab" role="tab" id="tab-'+t[0]+'" aria-selected="'+(UI.tab===t[0])+'" data-act="tab" data-v="'+t[0]+'">'+t[1]+'</button>').join('')+'</div>'+
    '<div class="gamegrid"><div class="mainp"><section class="phase" role="tabpanel" aria-labelledby="tab-'+UI.tab+'">'+tabView()+'</section></div><aside class="side">'+sideView()+'</aside></div>';
  if(UI.tab==='turn'&&S.phase==='planning') schedulePreview();
}
function tabView(){
  switch(UI.tab){case 'nation':return nationView(S.player);case 'world':return worldView();case 'relations':return relationsView();case 'tree':return treeView();case 'log':return logView();}
  return ({briefing:briefingView,planning:planningView,diplomacy:diplomacyView,summit:summitView,events:eventsView,outcome:outcomeView})[S.phase]();
}
function renderBar(){
  const G=S.G, p=P(), left=236-G.cum;
  $('#gbar').innerHTML=
   '<div class="thermo" data-tip="Long-term global warming above the 1850–1900 average. Starts at about 1.36°C in 2025 (real, Forster et al. 2025). In the game it rises with cumulative CO2 emissions, about 0.57°C per 1,000 Gt (illustrative, based on Global Carbon Budget 2026).">'+thermoSVG(G.temp)+
   '<div><div class="v" style="color:'+tempCol(G.temp)+'">'+G.temp.toFixed(2)+'°C</div><div class="k">Global warming</div></div></div>'+
   gstat('World CO2 emissions',G.emis.toFixed(1)+' Gt/yr','Annual CO2 from fossil fuels, industry and land use, including countries not in the game. About 43 Gt in 2025 (real, Global Carbon Budget).')+
   gstat('1.5°C budget left',left>0?Math.round(left)+' Gt':'Used up','CO2 that can still be emitted for a 50% chance of holding warming to 1.5°C. About 236 Gt from the start of 2025 (real, Global Carbon Budget 2026). Every Gt emitted is subtracted.')+
   gstat('Emitted since 2025',Math.round(G.cum)+' Gt','Cumulative CO2 emitted since the game began. Warming depends on this total, not on any one year.')+
   gstat('Sea level since 2025','+'+fmt(G.sl,1)+' cm','Global mean sea-level rise since 2025 (illustrative, in line with IPCC ranges). It speeds up as warming rises.')+
   gstat('Energy price','×'+fmt(G.price,2),'World energy price index (2025 = 1). Conflicts near oil and gas routes push it up.')+
   gstat('Your resources',p.budget+' tokens · '+p.ip+' IP','Tokens to spend this round, and influence points (IP) for diplomacy and the summit. Minerals stockpile: '+fmt(p.minerals,0)+' units.');
}
const gstat=(k,v,tip)=>'<div class="gstat" tabindex="0" data-tip="'+esc(tip)+'"><div class="k">'+k+'</div><div class="v">'+v+'</div></div>';
const tempCol=t=>t<1.5?'#facc15':t<1.8?'#fb923c':t<2.1?'#f87171':'#ef4444';
function thermoSVG(t){const f=clamp((t-1)/(2.6-1),0,1), h=Math.round(f*36);
  return '<svg width="26" height="56" viewBox="0 0 26 56" aria-hidden="true"><rect x="9" y="3" width="8" height="40" rx="4" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="11" y="'+(41-h)+'" width="4" height="'+(h+2)+'" fill="'+tempCol(t)+'"/><circle cx="13" cy="47" r="7" fill="'+tempCol(t)+'"/><line x1="18" x2="22" y1="'+(41-Math.round((0.5/1.6)*36))+'" y2="'+(41-Math.round((0.5/1.6)*36))+'" stroke="currentColor" stroke-opacity=".6"/><line x1="18" x2="22" y1="'+(41-Math.round((1/1.6)*36))+'" y2="'+(41-Math.round((1/1.6)*36))+'" stroke="currentColor" stroke-opacity=".6"/></svg>';}
function renderStepper(){const i=PHASES.findIndex(p=>p[0]===S.phase);
  $('#stepper').innerHTML=PHASES.map((p,j)=>'<div class="step '+(j===i?'on':j<i?'done':'')+'" '+(j===i?'aria-current="step"':'')+'><b>'+(j+1)+'</b>'+(j===i?p[1]:'<span>'+p[1]+'</span>')+'</div>').join('');}

/* ---- Start and setup screens ---------------------------------------------- */
function startView(){
  const hasAuto=!!store.get('eib-auto'), hasSave=!!store.get('eib-save');
  return '<div class="hero"><svg class="globe" viewBox="0 0 300 300" aria-hidden="true"><defs><clipPath id="gc"><circle cx="150" cy="150" r="120"/></clipPath></defs><circle cx="150" cy="150" r="120" fill="var(--sea)" stroke="var(--teal)" stroke-width="3"/><g clip-path="url(#gc)" fill="var(--teal2)" opacity=".85"><path d="M70 90c20-25 60-30 80-15s5 35-15 40-25 30-50 25-30-30-15-50z"/><path d="M160 150c25-10 60 0 70 25s-10 60-35 65-40-20-45-45 0-40 10-45z"/><path d="M120 200c15 5 20 25 10 40s-30 5-30-15 8-27 20-25z"/></g><path d="M30 150h240" stroke="var(--orange)" stroke-width="4" stroke-linecap="round"/><polygon points="150,150 135,185 165,185" fill="var(--orange)"/></svg>'+
   '<h1>Earth in the Balance</h1><p class="q">Can individual countries pursue prosperity, security and technological advancement while collectively protecting the planet and keeping the peace?</p>'+
   '<p class="mute">Lead a nation or bloc from 2025 to 2050. Balance growth, AI, energy, climate and diplomacy, and negotiate with ten other powers at global climate summits.</p>'+
   '<div class="row" style="justify-content:center;margin-top:1rem"><button class="btn pri" data-act="setup">New game</button>'+
   (hasAuto?'<button class="btn" data-act="continue">Continue last game</button>':'')+(hasSave?'<button class="btn" data-act="loadlocal">Load saved game</button>':'')+
   '<button class="btn" data-act="loadcode">Load from a save code</button><button class="btn" data-act="help">How to play</button><button class="btn" data-act="about">About and sources</button></div></div>';
}
function setupView(){
  const o=UI.opts, sel=UI.setupSel;
  let h='<div style="max-width:1200px;margin:1rem auto"><h2>Choose your country or bloc</h2><p class="mute">Each starts in a very different position. There is no single right strategy: you will be judged on ten different measures, plus your own country\'s objectives.</p>';
  h+='<div class="setupgrid card"><div class="field"><span class="flabel">Campaign length</span>'+chips('cOpt',String(o.rounds),[['5','Standard: 5 rounds of 5 years (2025–2050), about 50 minutes'],['3','Classroom: 3 rounds of about 8 years, about 30 minutes']],'Campaign length',' data-k="rounds"')+'</div>'+
   '<div class="field"><span class="flabel">Difficulty</span>'+chips('cOpt',o.diff,[['easy','Gentle'],['normal','Normal'],['hard','Hard']],'Difficulty',' data-k="diff"')+'<p class="small mute" style="margin:.3rem 0 0">'+({easy:'15% bigger budget and easier targets. Winning (all three objectives) is possible with a sensible plan.',normal:'Targets are demanding. Winning takes a focused plan and some luck.',hard:'10% smaller budget, more shocks and conflict, and the same demanding targets. Winning is rare.'})[o.diff]+'</p></div>'+
   '<div class="field"><label for="optSeed">Scenario code (optional)</label><input id="optSeed" data-set="seed" value="'+esc(o.seed)+'" placeholder="Leave blank for a random world" maxlength="24" autocomplete="off"><div class="tiny mute">The same code and the same decisions give the same game. Useful for classes and testing.</div></div>'+
   '<div class="field"><span class="flabel">'+term('real events','Real events of 2025–26')+'</span><button type="button" class="switch" role="switch" data-act="cReal" aria-checked="'+(!!o.real)+'"><span class="knob" aria-hidden="true"></span><span>'+(o.real?'On':'Off')+'</span></button></div></div>';
  h+='<div class="ccards" role="group" aria-label="Countries and blocs">'+COUNTRIES.map(c=>{
     const s=c.s; const mb=[['Prosperity',s.prosperity],['Tech and AI',s.tech],['Climate vulnerability',c.vuln],['Influence',s.influence]];
     return '<button class="ccard" style="--c:'+c.col+'" aria-pressed="'+(sel===c.id)+'" data-act="pickc" data-v="'+c.id+'"><h3>'+esc(c.name)+'</h3><span class="small mute">Population about '+fmtPop(c.pop)+' · Emissions '+fmt(c.eF+c.eL,2)+' Gt CO2</span><span class="small" style="margin-top:.4rem">'+esc(c.blurb)+'</span><div class="minibars">'+mb.map(m=>'<span>'+m[0]+'</span><span class="bar"><i style="width:'+m[1]+'%"></i></span>').join('')+'</div></button>';}).join('')+'</div>';
  if(sel){const c=CDEF[sel];
    h+='<div class="card" style="margin-top:1rem;border-top:6px solid '+c.col+'"><h2>'+esc(c.name)+'</h2><p>'+esc(c.blurb)+'</p><div class="grid3"><div><h4>Strengths</h4><ul>'+c.strengths.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div><div><h4>Vulnerabilities</h4><ul>'+c.weaknesses.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div><div><h4>Your strategic objectives</h4><ul>'+c.obj.map(x=>'<li>'+esc(objText(c.id,x,UI.opts.diff,+UI.opts.rounds))+'</li>').join('')+'</ul><p class="tiny mute">Targets shown for '+({easy:'Gentle',normal:'Normal',hard:'Hard'})[UI.opts.diff]+'. Meet all three to win.</p><ul style="display:none">'+'</ul></div></div>'+
     '<p class="small"><b>Negotiating position:</b> '+esc(c.stance)+'</p><p class="tiny mute">Population, emissions, historical share (about '+c.hist+'% of CO2 since 1850) and energy mix (fossil fuels about '+c.fos+'% of energy) are rounded real figures. Other starting values are illustrative.</p>'+
     '<div class="row"><button class="btn pri" data-act="begin">Lead '+esc(c.name)+'</button><button class="btn" data-act="home">Back</button></div></div>';}
  else h+='<div class="row" style="margin-top:1rem"><button class="btn" data-act="home">Back</button><span class="mute">Select a card to see the details.</span></div>';
  return h+'</div>';
}
const fmtPop=p=>p>=1000?fmt(p/1000,2)+' billion':Math.round(p)+' million';

/* ---- Side panel: map and quick facts -------------------------------------- */
function sideView(){
  return '<div class="card mapcard"><div class="row" style="justify-content:space-between"><h3 style="margin:0">World map</h3></div>'+chips('cMap',UI.mapMode,[['blocs','Countries and blocs'],['relations','Relations with you'],['vuln','Climate vulnerability'],['emis','Emissions per person'],['techbloc','Technology blocs']],'Map colours')+
   '<div class="mapwrap">'+mapSVG()+'</div><div class="maplegend">'+mapLegend()+'</div></div>'+
   (UI.sel&&UI.sel!==S.player?'<div class="card">'+countryFile(UI.sel)+'</div>':'<div class="card">'+glance()+'</div>');
}
function mapFill(id){
  const c=S.C[id], d=CDEF[id];
  switch(UI.mapMode){
   case 'relations': if(id===S.player) return 'var(--teal)'; {const r=rel(S,S.player,id); return r>25?'#22c55e':r>0?'#86efac':r>-25?'#fca5a5':'#ef4444';}
   case 'vuln': return d.vuln>80?'#dc2626':d.vuln>60?'#f97316':d.vuln>40?'#facc15':'#4ade80';
   case 'emis': {const pc=(c.emisF+c.emisL)/d.pop*1000; return pc>10?'#7f1d1d':pc>6?'#dc2626':pc>3?'#f97316':pc>1.5?'#facc15':'#4ade80';}
   case 'techbloc': return {west:'#3b82f6',china:'#ef4444',none:'#a3a3a3'}[c.techBloc];
  }
  return d.col;
}
function mapLegend(){
  switch(UI.mapMode){
   case 'relations': return '<span><i style="background:#22c55e"></i>Good</span><span><i style="background:#86efac"></i>Fair</span><span><i style="background:#fca5a5"></i>Cool</span><span><i style="background:#ef4444"></i>Hostile</span>';
   case 'vuln': return '<span><i style="background:#4ade80"></i>Lower</span><span><i style="background:#facc15"></i>Moderate</span><span><i style="background:#f97316"></i>High</span><span><i style="background:#dc2626"></i>Very high</span><span>(illustrative)</span>';
   case 'emis': return '<span><i style="background:#4ade80"></i>&lt;1.5 t</span><span><i style="background:#facc15"></i>1.5–3</span><span><i style="background:#f97316"></i>3–6</span><span><i style="background:#dc2626"></i>6–10</span><span><i style="background:#7f1d1d"></i>&gt;10 t CO2 per person</span>';
   case 'techbloc': return '<span><i style="background:#3b82f6"></i>US-led</span><span><i style="background:#ef4444"></i>China-led</span><span><i style="background:#a3a3a3"></i>Non-aligned</span>';
  }
  return '<span>Tap a country or hotspot.</span><span><i style="background:#ef4444;border-radius:50%"></i>Conflict hotspot</span>';
}
function mapSVG(){
  let h='<svg viewBox="0 0 1000 510" role="img" aria-label="World map of the eleven playable countries and blocs, with conflict hotspots"><path class="other" d="'+MAP.paths.xx+'"/>';
  CIDS.forEach(id=>{ h+='<path class="bloc'+(UI.sel===id?' sel':'')+'" tabindex="0" role="button" aria-label="'+esc(CDEF[id].name)+'" data-act="selc" data-v="'+id+'" fill="'+mapFill(id)+'" d="'+MAP.paths[id]+'"/>'; });
  ['Maldives','Tuvalu','Kiribati','Marshall','Barbados','Samoa','Mauritius'].forEach(k=>{const p=MAP.pts[k];h+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" fill="'+mapFill('si')+'" stroke="var(--bg)" data-act="selc" data-v="si" class="hot"><title>'+k+' (small island developing states)</title></circle>';});
  CONFLICTS.forEach(k=>{ if(!k.pt) return; const p=MAP.pts[k.pt], i=S.conf[k.id]; if(!i) return;
    const col=['#4ade80','#facc15','#f97316','#ef4444'][i];
    h+='<g class="hot" data-act="conf" data-v="'+k.id+'" tabindex="0" role="button" aria-label="'+esc(k.name)+': '+INTENSITY[i]+'"><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(6+i*3)+'" fill="'+col+'" fill-opacity=".35" class="'+(i>=2?'pulse':'')+'"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="4" fill="'+col+'" stroke="#000" stroke-width=".8"/><title>'+esc(k.name)+': '+INTENSITY[i]+'</title></g>';});
  if(S.phase==='events'){const e=S.R.events[S.R.eventIdx]; if(e&&e.targets) e.targets.forEach(t=>{h+='<path d="'+MAP.paths[t]+'" fill="none" stroke="var(--orange)" stroke-width="2.5" class="pulse" pointer-events="none"/>';});}
  return h+'</svg>';
}
function glance(){
  const p=P(), d=CDEF[S.player];
  const k=['prosperity','wellbeing','stability','energySec','tech','resilience'];
  return '<h3 style="margin-top:0">'+esc(d.name)+' at a glance</h3>'+k.map(x=>indRow(x,p[x])).join('')+
   '<p class="small" style="margin-top:.6rem">Emissions <b>'+fmt(p.emisF+p.emisL,2)+' Gt</b> ('+sgn(((p.emisF+p.emisL)/p.start.emis-1)*100,0)+'% since 2025) · Fossil share of energy <b>'+Math.round(p.fossil)+'%</b> · Energy balance <b class="'+(balance(p)<0?'down':'up')+'">'+sgn(balance(p),0)+'</b> · Minerals <b>'+fmt(p.minerals,0)+'</b></p>'+
   '<button class="btn sm" data-act="tab" data-v="nation">Full national dashboard</button>';
}
function indRow(k,v){const m=IND.find(x=>x[0]===k);return '<div class="ind" data-tip="'+esc(m[2])+'" tabindex="0"><span class="small">'+m[1]+'</span><span class="bar"><i style="width:'+v+'%;background:'+barCol(v)+'"></i></span><span class="num">'+Math.round(v)+'</span></div>';}
function relLabel(r){return r>50?'Close allies':r>20?'Friendly':r>-10?'Neutral':r>-40?'Strained':'Hostile';}
function relBar(r){const w=Math.abs(r)/2;return '<span class="relbar" aria-hidden="true"><i style="left:'+(r>=0?50:50-w)+'%;width:'+w+'%;background:'+(r>=0?'var(--good)':'var(--bad)')+'"></i><i style="left:50%;width:1px;background:var(--mute)"></i></span>';}
function countryFile(id){
  const c=S.C[id], d=CDEF[id], r=rel(S,S.player,id);
  return '<div class="row" style="justify-content:space-between"><h3 style="margin:0;color:'+d.col+'">'+esc(d.name)+'</h3><button class="btn sm" data-act="selc" data-v="">Close</button></div>'+
   '<p class="small">'+esc(d.blurb)+'</p><p class="small"><b>Relations with you:</b> '+relLabel(r)+' ('+Math.round(r)+')</p>'+relBar(r)+
   '<p class="small" style="margin-top:.5rem"><b>Position:</b> '+esc(d.stance)+'</p>'+
   '<p class="small">Bloc: '+BLOCS[c.bloc].name+' · Technology: '+TECH_BLOCS[c.techBloc]+' · Data: '+DATA_STANCES[c.data].name+(c.sanctioned?' · <b class="down">Under sanctions</b>':'')+'</p>'+
   ['prosperity','tech','resilience','influence','trust'].map(k=>indRow(k,c[k])).join('')+
   '<p class="small">Emissions '+fmt(c.emisF+c.emisL,2)+' Gt ('+sgn(((c.emisF+c.emisL)/c.start.emis-1)*100,0)+'% since 2025). Commitments kept '+c.kept+', broken '+c.broken+'.</p>';
}

/* ---- Stage 1: briefing ----------------------------------------------------- */
function phaseHead(title,intro){return '<div class="phasehead"><div class="intro"><h2>'+title+'</h2><p class="mute">'+intro+'</p></div></div>';}
function briefingView(){
  const R=S.R, p=P(), d=CDEF[S.player];
  let h=phaseHead('Stage 1: Global briefing','Read the news from around the world. Some items are real (blue), some are game results (teal) and some are invented scenarios (amber). Then plan your nation\'s next five years.');
  if(S.round===0) h+='<div class="goodbox"><b>You lead '+esc(d.name)+'.</b> Your objectives: '+d.obj.map(o=>esc(objText(S.player,o,S.cfg.diff,S.cfg.rounds))).join('; ')+'. You will also be scored on prosperity, sustainable development, wellbeing, climate leadership, technology, digital sovereignty, resilience, influence, stability and cooperation.</div>';
  h+='<div class="news">'+R.news.map(n=>'<article class="ncard c-'+esc(n.cat)+'"><div class="row" style="justify-content:space-between"><span class="tiny mute">'+esc(n.cat)+'</span>'+lab(n.lab)+'</div><h4>'+esc(n.t)+'</h4><p class="small">'+esc(n.txt)+'</p></article>').join('')+'</div>';
  h+='<h3 style="margin-top:1rem">Conflicts and tensions</h3><div class="tablewrap"><table><thead><tr><th>Situation</th><th>Status</th><th>Why it matters</th></tr></thead><tbody>'+
   CONFLICTS.map(k=>{const i=S.conf[k.id];return '<tr><td><b>'+esc(k.name)+'</b><details><summary class="small">Context</summary><p class="small">'+esc(k.ctx)+'</p></details></td><td><span class="tag" style="border-color:'+['#4ade80','#facc15','#f97316','#ef4444'][i]+';color:'+['#4ade80','#facc15','#f97316','#ef4444'][i]+'">'+INTENSITY[i]+'</span></td><td class="small">'+esc(k.fx)+'</td></tr>';}).join('')+'</tbody></table></div>';
  h+='<p class="tiny mute">Context marked "Verified" was checked against news reports on 13 December 2026. How these situations develop in the game is hypothetical. The game focuses on consequences for people, economies and cooperation, not on fighting.</p>';
  const o=obligations(S,S.player), ob=oblList(o);
  h+='<h3>Your international commitments this round</h3>'+(ob.length?'<ul>'+ob.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p class="mute small">None yet. Agreements made at summits create commitments from the following round.</p>');
  if(p.received) h+='<div class="goodbox">You receive <b>'+p.received+' tokens</b> from the international climate fund this round. They are added to your budget and locked to renewable energy and climate adaptation.</div>';
  return h+'<div class="navrow"><button class="btn pri" data-act="go" data-v="planning">Next: National planning</button></div>';
}
function oblList(o){const ob=[];
  if(o.renewShare) ob.push('Spend at least <b>'+tk(Math.ceil(o.renewShare*P().budget))+'</b> on renewable energy');
  if(o.fossilMax<1) ob.push('Spend no more than <b>'+tk(Math.floor(o.fossilMax*P().budget))+'</b> on fossil fuels and cut your fossil share by '+o.fossilDrop+' points');
  if(o.emisCut!==null) ob.push(o.emisCut>=0?'Cut your annual emissions by <b>'+Math.round(o.emisCut*100)+'%</b> this round':'Keep emissions growth below <b>'+Math.round(-o.emisCut*100)+'%</b>');
  if(o.carbonprice) ob.push('Keep a <b>domestic carbon price</b> in place');
  if(o.develop) ob.push('Pay at least <b>'+o.develop+' tokens</b> into the climate fund (International development)');
  if(o.landCut) ob.push('Cut land-use (deforestation) emissions by <b>'+Math.round(o.landCut*100)+'%</b>');
  return ob;}

/* ---- Stage 2: planning ----------------------------------------------------- */
/* Climate fund money received this round is locked to renewables and adaptation (half each). */
function fundLock(p){const r=p.received||0,ad=Math.round(r*fundSplit(S));return {renew:r-ad,adapt:ad};}
function minA(p,a){return fundLock(p)[a]||0;}
function enforceLock(p){const L=fundLock(p);Object.keys(L).forEach(a=>{while(p.alloc[a]<L[a]){const d=AREA_IDS.filter(x=>x!==a&&p.alloc[x]>minA(p,x)).sort((x,y)=>p.alloc[y]-p.alloc[x])[0];p.alloc[a]++;if(d)p.alloc[d]--;}});}
const GRP_NOTE={'Defence and security':'Protects you from attacks, hackers and conflicts spilling over.','Helping other countries':'Money you give abroad: emergency aid, and long-term development and climate finance. It helps others, builds trust and counts towards climate finance promises.'};
function polCost(p){return sum(p.policies.map(pid=>(POLICIES.find(x=>x.id===pid)||{cost:0}).cost));}
function planningView(){
  enforceLock(P());
  const p=P(), used=sum(AREA_IDS.map(a=>p.alloc[a])), left=p.budget-used;
  let h=phaseHead('Stage 2: National planning','Share out your budget for the next five years. Every token spent on one priority is a token not spent on another. Some investments, such as renewables and adaptation, take two rounds to deliver in full.');
  h+='<div class="budget" aria-live="polite"><div><div class="tiny mute">Budget this round</div><div class="big">'+p.budget+' tokens</div>'+(p.received?'<div class="tiny">includes '+p.received+' from the climate fund, locked to renewables and adaptation ('+fundLock(p).renew+' and '+fundLock(p).adapt+')</div>':'')+'</div><div class="meter'+(left<0?' over':'')+'"><i style="width:'+Math.min(100,used/p.budget*100)+'%"></i></div><div><b>'+used+'</b> allocated · <b class="'+(left<0?'down':left>0?'':'up')+'">'+left+'</b> left</div></div>';
  h+='<div class="row" style="margin:.7rem 0"><span class="small mute">Quick start:</span><div class="presets">'+Object.keys(PRESETS).map(k=>'<button class="btn sm" data-act="preset" data-v="'+k+'">'+PRESETS[k][0]+'</button>').join('')+'<button class="btn sm" data-act="preset" data-v="clear">Clear</button></div></div>';
  let grp='';
  AREAS.forEach(a=>{ if(a.grp!==grp){ if(grp) h+='</div>'; grp=a.grp; h+='<div class="areagrp"><h4>'+a.grp+'</h4>'+(GRP_NOTE[a.grp]?'<p class="tiny mute" style="margin:-.2rem 0 .3rem">'+GRP_NOTE[a.grp]+'</p>':''); }
    h+='<div class="area"><label for="sl-'+a.id+'" data-tip="'+esc(a.tip)+'">'+esc(a.name)+' <span class="tiny mute" aria-hidden="true">(?)</span></label><input type="range" id="sl-'+a.id+'" min="'+minA(p,a.id)+'" max="'+p.budget+'" step="1" value="'+p.alloc[a.id]+'" data-alloc="'+a.id+'" aria-describedby="tipd-'+a.id+'"><span class="val"><button type="button" data-act="dec" data-v="'+a.id+'" aria-label="Less for '+esc(a.name)+'">−</button><output id="out-'+a.id+'" for="sl-'+a.id+'">'+p.alloc[a.id]+'</output><button type="button" data-act="inc" data-v="'+a.id+'" aria-label="More for '+esc(a.name)+'">+</button></span><span id="tipd-'+a.id+'" class="sr">'+esc(a.tip)+'</span></div>';});
  h+='</div>';
  h+='<div id="preview" class="card" style="margin-top:1rem;box-shadow:none;background:var(--panel2)"><h3 style="margin-top:0">Projected effects by '+S.years[S.round+1]+'</h3><p class="small mute">Working out…</p></div>';
  // policies
  h+='<h3 style="margin-top:1.2rem">Domestic policies <span class="small mute">(up to 4)</span></h3><div class="pols">'+POLICIES.map(pl=>{const on=p.policies.includes(pl.id), dis=(pl.need==='tech70'&&p.tech<70&&!on);
    return '<label class="opt" data-tip="'+esc(pl.tip)+'"><input type="checkbox" data-pol="'+pl.id+'"'+(on?' checked':'')+(dis?' disabled':'')+'><b>'+esc(pl.name)+'</b><br><span class="tiny mute">'+(pl.cost>0?'Costs '+pl.cost+' token'+(pl.cost>1?'s':'')+' a round':pl.cost<0?'Saves '+(-pl.cost)+' tokens a round':'No budget cost')+(dis?' · needs Tech and AI 70+':'')+'</span></label>';}).join('')+'</div>';
  {const pc=polCost(p); h+='<p class="small mute">'+(isLast(S)?'This is the final round, so there is no next budget: policy costs'+(pc?' ('+pc+' tokens)':'')+' come out of your prosperity instead (about '+fmt(Math.max(0,pc)*0.6,1)+' prosperity).':'Policies are paid for from <b>next round\'s</b> budget, not this one. Your policies '+(pc>0?'cost '+pc+' token'+(pc>1?'s':'')+' a round, so next round you will have about '+pc+' fewer to spend.':pc<0?'save '+(-pc)+' tokens a round, so next round you will have about '+(-pc)+' more.':'have no budget cost.'))+'</p>';}
  // data sovereignty
  h+='<h3 style="margin-top:1.2rem">Approach to '+term('data sovereignty')+'</h3><div class="grid3">'+Object.keys(DATA_STANCES).map(k=>{const v=DATA_STANCES[k];return '<label class="opt"><input type="radio" name="data" value="'+k+'" data-set2="data"'+(p.data===k?' checked':'')+'><b>'+esc(v.name)+'</b><ul><li class="up">'+v.ben.map(esc).join('</li><li class="up">')+'</li><li class="down">'+v.risk.map(esc).join('</li><li class="down">')+'</li></ul></label>';}).join('')+'</div>';
  if(CDEF[S.player].home) h+='<p class="small mute">Your country is home to major technology companies, so open data sharing costs you less control than it would cost others.</p>';
  // AI regulation and tech bloc
  h+='<div class="grid2" style="margin-top:1rem"><div><h3>AI regulation and governance</h3>'+Object.keys(AI_REG).map(k=>'<label class="opt" style="margin:.3rem 0"><input type="radio" name="reg" value="'+k+'" data-set2="reg"'+(p.reg===k?' checked':'')+'><b>'+AI_REG[k].name+'</b>: <span class="small">'+AI_REG[k].tip+'</span></label>').join('')+'</div>'+
   '<div><h3>Technology alignment</h3>'+Object.keys(TECH_BLOCS).map(k=>'<label class="opt" style="margin:.3rem 0"><input type="radio" name="tb" value="'+k+'" data-set2="techBloc"'+(p.techBloc===k?' checked':'')+'><b>'+TECH_BLOCS[k]+'</b></label>').join('')+'<p class="small mute">Joining a bloc gives access to allies\' technology but rules out partnerships with the rival bloc and links you to their disputes.</p></div></div>';
  const over=left<0;
  return h+'<div class="navrow">'+(left>0?'<span class="small mute" style="margin-right:auto">'+left+' unspent token'+(left>1?'s':'')+' will be lost.</span>':'')+'<button class="btn" data-act="go" data-v="briefing">Back</button><button class="btn pri" data-act="go" data-v="diplomacy"'+(over?' disabled':'')+'>Next: Diplomacy</button></div>';
}
function schedulePreview(){clearTimeout(UI.prevTimer);UI.prevTimer=setTimeout(renderPreview,120);}
function renderPreview(){
  const el=$('#preview'); if(!el) return;
  const T=JSON.parse(JSON.stringify(S,(k,v)=>k==='_snap'?undefined:v)); T.R.expl={};
  const id=S.player, c0=S.C[id];
  applyEffects(T,id); const c1=T.C[id];
  const keys=['prosperity','wellbeing','equality','stability','energySec','foodSec','waterSec','tech','digital','sovereignty','resilience'];
  const o=obligations(S,id), p=P(), warn=[];
  const need=0.22*p.alloc.renew+0.18*p.alloc.ai+0.18*p.alloc.digital+(p.policies.includes('chips')?1.5:0), have=p.minerals+CDEF[id].minProd;
  if(need>have) warn.push('Not enough critical minerals: you need about '+fmt(need,0)+' units but have '+fmt(have,0)+'. Renewables, AI and data centres will be less effective. A minerals deal in Diplomacy would help.');
  if(balance(c1)<0) warn.push('Energy demand will outgrow supply ('+sgn(balance(c1),0)+'). Expect blackouts, higher bills and lost output. Invest more in energy, or less in power-hungry AI and data centres.');
  if(o.renewShare&&p.alloc.renew<Math.ceil(o.renewShare*p.budget)) warn.push('Your renewables commitment needs at least '+Math.ceil(o.renewShare*p.budget)+' points.');
  if(o.develop&&p.alloc.develop<o.develop) warn.push('Your climate finance pledge needs at least '+o.develop+' tokens in International development.');
  if(o.fossilMax<1&&p.alloc.fossil>Math.floor(o.fossilMax*p.budget)) warn.push('The fossil fuel phase-down allows at most '+Math.floor(o.fossilMax*p.budget)+' tokens on fossil fuels.');
  if(p.policies.length>4) warn.push('Only 4 policies can be active.');
  const e0=c0.emisF+c0.emisL, e1=c1.emisF+c1.emisL;
  el.innerHTML='<h3 style="margin-top:0">Projected effects by '+S.years[S.round+1]+' <span class="tiny mute">(before events, conflicts and other countries\' choices)</span></h3>'+
   '<div class="row small" style="gap:.4rem 1rem">'+keys.map(k=>{const d=c1[k]-c0[k];return '<span>'+INAME[k]+' <b class="'+(d>0.25?'up':d<-0.25?'down':'')+'">'+(d>0.25?'▲':d<-0.25?'▼':'•')+' '+sgn(d)+'</b></span>';}).join('')+'</div>'+
   '<p class="small" style="margin:.5rem 0 0">Emissions: <b>'+fmt(e0,2)+' → '+fmt(e1,2)+' Gt</b> ('+sgn((e1/e0-1)*100,0)+'%) · Fossil share '+Math.round(c0.fossil)+'% → '+Math.round(c1.fossil)+'% · Energy balance '+sgn(balance(c1),0)+'</p>'+
   (warn.length?warn.map(w=>'<div class="warnbox small">'+esc(w)+'</div>').join(''):'<div class="goodbox small">No resource or commitment problems found.</div>');
}

/* ---- Stage 3: diplomacy ---------------------------------------------------- */
function diplomacyView(){
  const R=S.R, p=P();
  let h=phaseHead('Stage 3: International diplomacy','Use your diplomatic actions to build partnerships, secure resources, offer or seek finance, mediate in conflicts and send aid. Countries respond according to their own interests and their relationship with you.');
  h+='<div class="budget"><div><div class="tiny mute">Actions left</div><div class="big">'+R.diploLeft+'</div></div><div><div class="tiny mute">Influence points</div><div class="big">'+p.ip+' IP</div></div><div class="small mute grow">Budget costs are taken from next round\'s budget.</div></div>';
  if(R.offers.length) h+='<h3 style="margin-top:1rem">Offers and requests</h3>'+R.offers.map(o=>'<div class="agcard" style="margin:.4rem 0"><p style="margin:0 0 .4rem">'+esc(o.txt)+'</p>'+(o.state==='open'?'<div class="row"><button class="btn sm pri" data-act="offer" data-v="'+o.i+'" data-y="1">Accept</button><button class="btn sm" data-act="offer" data-v="'+o.i+'" data-y="0">Decline</button></div>':'<span class="tag">'+o.state+'</span>')+'</div>').join('');
  h+='<h3 style="margin-top:1rem">Choose a country</h3><div class="clist">'+CIDS.filter(x=>x!==S.player).map(id=>{const c=S.C[id],r=rel(S,S.player,id);
    return '<button class="cbtn" style="--c:'+CDEF[id].col+'" aria-pressed="'+(UI.sel===id)+'" data-act="selc" data-v="'+id+'"><b>'+esc(CDEF[id].name)+'</b><span class="tiny mute">'+relLabel(r)+' ('+Math.round(r)+')'+(c.sanctioned?' · sanctioned':'')+'</span>'+relBar(r)+'</button>';}).join('')+'</div>';
  if(UI.sel&&UI.sel!==S.player){const id=UI.sel;
    h+='<div class="card" style="margin-top:.8rem;box-shadow:none;background:var(--panel2);border-left:6px solid '+CDEF[id].col+'"><h3 style="margin-top:0">Actions with '+esc(CDEF[id].name)+'</h3><div class="grid2">'+Object.keys(DIPLO).map(t=>{
      if(t==='lift'&&!S.sanctions.find(s=>s.by===S.player&&s.on===id)) return ''; if(t==='sanction'&&S.sanctions.find(s=>s.by===S.player&&s.on===id)) return '';
      if(t==='finance'&&isRecipient(p)) return ''; if(t==='askfund'&&!isRecipient(p)) return '';
      const a=DIPLO[t], ev=diploEval(S,t,id), out=t==='sanction'?'No agreement needed: you can do this alone. Expect: their economy −2.5, yours −0.8, relations with them −25, and their allies cooler towards you.':t==='lift'?'No agreement needed. They will welcome it; your allies may not.':t==='improve'?'They will welcome the visit (relations up a little).':ev.ok?'Outlook: likely to agree':'Outlook: '+ev.why;
      const dis=R.diploLeft<=0||p.ip<a.ip;
      return '<div class="opt" style="cursor:default"><b>'+a.name+'</b> <span class="tiny mute">'+a.ip+' IP'+(a.cap?' + '+a.cap+' budget':'')+'</span><p class="small" style="margin:.2rem 0">'+esc(a.tip)+'</p><p class="tiny '+(ev.ok?'up':'down')+'">'+esc(out)+'</p><button class="btn sm" data-act="diplo" data-v="'+t+'"'+(dis?' disabled':'')+'>'+a.name+'</button></div>';}).join('')+'</div></div>';}
  else h+='<p class="small mute">Select a country above or on the map to see what you can do.</p>';
  h+='<h3 style="margin-top:1rem">Peace and humanitarian action</h3><div class="tablewrap"><table><tbody>'+CONFLICTS.map(k=>{const i=S.conf[k.id];
    return '<tr><td><b>'+esc(k.name)+'</b><br><span class="tiny mute">'+INTENSITY[i]+'</span></td><td class="n"><div class="row" style="justify-content:flex-end">'+(i>0?'<button class="btn sm" data-act="mediate" data-v="'+k.id+'"'+(R.diploLeft<=0||p.ip<3?' disabled':'')+'>Mediate (3 IP)</button>':'<span class="tiny mute">Calm</span>')+(['gaza','ukraine','sahel','iran'].includes(k.id)&&i>0?'<button class="btn sm" data-act="aid" data-v="'+k.id+'"'+(R.diploLeft<=0?' disabled':'')+'>Humanitarian aid (3 budget)</button>':'')+'</div></td></tr>';}).join('')+'</tbody></table></div>';
  h+='<p class="tiny mute">Mediation makes de-escalation more likely but never certain. Aid reduces suffering; it does not change who is winning anything.</p>';
  {const mates=b=>CIDS.filter(x=>x!==S.player&&S.C[x].bloc===b).map(x=>CDEF[x].name);
  h+='<h3 style="margin-top:1rem">Negotiating bloc</h3><p class="small">At summits, every member of a bloc weighs the bloc\'s shared view as well as its own: <b>30% of each member\'s vote decision comes from the average interests of the other members</b>, including yours. Joining a bloc pulls its members towards what suits you, and pulls you into their positions in the eyes of others. It costs nothing and does not change relations.</p>'+chips('cBloc',p.bloc,Object.keys(BLOCS).map(b=>[b,BLOCS[b].name]),'Negotiating bloc')+'<p class="small mute">'+esc(BLOCS[p.bloc].tip)+'</p>'+(p.bloc!=='none'?'<p class="small">Other members now: <b>'+(mates(p.bloc).join(', ')||'none (on your own, the bloc has no effect)')+'</b></p>':'');}
  return h+'<div class="navrow"><button class="btn" data-act="go" data-v="planning">Back</button><button class="btn pri" data-act="go" data-v="summit">Next: Global summit</button></div>';
}

/* ---- Stage 4: summit ------------------------------------------------------- */
function impactFor(type,level,formula){ // plain-English description of what a proposal means for the player
  const T=JSON.parse(JSON.stringify({agreements:S.agreements})).agreements; T[type]={type,level,formula};
  const save=S.agreements; S.agreements=T; const o=obligations(S,S.player); S.agreements=save;
  const ob=oblList(o).filter(x=>x); const p=P();
  let extra='';
  if(type==='finance'&&isRecipient(p)) extra='You would receive more money from the climate fund.';
  if(type==='techtransfer'&&isRecipient(p)) extra='You would receive clean technology and know-how.';
  if(type==='compute'&&isRecipient(p)) extra='You would gain access to computing power and AI models.';
  if((type==='lossdamage'||type==='adaptfund')&&isRecipient(p)) extra='You could receive support after disasters and for adaptation.';
  if(type==='fossil'&&p.exp>0.2) extra='Your fossil fuel exports would lose value as world demand falls.';
  if(type==='aigov') extra='AI electricity demand falls and cyber risks drop; light-touch AI growth slows.';
  if(type==='datashare') extra=p.data==='domestic'?'You would gain little: you keep data at home.':'Cheaper digital infrastructure, slightly less control over data.';
  if(type==='cyber') extra='Cyber attacks become less likely and less damaging.';
  if(type==='migration') extra=CDEF[S.player].dev==='developed'?'You would help host people displaced by climate impacts.':'Safer routes for people displaced by climate impacts.';
  if(type==='ecosystems') extra=(S.player==='br'||S.player==='af')?'You would be paid to protect forests, but must cut deforestation.':'Forests and oceans are protected; you pay a little through the fund.';
  return (ob.length?'From next round: '+ob.join('; ')+'. ':'')+extra || 'Little direct cost to you.';
}
function lobbyPanel(a){
  const tid=UI.lobbyTarget[a.key]||CIDS.filter(x=>x!==S.player)[0], pv=UI.votes[a.key]||(a.by===S.player?'yes':isMotion(a)?'no':'yes'), dir=pv==='no'?'no':'yes';
  const lean=voteOf(S,tid,Object.assign({},a,{noise:null})).U, leanTxt=lean>0.25?'leaning yes':lean<-0.25?'leaning no':'undecided';
  const opt=(mode,label,cost,eff)=>{const c=lobbyCheck(S,tid,mode);return '<div class="lobopt'+(c.ok?'':' off')+'"><button class="btn sm" data-act="lobby" data-k="'+a.key+'" data-v="'+mode+'"'+(c.ok?'':' disabled')+'>'+label+'</button><span class="small"><b>'+cost+'</b>. '+eff+(c.ok?'':' <span class="down">'+esc(c.msg)+'</span>')+'</span></div>';};
  return '<details'+(UI.lobbyOpen===a.key?' open':'')+' data-lob="'+a.key+'"><summary>Lobby a country to vote '+dir+'</summary>'+
   '<p class="small" style="margin:.4rem 0">Lobbying nudges one country towards <b>your vote ('+dir+')</b>. Each option works on its own; the effects add up. Choose a country to see what is possible.</p>'+
   '<div class="row">'+chips('cLob',tid,CIDS.filter(x=>x!==S.player).map(id=>[id,esc(CDEF[id].name)]),'Country to lobby',' data-k="'+a.key+'"')+'<span class="small mute">'+esc(CDEF[tid].name)+' is '+leanTxt+'. Relations '+Math.round(rel(S,S.player,tid))+'.</span></div>'+
   opt('persuade','Persuade','2 IP','A fair push towards '+dir+'. Relations +1.')+
   opt('pressure','Pressure','1 IP','A smaller push, and relations −8. Only works on countries with less influence than you.')+
   opt('finance','Finance sweetener','2 tokens next round','The strongest push: you pay 2 tokens into their climate funding. Relations +4. Developing countries only.')+'</details>';}
function motionImpact(a){
  const w=motionTargets(a).filter(t=>S.agreements[t]).map(t=>{const cur=S.agreements[t];return PROPOSALS[t].name+' would drop from '+LEVELS[cur.level]+(cur.level>1?' to '+LEVELS[cur.level-1]:' to nothing (scrapped)');});
  const bl=motionBlocks(a).filter(t=>PROPOSALS[t]).map(t=>PROPOSALS[t].name.toLowerCase());
  return (w.length?w.join('; ')+', and so would your commitments under '+(w.length>1?'them':'it')+'. ':'')+(bl.length?'No '+bl.join(', ')+' deal could pass at this summit. ':'')+
    (a.type==='dropfossil'?'If 4 or more countries back it, they can refuse to sign any fossil fuel deal even if it fails; because a real COP needs everyone to agree, that blocks fossil fuel and emissions deals at this summit.':'');}
function summitView(){
  const R=S.R, p=P();
  let h=phaseHead('Stage 4: Global climate summit','Inspired by the UN '+term('COP')+' process. Countries vote on the proposals on the agenda. You may table one proposal, amend one other, and spend influence to win votes. A proposal passes with at least six votes in favour and a two-thirds majority of those voting yes or no. Real UN summits need '+term('consensus')+' (every country must agree), which this game only uses for the fossil fuel block.');
  if(R.summitDone) return h+summitResults();
  h+='<div class="budget"><div><div class="tiny mute">Influence points</div><div class="big">'+p.ip+' IP</div></div><div class="small mute grow">Proposal: 3 IP · Amendment to another proposal: 2 IP · Lobbying one country: Persuade 2 IP · Pressure 1 IP (harms relations; only on less influential countries) · Finance sweetener 2 tokens (developing countries only)</div></div>';
  if(S.round===S.cfg.rounds-1) h+='<div class="warnbox small">This is the last summit before 2050. Agreements made now mainly shape the world after the game ends, but they count towards global cooperation.</div>';
  h+='<div class="agenda" style="margin-top:.8rem">';
  if(!R.agenda.length) h+='<p class="mute">No country has tabled a proposal. You could table one below.</p>';
  R.agenda.forEach(a=>{
    const cur=S.agreements[a.type];
    const pv=UI.votes[a.key]||(a.by===S.player?'yes':'');
    let yes=0,no=0; const chips=CIDS.filter(x=>x!==S.player).map(id=>{const U=voteOf(S,id,Object.assign({},a,{noise:null})).U;const v=U>0.45?'lyes':U<-0.45?'lno':'abstain'; if(v==='lyes')yes++; if(v==='lno')no++;
      return '<span class="vchip '+v+'" title="'+(v==='lyes'?'Leaning yes':v==='lno'?'Leaning no':'Undecided')+'">'+esc(CDEF[id].name)+(v==='lyes'?': yes?':v==='lno'?': no?':': ?')+'</span>';}).join('');
    const mo=isMotion(a), tgt=a.type==='weaken'?S.agreements[a.target]:null;
    h+='<div class="agcard"'+(mo?' style="border-color:var(--bad)"':'')+'><div class="row" style="justify-content:space-between"><div><span class="tag"'+(mo?' style="color:var(--bad);border-color:var(--bad)"':'')+'>'+PROPOSALS[a.type].cat+'</span> <b style="font-size:1.05rem">'+propName(a)+'</b> '+(mo?'':'<span class="tag game">'+LEVELS[a.level]+'</span>')+'</div><span class="small mute">Tabled by '+esc(CDEF[a.by].name)+'</span></div>'+
     '<p class="small" style="margin:.4rem 0">'+esc(PROPOSALS[a.type].tip)+(mo&&MOTIONS[a.type].real?' '+lab('Real')+' '+esc(MOTIONS[a.type].real):'')+(a.why?' <b>Why now:</b> '+esc(a.why)+'.':'')+(a.formula&&(a.type==='finance'||a.type==='lossdamage')?' Payment formula: <b>'+FUND_FORMULAS[a.formula].name+'</b>.':'')+(cur?' Currently in force at '+LEVELS[cur.level]+' level.':'')+'</p>'+
     '<p class="small"><b>What it means for you:</b> '+(mo?motionImpact(a):impactFor(a.type,a.level,a.formula))+'</p>'+
     '<div class="small mute">Early soundings (not certain): about '+yes+' leaning yes, '+no+' leaning no</div><div class="vchips">'+chips+'</div>'+
     '<div class="row" style="margin-top:.4rem"><span class="small">Your vote:</span><span class="seg" role="group" aria-label="Your vote">'+['yes','no','abstain'].map(v=>'<button data-act="pvote" data-k="'+a.key+'" data-v="'+v+'" aria-pressed="'+(pv===v)+'">'+v[0].toUpperCase()+v.slice(1)+'</button>').join('')+'</span>'+
     (mo?'':'<span class="small" style="margin-left:.5rem">Amend:</span>')+(mo?'':'<button class="btn sm" data-act="amend" data-k="'+a.key+'" data-v="-1">Weaken</button><button class="btn sm" data-act="amend" data-k="'+a.key+'" data-v="1">Strengthen</button>')+'</div>'+
     lobbyPanel(a)+'</div>';
  });
  h+='</div>';
  if(!R.playerProp){
    const avail=PROP_IDS.filter(t=>!R.agenda.find(a=>a.type===t)&&(!S.agreements[t]||S.agreements[t].level<3));
    const t=UI.propType&&avail.includes(UI.propType)?UI.propType:avail[0], L=UI.propLevel||2, f=UI.propFormula||'mixed';
    h+='<div class="card" style="margin-top:1rem;box-shadow:none;background:var(--panel2)"><h3 style="margin-top:0">Table your own proposal (3 IP)</h3><div class="row">'+chips('cPtype',t,avail.map(x=>[x,'<span class="tiny mute">'+PROPOSALS[x].cat+'</span> '+PROPOSALS[x].name+(S.agreements[x]?' (strengthen)':'')]),'Proposal topic')+
     '<span class="seg" role="group" aria-label="Ambition">'+[1,2,3].map(l=>'<button data-act="plevel" data-v="'+l+'" aria-pressed="'+(L===l)+'">'+LEVELS[l]+'</button>').join('')+'</span>'+
     ((t==='finance'||t==='lossdamage')?'<span class="small">Who pays:</span>'+chips('cForm',f,Object.keys(FUND_FORMULAS).map(k=>[k,FUND_FORMULAS[k].name]),'Payment formula'):'')+
     '<button class="btn pri sm" data-act="propose">Table proposal</button></div>'+(t?'<p class="small" style="margin-bottom:0">'+esc(PROPOSALS[t].tip)+' <b>For you:</b> '+impactFor(t,L,f)+'</p>':'')+'</div>';
  }
  return h+'<div class="navrow"><button class="btn" data-act="go" data-v="diplomacy">Back</button><button class="btn pri" data-act="vote"'+(R.agenda.length?'':' ')+'>'+(R.agenda.length?'Hold the vote':'Close the summit')+'</button></div>';
}
function summitResults(){
  const R=S.R;
  let h=R.votes.length?R.votes.map(x=>'<div class="result '+(x.pass?'pass':'fail')+'"><div class="row" style="justify-content:space-between"><b>'+propName(x.a)+(isMotion(x.a)?'':' ('+LEVELS[x.a.level]+')')+'</b><span class="tag" style="color:'+(x.pass?'var(--good)':'var(--bad)')+';border-color:currentColor">'+(x.pass?'Adopted':x.blocked?'Rejected, but blocking':'Rejected')+'</span></div><p class="small" style="margin:.3rem 0">'+esc(x.why)+(x.effect?' '+esc(x.effect):'')+'</p><div class="vchips">'+CIDS.map(id=>'<span class="vchip '+x.votes[id].v+'">'+esc(CDEF[id].name)+': '+x.votes[id].v+'</span>').join('')+'</div></div>').join(''):'<p class="mute">No proposals were voted on.</p>';
  const ob=oblList(obligations(S,S.player));
  h+='<h3 style="margin-top:1rem">Your commitments for next round</h3>'+(ob.length?'<ul>'+ob.map(x=>'<li>'+x+'</li>').join('')+'</ul><p class="small mute">Agreements do not enforce themselves. Breaking a commitment damages your international trust; keeping it builds trust.</p>':'<p class="mute small">None.</p>');
  return h+'<div class="navrow"><button class="btn pri" data-act="go" data-v="events">Next: Events</button></div>';
}

/* ---- Stage 5: events ------------------------------------------------------- */
function eventsView(){
  const R=S.R, i=R.eventIdx, e=R.events[i];
  let h=phaseHead('Stage 5: Event resolution','The world does not stand still. Climate hazards, breakthroughs, shocks and political changes affect every country. How hard they hit depends on your earlier choices.');
  h+='<div class="dots" aria-label="Event '+(i+1)+' of '+R.events.length+'">'+R.events.map((x,j)=>'<i class="'+(j<=i?'on':'')+'"></i>').join('')+'</div>';
  {const p=S.C[S.player]; h+='<p class="small" style="text-align:center">'+(isLast(S)?'Final round: any emergency spending now comes straight out of prosperity.':'Budget already committed for next round: <b>'+fmt(p.carry,0)+' tokens</b>')+' · Influence points: <b>'+Math.round(p.ip)+'</b></p>';}
  if(!e) return h+'<div class="navrow"><button class="btn pri" data-act="endround">See the outcome</button></div>';
  h+='<article class="evcard"><div class="row" style="justify-content:space-between"><span class="cat">'+esc(e.cat)+'</span>'+lab(e.lab)+'</div><h3 style="font-size:1.3rem">'+esc(e.title)+'</h3><p>'+esc(e.text||'')+'</p>';
  if(!e.done){
    if(e.choice){ h+='<p class="small"><b>Your decision:</b></p><div class="choices">'+e.choice.map(c=>'<button class="btn" data-act="evchoice" data-v="'+c.k+'"'+(c.need&&S.C[S.player].ip<c.need?' disabled title="Not enough influence points"':'')+'>'+esc(c.t)+'</button>').join('')+'</div>'; }
    else h+='<div class="navrow" style="border:0"><button class="btn pri" data-act="evchoice" data-v="">See what happens</button></div>';
  } else {
    if(e.chose) h+='<p class="small"><b>You chose:</b> '+esc(e.chose)+'</p>';
    const eff=(e.eff||[]).filter(x=>Object.keys(x).some(k=>!['id','s'].includes(k)&&Math.abs(x[k])>=0.05));
    if(eff.length) h+='<ul class="efflist">'+eff.map(x=>'<li'+(x.id===S.player?' style="border-color:var(--orange)"':'')+'><b>'+esc(CDEF[x.id].name)+'</b>: '+Object.keys(x).filter(k=>INAME[k]&&Math.abs(x[k])>=0.05).map(k=>INAME[k]+' '+sgn(x[k])).concat(x.disp?['about '+fmt(x.disp,1)+' million people displaced']:[]).join(', ')+'</li>').join('')+'</ul>';
    else h+='<p class="small mute">Effects play out across the world over the coming years.</p>';
    if(e.ld&&S.agreements.lossdamage) h+='<p class="small up">The loss and damage fund pays out to affected developing countries.</p>';
    h+='<div class="navrow" style="border:0">'+(i<R.events.length-1?'<button class="btn pri" data-act="nextev">Next event</button>':'<button class="btn pri" data-act="endround">See the outcome</button>')+'</div>';
  }
  return h+'</article>';
}

/* ---- Stage 6: outcome ------------------------------------------------------ */
function outcomeView(){
  const o=S.R.outcome, p=P(), b=o.before[S.player], hy=S.hist;
  const n=hy.temp.length;
  let h=phaseHead('Stage 6: Outcome review',(S.years[S.round+1])+'. Here is how your nation and the world changed, and why.');
  h+='<div class="grid3"><div class="gstat"><div class="k">Global warming</div><div class="v">'+hy.temp[n-2].toFixed(2)+' → <span style="color:'+tempCol(S.G.temp)+'">'+S.G.temp.toFixed(2)+'°C</span></div></div><div class="gstat"><div class="k">World emissions</div><div class="v">'+hy.emis[n-2].toFixed(1)+' → '+S.G.emis.toFixed(1)+' Gt/yr</div></div><div class="gstat"><div class="k">Sea level since 2025</div><div class="v">+'+fmt(S.G.sl,1)+' cm</div></div></div>';
  if(o.tips.length) h+=o.tips.map(t=>'<div class="warnbox"><b>Tipping point crossed: '+esc(t.name)+'.</b> This adds extra warming and impacts for decades. '+term('tipping point','What is a tipping point?')+'</div>').join('');
  // indicator table with explanations
  const E=S.R.expl, keys=['prosperity','wellbeing','equality','stability','energySec','foodSec','waterSec','tech','digital','sovereignty','resilience','influence','trust'];
  h+='<h3 style="margin-top:1rem">Your nation</h3><div class="tablewrap"><table><thead><tr><th>Indicator</th><th class="n">Before</th><th class="n">After</th><th class="n">Change</th><th>Main reasons</th></tr></thead><tbody>'+keys.map(k=>{
    const d=p[k]-b[k]; const rs=reasons(E[k]);
    return '<tr><td>'+INAME[k]+'</td><td class="n">'+Math.round(b[k])+'</td><td class="n"><b>'+Math.round(p[k])+'</b></td><td class="n '+(d>0.4?'up':d<-0.4?'down':'')+'">'+(d>0.4?'▲ ':d<-0.4?'▼ ':'')+sgn(d)+'</td><td class="small">'+(rs.length?rs.slice(0,3).map(r=>'<span class="'+(r.d>0?'up':'down')+'">'+sgn(r.d)+'</span> '+esc(r.why)).join('<br>'):'<span class="mute">Little change</span>')+'</td></tr>';}).join('')+'</tbody></table></div>';
  const e1=p.emisF+p.emisL;
  h+='<p>Your emissions: <b>'+fmt(b.emis,2)+' → '+fmt(e1,2)+' Gt</b> ('+sgn((e1/b.emis-1)*100,0)+'%). Fossil share of energy: '+Math.round(b.fossil)+'% → '+Math.round(p.fossil)+'%.</p>';
  const notes=(E.note||[]).map(x=>x.why); if(notes.length) h+='<ul class="small">'+notes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
  // commitments
  const mine=o.comp[S.player];
  if(mine.length) h+='<h3>Your commitments</h3><ul>'+mine.map(x=>'<li class="'+(x.ok?'up':'down')+'">'+(x.ok?'Kept: ':'Broken: ')+esc(x.what)+'</li>').join('')+'</ul>';
  const broke=CIDS.filter(id=>id!==S.player&&o.comp[id].some(x=>!x.ok));
  if(Object.keys(S.agreements).length) h+='<p class="small">'+(broke.length?'Countries that broke at least one commitment: '+broke.map(x=>CDEF[x].name).join(', ')+'. Their trust has fallen.':'Every other country kept its commitments this round.')+'</p>';
  // conflicts
  h+='<h3>Conflicts and tensions</h3><ul class="small">'+o.confOut.map(c=>'<li><b>'+esc(c.k.name)+'</b>: '+INTENSITY[c.from]+(c.to!==c.from?' → <b class="'+(c.to<c.from?'up':'down')+'">'+INTENSITY[c.to]+'</b>':' (no change)')+(c.note?' '+esc(c.note):'')+'</li>').join('')+'</ul>';
  h+='<p class="small">Humanitarian appeals were '+(o.cover>=0.9?'well funded':o.cover>=0.6?'partly funded':'badly underfunded')+' this round. The climate fund received '+o.pool+' tokens from all countries.'+(p.fundNext&&!isLast(S)?' You will receive <b>'+p.fundNext+' tokens</b> next round.':'')+'</p>';
  const last=S.round>=S.cfg.rounds-1;
  return h+'<div class="navrow"><button class="btn pri" data-act="next">'+(last?'See the final report':'Start the next round ('+S.years[S.round+1]+'–'+S.years[S.round+2]+')')+'</button></div>';
}
function reasons(list){ if(!list) return []; const m={}; list.forEach(x=>m[x.why]=(m[x.why]||0)+x.d); return Object.keys(m).map(k=>({why:k,d:m[k]})).filter(x=>Math.abs(x.d)>=0.15).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)); }

/* ---- Other tabs ------------------------------------------------------------ */
function nationView(id){
  const c=S.C[id], d=CDEF[id], sd=sdgOf(S,id), hc=S.hist.C[id];
  let h='<h2>'+esc(d.name)+': national dashboard</h2><div class="grid2"><div>'+IND.map(x=>indRow(x[0],c[x[0]])).join('')+'</div><div>';
  h+='<h3 style="margin-top:0">Energy and emissions</h3><p class="small">Energy from fossil fuels: <b>'+Math.round(c.fossil)+'%</b></p><div class="meter" style="height:16px"><i style="width:'+c.fossil+'%;background:#78716c"></i></div><p class="tiny mute">Grey: fossil fuels. The rest is renewables, nuclear and other low-carbon sources.</p>';
  h+='<p class="small">Emissions: <b>'+fmt(c.emisF+c.emisL,2)+' Gt CO2</b> (fossil '+fmt(c.emisF,2)+', land use '+fmt(c.emisL,2)+') · per person '+fmt((c.emisF+c.emisL)/d.pop*1000,1)+' t · historical share about '+d.hist+'% '+lab('Real')+'</p>';
  h+='<p class="small">Energy supply '+Math.round(c.supply)+' vs demand '+Math.round(c.demand)+' (balance '+sgn(balance(c),0)+') · Fossil export reliance '+Math.round(c.exp*100)+'% · Minerals '+fmt(c.minerals,0)+' units (you produce '+d.minProd+' a round)</p>';
  h+=lineChart([{n:'Emissions (Gt)',v:hc.emis,c:'var(--orange)'}],S.hist.year,{h:120,label:'Your emissions (Gt CO2 a year)'});
  h+=lineChart([{n:'Prosperity',v:hc.pros,c:'var(--teal)'},{n:'SDG score',v:hc.sdg,c:'var(--blue)'}],S.hist.year,{h:120,label:'Prosperity and SDG score',min:0,max:100});
  h+='<p class="small">Climate fund: given '+Math.round(c.fundOut)+' · received '+Math.round(c.fundIn)+' · humanitarian aid '+Math.round(c.humTotal)+' · commitments kept '+c.kept+', broken '+c.broken+'</p>';
  h+='<p class="small">Policies: '+(c.policies.length?c.policies.map(x=>POLICIES.find(p=>p.id===x).name).join(', '):'none')+'<br>Data: '+DATA_STANCES[c.data].name+' · AI rules: '+AI_REG[c.reg].name+' · Technology: '+TECH_BLOCS[c.techBloc]+'</p></div></div>';
  h+='<h3>Sustainable Development Goals <span class="small mute">(game score '+sd.avg+')</span></h3><div class="sdg">'+Object.keys(sd.items).map(k=>'<div><b style="color:'+barCol(sd.items[k])+'">'+Math.round(sd.items[k])+'</b>'+esc(k)+'</div>').join('')+'</div>';
  if(id===S.player) h+='<h3>Your strategic objectives</h3><ul>'+d.obj.map(o=>{const m=objectiveMet(S,id,o);return '<li class="'+(m?'up':'')+'">'+(m?'On track: ':'Not yet: ')+esc(objText(id,o,S.cfg.diff,S.cfg.rounds))+' <span class="small mute">(now: '+esc(objValue(S,id,o))+')</span></li>';}).join('')+'</ul>';
  return h;
}
function worldView(){
  const H=S.hist;
  let h='<h2>The world</h2><div class="grid2"><div>'+lineChart([{n:'Warming (°C)',v:H.temp,c:'#f97316'}],H.year,{h:150,label:'Global warming (°C above 1850–1900)',min:1.2,max:Math.max(2.2,Math.max(...H.temp)+0.1),ref:[1.5,2.0]})+'</div><div>'+lineChart([{n:'Emissions',v:H.emis,c:'#60a5fa'}],H.year,{h:150,label:'World CO2 emissions (Gt a year)',min:0,max:Math.max(50,Math.max(...H.emis)+5)})+'</div></div>';
  const used=S.G.cum; const b15=236,b17=596,b20=1121;
  h+='<h3>Carbon budgets '+lab('Real')+'</h3><p class="small">How much of the remaining CO2 budget (from 2025) has been used. Budgets for a 50% chance, Global Carbon Budget 2026.</p>'+[['1.5°C',b15],['1.7°C',b17],['2.0°C',b20]].map(b=>'<div class="ind"><span class="small">'+b[0]+' ('+b[1]+' Gt)</span><span class="bar"><i style="width:'+Math.min(100,used/b[1]*100)+'%;background:'+(used>b[1]?'var(--bad)':'var(--warn)')+'"></i></span><span class="num">'+Math.min(999,Math.round(used/b[1]*100))+'%</span></div>').join('');
  h+='<h3>Countries and blocs</h3><div class="tablewrap"><table><thead><tr><th>Country</th><th class="n">Emissions (Gt)</th><th class="n">Change since 2025</th><th class="n">Per person (t)</th><th class="n">Prosperity</th><th class="n">Tech</th><th class="n">Resilience</th><th class="n">Trust</th></tr></thead><tbody>'+
   CIDS.map(id=>{const c=S.C[id],e=c.emisF+c.emisL;return '<tr'+(id===S.player?' style="font-weight:700"':'')+'><td><span style="color:'+CDEF[id].col+'">■</span> '+esc(CDEF[id].name)+'</td><td class="n">'+fmt(e,2)+'</td><td class="n '+(e<c.start.emis?'up':'down')+'">'+sgn((e/c.start.emis-1)*100,0)+'%</td><td class="n">'+fmt(e/CDEF[id].pop*1000,1)+'</td><td class="n">'+Math.round(c.prosperity)+'</td><td class="n">'+Math.round(c.tech)+'</td><td class="n">'+Math.round(c.resilience)+'</td><td class="n">'+Math.round(c.trust)+'</td></tr>';}).join('')+
   '<tr><td class="mute">Rest of the world</td><td class="n">'+fmt(S.G.rowF+S.G.rowL,2)+'</td><td colspan="6" class="small mute">Countries not in the game follow the global mood set at summits.</td></tr></tbody></table></div>';
  h+='<div class="grid2"><div><h3>Agreements in force</h3>'+(Object.keys(S.agreements).length?'<ul>'+Object.values(S.agreements).map(a=>'<li><b>'+PROPOSALS[a.type].name+'</b> ('+LEVELS[a.level]+'), '+a.year+', tabled by '+esc(CDEF[a.by].name)+'</li>').join('')+'</ul>':'<p class="mute">None yet.</p>')+'</div><div><h3>Global indicators</h3><ul class="small"><li>Global SDG score: <b>'+globalSDG(S)+'</b></li><li>Cooperation index: <b>'+S.G.coop+'</b></li><li>Global ecosystems index: <b>'+Math.round(S.G.eco)+'</b></li><li>People displaced by climate impacts since 2025 (game estimate): <b>'+Math.round(S.G.displaced)+' million</b></li><li>Food price index: <b>×'+fmt(S.G.food,2)+'</b></li><li>AI energy per task: <b>×'+fmt(S.G.aiEff,2)+'</b>, AI use: <b>×'+fmt(S.G.aiUse,2)+'</b> ('+term('rebound effect')+')</li><li>Tipping points crossed: <b>'+(Object.keys(S.G.tip).filter(k=>S.G.tip[k]).join(', ')||'none')+'</b></li></ul></div></div>';
  return h;
}
function relationsView(){
  let h='<h2>Relations</h2><p class="mute">Relationships change with trade, aid, sanctions, votes, technology blocs and whether you keep your promises. Countries can cooperate on one issue while competing on another.</p><div class="tablewrap"><table><thead><tr><th>Country</th><th>Relations with you</th><th>Bloc</th><th>Technology</th><th>Data approach</th></tr></thead><tbody>'+
   CIDS.filter(x=>x!==S.player).map(id=>{const r=rel(S,S.player,id),c=S.C[id];return '<tr><td><b>'+esc(CDEF[id].name)+'</b>'+(c.sanctioned?'<br><span class="tiny down">Under sanctions</span>':'')+'</td><td style="min-width:150px">'+relLabel(r)+' ('+Math.round(r)+')'+relBar(r)+'</td><td class="small">'+BLOCS[c.bloc].name+'</td><td class="small">'+TECH_BLOCS[c.techBloc]+'</td><td class="small">'+DATA_STANCES[c.data].name+'</td></tr>';}).join('')+'</tbody></table></div>';
  h+='<h3>Sanctions in force</h3>'+(S.sanctions.length?'<ul class="small">'+S.sanctions.map(s=>'<li>'+esc(CDEF[s.by].name)+' on '+esc(CDEF[s.on].name)+'</li>').join('')+'</ul>':'<p class="mute">None.</p>');
  return h;
}
function treeView(){
  const c=P();
  return '<h2>Development</h2><p class="mute">Long-term programmes unlock as you invest in the matching areas over several rounds. Benefits are permanent.</p><div class="tree">'+TREE.map(t=>{const prog=c.treeP[t.id], lvl=c.tree[t.id], nxt=TREE_COST[lvl];
    return '<div class="card" style="box-shadow:none"><h3 style="margin-top:0">'+t.name+'</h3><p class="tiny mute">Grows with: '+t.src.map(a=>AREAS.find(x=>x.id===a).name).join(' and ')+'</p>'+t.tiers.map((x,i)=>'<div class="tnode'+(i<lvl?' on':'')+'"><b>'+(i<lvl?'Unlocked: ':'Level '+(i+1)+': ')+esc(x.n)+'</b>'+esc(x.d)+'</div>').join('')+(lvl<3?'<div class="meter" style="margin-top:.4rem"><i style="width:'+Math.min(100,prog/nxt*100)+'%"></i></div><p class="tiny mute">Progress to next level: '+Math.min(100,Math.round(prog/nxt*100))+'%</p>':'')+'</div>';}).join('')+'</div>';
}
function logView(){return '<h2>Decision log</h2><p class="mute">Seed: <b>'+esc(S.seed)+'</b>. With the same scenario code and the same decisions, the game plays out the same way.</p><ol class="small">'+S.log.map(l=>'<li><b>'+l.y+'</b> '+esc(l.t)+'</li>').join('')+'</ol>';}

/* ---- Charts ---------------------------------------------------------------- */
function lineChart(series,xs,o){
  const W=460,H=o.h||140,pl=36,pr=10,pt=18,pb=22, all=series.flatMap(s=>s.v);
  const mn=o.min!==undefined?o.min:Math.min(...all)*0.9, mx=o.max!==undefined?o.max:Math.max(...all)*1.1||1;
  const X=i=>pl+(W-pl-pr)*i/S.cfg.rounds, rg=mx-mn, dp=rg<0.5?2:rg<5?1:0, Y=v=>pt+(H-pt-pb)*(1-(v-mn)/((mx-mn)||1));
  let h='<figure style="margin:.4rem 0"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.label)+'" style="width:100%;height:auto"><text x="'+pl+'" y="12" font-size="11" fill="currentColor" opacity=".8">'+esc(o.label)+'</text>';
  [mn,(mn+mx)/2,mx].forEach(v=>{h+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="currentColor" stroke-opacity=".12"/><text x="'+(pl-4)+'" y="'+(Y(v)+4)+'" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">'+fmt(v,dp)+'</text>';});
  (o.ref||[]).forEach(v=>{h+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#f87171" stroke-dasharray="4 3" stroke-opacity=".7"/><text x="'+(W-pr)+'" y="'+(Y(v)-3)+'" font-size="10" text-anchor="end" fill="#f87171">'+v+'°C</text>';});
  for(let i=0;i<=S.cfg.rounds;i++) h+='<text x="'+X(i)+'" y="'+(H-6)+'" font-size="10" text-anchor="'+(i===0?'start':i===S.cfg.rounds?'end':'middle')+'" fill="currentColor" opacity=".7">'+S.years[i]+'</text>';
  series.forEach(s=>{h+='<polyline fill="none" stroke="'+s.c+'" stroke-width="2.5" points="'+s.v.map((v,i)=>X(i)+','+Y(v)).join(' ')+'"/>'+s.v.map((v,i)=>'<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="3" fill="'+s.c+'"><title>'+S.years[i]+': '+fmt(v,2)+'</title></circle>').join('');});
  if(series.length>1) h+=series.map((s,i)=>'<text x="'+(pl+8+i*120)+'" y="'+(pt+10)+'" font-size="10" fill="'+s.c+'">■ '+esc(s.n)+'</text>').join('');
  return h+'</svg></figure>';
}

const QAB={us:'US',cn:'CN',eu:'EU',uk:'UK',oz:'AUS',in:'IN',af:'AFR',br:'BR',ru:'RU',gu:'GULF',si:'SIDS'};
function objValue(S,id,o){const c=S.C[id],st=c.start,e=c.emisF+c.emisL,cut=Math.round((st.emis-e)/st.emis*100),R=x=>Math.round(x),rank=CIDS.slice().sort((a,b)=>S.C[b].tech-S.C[a].tech).indexOf(id)+1;
  switch(o.id){case 'techlead':case 'techtop2':return 'Tech and AI rank: '+rank+' of 11';
   case 'cut40':case 'cut70':case 'cut80':case 'peak':return 'emissions '+(cut>=0?'down '+cut:'up '+(-cut))+'%';
   case 'pros85':case 'pros72':return 'prosperity '+R(c.prosperity); case 'esec70':case 'esec65':return 'energy security '+R(c.energySec);
   case 'funder':return 'given '+R(c.fundOut); case 'recv':return 'received '+R(c.fundIn); case 'sov60':return 'digital sovereignty '+R(c.sovereignty);
   case 'infl':return 'influence '+R(c.influence)+' (start '+R(st.influence)+')'; case 'trans':return 'prosperity '+R(c.prosperity)+', export reliance '+R(c.exp*100)+'%';
   case 'mins':return c.deals+' deals'; case 'res60':return 'climate resilience '+R(c.resilience); case 'grow25':case 'grow15':return 'prosperity '+(c.prosperity-st.prosperity>=0?'+':'')+R(c.prosperity-st.prosperity);
   case 'renew50':case 'solar':return 'fossil share '+R(c.fossil)+'%'; case 'food60':return 'food security '+R(c.foodSec); case 'forest':return 'land-use emissions '+(st.eL?Math.round((1-c.emisL/st.eL)*100)+'% lower':'none');
   case 'host':return c.passed+' passed'; case 'divers':case 'divers2':return 'export reliance '+R(c.exp*100)+'%, prosperity '+R(c.prosperity); case 'stab55':return 'stability '+R(c.stability);
   case 'peace':return 'war '+INTENSITY[S.conf.ukraine].toLowerCase(); case 'water55':return 'water security '+R(c.waterSec); case 't18':return 'world '+S.G.temp.toFixed(2)+'°C'; case 'ld':return S.agreements.lossdamage?'agreed':'not agreed';}
  return '';}
/* ---- Final report ---------------------------------------------------------- */
function reportView(){
  const a=assess(S), ga=globalAssess(S), ach=achievements(S), d=CDEF[S.player];
  let h='<div style="max-width:1100px;margin:1rem auto"><div class="card"><h1 style="margin-top:0">2050: Final report for '+esc(d.name)+'</h1><p class="mute">Seed '+esc(S.seed)+' · '+S.cfg.rounds+' rounds · '+({easy:'Gentle',normal:'Normal',hard:'Hard'})[S.cfg.diff]+'</p>';
  {const won=a.objs.every(o=>o.met), n=a.objs.filter(o=>o.met).length; h+='<div class="'+(won?'goodbox':'warnbox')+'" style="font-size:1.1rem">'+(won?'<b>You won.</b> You achieved all three strategic objectives on '+({easy:'Gentle',normal:'Normal',hard:'Hard'})[S.cfg.diff]+'.':'<b>Not a win this time:</b> '+n+' of 3 strategic objectives achieved. Meet all three to win.')+'</div>';}
  h+='<div class="grid2"><div><h2>National performance <span class="tag game">Overall '+a.overall+'</span></h2>'+a.dims.map(x=>'<div class="ind"><span class="small">'+x.k+'</span><span class="bar"><i style="width:'+x.v+'%;background:'+barCol(x.v)+'"></i></span><span class="num">'+x.v+'</span></div>').join('')+
   '<h3>Strategic objectives</h3><ul>'+a.objs.map((o,i)=>'<li class="'+(o.met?'up':'down')+'">'+(o.met?'Achieved: ':'Missed: ')+esc(o.t)+' <span class="small mute">('+esc(objValue(S,S.player,CDEF[S.player].obj[i]))+')</span></li>').join('')+'</ul><p class="tiny mute">Objectives use single indicators (for example climate resilience), while the scores above combine several, so the numbers can differ.</p></div>';
  h+='<div><h2>Global assessment: '+esc(ga.band)+'</h2><p>'+esc(ga.txt)+'</p><ul class="small"><li>Warming in 2050: <b>'+ga.T.toFixed(2)+'°C</b> (game estimate, not a prediction)</li><li>CO2 emitted 2025–2050: <b>'+ga.cum+' Gt</b></li><li>World emissions in 2050: <b>'+fmt(ga.emis,1)+' Gt a year</b> (about 43 in 2025)</li><li>Sea-level rise since 2025: <b>'+ga.sl+' cm</b></li><li>People displaced by climate impacts (game estimate): <b>'+ga.displaced+' million</b></li><li>Global SDG score: <b>'+ga.sdg+'</b> · Cooperation index: <b>'+ga.coop+'</b></li><li>Tipping points crossed: <b>'+(ga.tips.join(', ')||'none')+'</b></li><li>Agreements in force: '+(ga.ag.length?ga.ag.join('; '):'none')+'</li></ul>'+lineChart([{n:'Warming',v:S.hist.temp,c:'#f97316'}],S.hist.year,{h:140,label:'Global warming (°C)',min:1.2,max:Math.max(2.2,ga.T+0.1),ref:[1.5,2.0]})+'</div></div></div>';
  h+='<div class="card" style="margin-top:1rem"><h2>Achievements</h2>'+(ach.length?'<div class="ach">'+ach.map(x=>'<div><b>'+esc(x.n)+'</b><p class="small" style="margin:.2rem 0 0">'+esc(x.d)+'</p></div>').join('')+'</div>':'<p class="mute">No special achievements this time. Try a different strategy or a different country.</p>')+'</div>';
  // national gain vs global contribution
  const qx=clamp(a.national,0,100), qy=clamp(a.globalC,0,100);
  const verdict=qx>=55&&qy>=55?'You prospered and helped the world. A rare and difficult balance.':qx>=55?'You did well at home, but contributed less than your share to global problems. Did you prosper at the expense of others?':qy>=55?'You gave a lot to the global good, at some cost at home. Was it worth it? Who should share the burden?':'Both your nation and your contribution to the world struggled. What would you change?';
  h+='<div class="card" style="margin-top:1rem"><h2>National success or global good?</h2><div class="grid2"><div class="quad" role="img" aria-label="Chart placing your country by national success ('+qx+') and global contribution ('+qy+')"><span style="left:0;top:0">Global helper</span><span style="right:0;top:0;text-align:right">Prospered and helped</span><span style="left:0;bottom:0">Struggled</span><span style="right:0;bottom:0;text-align:right">Prospered alone</span><i style="position:absolute;left:50%;top:0;bottom:0;border-left:1px dashed var(--line)"></i><i style="position:absolute;top:50%;left:0;right:0;border-top:1px dashed var(--line)"></i>'+CIDS.map(id=>{const x=id===S.player?a:assess(S,id),X=clamp(x.national,0,100),Y=clamp(x.globalC,0,100),me=id===S.player,on=(UI.qsel||S.player)===id;return '<button class="qdot'+(me?' me':'')+(on?' on':'')+'" style="left:'+X+'%;top:'+(100-Y)+'%;background:'+CDEF[id].col+'" data-act="qsel" data-v="'+id+'" aria-label="'+esc(CDEF[id].name)+': national '+X+', global '+Y+'" title="'+esc(CDEF[id].name)+'">'+QAB[id]+'</button>';}).join('')+'</div>'+
   '<div><p><b>'+verdict+'</b></p><ul class="small"><li>National success score: <b>'+qx+'</b> (prosperity, wellbeing, technology, resilience, influence, stability)</li><li>Contribution to the global good: <b>'+qy+'</b> (emissions cuts against expectations, finance and aid, keeping promises)</li><li>Your share of the 11 players\' population: <b>'+Math.round(a.popShare*100)+'%</b>. Your share of their emissions in 2050: <b>'+Math.round(a.emisShare*100)+'%</b>.</li><li>International commitments: <b>'+(a.kept+a.broken?a.kept+' kept, '+a.broken+' broken':'none were due')+'</b></li></ul></div></div></div>';
  {const q=UI.qsel||S.player, x=assess(S,q), c=S.C[q], sd=sdgOf(S,q);
  h+='<div class="card" style="margin-top:1rem" id="qpanel"><h2>'+(q===S.player?'You: ':'')+esc(CDEF[q].name)+' <span class="tag game">Overall '+x.overall+'</span></h2><p class="small mute">Tap a dot on the chart above to see another country. National success '+x.national+' · global contribution '+x.globalC+'.</p><div class="grid2"><div>'+x.dims.map(z=>'<div class="ind"><span class="small">'+z.k+'</span><span class="bar"><i style="width:'+z.v+'%;background:'+barCol(z.v)+'"></i></span><span class="num">'+z.v+'</span></div>').join('')+'</div><div><h3 style="margin-top:0">Their objectives</h3><ul class="small">'+x.objs.map((o,i)=>'<li class="'+(o.met?'up':'down')+'">'+(o.met?'Achieved: ':'Missed: ')+esc(o.t)+' ('+esc(objValue(S,q,CDEF[q].obj[i]))+')</li>').join('')+'</ul><p class="small">Prosperity '+sgn(c.prosperity-c.start.prosperity,0)+' · emissions '+sgn(-x.cut*100,0)+'% · SDG score '+Math.round(sd.avg)+' · commitments '+(x.kept+x.broken?x.kept+' kept, '+x.broken+' broken':'none due')+'</p></div></div></div>';}
  {const sd=sdgOf(S,S.player), s0=S.hist.C[S.player].sdg[0];
  h+='<div class="card" style="margin-top:1rem"><h2>Your Sustainable Development Goals <span class="tag game">Score '+Math.round(sd.avg)+' (was '+Math.round(s0)+' in 2025)</span></h2><p class="small mute">The UN set 17 goals for 2030. This game tracks 12 of them on a 0–100 scale (illustrative). '+(S.years[S.cfg.rounds]>2030?'In this game they were extended to 2050 after the 2030 deadline passed.':'')+'</p><div class="grid2">'+Object.keys(sd.items).map(k=>'<div class="ind"><span class="small">'+esc(k)+'</span><span class="bar"><i style="width:'+sd.items[k]+'%;background:'+barCol(sd.items[k])+'"></i></span><span class="num">'+Math.round(sd.items[k])+'</span></div>').join('')+'</div></div>';}
  h+='<div class="card" style="margin-top:1rem"><h2>How did everyone do?</h2><div class="tablewrap"><table><thead><tr><th>Country</th><th class="n">Overall</th><th class="n">Prosperity change</th><th class="n">Emissions change</th><th class="n">SDG score</th><th class="n">Global contribution</th></tr></thead><tbody>'+
   CIDS.map(id=>{const x=assess(S,id),c=S.C[id];return '<tr'+(id===S.player?' style="font-weight:700"':'')+'><td>'+esc(CDEF[id].name)+'</td><td class="n">'+x.overall+'</td><td class="n">'+sgn(c.prosperity-c.start.prosperity,0)+'</td><td class="n">'+sgn(-x.cut*100,0)+'%</td><td class="n">'+Math.round(sdgOf(S,id).avg)+'</td><td class="n">'+x.globalC+'</td></tr>';}).join('')+'</tbody></table></div></div>';
  h+='<div class="card" style="margin-top:1rem"><h2>Think about it</h2><ol><li>Which of your decisions helped your country most, and which helped the world most? Were they the same decisions?</li><li>Why might a country with low emissions and high vulnerability see the climate negotiations very differently from a fossil fuel exporter?</li><li>How did artificial intelligence change your energy demand, your economy and your relationships with other countries?</li><li>What made international cooperation hard in this game? What made it easier?</li><li>UN climate deals need every country to agree, so at COP31 (2026) a few fossil fuel producers could remove fossil fuel wording from the draft. Should a small group be able to block a deal most countries want? What are the arguments for and against consensus decision-making?</li><li>This is a simulation, not a prediction. Which of its simplifications do you think matter most?</li></ol></div>';
  h+='<div class="row" style="margin:1rem 0"><button class="btn pri" data-act="restart">Play again (new world)</button><button class="btn" data-act="replay">Replay this scenario code</button><button class="btn" data-act="print">Print or save as PDF</button><button class="btn" data-act="tabw">Review the world</button></div></div>';
  return h;
}

/* ---- Dialogs --------------------------------------------------------------- */
function dlg(title,body){$('#dlgT').textContent=title;$('#dlgB').innerHTML=body;const d=$('#dlg');if(d.showModal){if(!d.open)d.showModal();}else d.setAttribute('open','');}
function helpBody(){
  return '<h3>Your goal</h3><p>Lead your country or bloc from 2025 to 2050. There is no single way to win: you are judged on ten measures, your own strategic objectives, and what happens to the whole world.</p>'+
  '<h3>Each round (about five years)</h3><ol><li><b>Global briefing:</b> news, conflicts, warnings and your commitments.</li><li><b>National planning:</b> share out your budget between eleven priorities, choose policies, decide your approach to data sovereignty, AI regulation and technology alliances. A live preview shows the likely effects.</li><li><b>Diplomacy:</b> make deals, offer or ask for finance, impose sanctions, mediate conflicts, send aid and choose a negotiating bloc.</li><li><b>Global summit:</b> vote on proposals, table your own, amend and lobby.</li><li><b>Events:</b> hazards, breakthroughs, shocks and political changes. Some need a decision.</li><li><b>Outcome review:</b> see what changed and why.</li></ol>'+
  '<h3>Key ideas</h3><ul><li>'+term('mitigation','Mitigation')+' tackles the causes of climate change. '+term('adaptation','Adaptation')+' reduces the damage. You need both.</li><li>Warming depends on the total CO2 emitted, so every round counts. Higher temperatures make hazards more frequent and severe, and raise the risk of '+term('tipping point','tipping points')+'. The game never ends suddenly at a threshold.</li><li>AI raises productivity but needs electricity, water, '+term('critical minerals')+' and skilled workers. Efficiency gains can be cancelled out by the '+term('rebound effect')+'.</li><li>Agreements are not automatically obeyed. Breaking promises costs trust.</li><li>Influence points (IP) are your diplomatic currency. Tokens are your budget: what you spend each round.</li></ul>'+
  '<h3>Tips</h3><ul><li>Use the presets for a quick start, then adjust.</li><li>Watch the energy balance and minerals warnings in planning.</li><li>Hover over or tap underlined words and labels for explanations.</li><li>Save at any time with the Save button. Saving during the Events stage returns you to the start of that stage.</li></ul>'+
  '<h3>Glossary</h3><dl>'+Object.keys(GLOSSARY).sort().map(k=>'<dt><b>'+esc(k[0].toUpperCase()+k.slice(1))+'</b></dt><dd class="small" style="margin:0 0 .5rem">'+esc(GLOSSARY[k].split(': ').slice(1).join(': ')||GLOSSARY[k])+'</dd>').join('')+'</dl>';
}
function aboutBody(){
  return '<p>Earth in the Balance is a learning simulation for geography: globalisation, interdependence, uneven development, geopolitics, resource management, climate justice, sustainability and global governance.</p><p><b>Real or illustrative?</b> Items labelled '+lab('Real')+' use published figures or verified reports. Anything labelled '+lab('Hypothetical')+' is invented. Numbers on 0–100 scales are illustrative game values. The game does not predict future temperatures, conflicts or economies.</p><h3>Main sources</h3><ul class="small">'+SOURCES.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul><h3>Privacy</h3><p class="small">The game collects no personal information and sends nothing anywhere. Saved games stay in this browser or in a save code you copy yourself.</p>';
}
function saveBody(){
  return '<p>Your game also saves itself in this browser at every stage.</p><div class="row"><button class="btn pri" data-act="savelocal">Save in this browser</button><button class="btn" data-act="loadlocal">Load from this browser</button></div>'+
   '<h3>Save code</h3><p class="small">Copy this code to keep your game somewhere else or move it to another device. Paste a code below to load it.</p><textarea id="saveCode" aria-label="Save code" spellcheck="false">'+esc(btoa(unescape(encodeURIComponent(serial()))))+'</textarea><div class="row" style="margin-top:.5rem"><button class="btn" data-act="copycode">Copy code</button><button class="btn" data-act="usecode">Load the code in the box</button></div>'+
   '<h3>Other options</h3><div class="row"><button class="btn warn" data-act="restart">Restart with a new game</button><button class="btn" data-act="quit">Back to title screen</button></div>';
}

/* ---- Actions --------------------------------------------------------------- */
function go(ph){
  if(ph==='diplomacy'&&S.phase==='planning'){const p=P();if(sum(AREA_IDS.map(a=>p.alloc[a]))>p.budget){toast('You have spent more than your budget.');return;} if(p.policies.length>4){toast('Only 4 policies can be active.');return;} logp(S,'Plan: '+AREA_IDS.filter(a=>p.alloc[a]).map(a=>AREAS.find(x=>x.id===a).name+' '+p.alloc[a]).join(', ')+'.');}
  if(ph==='events'&&S.phase!=='events'){ const snap=JSON.stringify(S,(k,v)=>k==='_snap'?undefined:v); S.phase='events'; S._snap=JSON.stringify(Object.assign(JSON.parse(snap),{phase:'events'})); buildEvents(S); autosave(); UI.tab='turn'; render(); window.scrollTo(0,0); return; }
  S.phase=ph; UI.tab='turn'; autosave(); render(); window.scrollTo(0,0); say(PHASES.find(p=>p[0]===ph)[1]);
}
const ACT={
 setup(){UI.screen='setup';render();},
 home(){UI.screen='start';S=null;render();},
 pickc(v){UI.setupSel=v;render();setTimeout(()=>{const b=document.querySelector('[data-act=begin]');if(b)b.scrollIntoView({behavior:'smooth',block:'center'});},30);},
 begin(){S=newGame({player:UI.setupSel,rounds:+UI.opts.rounds,diff:UI.opts.diff,seed:UI.opts.seed||undefined,real:UI.opts.real});UI.screen='game';UI.tab='turn';UI.sel=null;UI.votes={};autosave();render();window.scrollTo(0,0);},
 continue(){try{loadState(store.get('eib-auto'));}catch(e){toast('Could not load the last game.');}},
 loadlocal(){const s=store.get('eib-save');if(!s){toast('No saved game in this browser.');return;}try{loadState(s);$('#dlg').open&&$('#dlg').close();toast('Game loaded.');}catch(e){toast('That save could not be loaded.');}},
 loadcode(){dlg('Load a saved game','<p>Paste a save code below.</p><textarea id="saveCode" aria-label="Save code"></textarea><div class="row" style="margin-top:.5rem"><button class="btn pri" data-act="usecode">Load game</button></div>');},
 usecode(){try{const t=$('#saveCode').value.trim();loadState(decodeURIComponent(escape(atob(t))));$('#dlg').close();toast('Game loaded.');}catch(e){toast('That code is not a valid save.');}},
 copycode(){const t=$('#saveCode');t.select();try{navigator.clipboard.writeText(t.value).then(()=>toast('Code copied.'),()=>{document.execCommand('copy');toast('Code copied.');});}catch(e){document.execCommand('copy');toast('Code copied.');}},
 savelocal(){toast(store.set('eib-save',serial())?'Game saved in this browser.':'This browser blocked saving. Use the save code instead.');},
 help(){dlg('How to play',helpBody());},
 about(){dlg('About and sources',aboutBody());},
 restart(){if(!confirmRestart())return; const c=S?S.player:null; S=null;$('#dlg').open&&$('#dlg').close();UI.screen='setup';UI.setupSel=c;UI.opts.seed='';render();},
 replay(){const o={player:S.player,rounds:S.cfg.rounds,diff:S.cfg.diff,seed:S.seed,real:S.cfg.real};S=newGame(o);UI.screen='game';UI.tab='turn';UI.votes={};autosave();render();window.scrollTo(0,0);},
 quit(){$('#dlg').open&&$('#dlg').close();S=null;UI.screen='start';render();},
 print(){window.print();},
 tabw(){dlg('The world in 2050',worldView());},
 tab(v){UI.tab=v;render();},
 go(v){go(v);},
 selc(v){UI.sel=v||null;render();},
 cMap(v){UI.mapMode=v;render();}, cPtype(v){UI.propType=v;render();}, cForm(v){UI.propFormula=v;render();}, cBloc(v){setBloc(S,v);render();},
 cLob(v,el){UI.lobbyTarget[el.dataset.k]=v;UI.lobbyOpen=el.dataset.k;render();},
 cOpt(v,el){const k=el.dataset.k;UI.opts[k]=k==='rounds'?+v:v;render();}, cReal(){UI.opts.real=!UI.opts.real;render();},
 qsel(v){UI.qsel=v;render();const q=document.getElementById('qpanel');if(q)q.scrollIntoView({block:'nearest'});},
 conf(v){const k=CONFLICTS.find(x=>x.id===v);dlg(k.name,'<p><b>Status:</b> '+INTENSITY[S.conf[v]]+'</p><p>'+esc(k.ctx)+'</p><p><b>Consequences:</b> '+esc(k.fx)+'</p><p class="small mute">You can mediate or send humanitarian aid in the Diplomacy stage.</p>');},
 preset(v){const p=P();if(v==='clear')AREA_IDS.forEach(a=>p.alloc[a]=minA(p,a));else{alloc(p,PRESETS[v][1]);enforceLock(p);}render();},
 inc(v){const p=P();if(sum(AREA_IDS.map(a=>p.alloc[a]))<p.budget){p.alloc[v]++;render();}else toast('No tokens left. Take some from another priority first.');},
 dec(v){const p=P();if(p.alloc[v]>minA(p,v)){p.alloc[v]--;render();}else if(minA(p,v))toast('Climate fund money is locked here.');},
 diplo(v){const r=doDiplo(S,v,UI.sel);toast(r.msg);render();},
 mediate(v){const r=doMediate(S,v);toast(r.msg);render();},
 aid(v){const r=doAid(S,v);toast(r.msg);render();},
 offer(v,el){answerOffer(S,+v,el.dataset.y==='1');render();},
 pvote(v,el){UI.votes[el.dataset.k]=v;render();},
 amend(v,el){const r=amend(S,el.dataset.k,+v);if(r&&r.msg)toast(r.msg);render();},
 lobby(v,el){const k=el.dataset.k, t=UI.lobbyTarget[k]||CIDS.filter(x=>x!==S.player)[0], a=S.R.agenda.find(x=>x.key===k), pv=UI.votes[k]||(a.by===S.player?'yes':isMotion(a)?'no':'yes');UI.lobbyOpen=k;const r=lobby(S,k,t,v,pv==='no'?-1:1);toast(r.ok?'Done: '+CDEF[t].name+' is more likely to vote '+(pv==='no'?'no':'yes')+'.':r.msg);render();},
 propose(){const avail=PROP_IDS.filter(t=>!S.R.agenda.find(a=>a.type===t)&&(!S.agreements[t]||S.agreements[t].level<3));const t=UI.propType&&avail.includes(UI.propType)?UI.propType:avail[0];const r=playerPropose(S,t,UI.propLevel||2,UI.propFormula||'mixed');toast(r.msg);if(r.ok)UI.votes[S.R.agenda[S.R.agenda.length-1].key]='yes';render();},
 plevel(v){UI.propLevel=+v;render();},
 vote(){const pv={};S.R.agenda.forEach(a=>pv[a.key]=UI.votes[a.key]||(a.by===S.player?'yes':'abstain'));holdVote(S,pv);UI.votes={};autosave();render();window.scrollTo(0,0);},
 evchoice(v){resolveEvent(S,S.R.eventIdx,v||null);render();},
 nextev(){S.R.eventIdx++;render();window.scrollTo(0,0);},
 endround(){S.R.events.forEach((e,i)=>{if(!e.done)resolveEvent(S,i,null);});endRound(S);S.phase='outcome';delete S._snap;autosave();render();window.scrollTo(0,0);},
 next(){nextRound(S);UI.tab='turn';UI.sel=null;autosave();render();window.scrollTo(0,0);}
};
function confirmRestart(){return window.confirm?window.confirm('Start a new game? Your current game will be replaced (your last save in this browser is kept).'):true;}

/* ---- Event wiring ---------------------------------------------------------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if(e.target.closest('.term')){const g=e.target.closest('.term');showTip(g,GLOSSARY[g.dataset.g]||'');e.preventDefault();return;}
  if(!t||t.tagName==='SELECT') return;
  const f=ACT[t.dataset.act]; if(f){e.preventDefault(); f(t.dataset.v,t);}
});
document.addEventListener('keydown',e=>{
  if((e.key==='Enter'||e.key===' ')&&e.target.matches('path[data-act],g[data-act]')){e.preventDefault();const f=ACT[e.target.dataset.act];if(f)f(e.target.dataset.v,e.target);}
  if(e.key==='Escape') hideTip();
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.alloc){const p=P(),a=el.dataset.alloc,others=sum(AREA_IDS.filter(x=>x!==a).map(x=>p.alloc[x]));let v=+el.value;if(v+others>p.budget){v=Math.max(0,p.budget-others);el.value=v;}p.alloc[a]=v;$('#out-'+a).textContent=v;
    const used=sum(AREA_IDS.map(x=>p.alloc[x])),left=p.budget-used,b=document.querySelector('.budget');
    if(b){b.querySelector('.meter i').style.width=Math.min(100,used/p.budget*100)+'%';b.lastElementChild.innerHTML='<b>'+used+'</b> allocated · <b>'+left+'</b> left';}
    schedulePreview();}
  if(el.dataset.set==='seed') UI.opts.seed=el.value.trim();
});
document.addEventListener('change',e=>{
  const el=e.target, p=S&&S.C?P():null;
  if(el.dataset.set){UI.opts[el.dataset.set]=el.dataset.set==='real'?el.value==='1':el.value; if(el.dataset.set!=='seed')render(); return;}
  if(el.dataset.pol){const id=el.dataset.pol; if(el.checked){ if(p.policies.length>=4){el.checked=false;toast('Only 4 policies can be active. Untick one first.');return;} p.policies.push(id);} else p.policies=p.policies.filter(x=>x!==id); logp(S,(el.checked?'Policy adopted: ':'Policy dropped: ')+POLICIES.find(x=>x.id===id).name+'.'); schedulePreview(); return;}
  if(el.dataset.set2){const k=el.dataset.set2, old=p[k]; p[k]=el.value;
    if(k==='techBloc'&&old!==el.value){CIDS.forEach(x=>{if(x===S.player)return;const tb=S.C[x].techBloc;if(tb===el.value&&tb!=='none')addRel(S,S.player,x,6);else if(tb===old&&old!=='none')addRel(S,S.player,x,-8);});logp(S,'Technology alignment changed to '+TECH_BLOCS[el.value]+'.');}
    if(k==='data') logp(S,'Data approach: '+DATA_STANCES[el.value].name+'.'); if(k==='reg') logp(S,'AI regulation: '+AI_REG[el.value].name+'.');
    schedulePreview(); return;}
  const act=el.dataset.act;
  if(act==='mapmode'){UI.mapMode=el.value;render();}
  if(act==='bloc'){setBloc(S,el.value);render();}
  if(act==='lobbyt'){UI.lobbyTarget[el.dataset.k]=el.value;UI.lobbyOpen=el.dataset.k;render();return;}
  if(act==='ptype'){UI.propType=el.value;render();}
  if(act==='pformula'){UI.propFormula=el.value;render();}
});
$('#bHelp').onclick=()=>ACT.help();
$('#bSave').onclick=()=>dlg('Save or load',saveBody());
$('#bTheme').onclick=()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;store.set('eib-theme',t);};
$('#dlgX').onclick=()=>$('#dlg').close();
$('#homeLink').onclick=e=>{e.preventDefault(); if(S&&UI.screen==='game'){autosave();} S=null; UI.screen='start'; render();};

/* ---- Tooltips -------------------------------------------------------------- */
const tipEl=$('#tip');
function showTip(el,txt){ if(!txt) return; tipEl.textContent=txt; tipEl.classList.add('on'); const r=el.getBoundingClientRect(), w=Math.min(300,window.innerWidth-16);
  let x=r.left+r.width/2-w/2; x=Math.max(8,Math.min(window.innerWidth-w-8,x)); tipEl.style.width=w+'px'; tipEl.style.left=x+'px';
  const th=tipEl.offsetHeight; let y=r.bottom+8; if(y+th>window.innerHeight-8) y=r.top-th-8; tipEl.style.top=Math.max(8,y)+'px'; }
function hideTip(){tipEl.classList.remove('on');}
document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const t=e.target.closest('[data-tip],.term');if(t)showTip(t,t.dataset.tip||GLOSSARY[t.dataset.g]);else hideTip();});
document.addEventListener('focusin',e=>{if(!e.target.matches(':focus-visible'))return;const t=e.target.closest('[data-tip],.term');if(t)showTip(t,t.dataset.tip||GLOSSARY[t.dataset.g]);else hideTip();});
window.addEventListener('scroll',hideTip,{passive:true});

/* ---- Testing hook ---------------------------------------------------------- */
window.EIB={get state(){return S;}, set state(v){S=v;}, newGame, autoPlay, endRound, nextRound, buildEvents, resolveEvent, holdVote, assess, globalAssess, achievements, render, ACT, UI, STRATS};

render();
