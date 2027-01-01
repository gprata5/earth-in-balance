/* =============================================================================
   EARTH IN THE BALANCE : ENGINE
   Pure game logic. No DOM access here, so it can be tested on its own
   (window.EIB exposes it). All randomness comes from a seeded generator kept
   in the game state, so the same seed and the same decisions give the same game.
   ============================================================================= */

/* ---- Small helpers --------------------------------------------------------- */
const clamp=(x,a=0,b=100)=>Math.max(a,Math.min(b,x));
const r1=x=>Math.round(x*10)/10, r2=x=>Math.round(x*100)/100;
const g=s=>1-Math.exp(-3.5*Math.max(0,s));           // diminishing returns on a budget share
const sum=a=>a.reduce((x,y)=>x+y,0);
const relKey=(a,b)=>a<b?a+'-'+b:b+'-'+a;
function hashSeed(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}return (h>>>0)||1;}
function rnd(S){ // mulberry32 on S.rngS
  let t=(S.rngS=(S.rngS+0x6D2B79F5)>>>0);
  t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296;
}
const pick=(S,arr)=>arr[Math.floor(rnd(S)*arr.length)];
function wpick(S,items,wf){const ws=items.map(wf);const t=sum(ws);if(t<=0)return null;let r=rnd(S)*t;for(let i=0;i<items.length;i++){r-=ws[i];if(r<=0)return items[i];}return items[items.length-1];}
const CDEF={}; COUNTRIES.forEach(c=>CDEF[c.id]=c);
const FOOD_IMP={us:0,cn:.2,eu:.1,uk:.45,oz:0,in:.05,af:.25,br:0,ru:0,gu:.85,si:.7};
const TRUST0={us:58,cn:52,eu:66,uk:62,oz:58,in:58,af:60,br:58,ru:30,gu:50,si:70};
const DEF_POL={us:['chips','exportctl'],cn:['carbonprice','chips'],eu:['carbonprice','retrain','dcstandards'],uk:['carbonprice'],oz:[],in:['farming'],af:['farming'],br:['forest'],ru:[],gu:[],si:['farming']};

/* ---- New game -------------------------------------------------------------- */
function newGame(opts){
  const rounds=opts.rounds||5, seedStr=String(opts.seed||Math.floor(Math.random()*1e9));
  const S={v:1, seed:seedStr, rngS:hashSeed(seedStr), player:opts.player, round:0, phase:'briefing',
    cfg:{rounds, diff:opts.diff||'normal', real:opts.real!==false, voteBias:opts.voteBias||0, ipMult:opts.ipMult||1, teamIP:!!opts.teamIP, mustVote:!!opts.mustVote, eventScale:opts.eventScale||1},
    years:[], C:{}, rel:{}, G:{}, conf:{}, sanctions:[], agreements:{}, agHist:[], commit:{},
    hist:{year:[],temp:[],emis:[],cum:[],sl:[],C:{}}, news:[], log:[], R:{}, done:false};
  for(let i=0;i<=rounds;i++) S.years.push(Math.round(2025+25*i/rounds));
  COUNTRIES.forEach(d=>{
    const c=Object.assign({},d.s);
    Object.assign(c,{id:d.id, imp:d.imp, fossil:d.fos, intensity:1, demand:100, supply:100, minerals:6, exp:d.exp,
      emisF:d.eF, emisL:d.eL, removal:0, budget:d.budget, carry:0, fundNext:0, fundIn:0, fundOut:0,
      alloc:Object.fromEntries(AREA_IDS.map(a=>[a,0])), policies:DEF_POL[d.id].slice(), data:d.data, techBloc:d.tech, reg:d.reg, bloc:d.bloc,
      pipe:{renew:0,adapt:0,digital:0}, treeP:{energy:0,ai:0,digital:0,resil:0,people:0}, tree:{energy:0,ai:0,digital:0,resil:0,people:0},
      trust:TRUST0[d.id], ip:6, stranded:0, humTotal:0, deals:0, passed:0, kept:0, broken:0, displaced:0,
      w:Object.assign({},d.w), cleanBoost:0, sanctioned:false, start:null});
    c.start={s:Object.assign({},d.s),prosperity:c.prosperity,emis:d.eF+d.eL,fossil:d.fos,exp:d.exp,influence:c.influence,eL:d.eL,tech:c.tech};
    S.C[d.id]=c; S.hist.C[d.id]={pros:[c.prosperity],emis:[r2(d.eF+d.eL)],sdg:[]};
  });
  for(let i=0;i<CIDS.length;i++)for(let j=i+1;j<CIDS.length;j++){const k=relKey(CIDS[i],CIDS[j]);S.rel[k]=REL0[k]!==undefined?REL0[k]:(REL0[CIDS[j]+'-'+CIDS[i]]!==undefined?REL0[CIDS[j]+'-'+CIDS[i]]:10);}
  ['us','eu','uk','oz'].forEach(a=>S.sanctions.push({by:a,on:'ru'})); S.C.ru.sanctioned=true;
  CONFLICTS.forEach(k=>S.conf[k.id]=k.start);
  const E0=sum(CIDS.map(id=>S.C[id].emisF+S.C[id].emisL))+ROW.eF+ROW.eL;
  S.G={temp:1.36, cum:0, emis:r2(E0), rowF:ROW.eF, rowL:ROW.eL, sl:0, price:1, food:1, eco:70, displaced:0,
       aiEff:1, aiUse:1, gfd:1, gfdPrev:1, feedback:0, tip:{coral:false,amazon:false,permafrost:false,ice:false}, coop:50, fundPool:0, renewDrift:1.0, shock:0};
  S.hist.year.push(S.years[0]); S.hist.temp.push(1.36); S.hist.emis.push(S.G.emis); S.hist.cum.push(0); S.hist.sl.push(0);
  CIDS.forEach(id=>S.hist.C[id].sdg.push(sdgOf(S,id).avg));
  S.C[S.player].ip+=2;
  startRound(S);
  return S;
}

/* ---- Derived measures ------------------------------------------------------ */
const rel=(S,a,b)=>a===b?100:S.rel[relKey(a,b)];
function addRel(S,a,b,d){if(a===b)return;const k=relKey(a,b);S.rel[k]=clamp(S.rel[k]+d,-100,100);}
const capF=c=>0.6+0.4*c.prosperity/100;
const hazardMult=S=>1+1.3*Math.max(0,S.G.temp-1.1);
/* How often extreme events happen compared with 1850-1900, from IPCC AR6 WG1 Figure SPM.6
   (median, 10-year events over land) at 1, 1.5, 2 and 4°C of warming:
   hot extremes 2.8x, 4.1x, 5.6x, 9.4x; heavy rainfall 1.3x, 1.5x, 1.7x, 2.7x;
   farming and ecological droughts in drying regions 1.7x, 2.0x, 2.4x, 4.1x.
   Sea-level and permafrost damage: game assumption, rising steadily with warming. */
const IPCC_T=[1,1.5,2,4], IPCC_F={heat:[2.8,4.1,5.6,9.4],rain:[1.3,1.5,1.7,2.7],drought:[1.7,2.0,2.4,4.1]};
const HAZ_CLASS={heat:'heat',wildfire:'drought',drought:'drought',cropfail:'drought',flood:'rain',cyclone:'rain'};
function ipccF(cls,T){const f=IPCC_F[cls]; if(T<=1) return f[0]*Math.max(0.3,T); for(let i=1;i<IPCC_T.length;i++){if(T<=IPCC_T[i]){const a=(T-IPCC_T[i-1])/(IPCC_T[i]-IPCC_T[i-1]);return f[i-1]+a*(f[i]-f[i-1]);}} return f[3];}
/* frequency of a hazard kind now, relative to 2025 (1.36°C) */
function hazFreq(kind,T){const c=HAZ_CLASS[kind]; if(!c) return 1+0.8*Math.max(0,T-1.36); return ipccF(c,T)/ipccF(c,1.36);}
function hazFreqAvg(T){const k=['drought','flood','cyclone','heat','wildfire','cropfail','sealevel','permafrost'];return k.reduce((a,x)=>a+hazFreq(x,T),0)/k.length;}
const isDonor=c=>CDEF[c.id].dev==='developed'||(CDEF[c.id].dev==='emerging'&&c.prosperity>=55);
const isRecipient=c=>CDEF[c.id].dev==='developing';
function balance(c){return c.supply-c.demand;}
function sdgOf(S,id){
  const c=S.C[id], ren=100-c.fossil;
  const cut=c.start?clamp(50+((c.start.emis-(c.emisF+c.emisL))/c.start.emis)*120):50;
  const items={
   'No poverty':clamp(c.prosperity*0.7+c.equality*0.3), 'Zero hunger':c.foodSec, 'Good health and wellbeing':c.wellbeing,
   'Quality education':c.skills, 'Affordable and clean energy':clamp(ren*0.6+c.energySec*0.4), 'Decent work and economic growth':c.prosperity,
   'Industry, innovation and infrastructure':clamp((c.tech+c.digital)/2), 'Reduced inequalities':c.equality,
   'Sustainable cities and communities':clamp((c.resilience+c.waterSec)/2), 'Climate action':clamp(cut*0.6+c.resilience*0.4),
   'Peace, justice and strong institutions':clamp(c.stability-((S.conf&&CONFLICTS.filter(k=>k.parties.includes(id)).reduce((a,k)=>a+S.conf[k.id]*4,0))||0)),
   'Partnerships for the goals':clamp(c.trust*0.7+Math.min(30,(c.fundOut+c.humTotal)*0.8)+Math.min(15,c.deals*3))
  };
  const v=Object.values(items); return {items,avg:r1(sum(v)/v.length)};
}
function globalSDG(S){let t=0,p=0;CIDS.forEach(id=>{t+=sdgOf(S,id).avg*CDEF[id].pop;p+=CDEF[id].pop;});return r1(t/p);}
function coopIndex(S){
  const trust=sum(CIDS.map(id=>S.C[id].trust))/CIDS.length;
  const ag=Object.keys(S.agreements).length, rels=Object.values(S.rel), avgRel=sum(rels)/rels.length;
  return r1(clamp(trust*0.45+ag*3+avgRel*0.25+10-sum(Object.values(S.conf))*1.5));
}
/* ---- Round set-up (briefing data, AI planning) ----------------------------- */
function startRound(S){
  const R=S.R={news:[], agenda:[], offers:[], events:[], eventIdx:0, choices:{}, expl:{}, votes:null, diploLeft:3, playerProp:false, amended:false, lobby:{}, med:{}, humAid:0, before:null, summitDone:false, outcome:null, comply:[]};
  const p=S.C[S.player];
  if(p.influence>70) R.diploLeft=4;
  CIDS.forEach(id=>{const c=S.C[id];
    const d=CDEF[id];
    let b=d.budget*Math.pow(Math.max(5,c.prosperity)/c.start.prosperity,0.8);
    if(id===S.player) b*= S.cfg.diff==='easy'?1.15:S.cfg.diff==='hard'?0.9:1;
    c.dataCost=S.round>0&&c.data==='domestic'?dataCost(d.budget):0; b-=c.dataCost;
    b+= c.fundNext - c.carry; c.fundIn+=c.fundNext; c.received=c.fundNext; c.fundNext=0; c.carryPaid=c.carry; c.carry=0;
    b-= sum(c.policies.map(pid=>(POLICIES.find(x=>x.id===pid)||{cost:0}).cost));
    if(S.G.recession){ b*=0.9; }
    c.budget=Math.max(3,Math.round(b));
    c.ip+=Math.round((2+c.influence/18+(c.trust-50)/25)*(id===S.player?(S.cfg.ipMult||1):1));
    if(id===S.player&&S.cfg.teamIP){const tm=teamMood(S,id); c.teamIP=tm===null?0:tm>15?1:tm<-5?-1:0; c.ip+=c.teamIP;}
    c.ip=Math.max(0,Math.min(c.ip,30));
  });
  S.G.recession=false;
  buildBriefing(S);
  CIDS.forEach(id=>{ if(id!==S.player) aiPlan(S,id); });
  defaultPlayerAlloc(S);
  buildAgenda(S); buildOffers(S);
}

/* Default allocation for the player: last round's shares, else a balanced spread. */
function defaultPlayerAlloc(S){
  const c=S.C[S.player], prev=c.prevShare;
  const base=prev||{renew:.14,fossil:.06,ai:.12,digital:.08,people:.16,mitig:.08,adapt:.1,disaster:.06,security:.08,humanit:.04,develop:.08};
  alloc(c,base);
}
function alloc(c,shares){
  const tot=sum(Object.values(shares))||1, B=c.budget;
  const raw=AREA_IDS.map(a=>({a,v:B*(shares[a]||0)/tot}));
  raw.forEach(x=>x.f=Math.floor(x.v));
  let left=B-sum(raw.map(x=>x.f));
  raw.slice().sort((x,y)=>(y.v-y.f)-(x.v-x.f)).forEach(x=>{if(left>0){x.f++;left--;}});
  raw.forEach(x=>c.alloc[x.a]=x.f);
}

/* ---- Briefing -------------------------------------------------------------- */
function news(S,t,lab,cat,txt){S.R.news.push({t,lab,cat,txt});}
function buildBriefing(S){
  const yr=S.years[S.round], G=S.G;
  if(S.round===0){
    news(S,'Welcome to '+yr,'Real','Climate','Long-term human-caused warming is about 1.36°C above 1850–1900. Annual CO2 emissions from fossil fuels and land use are about 43 billion tonnes and still rising slowly.');
    news(S,'Carbon budget almost gone','Real','Climate','The Global Carbon Budget 2026 estimates that only about 150 billion tonnes of CO2 can be emitted from the start of 2027 for a 50% chance of limiting warming to 1.5°C: less than four years at current rates.');
    news(S,'AI\'s growing appetite for power','Real','Technology','The IEA estimates data centres used about 1.5% of the world\'s electricity in 2025, with demand up about 17% in a year and set to roughly double by 2030.');
    if(S.cfg.real){
      news(S,'What happens in this round, 2025–2026','Real','Geopolitics','COP30 in Belém (2025) and COP31 in Antalya (2026) made progress on finance and adaptation, but COP31 ended without an agreed overarching decision, with deep splits over fossil fuels. The world\'s first summit in this game is your chance to do better.');
      news(S,'War in the Gulf','Real','Geopolitics','Early in this round (2026), war between the United States, Israel and Iran disrupts the Strait of Hormuz. Expect an energy price shock when events are resolved.');
    }
    news(S,'The game from here is hypothetical','Hypothetical','About','From the next round on, every event is invented for the game. Numbers inside the game are illustrative, not predictions.');
  } else {
    const o=S.lastOutcome||{};
    news(S,'State of the planet, '+yr,'Game','Climate','Warming has reached '+G.temp.toFixed(2)+'°C. The world emitted '+G.emis.toFixed(1)+' Gt of CO2 last year'+(o.emisChange!==undefined?' ('+(o.emisChange>=0?'up ':'down ')+Math.abs(o.emisChange).toFixed(1)+'% on five years ago).':'.'));
    const hm=hazFreqAvg(S.G.temp);
    news(S,'Hazards are '+Math.round((hm-1)*100)+'% more frequent than in 2025','Game','Climate','Droughts, floods, heatwaves and storms are becoming more frequent and severe. Countries with low resilience suffer most.');
    if(!S.G.sdgExt&&S.years[S.round]>=2030){S.G.sdgExt=true; news(S,'2030 has passed: the Sustainable Development Goals are extended to 2050','Hypothetical','Development','The world missed many of the 17 goals set for 2030. In this game, UN members agree to keep the same goals and extend the deadline to 2050. (Made up: what follows the goals after 2030 has not been decided.)');}
    if(S.G.temp>1.5) news(S,'1.5°C crossed','Game','Climate','Long-term warming has passed 1.5°C, the lower Paris Agreement goal. Each extra tenth of a degree raises the risks further.');
  }
  // tipping point warnings
  tipRisks(S).forEach(t=>{ if(t.p>=0.08&&!S.G.tip[t.id]) news(S,'Tipping point warning: '+t.name,'Hypothetical','Climate','Scientists warn the risk of '+t.what+' is rising (about '+Math.round(t.p*100)+'% this round in the game). Nobody knows exactly where the threshold lies.'); });
  // conflicts
  if(S.round>0) CONFLICTS.forEach(k=>{const i=S.conf[k.id]; if(i>=2) news(S,k.name+': '+INTENSITY[i].toLowerCase(),'Hypothetical','Geopolitics',k.fx);});
  if(S.round>0 && S.lastOutcome && S.lastOutcome.headlines) S.lastOutcome.headlines.slice(0,3).forEach(h=>news(S,h.t,'Game',h.cat||'World',h.txt));
}
function tipRisks(S){const T=S.G.temp, br=S.C.br;
  return [
   {id:'amazon',name:'Amazon rainforest dieback',what:'parts of the Amazon turning to dry savanna',p:clamp(Math.max(0,T-1.5)*0.3+Math.max(0,br.emisL-0.3)*0.12,0,0.6)},
   {id:'permafrost',name:'Permafrost thaw',what:'thawing permafrost releasing extra greenhouse gases',p:clamp(Math.max(0,T-1.6)*0.35,0,0.6)},
   {id:'ice',name:'Ice sheet instability',what:'parts of the Greenland or West Antarctic ice sheets committing to long-term melt',p:clamp(Math.max(0,T-1.7)*0.3,0,0.6)}];
}

/* ---- AI national planning --------------------------------------------------- */
function obligations(S,id){ // what agreements require of a country this round
  const c=S.C[id], d=CDEF[id], A=S.agreements, o={renewShare:0, develop:0, fossilMax:1, emisCut:null, fossilDrop:0, landCut:0, carbonprice:false};
  if(A.renewinv) o.renewShare=A.renewinv.level*(d.dev==='developing'?0.04:0.07);
  if(A.fossil){o.fossilMax=0.1; o.fossilDrop=A.fossil.level*3;}
  if(A.emissions){const L=A.emissions.level; o.emisCut=d.dev==='developed'?L*0.06:d.dev==='emerging'?L*0.04:-(0.1-L*0.03);}
  if(A.carbonprice) o.carbonprice=true;
  if(A.ecosystems&&(id==='br'||id==='af')) o.landCut=A.ecosystems.level*0.12;
  o.develop=fundShare(S,id);
  return o;
}
function fundShare(S,id){ // obligation in points from finance, adaptation and loss-and-damage agreements
  const A=S.agreements; let pool=0, formula='mixed';
  if(A.finance){pool+=A.finance.level*8; formula=A.finance.formula||'mixed';}
  if(A.adaptfund) pool+=A.adaptfund.level*2;
  if(A.lossdamage){pool+=A.lossdamage.level*3; if(!A.finance) formula=A.lossdamage.formula||'mixed';}
  if(!pool) return 0;
  const donors=CIDS.filter(x=>isDonor(S.C[x]));
  if(!donors.includes(id)) return 0;
  const wt=x=>{const c=S.C[x],d=CDEF[x];const h=d.hist/20,e=(c.emisF+c.emisL)/5,k=c.budget/20;
    return formula==='history'?h:formula==='current'?e:formula==='capacity'?k:(h+e+k)/3;};
  const t=sum(donors.map(wt)); return Math.max(1,Math.round(pool*wt(id)/t));
}
function willingness(S,id){const c=S.C[id];return clamp(0.45+0.35*c.w.clim+(c.trust-50)/200+(c.stability-50)/300-0.25*c.exp,0.15,0.95);}

function aiPlan(S,id){
  const c=S.C[id], d=CDEF[id], w=c.w, T=S.G.temp, o=obligations(S,id), bal=balance(c);
  const confP=CONFLICTS.reduce((a,k)=>a+((k.parties.includes(id)?1:k.affected.includes(id)?0.4:0)*S.conf[k.id]),0);
  const W={
    renew:0.3*w.clim+0.22*w.eco+(bal<0?0.35:0)+(c.fossil>70?0.1:0)-(c.exp>0.4?0.12:0)+agPush(S,'renew'),
    fossil:Math.max(0.02,0.08+c.exp*0.9+(bal<-3&&w.clim<0.6?0.3:0)+(c.energySec<50?0.15:0)-(S.agreements.fossil?0.25:0)-agPush(S,'renew')*0.5),
    ai:0.75*w.tech+0.15*w.eco, digital:0.4*w.tech+0.25*w.sov,
    people:0.35+Math.max(0,(65-c.wellbeing)/50)+0.15*w.dev,
    mitig:0.25*w.clim+(c.emisL>0.3?0.3*w.clim:0)+(o.emisCut&&o.emisCut>0?0.2:0)+agPush(S,'mitig'),
    adapt:(d.vuln/100)*(0.35+1.2*(T-1.2))+0.1*w.clim,
    disaster:(d.vuln/100)*0.3+0.05,
    security:0.35*w.sec+0.12*confP,
    humanit:0.18*w.hum*(c.prosperity/70),
    develop:isDonor(c)?0.18*w.dev*(c.prosperity/75):0.02
  };
  const sh={}; AREA_IDS.forEach(a=>sh[a]=Math.max(0.01,W[a])*(0.85+0.3*rnd(S)));
  alloc(c,sh);
  // try to honour commitments
  const will=willingness(S,id); c.willing=rnd(S)<will;
  if(c.willing){
    const need=Math.ceil(o.renewShare*c.budget); shift(c,'renew',need);
    if(o.develop) shift(c,'develop',o.develop);
    if(o.fossilMax<1) cap(c,'fossil',Math.floor(o.fossilMax*c.budget));
    if(o.emisCut&&o.emisCut>0){shift(c,'renew',Math.ceil(c.budget*(0.12+o.emisCut))); shift(c,'mitig',Math.ceil(c.budget*0.08)); cap(c,'fossil',Math.floor(c.budget*0.06));}
    if(o.landCut) shift(c,'mitig',Math.ceil(c.budget*0.15));
    if(o.carbonprice&&!c.policies.includes('carbonprice')) c.policies.push('carbonprice');
  }
  // policies: adapt to circumstances
  if(c.stability<38) c.policies=c.policies.filter(p=>p!=='carbonprice'||S.agreements.carbonprice);
  if(T>1.6&&w.clim>0.6&&!c.policies.includes('carbonprice')&&c.policies.length<4) c.policies.push('carbonprice');
  if(c.data==='trusted'){const allies=CIDS.filter(x=>x!==id&&S.C[x].techBloc===c.techBloc&&c.techBloc!=='none');
    if(allies.length&&sum(allies.map(x=>rel(S,id,x)))/allies.length<-15) c.data='domestic';}
}
function agPush(S,area){const A=S.agreements;let x=0; if(area==='renew'){if(A.emissions)x+=0.12*A.emissions.level;if(A.fossil)x+=0.08*A.fossil.level;if(A.renewinv)x+=0.06*A.renewinv.level;if(A.carbonprice)x+=0.04*A.carbonprice.level;if(A.techtransfer)x+=0.02*A.techtransfer.level;} if(area==='mitig'){if(A.emissions)x+=0.06*A.emissions.level;if(A.ecosystems)x+=0.05*A.ecosystems.level;if(A.carbonprice)x+=0.03*A.carbonprice.level;} return x;}
function shift(c,area,need){ // raise an area to at least `need`, taking points from the largest others
  let gap=need-c.alloc[area];
  while(gap>0){const donor=AREA_IDS.filter(a=>a!==area&&a!=='develop'&&a!=='renew'&&c.alloc[a]>0).sort((x,y)=>c.alloc[y]-c.alloc[x])[0]; if(!donor)break; c.alloc[donor]--; c.alloc[area]++; gap--;}
}
function cap(c,area,max){let ex=c.alloc[area]-max; while(ex>0){c.alloc[area]--; c.alloc.people++; ex--;}}

/* Data stance trade-off (tunable). Keeping data at home costs budget every round;
   sharing brings cheaper cloud and faster AI, but gives away control. */
const DATA_FX={open:{tech:2.0,prosperity:1.2,sovT:32},trusted:{tech:1.3,prosperity:0.7,sovT:54},domestic:{tech:-0.6,prosperity:0,sovT:78}};
/* Tech team: average relations with the other members of your technology bloc (null if neutral or alone). */
/* Costs 'from next round' come out of next round's budget; in the last round there is no
   next round, so they cost Money (prosperity) straight away instead. */
/* how climate fund money is split (also used to lock the player's plan) */
function fundSplit(S){return S.agreements.adaptfund?0.3+S.agreements.adaptfund.level*0.15:0.3;}
function isLast(S){return S.round>=S.cfg.rounds-1;}
function payLater(S,id,amt){ if(isLast(S)){S.C[id].prosperity-=amt*0.6; expl(S,'prosperity',-amt*0.6,'Paying for emergencies in the final round');} else S.C[id].carry+=amt; }
function teamMates(S,id){const tb=S.C[id].techBloc;return tb==='none'?[]:CIDS.filter(x=>x!==id&&S.C[x].techBloc===tb);}
function teamMood(S,id){const m=teamMates(S,id);return m.length?sum(m.map(x=>rel(S,id,x)))/m.length:null;}
const dataCost=base=>Math.max(1.2,0.13*base);
const isMotion=p=>!!MOTIONS[p.type];
function motionTargets(p){return p.type==='weaken'?[p.target]:MOTIONS[p.type].targets;}
function motionBlocks(p){return p.type==='weaken'?[]:MOTIONS[p.type].blocks;}
function propName(a){if(a.type==='weaken'&&!PROPOSALS[a.target])return MOTIONS.weaken.name;return a.type==='weaken'?'Water down: '+PROPOSALS[a.target].name:PROPOSALS[a.type].name;}

/* ---- Summit agenda --------------------------------------------------------- */
function propUtility(S,id,p){
  if(isMotion(p)){ // supporting a weakening motion = disliking the agreements it targets
    const ag=S.R&&S.R.agenda||S._ag||[], rel_=motionTargets(p).map(t=>{const cur=S.agreements[t];if(cur)return {t,L:cur.level};const on=ag.find(a=>a.type===t);return on?{t,L:on.level}:null;}).filter(Boolean);
    if(!rel_.length){ if(p.type==='weaken') return -0.6; const t=motionTargets(p)[0]; rel_.push({t,L:2}); }
    let U=-rel_.reduce((a,x)=>a+propUtility(S,id,{type:x.t,level:x.L,by:id}),0)/rel_.length*0.9-0.15;
    const c=S.C[id], tags=S.G.tags||[];
    if(p.type==='drillmore'){ if(c.exp>0.3)U+=0.4; if(c.imp>0.2&&c.energySec<60)U+=0.3; if(tags.includes('energy')&&c.imp>0.2)U+=0.2; if(CDEF[id].vuln>=80)U-=0.4; }
    if(p.type==='cutaid'&&isDonor(c)){ if(c.prosperity<c.start.prosperity||S.G.recession)U+=0.4; if((S.G.hitLast||[]).includes(id))U+=0.3; }
    if(p.type==='airace'&&c.tech>=70){ U+=0.3; if(tags.includes('ai'))U+=0.2; }
    if(p.type==='delaycuts'&&c.fossil>70){ U+=0.25; if(tags.includes('money')||tags.includes('energy'))U+=0.2; }
    if(p.by&&p.by!==id) U+=rel(S,id,p.by)/70;
    return U;
  }
  const c=S.C[id], d=CDEF[id], L=p.level, T=S.G.temp, A=S.agreements;
  const kappa=c.w.clim*(1+d.vuln/100)*(0.7+0.9*Math.max(0,T-1.3));
  const GB={emissions:.8,fossil:.9,renewinv:.5,carbonprice:.7,finance:.45,techtransfer:.3,adaptfund:.35,lossdamage:.35,migration:.2,ecosystems:.6,aigov:.35,datashare:.1,cyber:.3,compute:.25}[p.type]*L;
  let cost=0, ben=0; const dev=d.dev, donor=isDonor(c), recip=isRecipient(c), techLead=c.tech>=75, vul=d.vuln/100, Lx=Math.pow(L,1.3);
  switch(p.type){
   case 'emissions': cost=(dev==='developed'?0.9:dev==='emerging'?0.8:0.35)*Lx*(c.fossil/80)+c.exp*1.6*L; break;
   case 'fossil': cost=(dev==='developing'?0.5:0.65)*L*(c.fossil/80)+c.exp*3.2*L+(c.imp>0.5?-0.25*L:0); break;
   case 'renewinv': cost=(dev==='developing'?0.1:0.3)*L-(c.imp*0.4*L); break;
   case 'carbonprice': cost=(dev==='developing'?0.35:0.55)*L*(1-0.5*c.w.clim)+c.exp*1.8*L+(c.policies.includes('carbonprice')?-0.3*L:0); break;
   case 'finance': {if(donor){const f=p.formula||'mixed';const h=d.hist/20,cu=(c.emisF+c.emisL)/5,k=c.prosperity/100;cost=0.6*Lx*(f==='history'?0.4+h:f==='current'?0.4+cu:f==='capacity'?0.3+k:0.4+(h+cu+k)/3)*(1-0.3*c.w.dev);} else if(recip){ben=(0.9+vul)*L*0.7; if(p.formula==='history')ben+=0.4;} break;}
   case 'techtransfer': if(techLead){cost=0.4*Lx+(['us','cn'].includes(id)?0.2*L*S.conf.techrace:0);} else if(recip) ben=0.7*L*(1-c.tech/100+0.3); break;
   case 'adaptfund': if(donor) cost=0.4*Lx; ben+=vul*1.1*L*(recip?1:0.3); break;
   case 'lossdamage': if(donor) cost=(0.3+d.hist/30)*Lx; ben+=vul*vul*1.6*L*(recip?1:0.2); break;
   case 'migration': if(dev==='developed') cost=0.5*Lx*(1-c.w.hum*0.5); ben+=vul*0.7*L*(recip?1:0.3); break;
   case 'ecosystems': cost=(id==='br'?(A.finance?0.5:1.0)*L:id==='af'?0.45*L:0.05*L); ben+=(id==='br'||id==='af')?0.25*L:0; break;
   case 'aigov': cost=(techLead&&c.reg==='light'?0.55*L:techLead?0.25*L:0); ben=(c.reg==='strict'?0.5*L:0.15*L); break;
   case 'datashare': if(c.data==='domestic') cost=0.6*L*c.w.sov; else ben=0.35*L; break;
   case 'cyber': ben=0.3*L*(c.digital/80); cost=['us','cn','ru'].includes(id)?0.25*L*c.w.sec:0; break;
   case 'compute': if(techLead) cost=0.45*Lx; else if(recip) ben=0.65*L*(1-c.tech/100+0.2); else ben=0.15*L; break;
  }
  let U=kappa*GB-cost+ben;
  if(p.by&&p.by!==id) U+=rel(S,id,p.by)/70;
  return U;
}
function voteOf(S,id,p){
  let U=propUtility(S,id,p);
  const c=S.C[id];
  if(c.bloc!=='none'){const mates=CIDS.filter(x=>x!==id&&S.C[x].bloc===c.bloc);
    if(mates.length) U=0.7*U+0.3*sum(mates.map(x=>propUtility(S,x,p)))/mates.length;}
  U+=(S.R.lobby[p.key+':'+id]||0);
  U+=(p.noise&&p.noise[id])||0;
  if(S.cfg.voteBias&&id!==p.by) U-=S.cfg.voteBias*(0.7+0.3*p.level); // optional: tougher negotiations (Quick Play)
  if(S.cfg.mustVote) return {U, v:U>0?'yes':'no'}; // Quick Play: no abstaining
  return {U, v:U>0.3?'yes':U<-0.3?'no':'abstain'};
}
function predictYes(S,p){return CIDS.filter(id=>voteOf(S,id,Object.assign({},p,{noise:null})).U>0.3).length;}
/* What has been happening: tags from last round's events, conflicts and the climate. */
function agendaTags(S){
  const G=S.G, tags=new Set(), why={}, hit=new Set();
  (G.lastEv||[]).forEach(e=>{const who=(e.targets||[]).map(t=>CDEF[t].name).join(' and ');
    if(e.kind){tags.add('disaster');tags.add(e.kind); (e.targets||[]).forEach(t=>hit.add(t)); why[e.kind]=why[e.kind]||('After the '+(HZ[e.kind]||e.kind).toLowerCase()+(who?' in '+who:''));
      if(!why.disaster) why.disaster=why[e.kind];}
    if(e.id==='priceshock'){tags.add('energy');why.energy='After the energy price shock';}
    if(e.id==='recession'||e.id==='debt'){tags.add('money');why.money=e.id==='recession'?'After the global recession':'After the debt crisis';}
    if(e.id==='aieff'||e.id==='chips'){tags.add('ai');why.ai=e.id==='chips'?'After the chip shortage':'After the AI breakthrough';}
    if(e.id==='cyber'){tags.add('cyber');tags.add('ai');why.cyber='After the cyber attack'+(who?' on '+who:'');}
    if(e.id==='mineralshort'){tags.add('minerals');why.minerals='After the mineral shortage';}
  });
  if(S.conf.iran>=3||G.shock>0.3){tags.add('energy');why.energy=why.energy||(S.round===0?'With oil and gas prices high after the Hormuz crisis':'With conflict keeping oil and gas prices high');}
  if(G.recession){tags.add('money');why.money=why.money||'With budgets squeezed by recession';}
  if(Object.values(G.tip||{}).some(Boolean)&&S.round>0){tags.add('tipping');why.tipping='After a climate tipping point';}
  if(G.temp>=1.6){tags.add('warm');why.warm='As the world passes '+G.temp.toFixed(1)+'°C';}
  if(CIDS.some(id=>isDonor(S.C[id])&&hit.has(id))){tags.add('homehit');why.homehit='After disasters hit richer countries too';}
  G.tags=[...tags]; G.tagWhy=why; G.hitLast=[...hit];
  return {tags:[...tags],why};
}
function buildAgenda(S){
  const cand=[], T=S.G.temp, {tags,why}=agendaTags(S), recent=S.G.recentAg||[];
  const boostOf=t=>{let b=1,w=null;tags.forEach(g=>{const m=(AGENDA_BOOST[g]||{})[t];if(m){b*=m;if(m>1&&!w)w=why[g];}});return {b,w};};
  CIDS.filter(id=>id!==S.player).forEach(id=>{
    PROP_IDS.forEach(t=>{const cur=S.agreements[t]?S.agreements[t].level:0; if((S.G.taboo||{})[t]===S.round) return;
      const top=Math.min(3,cur+1,(cur===0&&T<1.6)?2:3);
      for(let L=top;L>cur;L--){const p={type:t,level:L,by:id,formula:'mixed'}; if(t==='finance'||t==='lossdamage'){ if(CDEF[id].dev==='developing') p.formula='history'; if(['us','oz','gu'].includes(id)) p.formula='capacity'; if(id==='cn') p.formula='history'; }
        const u=propUtility(S,id,p); if(u<=0.25) continue;
        const py=predictYes(S,p); if(py<6&&L>cur+1) continue;
        const {b,w}=boostOf(t), seen=(recent[0]||[]).includes(t)?0.3:(recent[1]||[]).includes(t)?0.6:1.25;
        if(w) p.why=w; else if(!recent.some(r=>r.includes(t))&&S.round>0) p.why='New at this summit';
        if(cur>0) p.why=(p.why?p.why+'. ':'')+'Would make the current deal stronger';
        cand.push({p,score:u*b*seen*(0.5+S.C[id].influence/100)*(0.8+0.4*rnd(S))*(py>=6?1:0.5)});break;}});
  });
  cand.sort((a,b)=>b.score-a.score);
  const used=new Set(), by=new Set(), cats=new Set(), ag=[];
  // at most one plan from each area (money, pollution, nature, digital...), so the agenda is varied
  const area=t=>({finance:'money',adaptfund:'money',lossdamage:'money',techtransfer:'money'}[t]||PROPOSALS[t].cat);
  for(const x of cand){ if(ag.length>=3)break; if(used.has(x.p.type)||by.has(x.p.by)||cats.has(area(x.p.type)))continue; used.add(x.p.type); by.add(x.p.by); cats.add(area(x.p.type)); ag.push(x.p);}
  for(const x of cand){ if(ag.length>=3)break; if(used.has(x.p.type)||by.has(x.p.by))continue; used.add(x.p.type); by.add(x.p.by); ag.push(x.p);}
  // weakening motions: up to two, from the countries that lose most, pushed by what happened last round
  S._ag=ag; const neg=[];
  CIDS.filter(id=>id!==S.player).forEach(id=>{
    Object.keys(MOTIONS).filter(m=>m!=='weaken').forEach(m=>{ if(m==='dropfossil'&&S.C[id].exp<=0.3) return;
      const p={type:m,level:1,by:id,formula:'mixed'}, u=propUtility(S,id,p); if(u<=0.2) return;
      const trig=MOTIONS[m].trig.some(g=>tags.includes(g)); if(trig){const g=MOTIONS[m].trig.find(g=>tags.includes(g)); p.why=why[g];}
      neg.push({p,score:(u+(trig?0.6:0))*(trig?1.6:1)*((recent[0]||[]).includes(m)?0.25:(recent[1]||[]).includes(m)?0.6:1)*(0.7+0.6*rnd(S))});});
    Object.values(S.agreements).forEach(a=>{const u=-propUtility(S,id,{type:a.type,level:a.level,by:id}); if(u>0.9) neg.push({p:{type:'weaken',target:a.type,level:a.level,by:id,formula:'mixed',why:'Costs '+CDEF[id].name+' more than it gains'},score:u});});
  });
  delete S._ag;
  neg.sort((a,b)=>b.score-a.score);
  const mUsed=new Set(), mBy=new Set(ag.map(p=>p.by)); let nm=0; const want=rnd(S)<0.85?(rnd(S)<0.4?2:1):0;
  for(const x of neg){ if(nm>=want) break; const k=x.p.type==='weaken'?'w_'+x.p.target:x.p.type; if(mUsed.has(k)||mBy.has(x.p.by)) continue;
    mUsed.add(k); mBy.add(x.p.by); ag.push(x.p); nm++; }
  // a fossil fuel motion needs something to fight over: if no fossil or emissions deal is in force or on the table,
  // the countries that want one table it (as at COP31, where the draft text had fossil fuel wording to remove)
  ag.filter(p=>isMotion(p)&&p.type!=='weaken').forEach(m=>{
    const bl=motionBlocks(m); if(ag.some(p=>bl.includes(p.type))||motionTargets(m).some(t=>S.agreements[t])) return;
    const t=bl.find(t=>!S.agreements[t]||S.agreements[t].level<3); if(!t) return; const cur=S.agreements[t]?S.agreements[t].level:0;
    const by=CIDS.filter(x=>x!==S.player&&!ag.some(p=>p.by===x)).sort((x,y)=>propUtility(S,y,{type:t,level:cur+1,by:y})-propUtility(S,x,{type:t,level:cur+1,by:x}))[0];
    if(by) ag.splice(ag.findIndex(p=>isMotion(p)),0,{type:t,level:cur+1,by,formula:'mixed',why:'Tabled by countries that want stronger action, against the push to "'+MOTIONS[m.type].name+'"'});
  });
  ag.forEach((p,i)=>{p.key='a'+S.round+'_'+i; p.noise=noiseFor(S);});
  S.G.recentAg=[ag.map(p=>p.type)].concat(recent).slice(0,2);
  S.R.agenda=ag;
}
function noiseFor(S){const n={};CIDS.forEach(id=>n[id]=(rnd(S)-0.5)*0.5);return n;}

/* ---- Incoming diplomatic offers ------------------------------------------- */
/* Incoming offers change each round: no partner makes the same kind of offer twice,
   the same kind never comes two rounds running, and what is on offer depends on the year and on events. */
function buildOffers(S){
  const P=S.player, p=S.C[P], G=S.G, seen=G.offerSeen=G.offerSeen||[], lastT=G.offerLast||[], yr=S.years[S.round], last=isLast(S);
  const hit=(G.lastEv||[]).filter(e=>e.kind), cyber=(G.lastEv||[]).some(e=>e.id==='cyber');
  const cands=[];
  const add=(from,type,txt,w)=>{ if(seen.includes(from+':'+type)||lastT.includes(type)) return; cands.push({from,type,txt,w:w*(0.6+0.8*rnd(S))}); };
  CIDS.filter(x=>x!==P).forEach(id=>{const c=S.C[id], d=CDEF[id], r=rel(S,P,id), n=CDEF[id].name; if(r<-30) return;
    const wr=1+r/60;
    if(d.minProd>=4&&p.minerals<10) add(id,'minerals',n+' offers a critical minerals supply deal: 6 units of minerals for 2 tokens'+(last?' (paid from prosperity, as this is the final round)':' next round')+'.',1.2*wr);
    if(isRecipient(c)&&isDonor(p)){const h=hit.find(e=>e.targets.includes(id)); add(id,'askfund',h?'After the '+(HZ[h.kind]||h.kind).toLowerCase()+', '+n+' asks for 3 tokens to rebuild homes, farms and flood defences.':n+' asks for 3 tokens of climate finance for clean energy and adaptation.',h?1.6:1);}
    if(c.tech>60&&techCompatible(S,P,id)) add(id,'tech',S.round<2?n+' proposes a joint AI and semiconductor research partnership.':n+' proposes a shared AI safety and testing lab. Both sides gain technology and trust.',1*wr);
    if(c.exp>0.3&&p.imp>0.2&&S.round<=1) add(id,'energy',n+' offers a long-term gas and oil supply deal for 1 token. More energy security now, more fossil lock-in later.',1*wr);
    if(c.fossil<75&&c.w.clim>0.4) add(id,'clean',n+' invites you into a clean energy partnership: shared solar, wind and grid know-how. Your renewables work better for two rounds. Costs 1 token'+(last?'':' next round')+'.',1*wr);
    if(cyber||S.conf.techrace>=2) if(c.security>55&&techCompatible(S,P,id)) add(id,'cyber',n+' offers to share warnings about cyber attacks on power grids, hospitals and ports. Your security improves. Costs 1 token'+(last?'':' next round')+'.',cyber?1.5:0.8);
    if(hit.length&&(d.vuln>=60||CDEF[P].vuln>=60)) add(id,'warn',n+' proposes a joint early-warning system for storms, floods and heatwaves. Both of you become more climate-ready. Costs 1 token'+(last?'':' next round')+'.',1.3);
    if(S.round>=2&&d.minProd<4&&c.tech>55) add(id,'recycle',n+' proposes a battery and minerals recycling plant. Fewer imported minerals needed, a little more tech. Costs 2 tokens'+(last?'':' next round')+'.',1);
    if(p.data!=='domestic'&&c.data!=='domestic'&&techCompatible(S,P,id)) add(id,'datapact',n+' proposes a data-sharing pact. Cheaper digital services, but less control over your data. No cost.',0.7*wr);
    CONFLICTS.forEach(k=>{ if(S.conf[k.id]>=2&&(k.parties.includes(id)||k.affected.includes(id))&&!k.parties.includes(P)) add(id,'peace:'+k.id,n+' asks you to help fund peace talks on: '+k.name+'. Makes calming the conflict more likely. Costs 1 token'+(last?'':' next round')+'.',0.9); });
  });
  cands.sort((a,b)=>b.w-a.w);
  const offers=[], usedT=new Set(), usedF=new Set();
  for(const o of cands){ if(offers.length>=2) break; const t=o.type.split(':')[0]; if(usedT.has(t)||usedF.has(o.from)) continue; usedT.add(t); usedF.add(o.from); offers.push(o); seen.push(o.from+':'+o.type); }
  G.offerLast=offers.map(o=>o.type);
  S.R.offers=offers.map((o,i)=>Object.assign(o,{i,state:'open'}));
}
function techCompatible(S,a,b){const x=S.C[a].techBloc,y=S.C[b].techBloc;return !(x!=='none'&&y!=='none'&&x!==y);}

/* ---- Diplomacy actions (player) ------------------------------------------- */
const DIPLO={
 tech:{name:'Technology partnership',ip:3,cap:0,tip:'Joint AI and chip research. Both sides gain technology. Not possible across rival technology blocs.'},
 clean:{name:'Clean energy partnership',ip:2,cap:0,tip:'Share clean energy know-how and supply chains. Renewables work better for both of you for two rounds.'},
 minerals:{name:'Critical minerals deal',ip:2,cap:2,tip:'Buy a secure supply of critical minerals. Partner must be a big producer.'},
 energy:{name:'Energy supply deal',ip:2,cap:1,tip:'Buy oil and gas from an exporter. Boosts energy security now but locks in fossil fuels.'},
 finance:{name:'Give climate finance',ip:1,cap:3,tip:'Give 3 tokens (next round) to help a partner with clean energy and adaptation. Counts towards your finance record.'},
 askfund:{name:'Request climate finance',ip:2,cap:0,tip:'Ask a wealthier country for support. More likely if you are vulnerable and relations are good.'},
 sanction:{name:'Impose sanctions',ip:2,cap:0,tip:'Economic penalties. Hurts their economy and yours a little, and badly damages relations.'},
 lift:{name:'Lift sanctions',ip:2,cap:0,tip:'End your sanctions. Improves relations, but allies may disapprove.'},
 improve:{name:'Diplomatic visit',ip:1,cap:0,tip:'A state visit and trade talks. Improves relations a little.'}
};
function diploEval(S,type,target){
  const P=S.player, p=S.C[P], c=S.C[target], d=CDEF[target], r=rel(S,P,target);
  let U=r/40, why='';
  switch(type){
   case 'tech': if(!techCompatible(S,P,target)) return {ok:false,why:'We belong to a rival technology bloc.'};
     if(S.conf.techrace>=3&&(P==='us'||P==='cn'||target==='us'||target==='cn')) return {ok:false,why:'The technology race makes this impossible right now.'};
     U+=0.5+c.w.tech*0.6+(p.tech>c.tech?0.6:0.1); why=p.tech>c.tech?'Your expertise would help our AI sector.':'We see mutual benefit.'; break;
   case 'clean': U+=0.4+c.w.clim*0.8; why='Clean energy cooperation fits our plans.'; break;
   case 'minerals': if(d.minProd<3) return {ok:false,why:'We do not produce enough critical minerals to export.'};
     U+=0.7+c.w.eco*0.4-(S.conf.minerals>=2?0.4:0); why='A good price for our minerals.'; break;
   case 'energy': if(c.exp<0.2) return {ok:false,why:'We are not a major fossil fuel exporter.'};
     U+=1.0+c.exp; why='Reliable customers matter to us.'; break;
   case 'finance': U+=2.5; why='We gladly accept support for clean energy and adaptation.'; break;
   case 'askfund': if(!isDonor(c)) return {ok:false,why:'We are not in a position to give finance.'};
     U+=c.w.dev*0.8+CDEF[P].vuln/120-0.9-(c.budget<15?0.4:0); why=U>0.8?'We will support you.':'Our budget is stretched.'; break;
   case 'sanction': return {ok:true,why:'Sanctions do not need their agreement.'};
   case 'lift': return {ok:true,why:'They welcome it.'};
   case 'improve': return {ok:true,why:'They welcome the visit.'};
  }
  if(r<-40&&type!=='finance') return {ok:false,why:'Relations are too poor for a deal.'};
  return {ok:U>0.8, why:U>0.8?why:(why&&type==='askfund'?why:'They do not see enough benefit for themselves.'), U};
}
function doDiplo(S,type,target){
  const P=S.player, p=S.C[P], c=S.C[target], a=DIPLO[type], R=S.R;
  if(R.diploLeft<=0) return {ok:false,msg:'No diplomatic actions left this round.'};
  if(p.ip<a.ip) return {ok:false,msg:'Not enough influence points.'};
  if(type==='lift'&&!S.sanctions.find(s=>s.by===P&&s.on===target)) return {ok:false,msg:'You have no sanctions on them.'};
  if(type==='sanction'&&S.sanctions.find(s=>s.by===P&&s.on===target)) return {ok:false,msg:'You already sanction them.'};
  const ev=diploEval(S,type,target);
  R.diploLeft--; p.ip-=a.ip;
  if(!ev.ok){ addRel(S,P,target,-1); logp(S,'Diplomacy: '+a.name+' with '+CDEF[target].name+' declined. "'+ev.why+'"'); return {ok:false,msg:CDEF[target].name+' declined: '+ev.why}; }
  p.carry+=a.cap;
  switch(type){
   case 'tech': p.tech+=3+Math.max(0,(c.tech-p.tech)/12); c.tech+=2+Math.max(0,(p.tech-c.tech)/12); p.digital+=1; addRel(S,P,target,10); p.deals++; c.deals++; break;
   case 'clean': p.cleanBoost=2; c.cleanBoost=2; addRel(S,P,target,8); p.deals++; c.deals++; if(CDEF[target].minProd>=4)p.minerals+=2; break;
   case 'minerals': p.minerals+=6; c.fundNext+=1; c.prosperity+=0.8; addRel(S,P,target,6); p.deals++; c.deals++; break;
   case 'energy': p.energySec+=5; p.supply+=4; p.fossil=Math.min(99,p.fossil+1); c.prosperity+=0.6; addRel(S,P,target,5); p.deals++; break;
   case 'finance': c.fundNext+=3; p.fundOut+=3; p.trust+=2; addRel(S,P,target,7); break;
   case 'askfund': p.fundNext+=4; c.carry+=4; c.fundOut+=4; addRel(S,P,target,2); break;
   case 'sanction': S.sanctions.push({by:P,on:target}); c.sanctioned=true; c.prosperity-=2; addRel(S,P,target,-30);
     CIDS.forEach(x=>{if(x!==P&&x!==target){if(rel(S,x,target)>30)addRel(S,P,x,-8); else if(rel(S,x,target)<-20)addRel(S,P,x,4);}}); break;
   case 'lift': S.sanctions=S.sanctions.filter(s=>!(s.by===P&&s.on===target)); c.sanctioned=S.sanctions.some(s=>s.on===target); addRel(S,P,target,20);
     CIDS.forEach(x=>{if(x!==P&&x!==target&&rel(S,x,target)<-30)addRel(S,P,x,-6);}); break;
   case 'improve': addRel(S,P,target,6); break;
  }
  logp(S,'Diplomacy: '+a.name+' with '+CDEF[target].name+' agreed.');
  return {ok:true,msg:CDEF[target].name+' agreed. '+ev.why};
}
function doMediate(S,cid){
  const P=S.player,p=S.C[P],R=S.R;
  if(R.diploLeft<=0) return {ok:false,msg:'No diplomatic actions left this round.'};
  if(p.ip<3) return {ok:false,msg:'Not enough influence points (3 needed).'};
  R.diploLeft--; p.ip-=3; R.med[cid]=(R.med[cid]||0)+3+p.influence/25;
  CONFLICTS.find(k=>k.id===cid).parties.forEach(x=>{if(x!==P)addRel(S,P,x,3);});
  p.mediations=(p.mediations||0)+1;
  logp(S,'Diplomacy: you led a mediation effort on '+CONFLICTS.find(k=>k.id===cid).name+'.');
  return {ok:true,msg:'Your envoys begin talks. The effect will show when events are resolved.'};
}
function doAid(S,cid){
  const P=S.player,p=S.C[P],R=S.R;
  if(R.diploLeft<=0) return {ok:false,msg:'No diplomatic actions left this round.'};
  R.diploLeft--; p.carry+=3; p.humTotal+=3; R.humAid+=3; p.trust+=2;
  const k=CONFLICTS.find(x=>x.id===cid);
  (k.affected||[]).forEach(x=>{if(x!==P)addRel(S,P,x,2);});
  logp(S,'Humanitarian aid: 3 budget points for people affected by '+k.name+'.');
  return {ok:true,msg:'Aid convoys and funding are on their way. 3 tokens will come from next round\'s budget.'};
}
function answerOffer(S,i,yes){
  const o=S.R.offers[i], P=S.player, p=S.C[P], c=S.C[o.from];
  if(!o||o.state!=='open') return;
  o.state=yes?'accepted':'declined';
  if(!yes){ addRel(S,P,o.from,o.type==='askfund'?-4:-2); logp(S,'Declined an offer from '+CDEF[o.from].name+'.'); return; }
  const k=o.type.split(':');
  if(o.type==='clean'){payLater(S,P,1);p.cleanBoost=2;c.cleanBoost=2;p.deals++;c.deals++;addRel(S,P,o.from,8);}
  if(o.type==='cyber'){payLater(S,P,1);p.security+=4;c.security+=2;addRel(S,P,o.from,6);}
  if(o.type==='warn'){payLater(S,P,1);p.resilience+=3;p.prep=(p.prep||0)+3;c.resilience+=2;p.deals++;addRel(S,P,o.from,8);}
  if(o.type==='recycle'){payLater(S,P,2);p.minerals+=4;p.tech+=1;p.deals++;c.deals++;addRel(S,P,o.from,6);}
  if(o.type==='datapact'){p.digital+=3;p.sovereignty-=3;c.digital+=2;addRel(S,P,o.from,5);}
  if(k[0]==='peace'){payLater(S,P,1);S.R.med[k[1]]=(S.R.med[k[1]]||0)+3;p.trust+=1;addRel(S,P,o.from,6);}
  if(o.type==='minerals'){p.minerals+=6;payLater(S,P,2);p.carry-=0;c.fundNext+=1;c.prosperity+=0.8;p.deals++;c.deals++;addRel(S,P,o.from,6);}
  if(o.type==='askfund'){payLater(S,P,3);p.fundOut+=3;c.fundNext+=3;p.trust+=2;addRel(S,P,o.from,8);}
  if(o.type==='tech'){p.tech+=3+Math.max(0,(c.tech-p.tech)/12);c.tech+=2;p.deals++;c.deals++;addRel(S,P,o.from,10);}
  if(o.type==='energy'){p.energySec+=5;p.supply+=4;p.fossil=Math.min(99,p.fossil+1);payLater(S,P,1);c.prosperity+=0.6;p.deals++;addRel(S,P,o.from,5);}
  logp(S,'Accepted an offer from '+CDEF[o.from].name+' ('+o.type+').');
}
function setBloc(S,b){const p=S.C[S.player]; if(p.bloc===b)return; p.bloc=b; logp(S,'Joined negotiating bloc: '+BLOCS[b].name+'.');}

/* ---- Summit ---------------------------------------------------------------- */
function playerPropose(S,type,level,formula){
  const p=S.C[S.player], R=S.R;
  if(R.playerProp) return {ok:false,msg:'You have already tabled a proposal at this summit.'};
  if(p.ip<3) return {ok:false,msg:'You need 3 influence points to table a proposal.'};
  if(R.agenda.find(a=>a.type===type)) return {ok:false,msg:'That topic is already on the agenda. Amend it instead.'};
  const cur=S.agreements[type]?S.agreements[type].level:0;
  if(type!=='dropfossil'&&level<=cur) return {ok:false,msg:'An agreement at that level or higher is already in force.'};
  p.ip-=3; R.playerProp=true;
  const prop={type,level,by:S.player,formula:formula||'mixed',key:'p'+S.round,noise:noiseFor(S)};
  R.agenda.push(prop); logp(S,'Summit: you tabled "'+PROPOSALS[type].name+'"'+(isMotion({type})?'':' ('+LEVELS[level]+')')+'.');
  return {ok:true,msg:'Proposal tabled.'};
}
function amend(S,key,dir){
  const p=S.C[S.player], R=S.R, a=R.agenda.find(x=>x.key===key);
  if(!a) return {ok:false};
  if(isMotion(a)) return {ok:false,msg:'Weakening motions cannot be amended.'};
  if(a.by!==S.player){ if(R.amended) return {ok:false,msg:'You can amend one other proposal per summit.'}; if(p.ip<2) return {ok:false,msg:'You need 2 influence points to amend.'}; }
  const cur=S.agreements[a.type]?S.agreements[a.type].level:0, nl=a.level+dir;
  if(nl<1||nl>3||nl<=cur) return {ok:false,msg:'That level is not possible.'};
  if(a.by!==S.player){p.ip-=2;R.amended=true;}
  a.level=nl; logp(S,'Summit: amended "'+PROPOSALS[a.type].name+'" to '+LEVELS[nl]+'.');
  return {ok:true};
}
/* Lobbying: can the player do this, and what does it cost? Used both to show the options and to act. */
function lobbyCheck(S,target,mode){
  const p=S.C[S.player], c=S.C[target];
  if(mode==='persuade') return p.ip>=2?{ok:true}:{ok:false,msg:'You need 2 influence points (you have '+p.ip+').'};
  if(mode==='pressure'){ if(p.influence<=c.influence) return {ok:false,msg:'Only works on a country with less international influence than you (you '+Math.round(p.influence)+', '+CDEF[target].name+' '+Math.round(c.influence)+').'};
    return p.ip>=1?{ok:true}:{ok:false,msg:'You need 1 influence point.'}; }
  if(mode==='finance'){ if(!isRecipient(c)) return {ok:false,msg:'Only works on countries classed as developing that receive climate money ('+CDEF[target].name+' does not).'};
    if(isLast(S)) return {ok:false,msg:'Not available in the final round.'}; return {ok:true}; }
  return {ok:false,msg:''};
}
function lobby(S,key,target,mode,dir){
  dir=dir<0?-1:1; const p=S.C[S.player], R=S.R, k=key+':'+target, chk=lobbyCheck(S,target,mode);
  if(!chk.ok) return chk;
  if(mode==='persuade'){ p.ip-=2; R.lobby[k]=(R.lobby[k]||0)+0.8*dir; addRel(S,S.player,target,1); }
  if(mode==='finance'){ p.carry+=2; p.fundOut+=2; S.C[target].fundNext+=2; R.lobby[k]=(R.lobby[k]||0)+1.1*dir; addRel(S,S.player,target,4); }
  if(mode==='pressure'){ p.ip-=1; R.lobby[k]=(R.lobby[k]||0)+0.7*dir; addRel(S,S.player,target,-8); }
  return {ok:true};
}
function holdVote(S,playerVotes){
  const R=S.R, res=[];
  // weakening motions are settled first: if one passes, the deals it targets cannot pass at this summit
  const order=R.agenda.slice().sort((a,b)=>(isMotion(b)?1:0)-(isMotion(a)?1:0));
  R.blocked=[]; R.blockedBy={};
  order.forEach(a=>{
    const votes={};
    CIDS.forEach(id=>{ votes[id]= id===S.player ? {v:playerVotes[a.key]||'abstain',U:0} : voteOf(S,id,a); });
    const yes=CIDS.filter(id=>votes[id].v==='yes').length, no=CIDS.filter(id=>votes[id].v==='no').length;
    let pass=S.cfg.mustVote?yes>=6:(yes>=6&&yes>=2*(yes+no)/3), why=pass?'Passed with '+yes+' votes in favour.':'Failed: '+yes+' in favour, '+no+' against.';
    if(pass&&votes.us.v==='no'&&votes.cn.v==='no'&&['emissions','fossil','carbonprice','finance'].includes(a.type)){pass=false; why='Failed: without the two largest emitters, the deal collapses.';}
    if(pass&&!isMotion(a)&&R.blocked.includes(a.type)){pass=false; why='Blocked: '+R.blockedBy[a.type]; }
    const r={a,votes,yes,no,pass,why}; res.push(r);
    CIDS.forEach(id=>{ if(id!==a.by){ const v=votes[id].v; addRel(S,id,a.by,v==='yes'?2:v==='no'?-3:0);} });
    if(!pass&&a.type==='dropfossil'&&yes>=4){ // like a real COP: everyone must agree, so a determined group can refuse to sign
      const yesers=CIDS.filter(id=>votes[id].v==='yes');
      MOTIONS.dropfossil.blocks.forEach(t=>{if(!R.blocked.includes(t)){R.blocked.push(t);R.blockedBy[t]='the '+yes+' countries that wanted fossil fuels taken out refused to sign it.';}});
      r.blocked=true; r.blockers=yesers;
      r.why='Rejected: '+no+' countries voted to keep the fossil fuel wording. But the '+yes+' countries that wanted it taken out refuse to sign any deal that mentions fossil fuels. At a real COP every country must agree, so their refusal blocks fossil fuel and emissions deals at this summit.';
      logp(S,'Summit: '+yes+' countries refused to sign any fossil fuel deal.'); return; }
    if(!pass) return;
    if(isMotion(a)){
      const eff=[]; r.weak=[]; r.blk=motionBlocks(a);
      motionTargets(a).forEach(t=>{const cur=S.agreements[t]; if(!cur) return; r.weak.push([t,cur.level-1]);
        if(cur.level>1){cur.level--; eff.push(PROPOSALS[t].name+' is now weaker ('+LEVELS[cur.level]+')');} else {delete S.agreements[t]; eff.push(PROPOSALS[t].name+' has been scrapped');}});
      motionBlocks(a).forEach(t=>{if(!R.blocked.includes(t)){R.blocked.push(t);R.blockedBy[t]='"'+propName(a)+'" was agreed earlier in this summit.';} (S.G.taboo=S.G.taboo||{})[t]=S.round+1;});
      const bl=motionBlocks(a).filter(t=>PROPOSALS[t]).map(t=>PROPOSALS[t].name.toLowerCase());
      r.effect=(eff.length?eff.join('. ')+'. ':'')+(bl.length?'No '+bl.join(', ')+' deal can pass at this summit.':'');
      S.agHist.push({type:a.type,target:a.target,by:a.by,year:S.years[S.round]});
      S.C[a.by].influence+=1; S.C[a.by].trust-=2;
      CIDS.forEach(id=>{ if(id!==a.by&&propUtility(S,id,a)<-0.5) addRel(S,id,a.by,-3); });
      logp(S,'Summit: weakening motion "'+propName(a)+'" passed. '+r.effect);
      return;
    }
    S.agreements[a.type]={type:a.type,level:a.level,formula:a.formula,by:a.by,round:S.round,year:S.years[S.round]};
    S.agHist.push({type:a.type,level:a.level,by:a.by,year:S.years[S.round]});
    S.C[a.by].passed++; S.C[a.by].influence+=2; S.C[a.by].trust+=2;
    if(a.by===S.player) logp(S,'Summit: your proposal "'+PROPOSALS[a.type].name+'" passed.');
  });
  res.sort((x,y)=>R.agenda.indexOf(x.a)-R.agenda.indexOf(y.a));
  R.votes=res; R.summitDone=true;
  logp(S,'Summit: '+res.filter(x=>x.pass).length+' of '+res.length+' proposals adopted.');
  return res;
}

/* ---- Events ---------------------------------------------------------------- */
const HZ={drought:'Severe drought',flood:'Major flooding',cyclone:'Tropical cyclone',heat:'Deadly heatwave',wildfire:'Wildfires',cropfail:'Crop failure',sealevel:'Storm surge and coastal flooding',permafrost:'Permafrost thaw damage'};
function severity(S,id,kind){
  const c=S.C[id], d=CDEF[id];
  let s=hazardMult(S)*d.vuln/100*(1-0.5*c.prep/100)*(1-c.resilience/200);
  if(c.tree.resil>=1) s*=0.8; if(c.tree.ai>=2) s*=0.85;
  if(c.tree.resil>=2&&(kind==='flood'||kind==='cyclone'||kind==='sealevel')) s*=0.75;
  if(c.tree.resil>=3&&kind==='heat') s*=0.7;
  if(S.cfg.diff==='hard') s*=1.15; if(S.cfg.diff==='easy') s*=0.85;
  return s;
}
function hazardEvent(S,kind,targets){
  const eff=[];
  targets.forEach(id=>{const c=S.C[id], s=severity(S,id,kind), hl=c.tree.people>=2?0.5:1;
    const e={id,s:r2(s)};
    if(kind==='drought'){e.prosperity=-3*s;e.foodSec=-6*s;e.waterSec=-6*s;e.stability=-2*s;}
    if(kind==='flood'){e.prosperity=-3*s;e.wellbeing=-2.5*s*hl;e.resilience=-1.5*s;e.disp=CDEF[id].pop*0.004*s;}
    if(kind==='cyclone'){e.prosperity=-4*s;e.wellbeing=-2*s*hl;e.resilience=-2*s;e.disp=CDEF[id].pop*0.004*s;}
    if(kind==='heat'){e.wellbeing=-4*s*hl;e.prosperity=-2*s;e.stability=-1*s;c.demand+=2*s;}
    if(kind==='wildfire'){e.prosperity=-2*s;e.resilience=-1*s;e.wellbeing=-1.5*s*hl;S.G.cum+=0.3;}
    if(kind==='cropfail'){e.foodSec=-8*s;e.prosperity=-1.5*s;e.stability=-2*s;}
    if(kind==='sealevel'){e.prosperity=-3*s;e.resilience=-2*s;e.disp=CDEF[id].pop*0.006*s;}
    if(kind==='permafrost'){e.prosperity=-2.5*s;e.resilience=-2*s;}
    eff.push(e);
  });
  return eff;
}
function buildEvents(S){
  const ev=[], G=S.G, T=G.temp, hm=hazardMult(S), P=S.player;
  // scripted real-world events in the first round
  if(S.round===0&&S.cfg.real){
    ev.push({id:'hormuz',cat:'Geopolitics',lab:'Real event (2026)',title:'War closes the Strait of Hormuz',
      text:'In late February 2026, US and Israeli strikes on Iran start a war. Iran effectively closes the Strait of Hormuz, where about a fifth of the world\'s oil and liquefied gas normally passes. Prices spike and Gulf exports collapse for months.',
      fx:S=>{S.conf.iran=3; G.shock+=0.35; ['gu'].forEach(x=>{S.C[x].prosperity-=4;S.C[x].stability-=3;}); ['in','si','eu','cn','uk'].forEach(x=>S.C[x].energySec-=5*S.C[x].imp*2); G.gfd*=0.985;},
      eff:[{id:'gu',prosperity:-4,stability:-3},{id:'in',energySec:-4},{id:'si',energySec:-8.5},{id:'eu',energySec:-6},{id:'cn',energySec:-2.5},{id:'uk',energySec:-4}],applied:true});
    ev.push({id:'coral',cat:'Environment',lab:'Scientific assessment (2025)',title:'Warm-water coral reefs pass a tipping point',
      text:'Scientists reported in 2025 that warm-water coral reefs have likely passed their thermal tipping point, with mass bleaching worldwide. Fisheries, tourism and coastal protection suffer, above all for small island states.',
      fx:S=>{G.tip.coral=true; S.C.si.prosperity-=1.5; S.C.si.foodSec-=3; S.C.oz.prosperity-=0.8; G.eco-=4;},
      eff:[{id:'si',prosperity:-1.5,foodSec:-3},{id:'oz',prosperity:-0.8}],applied:true});
  }
  // climate hazards: count grows with temperature
  const nHaz=Math.round(2.6*hazFreqAvg(T)+(S.cfg.diff==='hard'?1:0)+(rnd(S)<0.5?1:0));
  // each hazard type at most once a round (no "drought, then drought again"), and not the
  // same type that opened last round
  const kinds=['drought','flood','cyclone','heat','wildfire','cropfail','sealevel','permafrost'];
  // weighted random order: kinds becoming more frequent (IPCC) are more likely to come up
  const kw={}; kinds.forEach(k=>kw[k]=Math.pow(rnd(S),1/hazFreq(k,T))); kinds.sort((a,b)=>kw[b]-kw[a]);
  if(S.lastHaz&&kinds[0]===S.lastHaz) kinds.push(kinds.shift());
  const hitCount={};
  for(let i=0;i<Math.min(nHaz,kinds.length);i++){
    const kind=kinds[i]; if(i===0) S.lastHaz=kind;
    const pool=CIDS.filter(id=>CDEF[id].hazards.includes(kind));
    if(!pool.length) continue;
    const n=kind==='heat'||kind==='drought'?2:1, targets=[];
    for(let j=0;j<n;j++){const t=wpick(S,pool.filter(x=>!targets.includes(x)&&(hitCount[x]||0)<2),id=>(30+CDEF[id].vuln)*(id===P?1.15:1)); if(t){targets.push(t);hitCount[t]=(hitCount[t]||0)+1;}}
    if(!targets.length) continue;
    const e={id:'hz_'+kind+i,cat:'Environment',lab:'Hypothetical',title:HZ[kind]+' hits '+targets.map(t=>CDEF[t].name).join(' and '),
      text:hazText(kind), kind, targets};
    e.eff=hazardEvent(S,kind,targets);
    if(targets.includes(P)){ e.choice=[
      {k:'respond',t:'Emergency response ('+Math.max(1,Math.round(S.C[P].budget*0.15))+' tokens '+(isLast(S)?'now, from Money':'from next round')+'): halves the damage to you',cost:Math.max(1,Math.round(S.C[P].budget*0.15)),fx:S=>{payLater(S,P,Math.max(1,Math.round(S.C[P].budget*0.15))); e.eff.forEach(x=>{if(x.id===P)halve(x);});}},
      {k:'appeal',need:2,t:'Appeal for international help (2 influence points): partners cover a third of the damage',fx:S=>{if(S.C[P].ip<2)return; S.C[P].ip-=2; e.eff.forEach(x=>{if(x.id===P)scale(x,0.67);});}},
      {k:'absorb',t:'Absorb the losses',fx:()=>{}}]; }
    if(kind==='cropfail') e.global=S=>{S.G.food+=0.12;};
    if(S.agreements.lossdamage){ e.ld=true; }
    ev.push(e);
  }
  // other events, weighted by world state
  const pool=[
   {id:'aieff',w:1.2,cat:'Technology',title:'AI efficiency breakthrough',lab:'Hypothetical',
    text:'New chips and model designs cut the energy needed per AI task by 20%. But cheaper AI means far more of it gets used: overall AI electricity demand still rises. This is the rebound effect.',
    fx:S=>{S.G.aiEff*=0.8; S.G.aiUse*=1.3; CIDS.forEach(x=>{if(S.C[x].tech>60)S.C[x].tech+=2;});}},
   {id:'chips',w:0.5+0.6*S.conf.taiwan+0.35*S.conf.techrace,cat:'Technology',title:'Semiconductor shortage',lab:'Hypothetical',
    text:'Factory disruption and export restrictions squeeze the supply of advanced chips. Countries without their own chip industry are hit hardest.',
    fx:S=>{CIDS.forEach(x=>{const c=S.C[x];if(c.digital>45){const h=c.policies.includes('chips')?0.3:1;c.tech-=3*h;c.prosperity-=1*h;}});},
    eff:CIDS.filter(x=>S.C[x].digital>45).map(x=>({id:x,tech:S.C[x].policies.includes('chips')?-1:-3}))},
   {id:'cyber',w:0.6+0.25*S.conf.techrace+(S.agreements.cyber?-0.2*S.agreements.cyber.level:0),cat:'Technology',title:'Major cyber attack',lab:'Hypothetical',
    build:S=>{const t=wpick(S,CIDS,x=>{const c=S.C[x];return c.digital*(1.3-c.security/100)*(c.reg==='light'?1.3:c.reg==='strict'?0.8:1);});
      const s=(1-S.C[t].security/140)*(S.agreements.cyber?0.8:1);
      const e={targets:[t],title:'Major cyber attack on '+CDEF[t].name,text:'Hackers shut down hospitals, ports and power grid controls for days. Strong cybersecurity limits the damage.',eff:[{id:t,prosperity:-3*s,stability:-2.5*s,tech:-1}]};
      if(t===S.player) e.choice=[{k:'restore',t:'Pay for rapid recovery (2 tokens '+(isLast(S)?'now, from Money':'from next round')+'): halves the damage',fx:S=>{payLater(S,P,2);halve(e.eff[0]);}},{k:'absorb',t:'Absorb the losses',fx:()=>{}}];
      return e;}},
   {id:'renewbt',w:1.0,cat:'Technology',title:'Renewable energy breakthrough',lab:'Hypothetical',
    text:'Cheaper, more efficient solar cells and wind turbines reach mass production. Fossil fuel shares fall faster everywhere for the rest of the game.',fx:S=>{S.G.renewDrift+=0.8;}},
   {id:'battery',w:0.8,cat:'Technology',title:'Battery storage innovation',lab:'Hypothetical',
    text:'Cheap long-duration batteries make solar and wind power available day and night. Countries with more renewables gain most.',
    fx:S=>{CIDS.forEach(x=>{const c=S.C[x];if(c.fossil<75)c.supply+=3;}); S.G.shock-=0.05;}},
   {id:'recession',w:0.5+0.5*Math.max(0,S.G.price-1.2)+0.1*sum(Object.values(S.conf)),cat:'Economy',title:'Global recession',lab:'Hypothetical',
    text:'High energy prices, conflict and debt tip the world economy into recession. Budgets shrink next round.',
    fx:S=>{CIDS.forEach(x=>S.C[x].prosperity-=2.5); S.G.recession=true;}, eff:CIDS.map(x=>({id:x,prosperity:-2.5}))},
   {id:'priceshock',w:0.3+0.4*S.conf.iran+0.25*S.conf.ukraine,cat:'Economy',title:'Energy price shock',lab:'Hypothetical',
    text:'Supply disruptions send oil and gas prices soaring. Importers suffer; exporters profit.',fx:S=>{S.G.shock+=0.3;}},
   {id:'mineralshort',w:0.4+0.4*S.conf.minerals+0.3*Math.max(0,S.G.mineralDemand||0),cat:'Economy',title:'Critical mineral shortage',lab:'Hypothetical',
    text:'Demand for lithium, cobalt and copper outruns supply. Export bans by some producers make it worse. Countries without their own minerals lose half their stockpiles.',
    fx:S=>{CIDS.forEach(x=>{if(CDEF[x].minProd<3)S.C[x].minerals*=0.5;});}},
   {id:'debt',w:0.4+0.3*(hm-1),cat:'Economy',title:'Sovereign debt crisis',lab:'Hypothetical',
    build:S=>{const t=wpick(S,CIDS.filter(x=>!isDonor(S.C[x])),x=>110-S.C[x].prosperity);
      const e={targets:[t],title:'Debt crisis in '+CDEF[t].name,text:'Disaster costs and high interest rates leave '+CDEF[t].name+' unable to pay its debts. Spending on schools, hospitals and adaptation is cut.',eff:[{id:t,prosperity:-3,wellbeing:-2,stability:-2}]};
      if(isDonor(S.C[P])&&t!==P) e.choice=[{k:'relief',t:'Lead a debt relief plan (4 tokens '+(isLast(S)?'now, from Money':'from next round')+')',fx:S=>{payLater(S,P,4);S.C[P].fundOut+=4;S.C[P].trust+=5;addRel(S,P,t,12);e.eff[0]={id:t,prosperity:-1,wellbeing:-0.5,stability:-0.5};}},{k:'markets',t:'Leave it to the markets',fx:S=>{addRel(S,P,t,-4);}}];
      return e;}},
   {id:'supply',w:0.3+0.4*S.conf.redsea,cat:'Economy',title:'Supply-chain disruption',lab:'Hypothetical',
    text:'Shipping delays and port closures disrupt global trade. Trade-dependent economies lose output.',fx:S=>{['eu','cn','in','uk','si'].forEach(x=>S.C[x].prosperity-=1.2);},eff:['eu','cn','in','uk','si'].map(x=>({id:x,prosperity:-1.2}))},
   {id:'govchange',applied:true,w:0.9,cat:'Politics',title:'Change of government',lab:'Hypothetical',
    build:S=>{const t=pick(S,CIDS.filter(x=>x!==P)); const up=rnd(S)<0.5; const c=S.C[t];
      c.w.clim=clamp(c.w.clim+(up?0.25:-0.2),0.1,1.2);
      return {targets:[t],title:'New government in '+CDEF[t].name,text:'Elections bring a new government '+(up?'that promises faster climate action.':'that puts lower energy bills ahead of climate targets.')+' Its negotiating position shifts.',eff:[{id:t,stability:up?1:-1}]};}},
   {id:'dipcrisis',applied:true,w:0.6+0.1*sum(Object.values(S.conf)),cat:'Politics',title:'Diplomatic crisis',lab:'Hypothetical',
    build:S=>{const a=pick(S,CIDS);const b=pick(S,CIDS.filter(x=>x!==a));addRel(S,a,b,-18);
      return {targets:[a,b],title:'Diplomatic crisis between '+CDEF[a].name+' and '+CDEF[b].name,text:'A spying scandal and angry accusations lead to expelled diplomats. Relations sour.',eff:[]};}},
   {id:'protests',applied:true,w:T>1.45?1.1:0.3,cat:'Politics',title:'Climate protests sweep the world',lab:'Hypothetical',
    build:S=>{const laggards=CIDS.filter(x=>{const c=S.C[x];return (c.emisF+c.emisL)>=c.start.emis*0.95&&(c.emisF+c.emisL)>0.8;});
      laggards.forEach(x=>S.C[x].stability-=2); CIDS.filter(x=>(S.C[x].emisF+S.C[x].emisL)<S.C[x].start.emis*0.8).forEach(x=>S.C[x].influence+=1.5);
      return {targets:laggards,title:'Climate protests sweep the world',text:'Millions march as heat records fall. Governments of big emitters that are not cutting emissions face unrest. Leaders that are cutting gain respect.',eff:laggards.map(x=>({id:x,stability:-2}))};}},
   {id:'trade',applied:true,w:0.5+0.2*S.conf.techrace,cat:'Politics',title:'Trade dispute',lab:'Hypothetical',
    build:S=>{const a=pick(S,CIDS);const b=pick(S,CIDS.filter(x=>x!==a));addRel(S,a,b,-10);S.C[a].prosperity-=1.2;S.C[b].prosperity-=1.2;
      return {targets:[a,b],title:'Trade dispute: '+CDEF[a].name+' and '+CDEF[b].name,text:'Tariffs and counter-tariffs hit exporters on both sides.',eff:[{id:a,prosperity:-1.2},{id:b,prosperity:-1.2}]};}},
   {id:'humanit',w:0.5+0.3*(S.conf.gaza+S.conf.sahel+S.conf.ukraine)/3+0.3*(hm-1),cat:'Humanitarian',title:'Humanitarian emergency',lab:'Hypothetical',
    build:S=>{const where=pick(S,['the Sahel','the Horn of Africa','South Asia','the Caribbean','Gaza','Ukraine']);
      const e={targets:[],title:'Humanitarian emergency in '+where,text:'Conflict and extreme weather leave millions in urgent need of food, water, shelter and medical care. Aid agencies appeal for help.',eff:[],hum:true};
      e.choice=[{k:'give',t:'Fund the appeal (3 tokens '+(isLast(S)?'now, from Money':'from next round')+')',fx:S=>{payLater(S,P,3);S.C[P].humTotal+=3;S.R.humAid+=3;S.C[P].trust+=3;}},{k:'no',t:'Decline: your budget is needed at home',fx:()=>{}}];
      return e;}},
   {id:'alliance',applied:true,w:0.6,cat:'Politics',title:'New partnership',lab:'Hypothetical',
    build:S=>{const a=pick(S,CIDS.filter(x=>x!==P));const b=wpick(S,CIDS.filter(x=>x!==a&&x!==P),x=>Math.max(1,rel(S,a,x)+50));addRel(S,a,b,18);S.C[a].deals++;S.C[b].deals++;
      return {targets:[a,b],title:'New partnership: '+CDEF[a].name+' and '+CDEF[b].name,text:'A new trade and technology partnership brings the two closer together.',eff:[]};}},
   {id:'aijobs',applied:true,w:0.3+0.4*Math.max(0,(S.C[P].alloc.ai/Math.max(1,S.C[P].budget))-0.15)*5,cat:'Technology',title:'AI job disruption',lab:'Hypothetical',
    build:S=>{const hit=CIDS.filter(x=>{const c=S.C[x];return c.alloc.ai/Math.max(1,c.budget)>0.14&&!c.policies.includes('retrain');});
      hit.forEach(x=>{S.C[x].stability-=2.5;S.C[x].equality-=1.5;});
      return {targets:hit,title:'AI job disruption',text:'Automation replaces office, call-centre and driving jobs faster than expected. Countries without retraining schemes face protests and rising inequality.',eff:hit.map(x=>({id:x,stability:-2.5,equality:-1.5}))};}},
   {id:'dcwater',applied:true,w:0.2+0.6*Math.max(0,(S.C[P].alloc.digital/Math.max(1,S.C[P].budget))-0.12)*5,cat:'Technology',title:'Data centres and water',lab:'Hypothetical',
    build:S=>{const hit=CIDS.filter(x=>{const c=S.C[x];return c.alloc.digital/Math.max(1,c.budget)>0.12&&c.waterSec<55&&c.tree.digital<3&&!c.policies.includes('dcstandards');});
      hit.forEach(x=>{S.C[x].waterSec-=3;S.C[x].stability-=1.5;});
      return {targets:hit,title:'Data centres and water',text:'During a dry summer, communities protest against data centres using large amounts of local water for cooling.',eff:hit.map(x=>({id:x,waterSec:-3,stability:-1.5}))};}}
  ];
  const nOther=2+(rnd(S)<0.4?1:0);
  const avail=pool.slice();
  for(let i=0;i<nOther&&avail.length;i++){
    const x=wpick(S,avail,e=>e.w); avail.splice(avail.indexOf(x),1);
    let e={id:x.id,cat:x.cat,lab:x.lab,title:x.title,text:x.text,fx:x.fx,eff:x.eff||[],applied:!!(x.fx||x.applied)};
    if(x.build) Object.assign(e,x.build(S));
    ev.push(e);
  }
  S.R.events=ev; S.R.eventIdx=0;
  S.G.lastEv=ev.filter(e=>!/^(hormuz|coral)$/.test(e.id)).map(e=>({id:(e.id||'').replace(/\d+$/,''),kind:e.kind,targets:e.targets||[]}));
}
function hazText(k){return {drought:'Rains fail for a second year. Crops wither, rivers run low and cities ration water.',flood:'Extreme rainfall bursts riverbanks and overwhelms drains. Homes, farms and roads are swept away.',
  cyclone:'A powerful storm makes landfall with destructive winds and a storm surge.',heat:'Temperatures stay above safe limits for days. Hospitals fill and outdoor work stops.',
  wildfire:'Huge fires burn forests and towns, releasing carbon and smoke.',cropfail:'Heat and drought cause harvests to fail. Global food prices rise.',
  sealevel:'Higher seas and a storm surge flood coastal communities and salt farmland.',permafrost:'Thawing ground cracks roads, pipelines and buildings.'}[k];}
function halve(x){scale(x,0.5);}
function scale(x,f){Object.keys(x).forEach(k=>{if(k!=='id'&&k!=='s'&&typeof x[k]==='number')x[k]*=f;});}
function resolveEvent(S,i,choiceKey){
  const e=S.R.events[i]; if(!e||e.done) return;
  if(e.choice){const ch=e.choice.find(c=>c.k===choiceKey)||e.choice[e.choice.length-1]; ch.fx(S); e.chose=ch.t; S.R.choices[e.id]=ch.k; logp(S,'Event "'+e.title+'": '+ch.t.split(' (')[0].split(':')[0]+'.');}
  if(e.fx) e.fx(S);
  if(e.global) e.global(S);
  const sc=S.cfg.eventScale||1; // optional: stronger events (Quick Play)
  (e.eff||[]).forEach(x=>{ const c=S.C[x.id];
    ['prosperity','wellbeing','stability','foodSec','waterSec','resilience','tech','equality','energySec'].forEach(k=>{if(x[k]){ const full=x[k]*sc; c[k]+= e.applied? full-x[k] : full; x[k]=full; if(x.id===S.player) expl(S,k,full,e.title);}});
    if(x.disp){ const full=x.disp*sc; const add=e.applied?full-x.disp:full; c.displaced+=add; S.G.displaced+=add; x.disp=full; }
    if(e.ld&&S.agreements.lossdamage&&isRecipient(c)){const pay=Math.min(4,S.agreements.lossdamage.level*1.5*(x.s||0.5)+0.5); c.fundNext+=Math.round(pay);}
  });
  CIDS.forEach(id=>{const c=S.C[id];['prosperity','wellbeing','stability','foodSec','waterSec','resilience','tech','equality','energySec'].forEach(k=>c[k]=clamp(c[k]));});
  e.done=true;
}

/* ---- Explanations for the player ----------------------------------------- */
function expl(S,key,d,why){ if(!d||Math.abs(d)<0.05) return; const E=S.R.expl; (E[key]=E[key]||[]).push({d,why}); }
function logp(S,t){S.log.push({y:S.years[S.round],t});}

/* ---- End-of-round resolution --------------------------------------------- */
function applyEffects(S,id){
  const c=S.C[id], d=CDEF[id], P=id===S.player, X=(k,v,why)=>{c[k]+=v; if(P) expl(S,k,v,why);};
  const B=Math.max(1,c.budget), sh={}; AREA_IDS.forEach(a=>sh[a]=(c.alloc[a]||0)/B);
  const cap=capF(c), years=S.years[S.round+1]-S.years[S.round], yf=years/5;
  // investment pays off in proportion to how many years the round lasts (so Classroom 8-year rounds match Standard 5-year rounds)
  const g=s=>(1-Math.exp(-3.5*Math.max(0,s)))*yf;
  // climate fund money received last round arrives earmarked (the player's is locked into their own plan instead)
  const ear=c.received?c.received/B:0; const adShare=S.agreements.adaptfund?0.3+S.agreements.adaptfund.level*0.15:0.3;
  if(!P){ sh.renew+=ear*(1-adShare); sh.adapt+=ear*adShare; } else { sh.renew=Math.max(sh.renew,ear*(1-adShare)); sh.adapt=Math.max(sh.adapt,ear*adShare); }
  // minerals: renewables, AI and data centres need them
  const need=0.22*c.alloc.renew+0.18*c.alloc.ai+0.18*c.alloc.digital+(c.policies.includes('chips')?1.5:0);
  const have=c.minerals+d.minProd*(1-(S.conf.minerals>=2&&d.minProd<3?0.3:0));
  const mEff=need>0?Math.min(1,have/need):1; c.minerals=clamp(have-need*mEff,0,40); c.mEff=mEff;
  if(P&&mEff<0.95) expl(S,'note',0,'Mineral shortage: renewables, AI and data centres only '+Math.round(mEff*100)+'% effective');
  const me=0.5+0.5*mEff;
  // delayed delivery (half now, half next round)
  const gR=g(sh.renew)*cap*me*(1+(c.cleanBoost>0?0.15:0)+(S.agreements.techtransfer&&isRecipient(c)?S.agreements.techtransfer.level*0.08:0));
  const renNow=0.5*gR+c.pipe.renew; c.pipe.renew=0.5*gR;
  const gA=g(sh.adapt)*cap; const adNow=0.5*gA+c.pipe.adapt; c.pipe.adapt=0.5*gA;
  const gD=g(sh.digital)*me; const digNow=0.6*gD+c.pipe.digital; c.pipe.digital=0.4*gD;
  // ENERGY
  const drift=S.G.renewDrift*yf+(c.tree.energy>=1?2:0)+(c.tree.energy>=3?3:0)+(c.policies.includes('subsidy')?1.5:0)+(S.agreements.fossil?S.agreements.fossil.level:0);
  X('fossil',-(16*renNow)-drift,'Renewable investment and falling clean energy costs');
  if(sh.fossil>0) X('fossil',6*g(sh.fossil),'New fossil fuel infrastructure');
  c.fossil=clamp(c.fossil,4,99);
  c.supply+=13*renNow+12*g(sh.fossil); if(c.tree.energy>=2&&!c._sg){c.supply+=5;c._sg=1;}
  const grow={developed:2,emerging:5,developing:8}[d.dev]*yf;
  c.supply+=grow*0.7;
  const aiShare=sh.ai, ex=S.G.aiEff*S.G.aiUse*(c.policies.includes('dcstandards')?0.75:1)*(c.tree.digital>=3?0.8:1)*(S.agreements.aigov?1-0.05*S.agreements.aigov.level:1);
  const aiDem=(6*g(aiShare)+4.5*digNow*(c.data==='domestic'?1.3:1))*ex;
  c.demand+=grow+aiDem-(c.tree.ai>=3?4:0)-5*g(sh.mitig);
  if(P&&aiDem>0.5) expl(S,'note',0,'AI and data centres added '+aiDem.toFixed(1)+' to electricity demand');
  // prices
  const price=clamp(1+0.06*(S.conf.ukraine-3)+0.15*(S.conf.iran-2)+S.G.shock+(S.agreements.fossil?0.04*S.agreements.fossil.level:0)-0.004*(S.round*5),0.6,2.5);
  S.G.price=price;
  const impEff=d.imp*c.fossil/d.fos, bal=balance(c);
  const esT=75+1.5*clamp(bal,-15,10)-impEff*25-impEff*35*Math.max(0,price-1)+(c.exp>0.2?8:0)+(c.tree.energy>=2?5:0);
  X('energySec',0.45*(esT-c.energySec),bal<0?'Energy demand is outgrowing supply':'Energy supply and import dependence');
  if(bal<0){X('prosperity',0.2*bal,'Electricity shortages');X('stability',0.12*bal,'Blackouts and high bills');}
  const shockHit=impEff*(price-1)*6*(c.tree.energy>=2?0.7:1);
  if(shockHit>0.1) X('prosperity',-shockHit,'High global energy prices (you import fuel)');
  // EXPORTS & STRANDED ASSETS
  const gfdChange=S.G.gfd-S.G.gfdPrev;
  if(c.exp>0.05){ X('prosperity',c.exp*25*gfdChange+c.exp*6*(price-1),gfdChange<0?'Falling world demand for fossil fuels':'Fossil fuel export income');
    if(gfdChange<0&&c.stranded>0) X('prosperity',c.stranded*gfdChange*2,'Stranded fossil fuel assets'); }
  c.stranded+=6*g(sh.fossil)*(0.3+c.exp);
  const div=g(sh.renew+sh.ai+sh.digital+sh.people);
  c.exp=clamp(c.exp*(1-0.16*div)+0.03*g(sh.fossil)-(c.tree.energy>=3&&c.exp>0?0.03:0),0,1);
  if(c.tree.energy>=3&&['gu','oz','af','br'].includes(id)) X('prosperity',1.5,'Clean energy and green hydrogen exports');
  // GROWTH
  const stabF=clamp(c.stability/62,0.5,1.2);
  const base={developed:1.5,emerging:2.4,developing:3.6}[d.dev]*yf*stabF*(1-c.prosperity/170);
  X('prosperity',base,'Underlying economic growth');
  const aiProd=6*g(aiShare)*(0.5+c.skills/200)*(c.tree.people>=1?1.1:1)*(0.6+c.digital/200)*(c.reg==='light'?1.15:c.reg==='strict'?0.85:1);
  X('prosperity',aiProd*0.7,'AI productivity gains');
  X('prosperity',2*renNow,'Clean energy jobs and cheaper power');
  X('prosperity',2*g(sh.fossil)*(1+c.exp),'Fossil fuel investment');
  if(c.sanctioned){X('prosperity',-1.5*yf,'International sanctions');}
  const sancBy=S.sanctions.filter(s=>s.by===id).length; if(sancBy) X('prosperity',-0.4*sancBy,'Cost of sanctions you impose');
  if(c.policies.includes('carbonprice')) X('prosperity',d.dev==='developing'?-0.3:-0.6,'Domestic carbon price');
  if(c.policies.includes('forest')&&c.start.eL>0.3) X('prosperity',-1.2*(1-Math.min(1,(c.received||0)/6)),'Forest protection limits land clearing');
  // TECHNOLOGY
  const tg=10*g(aiShare)*(0.5+c.skills/200)*(c.reg==='light'?1.15:c.reg==='strict'?0.85:1)*(1+c.digital/250)*me;
  X('tech',tg,'AI research and development'); X('tech',3*digNow,'Digital infrastructure');
  X('tech',-1.5*yf-0.3*S.conf.techrace,'Rapid global progress: standing still means falling behind');
  if(c.policies.includes('chips')) X('tech',3,'Semiconductor manufacturing programme');
  if(c.tree.ai>=1) X('tech',2,'National AI research institutes');
  if(S.agreements.compute&&isRecipient(c)) X('tech',S.agreements.compute.level*2,'Shared computing access agreement');
  if(S.agreements.techtransfer&&isRecipient(c)) X('tech',S.agreements.techtransfer.level*1.2,'Clean technology transfer');
  const ctl=CIDS.filter(x=>x!==id&&S.C[x].policies.includes('exportctl')&&S.C[x].techBloc!==c.techBloc&&S.C[x].techBloc!=='none'&&c.techBloc!=='none').length;
  if(ctl) X('tech',-2.5*ctl,'Rival export controls on advanced chips');
  const stMul={open:1.3,trusted:1.15,domestic:0.8}[c.data]*(S.agreements.datashare&&c.data!=='domestic'?1+0.07*S.agreements.datashare.level:1)*(c.policies.includes('dcstandards')?0.9:1);
  X('digital',11*digNow*stMul,'Data centres and digital infrastructure'); X('digital',-1*yf,'Ageing infrastructure');
  if(c.tree.digital>=1) X('digital',2,'Fibre and cloud backbone');
  const dfx=DATA_FX[c.data], tmood=teamMood(S,id), allyOK=c.data!=='trusted'||tmood===null||tmood>-5;
  if(dfx.tech) X('tech',allyOK?dfx.tech*yf:0,c.data==='domestic'?'Building all your own data centres is slower':'Shared cloud and AI from '+(c.data==='open'?'abroad':'partner countries'));
  if(dfx.prosperity&&allyOK) X('prosperity',dfx.prosperity*yf,'Cheaper cloud services from '+(c.data==='open'?'abroad':'partner countries'));
  if(c.data==='trusted'&&!allyOK) expl(S,'note',0,'Your tech partners are falling out with you, so data sharing is not paying off');
  const sovT=c.data==='open'&&CDEF[id].home?80:dfx.sovT;
  X('sovereignty',0.25*(sovT-c.sovereignty)+(c.data==='domestic'?6*digNow:0)+(c.tree.digital>=2&&c.data==='domestic'?3:0),'Your data sovereignty approach');
  if(S.agreements.datashare&&c.data!=='domestic') X('sovereignty',-S.agreements.datashare.level,'Cross-border data agreement');
  if(c.tree.digital>=2&&c.data!=='domestic') X('tech',2,'Shared compute access');
  // water use of data centres
  const water=3.5*digNow*(1.3-c.waterSec/100)*(c.tree.digital>=3?0.4:1)*(c.policies.includes('dcstandards')?0.5:1);
  if(water>0.1) X('waterSec',-water,'Data centre cooling water');
  // PEOPLE
  const gp=g(sh.people)*cap;
  X('wellbeing',9*gp,'Education and healthcare'); X('skills',8*g(sh.people)+(c.tree.people>=1?2:0),'Education and training'); X('equality',4*gp+(c.tree.people>=3?3:0),'Public services and inclusive growth');
  X('wellbeing',0.12*(c.prosperity+15-c.wellbeing),'Living standards');
  X('skills',-1*yf,'Skills date as technology changes');
  const retrain=c.policies.includes('retrain')?0.3:1;
  X('equality',-5*g(aiShare)*retrain*(c.reg==='light'?1.2:c.reg==='strict'?0.8:1),'AI gains go mostly to the already-skilled');
  X('skills',-2*g(aiShare)*retrain,'Workers displaced by automation');
  if(c.policies.includes('carbonprice')&&sh.people<0.1) X('equality',-0.8,'Carbon price without support for poorer households');
  X('stability',0.12*(62+(c.equality-50)*0.3+(c.wellbeing-60)*0.3-c.stability)+2*gp,'Living standards and fairness');
  if(c.reg==='strict') X('stability',0.8,'Strict AI rules build public trust'); if(c.reg==='light'&&aiShare>0.15) X('stability',-0.8,'Public anxiety about unregulated AI');
  // CLIMATE MITIGATION
  const gm=g(sh.mitig)*cap;
  let land=c.emisL*(1-0.35*gm)*(c.policies.includes('forest')?0.7:1)*(S.agreements.ecosystems&&(id==='br'||id==='af')?(1-0.12*S.agreements.ecosystems.level):1)+(S.G.tip.amazon&&id==='br'?0.12:0);
  c.emisL=Math.max(0,land);
  c.intensity*=(1-0.1*gm)*(c.policies.includes('carbonprice')?0.95:1)*(c.tree.ai>=3?0.95:1)*(S.agreements.carbonprice&&c.policies.includes('carbonprice')?1-0.02*S.agreements.carbonprice.level:1);
  c.removal=Math.min(0.15*CDEF[id].budget/10,c.removal+0.03*gm*CDEF[id].budget/10);
  X('waterSec',1*gm,'Forest and wetland protection'); X('foodSec',0.6*gm,'Healthier soils and ecosystems');
  // ADAPTATION & PREPAREDNESS & SECURITY
  X('resilience',12*adNow,'Climate adaptation'); X('foodSec',5*adNow+(c.policies.includes('farming')?3:0)+(c.tree.resil>=3?3:0),'Adaptation and resilient farming');
  X('waterSec',5*adNow+(c.tree.resil>=2?3:0),'Water storage and management');
  X('prep',15*g(sh.disaster)-2*yf,'Disaster preparedness'); X('resilience',4*g(sh.disaster)+(c.tree.ai>=2?3:0),'Preparedness and forecasting');
  X('security',12*g(sh.security)-2*yf,'Defence and cybersecurity'); X('stability',2*g(sh.security),'Security spending');
  if(sh.security>0.22) CIDS.forEach(x=>{if(x!==id&&rel(S,id,x)<-10)addRel(S,id,x,-4);});
  X('resilience',-(hazardMult(S)-1)*2,'Rising climate hazards wear down defences');
  // chronic climate damage
  const T=S.G.temp, dmg=1.7*hazardMult(S)*d.vuln/100*(1-c.resilience/140)*(1-(c.tree.resil>=1?0.2:0))*yf;
  X('prosperity',-dmg*0.8,'Climate impacts (heat, floods, droughts)'); X('foodSec',-dmg*0.8,'Climate impacts on farming'); X('waterSec',-dmg*0.6,'Climate impacts on water');
  X('wellbeing',-dmg*0.5*(c.tree.people>=2?0.5:1),'Climate impacts on health'); X('stability',-dmg*0.3,'Climate stress');
  if(id==='si'){const slD=S.G.sl/10*(1-c.resilience/150)*0.8; X('prosperity',-slD,'Sea-level rise'); X('resilience',-slD*0.5,'Sea-level rise');}
  const disp=dmg*d.pop*0.002; c.displaced+=disp; S.G.displaced+=disp;
  // food prices
  const fp=S.G.food; if(fp>1) X('foodSec',-(fp-1)*10*FOOD_IMP[id],'High global food prices');
  // HUMANITARIAN & DEVELOPMENT
  c.humTotal+=c.alloc.humanit; X('trust',4*g(sh.humanit)+3*g(sh.develop),'Aid and climate finance');
  c.fundOut+=c.alloc.develop;
  // CONFLICT effects
  CONFLICTS.forEach(k=>{const i=S.conf[k.id]; if(!i)return; const pr=k.parties.includes(id), af=k.affected.includes(id);
    const secF=1-c.security/180;
    if(k.id==='ukraine'&&id==='ru'){X('prosperity',-0.45*i,'Cost of the war');X('stability',-0.35*i,'Cost of the war');}
    if(k.id==='ukraine'&&af){X('stability',-0.25*i*secF,'Security threat in Europe');}
    if(k.id==='iran'&&id==='gu'&&i>1){X('prosperity',-1.0*(i-1),'Conflict around the Strait of Hormuz');X('stability',-0.5*(i-1),'Regional conflict');}
    if(k.id==='gaza'&&id==='gu'){X('stability',-0.25*i,'Regional tension over Gaza');}
    if(k.id==='redsea'&&af){X('prosperity',-0.35*i,'Disrupted shipping routes');}
    if(k.id==='taiwan'&&i>=2&&c.digital>45){X('tech',-1.5*(i-1)*(c.policies.includes('chips')?0.4:1),'Chip supply fears');}
    if(k.id==='sahel'&&id==='af'){X('stability',-0.6*i,'Instability in the Sahel and Horn of Africa');X('foodSec',-0.5*i,'Conflict disrupts farming');}
  });
  // MIGRATION agreement
  if(S.agreements.migration){const L=S.agreements.migration.level; if(d.dev==='developed'){X('stability',-0.3*L,'Hosting climate migrants');X('prosperity',0.25*L,'New workers');} else if(d.vuln>60) X('wellbeing',0.5*L,'Safe routes for displaced people');}
  // tree progression
  TREE.forEach(t=>{c.treeP[t.id]+=sum(t.src.map(a=>sh[a]))*(t.id==='resil'?0.7:1); while(c.tree[t.id]<3&&c.treeP[t.id]>=TREE_COST[c.tree[t.id]]){c.tree[t.id]++; if(P){expl(S,'note',0,'Development unlocked: '+t.tiers[c.tree[t.id]-1].n); logp(S,'Development unlocked: '+t.tiers[c.tree[t.id]-1].n+'.');}}});
  if(c.tree.resil>=2&&!c._wsd){X('waterSec',5,'Flood defences and water storage');c._wsd=1;}
  if(c.tree.resil>=3&&!c._fsd){X('foodSec',5,'Climate-resilient farms');c._fsd=1;}
  if(c.tree.people>=1&&!c._sk){X('skills',5,'Universal digital skills');c._sk=1;}
  if(c.tree.digital>=1&&!c._dg){X('digital',4,'Fibre and cloud backbone');c._dg=1;}
  // influence index drifts towards a target
  const iT=c.start.influence+(c.prosperity-c.start.prosperity)*0.3+(c.trust-TRUST0[id])*0.35+(c.tech-c.start.tech)*0.15+c.passed*2.5+Math.min(8,(c.fundOut+c.humTotal)*0.15)+(c.mediations||0)*1.5;
  X('influence',0.4*(iT-c.influence),'Economic weight, trust and diplomacy');
  // emissions
  c.emisF=Math.max(0,CDEF[id].eF*(c.demand/100)*(c.fossil/CDEF[id].fos)*c.intensity);
  c.cleanBoost=Math.max(0,c.cleanBoost-1);
  ['prosperity','wellbeing','equality','stability','energySec','foodSec','waterSec','tech','digital','sovereignty','resilience','influence','skills','security','prep','trust'].forEach(k=>c[k]=clamp(c[k]));
}

function compliance(S,id){ // check commitments for agreements that were in force during this round
  const c=S.C[id], d=CDEF[id], out=[];
  Object.values(S.agreements).forEach(a=>{
    if(a.round>=S.round) return; // passed this round: obligations start next round
    let ok=null, what='';
    const o=c._oblig||{};
    if(a.type==='emissions'&&o.emisCut!=null){const e=c.emisF+c.emisL, prev=c._emisPrev; ok=o.emisCut>=0? e<=prev*(1-o.emisCut)+0.005 : e<=prev*(1-o.emisCut)+0.005; what='Emissions target ('+(o.emisCut>=0?'cut '+Math.round(o.emisCut*100)+'%':'growth below '+Math.round(-o.emisCut*100)+'%')+')';}
    if(a.type==='fossil'){ok=(c._fossPrev-c.fossil)>=o.fossilDrop-0.01&&c.alloc.fossil<=Math.floor(0.1*c.budget)+0; what='Fossil fuel phase-down (cut fossil share by '+o.fossilDrop+' points)';}
    if(a.type==='renewinv'){ok=c.alloc.renew>=Math.ceil(o.renewShare*c.budget); what='Renewable investment ('+Math.round(o.renewShare*100)+'% of budget)';}
    if(a.type==='carbonprice'){ok=c.policies.includes('carbonprice'); what='Carbon pricing floor';}
    if((a.type==='finance'||a.type==='lossdamage'||a.type==='adaptfund')&&o.develop>0&&!out.find(x=>x.fin)){ok=c.alloc.develop>=o.develop; what='Climate finance pledge ('+o.develop+' tokens)'; out.push({type:a.type,ok,what,fin:true}); ok=null;}
    if(a.type==='ecosystems'&&o.landCut){ok=c.emisL<=c._landPrev*(1-o.landCut)+0.005; what='Cut deforestation emissions by '+Math.round(o.landCut*100)+'%';}
    if(ok!==null) out.push({type:a.type,ok,what});
  });
  out.forEach(x=>{ if(x.ok){c.kept++;c.trust+=2.5;} else {c.broken++;c.trust-=6; CIDS.forEach(y=>{if(y!==id&&S.C[y].w.clim>0.6)addRel(S,id,y,-3);});} });
  c.trust=clamp(c.trust);
  return out;
}

function updateConflicts(S){
  const out=[], coop=S.G.coop/100, P=S.player;
  // AI mediation effort
  CONFLICTS.forEach(k=>{let m=S.R.med[k.id]||0;
    CIDS.filter(x=>x!==P&&!k.parties.includes(x)).forEach(x=>{const c=S.C[x]; if(k.affected.includes(x)||c.w.hum>0.5) m+=c.influence/100*c.w.hum*1.2*(rnd(S)<0.5?1:0);});
    S.R.med[k.id]=m;});
  // Year-by-year change, so longer rounds allow more change. Annual chances are game estimates informed by research:
  // war duration does not depend on how long a war has lasted (Bennett & Stam 1996, APSR), so each year has the same
  // chance of ending; conflicts that ended often restart (Walter 2004, J. Peace Research; Walter 2011);
  // warmer years raise the risk of group conflict by about 11% per standard deviation (Burke, Hsiang & Miguel 2015).
  const years=S.years[S.round+1]-S.years[S.round], T=S.G.temp;
  S.confPeak=S.confPeak||{};
  CONFLICTS.forEach(k=>{
    const i0=S.conf[k.id]; S.confPeak[k.id]=Math.max(S.confPeak[k.id]||0,i0);
    // 2025-26 already happened: in the real-events opening round, Iran and Ukraine stay as they were at the end of 2026
    const known=S.round===0&&S.cfg.real&&(k.id==='iran'||k.id==='ukraine')?Math.min(years,2):0;
    let lv=i0;
    for(let y=known;y<years;y++){
      let down=[0,0.12,0.15,0.12][lv], up=[0.03,0.05,0.04,0][lv];
      if(S.cfg.diff==='hard') up+=0.01; if(S.cfg.diff==='easy') down+=0.02;
      down+=0.06*coop+Math.min(0.12,(S.R.med[k.id]||0)*0.012); up=Math.max(0,up-0.02*coop);
      if(lv<=1&&(S.confPeak[k.id]||0)>=2) up+=0.06; // relapse risk after a war or crisis has calmed
      if(k.id==='sahel'){ up*=1+0.113*Math.max(0,T-1.36)/0.2; up+=Math.max(0,40-S.C.af.foodSec)/400; down-=0.02; }
      if(k.id==='minerals') up+=0.04*Math.max(0,(S.G.mineralDemand||0));
      if(k.id==='techrace'){ down=Math.min(down,0.07); up+=0.03+0.02*CIDS.filter(x=>S.C[x].policies.includes('exportctl')).length; if(S.agreements.aigov)down+=0.03; if(S.agreements.compute)down+=0.02; }
      if(k.id==='taiwan'){ up+=0.01+0.015*S.conf.techrace; down=Math.min(down,0.07); }
      if(k.id==='iran'||k.id==='ukraine'){const sec=k.parties.reduce((a,x)=>a+S.C[x].alloc.security/Math.max(1,S.C[x].budget),0); up+=sec*0.04;}
      if(k.id==='ukraine'&&P==='ru'&&S.R.med.ukraine) down+=0.05;
      if(k.id==='gaza') down+=Math.min(0.05,(S.R.humAid||0)*0.005);
      down=Math.max(0,down);
      const r=rnd(S); if(lv>0&&r<down) lv--; else if(lv<3&&r<down+up) lv++;
      S.confPeak[k.id]=Math.max(S.confPeak[k.id],lv);
    }
    S.conf[k.id]=lv;
    out.push({k,from:i0,to:lv,med:Math.round((S.R.med[k.id]||0)*10)/10,note:known&&lv===i0?(k.id==='iran'?'Talks over the strait were deadlocked at the end of 2026.':'The war continued through 2026.'):undefined});
  });
  return out;
}

function tippingCheck(S){
  const out=[];
  tipRisks(S).forEach(t=>{ if(S.G.tip[t.id]) return; if(rnd(S)<t.p){ S.G.tip[t.id]=true; out.push(t);
    if(t.id==='amazon'){S.C.br.foodSec-=8;S.C.br.waterSec-=8;S.C.br.prosperity-=2;S.G.eco-=10;S.G.feedback+=0.6;}
    if(t.id==='permafrost'){S.G.feedback+=1.5;S.C.ru.prosperity-=2;S.C.ru.resilience-=5;}
    if(t.id==='ice'){S.C.si.resilience-=8;S.C.si.prosperity-=2;}
  }});
  return out;
}

function endRound(S){
  const R=S.R, G=S.G, P=S.player, years=S.years[S.round+1]-S.years[S.round];
  const before={}; CIDS.forEach(id=>{const c=S.C[id];before[id]={prosperity:c.prosperity,wellbeing:c.wellbeing,equality:c.equality,stability:c.stability,energySec:c.energySec,foodSec:c.foodSec,waterSec:c.waterSec,tech:c.tech,digital:c.digital,sovereignty:c.sovereignty,resilience:c.resilience,influence:c.influence,trust:c.trust,emis:c.emisF+c.emisL,fossil:c.fossil,skills:c.skills,sdg:sdgOf(S,id).avg}; c._emisPrev=c.emisF+c.emisL; c._fossPrev=c.fossil; c._landPrev=c.emisL; c._oblig=obligations(S,id);});
  // final round: there is no next budget, so policy costs (or savings) hit prosperity now
  if(isLast(S)) CIDS.forEach(id=>{const c=S.C[id], pc=sum(c.policies.map(pid=>(POLICIES.find(x=>x.id===pid)||{cost:0}).cost)); if(pc){c.prosperity-=pc*0.6; if(id===P) expl(S,'prosperity',-pc*0.6,pc>0?'Paying for policies in the final round':'Savings from policies in the final round');}});
  // global fossil demand index (for exporters)
  G.mineralDemand=sum(CIDS.map(id=>{const c=S.C[id];return (c.alloc.renew+c.alloc.ai+c.alloc.digital)/Math.max(1,c.budget);}))/CIDS.length*3-0.6;
  CIDS.forEach(id=>applyEffects(S,id));
  // conflicts and tipping points
  const confOut=updateConflicts(S);
  const tips=tippingCheck(S);
  // humanitarian coverage
  const need=S.conf.gaza+S.conf.ukraine+S.conf.sahel+G.displaced/40;
  const aid=sum(CIDS.map(id=>S.C[id].alloc.humanit))+R.humAid;
  const cover=clamp(aid/(need*3.5+1),0,1.2);
  if(cover<0.6){['af','si'].forEach(id=>S.C[id].wellbeing-=(0.6-cover)*3); if(P==='af'||P==='si')expl(S,'wellbeing',-(0.6-cover)*3,'Humanitarian appeals are underfunded');}
  // climate fund: money distributed to developing countries next round
  const pool=sum(CIDS.map(id=>S.C[id].alloc.develop));
  const rec=CIDS.filter(id=>isRecipient(S.C[id])), wsum=sum(rec.map(id=>CDEF[id].vuln*Math.pow(CDEF[id].pop,0.25)));
  rec.forEach(id=>{const share=pool*CDEF[id].vuln*Math.pow(CDEF[id].pop,0.25)/wsum; S.C[id].fundNext+=Math.round(share);});
  if(S.agreements.ecosystems){['br','af'].forEach(id=>S.C[id].fundNext+=S.agreements.ecosystems.level);}
  G.fundPool=pool;
  // rest of the world follows the global mood
  const A=S.agreements; let rowCut=0.0;
  if(A.emissions)rowCut+=A.emissions.level*0.05; if(A.fossil)rowCut+=A.fossil.level*0.04; if(A.carbonprice)rowCut+=A.carbonprice.level*0.025; if(A.renewinv)rowCut+=A.renewinv.level*0.025; if(A.techtransfer)rowCut+=A.techtransfer.level*0.01; if(A.finance)rowCut+=A.finance.level*0.01;
  G.rowF*=(1+0.03-0.03*(G.renewDrift-1.0)-rowCut);
  G.rowL*=(1-(A.ecosystems?A.ecosystems.level*0.1:0)-0.02);
  // global emissions, temperature, sea level
  const Eprev=G.emis;
  const E=sum(CIDS.map(id=>{const c=S.C[id];return c.emisF+c.emisL-c.removal;}))+G.rowF+G.rowL+G.feedback;
  G.emis=r2(E); G.cum+= (Eprev+E)/2*years;
  G.temp=r2(1.36+0.00057*G.cum);
  G.sl+= (0.45+0.3*(G.temp-1.36)+(G.tip.ice?0.4:0))*years;
  G.food=clamp(1+0.08*S.conf.ukraine/3*2+0.05*S.conf.redsea+0.15*Math.max(0,G.temp-1.3)+(G.food-1)*0.3,0.8,2);
  G.gfdPrev=G.gfd; G.gfd=sum(CIDS.map(id=>{const c=S.C[id];return CDEF[id].eF*(c.demand/100)*(c.fossil/CDEF[id].fos);}))/sum(CIDS.map(id=>CDEF[id].eF));
  G.shock=Math.max(0,G.shock*0.3);
  G.eco=clamp(G.eco-1.5*(G.temp-1.3)+(A.ecosystems?A.ecosystems.level*2:0)-sum(CIDS.map(id=>S.C[id].emisL))*0.6+2);
  // commitments
  const comp={}; CIDS.forEach(id=>comp[id]=compliance(S,id));
  G.coop=coopIndex(S);
  // AI to AI diplomacy (short summary for news)
  const headlines=[];
  CIDS.filter(id=>id!==P).forEach(id=>{ if(rnd(S)<0.35){ const b=wpick(S,CIDS.filter(x=>x!==id&&x!==P),x=>Math.max(1,rel(S,id,x)+40)); if(!b)return;
      addRel(S,id,b,6); S.C[id].deals++; S.C[b].deals++;
      if(CDEF[b].minProd>=4&&S.C[id].minerals<6){S.C[id].minerals+=4;headlines.push({t:CDEF[id].name+' signs minerals deal with '+CDEF[b].name,cat:'Diplomacy',txt:'Securing lithium and copper for batteries and chips.'});}
      else if(isDonor(S.C[id])&&isRecipient(S.C[b])){S.C[b].fundNext+=2;S.C[id].fundOut+=2;headlines.push({t:CDEF[id].name+' funds clean energy in '+CDEF[b].name,cat:'Diplomacy',txt:'A new partnership for solar power and adaptation.'});}
      else if(techCompatible(S,id,b)&&S.C[id].tech>50){S.C[id].tech+=1.5;S.C[b].tech+=1.5;headlines.push({t:CDEF[id].name+' and '+CDEF[b].name+' launch AI partnership',cat:'Technology',txt:'Joint research on AI and chips.'});}
  }});
  // history
  S.hist.year.push(S.years[S.round+1]); S.hist.temp.push(G.temp); S.hist.emis.push(G.emis); S.hist.cum.push(Math.round(G.cum)); S.hist.sl.push(r1(G.sl));
  CIDS.forEach(id=>{const c=S.C[id];S.hist.C[id].pros.push(r1(c.prosperity));S.hist.C[id].emis.push(r2(c.emisF+c.emisL));S.hist.C[id].sdg.push(sdgOf(S,id).avg);});
  confOut.forEach(o=>{if(o.to!==o.from) headlines.push({t:o.k.name+(o.to<o.from?' eases':' escalates'),cat:'Geopolitics',txt:'Now: '+INTENSITY[o.to]+'. '+(o.to<o.from?'Diplomacy and mediation helped.':o.k.fx)});});
  tips.forEach(t=>headlines.unshift({t:'Tipping point crossed: '+t.name,cat:'Climate',txt:'This change will continue for decades and adds to global warming and its impacts.'}));
  const out={before, comp, confOut, tips, cover:r2(cover), emisChange:(E-Eprev)/Eprev*100, headlines, pool};
  S.lastOutcome=out; R.outcome=out;
  // remember player shares for next round's defaults
  const p=S.C[P]; p.prevShare={}; AREA_IDS.forEach(a=>p.prevShare[a]=p.alloc[a]/Math.max(1,p.budget));
  logp(S,'Round ended. Warming '+G.temp.toFixed(2)+'°C, world emissions '+G.emis.toFixed(1)+' Gt CO2 a year.');
  return out;
}

function nextRound(S){
  S.round++;
  if(S.round>=S.cfg.rounds){ S.phase='end'; S.done=true; return; }
  S.phase='briefing'; startRound(S);
}

/* ---- Final assessment ----------------------------------------------------- */
const EXPECTED_CUT={developed:0.45,emerging:0.2,developing:-0.2};
/* Strategic objectives: each has a measure (OBJ_M), a direction and a target that depends on difficulty
   (o.v = [gentle, normal, hard] in the COUNTRIES data). */
const DIFF_I=d=>d==='easy'?0:d==='hard'?2:1;
const OBJ_M={
  techlead:{m:(S,id)=>CIDS.slice().sort((a,b)=>S.C[b].tech-S.C[a].tech).indexOf(id)+1,le:true}, techtop2:{m:(S,id)=>CIDS.slice().sort((a,b)=>S.C[b].tech-S.C[a].tech).indexOf(id)+1,le:true},
  cut40:{m:(S,id)=>cutPct(S,id)}, cut70:{m:(S,id)=>cutPct(S,id)}, cut80:{m:(S,id)=>cutPct(S,id)}, peak:{m:(S,id)=>cutPct(S,id)},
  pros85:{m:(S,id)=>S.C[id].prosperity}, pros72:{m:(S,id)=>S.C[id].prosperity}, esec70:{m:(S,id)=>S.C[id].energySec}, esec65:{m:(S,id)=>S.C[id].energySec},
  funder:{m:(S,id)=>S.C[id].fundOut}, sov60:{m:(S,id)=>S.C[id].sovereignty}, infl:{m:(S,id)=>S.C[id].influence},
  trans:{m:(S,id)=>S.C[id].exp<S.C[id].start.exp*0.67?S.C[id].prosperity:-1}, mins:{m:(S,id)=>S.C[id].deals}, res60:{m:(S,id)=>S.C[id].resilience},
  grow25:{m:(S,id)=>S.C[id].prosperity-S.C[id].start.prosperity}, grow15:{m:(S,id)=>S.C[id].prosperity-S.C[id].start.prosperity},
  renew50:{m:(S,id)=>S.C[id].fossil,le:true}, solar:{m:(S,id)=>S.C[id].fossil,le:true}, food60:{m:(S,id)=>S.C[id].foodSec}, water55:{m:(S,id)=>S.C[id].waterSec},
  recv:{m:(S,id)=>S.C[id].fundIn}, forest:{m:(S,id)=>{const c=S.C[id],st=c.start;return CDEF[id].eL?(1-c.emisL/CDEF[id].eL)*100:0;}}, host:{m:(S,id)=>S.C[id].passed},
  divers:{m:(S,id)=>S.C[id].prosperity>=40?S.C[id].exp*100:999,le:true}, divers2:{m:(S,id)=>S.C[id].prosperity>=65?S.C[id].exp*100:999,le:true},
  stab55:{m:(S,id)=>S.C[id].stability}, peace:{m:S=>S.conf.ukraine,le:true}, water55:{m:(S,id)=>S.C[id].waterSec},
  t18:{m:S=>S.G.temp,le:true}, ld:{m:S=>S.agreements.lossdamage?S.agreements.lossdamage.level:0}
};
function cutPct(S,id){const c=S.C[id],st=c.start;return (st.emis-(c.emisF+c.emisL))/st.emis*100;}
function objTarget(id,o,diff,rounds){const v=((rounds===3&&o.v3)||o.v||[0,0,0])[DIFF_I(diff)]; return o.id==='infl'?Math.round(CDEF[id].s.influence)+v:v;}
function objText(id,o,diff,rounds){const v=objTarget(id,o,diff,rounds);
  const f=o.id==='techlead'||o.id==='techtop2'?(v===1?'first':'in the top '+v):o.id==='peace'?(v===0?'end':'die down to tension or lower'):o.id==='ld'?LEVELS[v].toLowerCase():String(v);
  return o.t.replace('{v}',f);}
function objMetric(S,id,o){const M=OBJ_M[o.id];return M?M.m(S,id):0;}
function objectiveMet(S,id,o){const M=OBJ_M[o.id]; if(!M) return false; const v=objTarget(id,o,S.cfg.diff,S.cfg.rounds), x=M.m(S,id); return M.le?x<=v:x>=v;}
function assess(S,id){
  id=id||S.player; const c=S.C[id], d=CDEF[id], st=c.start, e=c.emisF+c.emisL, cut=(st.emis-e)/st.emis;
  const exp=EXPECTED_CUT[d.dev]; const sdg=sdgOf(S,id);
  const donors=CIDS.filter(x=>isDonor(S.C[x]));
  const climate=clamp(50+(cut-exp)*110+(isDonor(c)?Math.min(25,c.fundOut*0.8)-8:Math.min(10,c.passed*4))+c.passed*4);
  const comp=c.kept+c.broken?c.kept/(c.kept+c.broken):0.7;
  const mix=(k)=>clamp(0.45*c[k]+0.55*(50+1.6*(c[k]-st.s[k])));
  const resNow=(c.resilience+c.prep+c.security+c.foodSec+c.waterSec+c.energySec)/6, res0=(st.s.resilience+st.s.prep+st.s.security+st.s.foodSec+st.s.waterSec+st.s.energySec)/6;
  const sdg0=S.hist.C[id].sdg[0];
  const dims=[
   {k:'Economic prosperity',v:mix('prosperity')},
   {k:'Sustainable development',v:clamp(0.45*sdg.avg+0.55*(50+2*(sdg.avg-sdg0)))},
   {k:'Public wellbeing',v:mix('wellbeing')},
   {k:'Climate leadership',v:climate},
   {k:'Technological innovation',v:mix('tech')},
   {k:'Digital sovereignty',v:mix('sovereignty')},
   {k:'National resilience',v:clamp(0.45*resNow+0.55*(50+1.6*(resNow-res0)))},
   {k:'International influence',v:mix('influence')},
   {k:'Social stability',v:mix('stability')},
   {k:'Global cooperation',v:clamp(c.trust*0.6+comp*40)}
  ].map(x=>({k:x.k,v:Math.round(x.v)}));
  const overall=Math.round(sum(dims.map(x=>x.v))/dims.length);
  const objs=d.obj.map(o=>({t:objText(id,o,S.cfg.diff,S.cfg.rounds),met:objectiveMet(S,id,o)}));
  // contribution to the global good vs national gain
  const popShare=d.pop/sum(CIDS.map(x=>CDEF[x].pop)), emisShare=e/sum(CIDS.map(x=>S.C[x].emisF+S.C[x].emisL));
  const giveFair=isDonor(c)?(c.fundOut+c.humTotal)/Math.max(1,sum(donors.map(x=>S.C[x].fundOut+S.C[x].humTotal)))/(1/donors.length):1;
  const globalC=Math.round(clamp(climate*0.45+clamp(giveFair*50)*0.25+clamp(c.trust*0.6+comp*40)*0.3));
  const national=Math.round((dims[0].v+dims[2].v+dims[4].v+dims[6].v+dims[7].v+dims[8].v)/6);
  return {dims,overall,objs,cut,popShare,emisShare,globalC,national,giveFair,comp,kept:c.kept,broken:c.broken};
}
function achievements(S){
  const P=S.player, c=S.C[P], a=assess(S,P), out=[];
  const by=(f)=>CIDS.slice().sort((x,y)=>f(S.C[y],y)-f(S.C[x],x));
  if(a.dims[3].v>=72) out.push({n:'Climate Leader',d:'Cut emissions well beyond what was expected of a country like yours, backed by finance and agreements.'});
  if(by(x=>x.tech)[0]===P) out.push({n:'Technological Superpower',d:'Finished with the highest Tech and AI score in the world.'});
  if(c.prosperity-c.start.prosperity>=12&&a.dims[1].v>=60||by((x,id)=>sdgOf(S,id).avg-S.hist.C[id].sdg[0])[0]===P) out.push({n:'Sustainable Development Champion',d:'Made the biggest or a major improvement in Sustainable Development Goal progress.'});
  if(c.passed>=2||(c.mediations||0)>=2&&c.passed>=1) out.push({n:'Diplomatic Bridge Builder',d:'Built coalitions that turned proposals into international agreements.'});
  if(c.resilience>=70||a.dims[6].v>=70) out.push({n:'Resilient Nation',d:'Prepared well enough to withstand rising climate and economic shocks.'});
  if(c.sovereignty>=78&&c.tech>=55) out.push({n:'Digital Independence Leader',d:'Controls its own data and digital infrastructure while staying technologically capable.'});
  if(by(x=>x.humTotal)[0]===P&&c.humTotal>=8) out.push({n:'Humanitarian Leader',d:'Gave more humanitarian assistance than any other country.'});
  if(c.kept>=3&&c.broken===0) out.push({n:'Promise Keeper',d:'Honoured every international commitment.'});
  return out;
}
function globalAssess(S){
  const G=S.G, T=G.temp, sdg=globalSDG(S), coop=G.coop, conf=sum(Object.values(S.conf));
  let band, txt;
  if(T<1.76){band='Turning the corner';txt='Warming has overshot 1.5°C but emissions are falling fast, so it could peak and stabilise. Damage is real, but the worst risks have been reduced.';}
  else if(T<1.88){band='Strained but holding';txt='Warming has overshot 1.5°C. Impacts are severe for the most vulnerable, but the world is on a path to stabilise.';}
  else if(T<2.0){band='Dangerous territory';txt='Warming is approaching 2°C. Disasters, food insecurity and displacement are rising sharply.';}
  else {band='Running out of time';txt='Warming has passed 2°C by 2050. Tipping points are more likely and the poorest countries face the greatest harm.';}
  const ag=Object.values(S.agreements).map(a=>PROPOSALS[a.type].name+' ('+LEVELS[a.level]+')');
  return {T,sdg,coop,conf,band,txt,ag,cum:Math.round(G.cum),emis:G.emis,sl:r1(G.sl),displaced:Math.round(G.displaced),tips:Object.keys(G.tip).filter(k=>G.tip[k])};
}

/* ---- Automated play for testing (window.EIB.autoPlay) ---------------------- */
const STRATS={
  balanced:{renew:.14,fossil:.05,ai:.12,digital:.08,people:.16,mitig:.08,adapt:.12,disaster:.06,security:.07,humanit:.04,develop:.08},
  allfossil:{fossil:1},
  allai:{ai:.7,digital:.3},
  allgreen:{renew:.6,mitig:.4},
  alladapt:{adapt:.6,disaster:.4},
  allpeople:{people:1},
  allsecurity:{security:1},
  growth:{fossil:.3,ai:.3,digital:.2,people:.2},
  nothing:{}
};
function autoPlay(opts){
  const S=newGame(opts), strat=STRATS[opts.strategy||'balanced'];
  while(!S.done){
    const p=S.C[S.player];
    if(Object.keys(strat).length) alloc(p,strat); else AREA_IDS.forEach(a=>p.alloc[a]=0);
    if(opts.propose){ const t=PROP_IDS.find(x=>x===opts.propose&&(!S.agreements[x]||S.agreements[x].level<3)&&!S.R.agenda.find(a=>a.type===x)); if(t) playerPropose(S,t,Math.min(3,(S.agreements[t]?S.agreements[t].level:0)+1),'mixed');
      if(opts.lobby) S.R.agenda.forEach(a=>{ CIDS.filter(id=>id!==S.player).map(id=>({id,U:voteOf(S,id,a).U})).filter(x=>x.U<0.3).sort((x,y)=>y.U-x.U).slice(0,2).forEach(x=>{lobby(S,a.key,x.id,'persuade');}); }); }
    const pv={}; S.R.agenda.forEach(a=>pv[a.key]=opts.voteNo?'no':'yes');
    holdVote(S,pv);
    buildEvents(S); S.R.events.forEach((e,i)=>resolveEvent(S,i,e.choice?e.choice[0].k:null));
    endRound(S); nextRound(S);
  }
  return S;
}
