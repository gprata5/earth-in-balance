/* =============================================================================
   EARTH IN THE BALANCE : DATA
   Everything here is data, not logic. Change numbers here to rebalance.
   Values marked REAL come from published sources (rounded, see SOURCES).
   Every other number is an ILLUSTRATIVE GAMEPLAY VALUE on a 0-100 scale.
   ============================================================================= */

/* ---- Investment areas (planning stage) ------------------------------------ */
const AREAS = [
  {id:'renew',  name:'Renewable energy',            grp:'Energy',      tip:'Solar, wind, hydro and grids. Cuts your fossil fuel share over time, but needs critical minerals and takes two rounds to deliver in full.'},
  {id:'fossil', name:'Fossil fuel infrastructure',  grp:'Energy',      tip:'Oil, gas and coal supply. Quick energy security and export income, but raises emissions and risks becoming a stranded asset if the world moves away from fossil fuels.'},
  {id:'ai',     name:'AI research and development', grp:'Technology',  tip:'Raises productivity and technological capacity. Needs skilled workers, electricity and minerals. Without retraining it can widen inequality.'},
  {id:'digital',name:'Data centres and digital infrastructure', grp:'Technology', tip:'Computing power, cloud and networks. Uses electricity and, with some cooling methods, a lot of water. How much control you keep depends on your data sovereignty choice.'},
  {id:'people', name:'Education and healthcare',    grp:'People',      tip:'Improves wellbeing, skills and equality. Benefits build up slowly but last.'},
  {id:'mitig',  name:'Climate mitigation',          grp:'Climate',     tip:'Mitigation tackles the CAUSES of climate change: energy efficiency, protecting forests, cutting methane, capturing carbon.'},
  {id:'adapt',  name:'Climate adaptation',          grp:'Climate',     tip:'Adaptation reduces VULNERABILITY to impacts: flood defences, drought-resistant crops, water storage, cooler cities. Takes two rounds to deliver in full.'},
  {id:'disaster',name:'Disaster preparedness',      grp:'Climate',     tip:'Early warning, emergency services and evacuation plans. Reduces the damage when hazards strike.'},
  {id:'security',name:'National security',          grp:'Defence and security', tip:'Defence and cybersecurity. Reduces losses from conflict and cyber attacks. Heavy spending can alarm rivals.'},
  {id:'humanit',name:'Humanitarian assistance',     grp:'Helping other countries', tip:'Aid for people affected by disasters, conflict and displacement elsewhere. Builds trust.'},
  {id:'develop',name:'International development and climate finance', grp:'Helping other countries', tip:'Money for the international climate fund and partner countries. Counts towards finance pledges.'}
];
const AREA_IDS = AREAS.map(a=>a.id);

/* ---- Playable countries and blocs ------------------------------------------
   pop: millions (REAL, 2025, rounded, UN World Population Prospects).
   eF / eL: fossil and land-use CO2 in 2025, Gt per year (REAL, rounded, Global
   Carbon Budget; land use for blocs is approximate).
   hist: approximate share (%) of cumulative CO2 since 1850 incl. land use
   (REAL, rounded, Carbon Brief analysis 2021; EU, Africa and Gulf summed).
   fos: fossil share of primary energy % (REAL, rounded, Energy Institute).
   All other fields are ILLUSTRATIVE GAMEPLAY VALUES.
--------------------------------------------------------------------------- */
const COUNTRIES = [
 {id:'us', name:'United States', col:'#3b82f6', pop:343, budget:30, eF:4.9, eL:0.0, hist:20, fos:81, exp:.08, imp:0, minProd:3,
  dev:'developed', home:true, bloc:'umbrella', tech:'west', data:'open', reg:'light',
  s:{prosperity:86,wellbeing:72,equality:42,stability:56,energySec:86,foodSec:86,waterSec:68,tech:92,digital:90,sovereignty:85,resilience:64,influence:92,skills:80,security:85,prep:60},
  vuln:35, hazards:['cyclone','wildfire','drought','heat','flood'],
  w:{eco:1,clim:.4,tech:1,sec:.9,sov:.4,dev:.3,hum:.4},
  blurb:'The largest economy and the leading AI power. A major oil and gas producer with huge clean energy potential. The second-largest emitter today and the largest over history.',
  strengths:['World-leading AI firms and research','Energy self-sufficient','Large diplomatic and financial reach'],
  weaknesses:['High emissions per person','Political divisions over climate policy','Exposed to hurricanes, wildfire and drought'],
  stance:'Prefers voluntary national targets and market-led technology. Wary of finance obligations based on historical emissions.',
  obj:[{id:'techlead',t:'Finish {v} for Tech and AI',v:[2,1,1],v3:[2,1,1]},{id:'cut40',t:'Cut emissions by at least {v}% from 2025',v:[60,70,78],v3:[65,76,78]},{id:'pros85',t:'Keep prosperity at {v} or above',v:[90,94,97],v3:[94,98,99]}]},
 {id:'cn', name:'China', col:'#ef4444', pop:1410, budget:30, eF:12.2, eL:0.0, hist:11, fos:81, exp:0, imp:.25, minProd:6,
  dev:'emerging', home:true, bloc:'basic', tech:'china', data:'domestic', reg:'balanced',
  s:{prosperity:58,wellbeing:66,equality:48,stability:70,energySec:62,foodSec:70,waterSec:52,tech:82,digital:82,sovereignty:88,resilience:58,influence:85,skills:72,security:80,prep:62},
  vuln:45, hazards:['flood','heat','drought','cyclone'],
  w:{eco:1,clim:.6,tech:1,sec:.7,sov:.9,dev:.5,hum:.2},
  blurb:'The largest emitter today and the world\'s biggest builder of solar, wind, batteries and electric vehicles. Dominates the processing of critical minerals.',
  strengths:['Clean technology manufacturing at huge scale','Controls most critical mineral processing','Strong state capacity for long-term planning'],
  weaknesses:['Coal still provides much of its electricity','Depends on imported oil and advanced chips','Water stress in the north'],
  stance:'Supports clean technology trade and finance from developed countries. Resists being treated as a developed country in obligations.',
  obj:[{id:'peak',t:'Cut emissions by at least {v}% from 2025',v:[62,68,70],v3:[45,54,58]},{id:'techtop2',t:'Finish {v} for Tech and AI',v:[3,2,2],v3:[3,2,2]},{id:'esec70',t:'Energy security of {v} or above',v:[82,84,84],v3:[76,79,80]}]},
 {id:'eu', name:'European Union', col:'#6366f1', pop:450, budget:27, eF:2.4, eL:0.0, hist:14, fos:68, exp:0, imp:.6, minProd:1,
  dev:'developed', home:false, bloc:'ambition', tech:'west', data:'trusted', reg:'strict',
  s:{prosperity:78,wellbeing:82,equality:70,stability:63,energySec:50,foodSec:82,waterSec:72,tech:68,digital:72,sovereignty:50,resilience:66,influence:78,skills:80,security:62,prep:64},
  vuln:30, hazards:['heat','flood','wildfire','drought'],
  w:{eco:.8,clim:1,tech:.6,sec:.6,sov:.6,dev:.6,hum:.7},
  blurb:'27 countries acting together on trade and climate. A leader on carbon pricing and regulation, but dependent on imported energy and foreign technology.',
  strengths:['Carbon market and strong climate laws','Large single market','Biggest provider of climate finance'],
  weaknesses:['Imports most of its fossil fuels','Relies on overseas cloud and AI firms','27 members must agree'],
  stance:'Pushes for ambitious emissions targets and a fossil fuel transition. Wants major emerging economies to contribute to finance.',
  obj:[{id:'cut70',t:'Cut emissions by at least {v}% from 2025',v:[28,33,35],v3:[17,22,22]},{id:'funder',t:'Contribute at least {v} tokens to the climate fund',v:[18,22,23],v3:[14,17,17]},{id:'sov60',t:'Raise digital sovereignty to {v} or above',v:[65,72,75],v3:[70,73,73]}]},
 {id:'uk', name:'United Kingdom', col:'#a855f7', pop:69, budget:14, eF:0.31, eL:0.0, hist:3, fos:75, exp:.03, imp:.4, minProd:.5,
  dev:'developed', home:false, bloc:'ambition', tech:'west', data:'trusted', reg:'balanced',
  s:{prosperity:76,wellbeing:77,equality:55,stability:60,energySec:58,foodSec:75,waterSec:76,tech:72,digital:76,sovereignty:55,resilience:64,influence:64,skills:80,security:72,prep:62},
  vuln:25, hazards:['flood','heat','drought'],
  w:{eco:.8,clim:.8,tech:.7,sec:.6,sov:.4,dev:.5,hum:.6},
  blurb:'The first industrialised country, with legally binding net zero targets. Strong in AI research, finance and offshore wind, but a mid-sized economy.',
  strengths:['World-class universities and AI research','Offshore wind leader','Financial centre and diplomatic networks'],
  weaknesses:['Imports much of its gas and food','Limited land and minerals','Flood risk'],
  stance:'Supports high ambition and climate finance; wants AI safety and governance agreements.',
  obj:[{id:'cut80',t:'Cut emissions by at least {v}% from 2025',v:[75,88,91],v3:[72,80,83]},{id:'infl',t:'Finish with international influence of {v} or above',v:[10,14,16],v3:[6,9,10]},{id:'pros72',t:'Keep prosperity at {v} or above',v:[78,86,88],v3:[80,88,89]}]},
 {id:'oz', name:'Australia', col:'#f59e0b', pop:27.5, budget:12, eF:0.37, eL:0.03, hist:1.3, fos:90, exp:.22, imp:0, minProd:7,
  dev:'developed', home:false, bloc:'umbrella', tech:'west', data:'trusted', reg:'balanced',
  s:{prosperity:82,wellbeing:84,equality:62,stability:72,energySec:82,foodSec:86,waterSec:56,tech:58,digital:70,sovereignty:42,resilience:62,influence:46,skills:76,security:68,prep:66},
  vuln:52, hazards:['wildfire','drought','heat','cyclone','flood'],
  w:{eco:.9,clim:.5,tech:.5,sec:.5,sov:.3,dev:.3,hum:.4},
  blurb:'A major exporter of coal, gas and critical minerals, with some of the best solar and wind resources on Earth. Highly exposed to heat, drought and bushfire.',
  strengths:['Huge reserves of lithium and other critical minerals','Excellent solar and wind resources','Stable and wealthy'],
  weaknesses:['Export income tied to coal and gas','High emissions per person','Severe bushfire and drought risk'],
  stance:'Balances fossil fuel exports with a growing minerals and clean energy strategy. Close partner of Pacific island states.',
  obj:[{id:'trans',t:'Keep prosperity at {v} or above while cutting fossil dependence of exports by a third',v:[78,86,88],v3:[80,86,88]},{id:'mins',t:'Make at least {v} critical minerals or clean energy deals',v:[10,14,16],v3:[8,10,11]},{id:'res60',t:'Raise climate resilience to {v} or above',v:[80,86,90],v3:[82,88,90]}]},
 {id:'in', name:'India', col:'#f97316', pop:1460, budget:18, eF:3.2, eL:0.1, hist:3.4, fos:88, exp:0, imp:.4, minProd:2,
  dev:'developing', home:false, bloc:'basic', tech:'none', data:'domestic', reg:'light',
  s:{prosperity:32,wellbeing:48,equality:42,stability:62,energySec:52,foodSec:55,waterSec:36,tech:52,digital:52,sovereignty:55,resilience:40,influence:62,skills:56,security:70,prep:48},
  vuln:72, hazards:['heat','flood','cyclone','drought'],
  w:{eco:1,clim:.5,tech:.8,sec:.6,sov:.7,dev:1,hum:.3},
  blurb:'The most populous country, with fast-growing energy demand and a large digital economy. Low emissions per person but rising quickly.',
  strengths:['Young, growing workforce','Large digital public infrastructure','Fast solar expansion'],
  weaknesses:['Extreme heat and water stress','Coal-heavy electricity','Hundreds of millions still need better energy access'],
  stance:'Insists on the right to develop, on climate justice and on finance and technology from historical emitters.',
  obj:[{id:'grow25',t:'Raise prosperity by at least {v} points',v:[7,9,10],v3:[5,9,10]},{id:'renew50',t:'Cut fossil share of energy to {v}% or below',v:[42,40,39],v3:[52,48,46]},{id:'esec65',t:'Energy security of {v} or above',v:[80,82,83],v3:[70,73,73]}]},
 {id:'af', name:'African Union', col:'#22c55e', pop:1550, budget:14, eF:1.5, eL:1.0, hist:5, fos:60, exp:.15, imp:.1, minProd:7,
  dev:'developing', home:false, bloc:'africa', tech:'none', data:'open', reg:'light',
  s:{prosperity:22,wellbeing:38,equality:34,stability:45,energySec:36,foodSec:35,waterSec:34,tech:24,digital:26,sovereignty:25,resilience:26,influence:44,skills:38,security:42,prep:30},
  vuln:82, hazards:['drought','flood','heat','cropfail'],
  w:{eco:1,clim:.7,tech:.5,sec:.5,sov:.4,dev:1,hum:.5},
  blurb:'55 member states with the world\'s youngest and fastest-growing population. Responsible for a small share of emissions, yet among the most exposed to climate impacts.',
  strengths:['Vast solar, wind and hydro potential','Major critical mineral reserves','Youngest workforce in the world'],
  weaknesses:['Around 600 million people lack electricity','Debt and high borrowing costs','Drought, floods and food insecurity'],
  stance:'Seeks climate finance, adaptation funding, loss and damage support and fair value from its minerals.',
  obj:[{id:'grow25',t:'Raise prosperity by at least {v} points',v:[2,4,4],v3:[2,4,5]},{id:'food60',t:'Raise food security to {v} or above',v:[38,39,39],v3:[33,36,37]},{id:'recv',t:'Receive at least {v} tokens from the climate fund',v:[13,14,17],v3:[2,3,4]}]},
 {id:'br', name:'Brazil', col:'#10b981', pop:212, budget:14, eF:0.48, eL:0.7, hist:4.5, fos:47, exp:.08, imp:.05, minProd:4,
  dev:'developing', home:false, bloc:'basic', tech:'none', data:'open', reg:'balanced',
  s:{prosperity:46,wellbeing:58,equality:30,stability:54,energySec:74,foodSec:72,waterSec:78,tech:42,digital:50,sovereignty:40,resilience:42,influence:52,skills:54,security:52,prep:46},
  vuln:55, hazards:['drought','flood','wildfire'],
  w:{eco:.9,clim:.7,tech:.5,sec:.3,sov:.5,dev:.9,hum:.4},
  blurb:'Home to most of the Amazon rainforest and one of the cleanest electricity systems among large economies. Its biggest emissions come from deforestation.',
  strengths:['Mostly renewable electricity','Agricultural superpower','The Amazon: a globally important carbon store'],
  weaknesses:['Deforestation pressure from farming','High inequality','Amazon drought and dieback risk'],
  stance:'Wants to be paid to protect forests and pushes for finance and fair trade rules.',
  obj:[{id:'forest',t:'Cut land-use emissions by at least {v}%',v:[85,95,97],v3:[85,93,93]},{id:'grow15',t:'Raise prosperity by at least {v} points',v:[5,7,8],v3:[5,9,10]},{id:'host',t:'Get {v} of your own proposals agreed at summits',v:[1,1,1],v3:[1,1,1]}]},
 {id:'ru', name:'Russia', col:'#94a3b8', pop:144, budget:14, eF:1.75, eL:0.0, hist:7, fos:88, exp:.45, imp:0, minProd:5,
  dev:'emerging', home:false, bloc:'exporters', tech:'china', data:'domestic', reg:'light',
  s:{prosperity:50,wellbeing:56,equality:46,stability:50,energySec:88,foodSec:80,waterSec:80,tech:46,digital:54,sovereignty:72,resilience:50,influence:54,skills:66,security:86,prep:50},
  vuln:35, hazards:['wildfire','heat','permafrost'],
  w:{eco:.8,clim:.3,tech:.5,sec:1,sov:.9,dev:.3,hum:.2},
  blurb:'One of the largest fossil fuel exporters. Under wide Western sanctions since its 2022 full-scale invasion of Ukraine. Thawing permafrost threatens northern infrastructure.',
  strengths:['Vast energy and mineral resources','Energy self-sufficient','Large grain exports'],
  weaknesses:['Economy heavily dependent on fossil fuel exports','Sanctions limit access to technology and finance','Permafrost thaw and wildfires'],
  stance:'Resists fossil fuel phase-outs and measures that affect its exports. Seeks to end sanctions.',
  obj:[{id:'divers',t:'Reduce reliance on fossil fuel exports to {v}% or less, keeping prosperity at 40 or above',v:[30,25,22],v3:[26,22,22]},{id:'stab55',t:'Raise stability to {v} or above',v:[55,57,58],v3:[54,57,57]},{id:'peace',t:'See the Russia–Ukraine war {v} by 2050',v:[1,1,0],v3:[1,1,0]}]},
 {id:'gu', name:'Gulf energy exporters', col:'#eab308', pop:61, budget:16, eF:1.25, eL:0.0, hist:1.5, fos:99, exp:.75, imp:0, minProd:1,
  dev:'emerging', home:false, bloc:'exporters', tech:'none', data:'trusted', reg:'light',
  s:{prosperity:72,wellbeing:70,equality:44,stability:64,energySec:92,foodSec:44,waterSec:22,tech:52,digital:66,sovereignty:40,resilience:50,influence:56,skills:58,security:74,prep:56},
  vuln:56, hazards:['heat','drought','flood'],
  w:{eco:1,clim:.3,tech:.8,sec:.7,sov:.5,dev:.5,hum:.5},
  blurb:'The six Gulf Cooperation Council states. Wealthy from oil and gas, investing heavily in AI and solar, but among the most water-scarce and heat-exposed places on Earth.',
  strengths:['Large sovereign wealth funds','Some of the cheapest solar power in the world','Rapid investment in AI and data centres'],
  weaknesses:['Economy built on fossil fuel exports','Depends on desalination and imported food','Extreme heat; exposed to the Strait of Hormuz'],
  stance:'Resists fossil fuel phase-outs; supports carbon capture, adaptation and finance flexibility.',
  obj:[{id:'divers2',t:'Reduce reliance on fossil fuel exports to {v}% or less, keeping prosperity at 65 or above',v:[48,44,44],v3:[46,43,42]},{id:'water55',t:'Raise water security to {v} or above',v:[24,26,26],v3:[23,25,25]},{id:'solar',t:'Cut fossil share of energy to {v}% or below',v:[60,56,54],v3:[68,64,61]}]},
 {id:'si', name:'Small island developing states', col:'#06b6d4', pop:65, budget:7, eF:0.09, eL:0.01, hist:0.2, fos:85, exp:0, imp:.85, minProd:.3,
  dev:'developing', home:false, bloc:'ambition', tech:'none', data:'open', reg:'light',
  s:{prosperity:38,wellbeing:55,equality:48,stability:60,energySec:30,foodSec:44,waterSec:38,tech:20,digital:26,sovereignty:15,resilience:30,influence:32,skills:48,security:30,prep:40},
  vuln:96, hazards:['cyclone','flood','sealevel','drought'],
  w:{eco:.6,clim:1,tech:.3,sec:.2,sov:.2,dev:.8,hum:.5},
  blurb:'39 island nations in the Caribbean, Pacific, Indian Ocean and Atlantic. Almost no responsibility for climate change, but their existence is threatened by sea-level rise and storms.',
  strengths:['A powerful moral voice in negotiations','Huge ocean territories','Strong coalitions with other ambitious countries'],
  weaknesses:['Tiny economies and budgets','Expensive imported fuel','Sea-level rise, cyclones and coral loss'],
  stance:'Leads calls for 1.5°C, loss and damage funding and adaptation finance.',
  obj:[{id:'t18',t:'Global warming held at or below {v}°C in 2050',v:[1.92,1.91,1.9],v3:[1.97,1.95,1.94]},{id:'ld',t:'A loss and damage fund agreed at a summit ({v} level or higher)',v:[1,1,1],v3:[1,1,1]},{id:'res60',t:'Raise climate resilience to {v} or above',v:[33,37,40],v3:[27,30,31]}]}
];
const CIDS = COUNTRIES.map(c=>c.id);

/* Rest of the world (not playable): REAL 2025 totals minus the 11 above. */
const ROW = {eF:9.95, eL:2.46};

/* ---- Starting relationships (-100 to 100), symmetric; default 10 ---------- */
const REL0 = {
 'us-cn':-30,'us-ru':-60,'eu-ru':-65,'uk-ru':-65,'oz-ru':-50,'us-eu':45,'us-uk':60,'us-oz':65,'eu-uk':45,'uk-oz':55,'eu-oz':35,
 'cn-ru':45,'in-ru':30,'in-cn':-15,'in-us':30,'br-cn':30,'af-cn':30,'gu-us':35,'gu-cn':30,'si-eu':35,'si-uk':25,'si-oz':15,
 'si-gu':-5,'eu-cn':0,'uk-cn':-5,'oz-cn':-10,'br-us':10,'af-eu':15,'in-gu':30,'ru-gu':20,'af-ru':15,'br-eu':20,'af-in':25,'br-af':25,'si-cn':15
};

/* ---- Negotiating blocs ----------------------------------------------------- */
const BLOCS = {
  ambition:{name:'High Ambition Coalition', tip:'Countries pushing for the strongest climate action and 1.5°C.'},
  basic:{name:'BASIC and like-minded emerging economies', tip:'Large emerging economies stressing the right to develop and climate justice.'},
  africa:{name:'African Group of Negotiators', tip:'Prioritises adaptation, finance and fair access to energy.'},
  umbrella:{name:'Umbrella Group', tip:'Developed countries outside the EU favouring flexible, market-based approaches.'},
  exporters:{name:'Energy exporters', tip:'Fossil fuel producers concerned about the economic costs of rapid phase-outs.'},
  none:{name:'No bloc', tip:'Negotiate alone.'}
};

/* ---- Domestic policies (max 4 active) -------------------------------------- */
const POLICIES = [
 {id:'carbonprice', name:'Domestic carbon price', cost:0, tip:'Polluters pay per tonne of CO2. Cuts emissions intensity each round and raises some revenue, but raises energy bills.'},
 {id:'subsidy', name:'End fossil fuel subsidies', cost:-2, tip:'Frees up 2 tokens each round and nudges energy away from fossil fuels. Unpopular at first.'},
 {id:'forest', name:'Forest protection law', cost:1, tip:'Strict limits on clearing forests. Large cut in land-use emissions; costs farming income where forests are being cleared.'},
 {id:'retrain', name:'Worker retraining guarantee', cost:1, tip:'Funds training for workers whose jobs change because of AI. Greatly reduces the inequality AI can cause.'},
 {id:'dcstandards', name:'Data centre efficiency standards', cost:0, tip:'Requires efficient cooling and clean power for data centres. Cuts their electricity and water use but slows digital growth a little.'},
 {id:'chips', name:'Semiconductor manufacturing programme', cost:3, tip:'Build domestic chip factories. Raises technological capacity and protects against chip shortages. Expensive and uses minerals.'},
 {id:'farming', name:'Climate-resilient farming', cost:1, tip:'Drought-tolerant crops, irrigation efficiency and soil care. Raises food security.'},
 {id:'exportctl', name:'Export controls on advanced chips', cost:0, need:'tech70', tip:'Stops rival technology blocs buying your best chips. Slows their AI progress, but deepens the technology race and harms relations.'}
];

/* ---- Data sovereignty approaches ------------------------------------------ */
const DATA_STANCES = {
 open:{name:'Open international data sharing', ben:['Lower infrastructure costs (prosperity grows faster)','Fastest technological development','Greater international collaboration'], risk:['Dependence on foreign technology companies','Reduced control over sensitive data','Exposure to international political tensions']},
 trusted:{name:'Trusted international digital partnerships', ben:['Shared infrastructure costs (some prosperity gain)','Access to advanced technologies (faster tech growth)','Greater security through cooperation'], risk:['Dependence on political allies','Possible exclusion from rival technology blocs','Benefits stop if relations with your technology partners sour']},
 domestic:{name:'Domestic data sovereignty', ben:['Greater national control over data and infrastructure','Less dependence on overseas providers','More strategic autonomy'], risk:['Costs about 13% of your base budget every round','More domestic energy demand','Possibly slower technological development','Duplicated infrastructure']}
};
const TECH_BLOCS = {west:'US-led technology partnership', china:'China-led digital network', none:'Non-aligned'};
const AI_REG = {
 light:{name:'Light-touch', tip:'Fastest AI growth, but more cyber risk, more inequality and less public trust.'},
 balanced:{name:'Balanced', tip:'Rules focused on high-risk uses. Moderate growth and risk.'},
 strict:{name:'Strict', tip:'Strong safety, privacy and fairness rules. Slower growth but higher trust and stability.'}
};

/* ---- Development trees ----------------------------------------------------- */
const TREE = [
 {id:'energy', name:'Clean energy', src:['renew'], tiers:[
   {n:'Utility-scale solar and wind', d:'Fossil share falls 2 points faster each round.'},
   {n:'Smart grids and storage', d:'Energy supply +5 and energy price shocks hurt 30% less.'},
   {n:'Green hydrogen and clean industry', d:'Fossil share falls 3 more points a round; clean exports add prosperity.'}]},
 {id:'ai', name:'Artificial intelligence', src:['ai'], tiers:[
   {n:'National AI research institutes', d:'Tech and AI +3 each round.'},
   {n:'AI climate and disaster forecasting', d:'Resilience +4 and hazard damage 15% lower.'},
   {n:'AI-optimised energy systems', d:'Energy demand and emissions intensity cut by 5% each round.'}]},
 {id:'digital', name:'Digital infrastructure', src:['digital'], tiers:[
   {n:'Fibre and cloud backbone', d:'Digital infrastructure +4.'},
   {n:'National or shared compute', d:'Domestic: sovereignty +6. Open or trusted: Tech +4.'},
   {n:'Efficient cooling and heat reuse', d:'Data centre water use 60% lower and energy use 20% lower.'}]},
 {id:'resil', name:'Resilience', src:['adapt','disaster'], tiers:[
   {n:'Early warning systems', d:'Hazard damage 20% lower.'},
   {n:'Flood defences and water storage', d:'Water security +5; flood and storm damage lower.'},
   {n:'Climate-resilient cities and farms', d:'Food security +5; heat damage lower.'}]},
 {id:'people', name:'People', src:['people'], tiers:[
   {n:'Universal digital skills', d:'Skills +5, AI works better.'},
   {n:'Strong health systems', d:'Wellbeing losses from heat and disasters halved.'},
   {n:'Inclusive growth', d:'Equality +4 each round.'}]}
];
const TREE_COST = [0.45, 1.1, 1.9]; // cumulative budget shares needed per tier

/* ---- Summit proposal types ------------------------------------------------- */
const PROPOSALS = {
 emissions:{name:'Emissions reduction targets', cat:'Mitigation', tip:'Every country commits to cut its annual emissions by the next summit. Developed countries cut most; developing countries slow their growth.'},
 fossil:{name:'Fossil fuel phase-down', cat:'Mitigation', tip:'Countries cut the fossil share of their energy and limit new fossil investment. Hard for exporters.'},
 renewinv:{name:'Renewable energy investment goal', cat:'Mitigation', tip:'Countries commit a share of their budget to renewables.'},
 carbonprice:{name:'Carbon pricing floor', cat:'Mitigation', tip:'All countries put a price on carbon. Lower floor for developing countries.'},
 finance:{name:'Climate finance goal', cat:'Finance', tip:'Richer and higher-emitting countries pay into the international climate fund. Developing countries draw from it.'},
 techtransfer:{name:'Clean technology transfer', cat:'Finance', tip:'Technology leaders share clean energy know-how with developing countries.'},
 adaptfund:{name:'Adaptation funding', cat:'Adaptation', tip:'Part of the climate fund is ring-fenced for adaptation in vulnerable countries.'},
 lossdamage:{name:'Loss and damage fund', cat:'Adaptation', tip:'A fund that pays vulnerable countries after climate disasters they did little to cause.'},
 migration:{name:'Climate migration framework', cat:'Adaptation', tip:'Shared rules and support for people displaced by climate impacts.'},
 ecosystems:{name:'Protect global ecosystems', cat:'Nature', tip:'Halt deforestation and protect oceans. Forest countries are paid to protect forests.'},
 aigov:{name:'AI governance accord', cat:'Digital', tip:'Shared safety, transparency and energy-efficiency standards for advanced AI.'},
 datashare:{name:'Cross-border data agreement', cat:'Digital', tip:'Trusted rules for moving data between countries. Cheaper digital services; less national control.'},
 cyber:{name:'Cybersecurity pact', cat:'Digital', tip:'Countries agree not to attack critical infrastructure and to share threat warnings.'},
 compute:{name:'Shared computing access', cat:'Digital', tip:'AI leaders give developing countries access to computing power and models.'}
};
const PROP_IDS = Object.keys(PROPOSALS);
/* Weakening motions: tabled by countries that lose out from an agreement.
   Inspired by COP30 (2025) and COP31 (2026), where fossil fuel producers had
   fossil fuel wording removed from draft deals. Not in PROP_IDS (the positive list). */
const MOTIONS = {
 dropfossil:{name:'Take fossil fuels out of the deal', cat:'Weakening', targets:['fossil'], blocks:['fossil','emissions'], trig:['energy'],
   tip:'Remove any wording about moving away from oil, gas and coal, and rely on carbon capture instead. If agreed, the fossil fuel phase-down is weakened or scrapped, and no fossil fuel or emissions deal can pass at this summit.',
   real:'At COP31 in Antalya (November 2026), oil producers such as Saudi Arabia and Russia got every mention of fossil fuels taken out of the draft deal. The EU, UK and small island states then rejected it, so no overall deal was agreed.'},
 drillmore:{name:'Emergency: drill more oil and gas', cat:'Weakening', targets:['fossil','emissions'], blocks:['fossil','emissions','carbonprice'], trig:['energy'],
   tip:'Suspend fossil fuel limits so countries can drill more after an energy crisis. Cheaper energy now, more pollution later. If agreed, the fossil fuel and emissions deals are weakened and none can pass at this summit.',
   real:'After Iran closed the Strait of Hormuz in 2026, many governments looked at producing more of their own oil and gas and building bigger reserves, as well as more renewables and nuclear power.'},
 cutaid:{name:'Cut climate money to pay for problems at home', cat:'Weakening', targets:['finance','adaptfund','lossdamage'], blocks:['finance','adaptfund','lossdamage'], trig:['money','homehit'],
   tip:'Richer countries pay less into the climate funds so they can spend the money at home. If agreed, climate money deals are weakened and none can pass at this summit.',
   real:'In 2025 the UK said it would cut aid from 0.5% to 0.3% of national income by 2027 to pay for defence, and the USA cancelled most of its foreign aid contracts.'},
 airace:{name:'Drop AI safety rules to win the tech race', cat:'Weakening', targets:['aigov','compute'], blocks:['aigov','compute'], trig:['ai'],
   tip:'Scrap shared AI safety and energy rules so tech leaders can build faster. If agreed, the AI rules and computing deals are weakened and none can pass at this summit.',
   real:'In February 2025 the USA and UK refused to sign the Paris AI Action Summit declaration on safe and inclusive AI, which about 60 countries signed. The USA warned against "excessive regulation".'},
 delaycuts:{name:'Delay pollution cuts by 10 years', cat:'Weakening', targets:['emissions','carbonprice'], blocks:['emissions','carbonprice'], trig:['money','energy'],
   tip:'Push back the deadline for cutting pollution because times are hard. If agreed, the emissions and carbon price deals are weakened and none can pass at this summit.'},
 weaken:{name:'Water down an agreement', cat:'Weakening', tip:'Lower an agreement that is already in force by one step, or scrap it if it is at the lowest step.'}
};
/* What happened last round pushes some deals up the agenda (topic tag -> proposal multipliers). */
const AGENDA_BOOST = {
 disaster:{adaptfund:1.7,lossdamage:1.7,migration:1.3}, drought:{ecosystems:1.3,adaptfund:1.2}, wildfire:{ecosystems:1.6},
 cropfail:{adaptfund:1.4}, sealevel:{lossdamage:1.5,migration:1.7}, cyclone:{lossdamage:1.3}, flood:{adaptfund:1.3},
 energy:{renewinv:1.8,techtransfer:1.2}, money:{finance:0.7,lossdamage:0.8,techtransfer:1.3}, ai:{aigov:1.6,compute:1.5,datashare:1.3},
 cyber:{cyber:2.2}, minerals:{techtransfer:1.5}, tipping:{emissions:1.7,fossil:1.4,ecosystems:1.3}, warm:{emissions:1.3,adaptfund:1.3,lossdamage:1.2}
};
Object.assign(PROPOSALS, MOTIONS);
const LEVELS = ['','Modest','Moderate','Ambitious'];
const FUND_FORMULAS = {
 history:{name:'Historical responsibility', tip:'Pay in proportion to cumulative emissions since 1850.'},
 current:{name:'Current emissions', tip:'Pay in proportion to emissions today.'},
 capacity:{name:'Ability to pay', tip:'Pay in proportion to wealth.'},
 mixed:{name:'Mixed formula', tip:'One third each: history, current emissions and ability to pay.'}
};

/* ---- Conflicts and tensions ------------------------------------------------
   lab: 'verified' context is checked against news sources up to 13 December 2026.
   Everything that happens to these after the first round is HYPOTHETICAL.
--------------------------------------------------------------------------- */
const CONFLICTS = [
 {id:'ukraine', name:'Russia–Ukraine war', pt:'Ukraine', start:3, parties:['ru'], affected:['eu','uk'],
  ctx:'Verified (December 2026): Russia\'s full-scale invasion of Ukraine began in February 2022. The war continues, with heavy strikes on energy infrastructure. Peace talks have not produced an agreement.',
  fx:'Raises energy and food prices, displaces people, increases security spending in Europe and keeps sanctions on Russia.'},
 {id:'gaza', name:'Humanitarian crisis in Gaza', pt:'Gaza', start:2, parties:[], affected:['gu'],
  ctx:'Verified (December 2026): a US-brokered ceasefire began in October 2025 after two years of war. It is fragile: deadly strikes and violations continue, and most people in Gaza depend on humanitarian aid. Reconstruction has barely begun.',
  fx:'Severe humanitarian needs, regional tension and strained international relations.'},
 {id:'iran', name:'Iran, the Gulf and the Strait of Hormuz', pt:'Hormuz', start:2, parties:['gu','us'], affected:['in','cn','eu','si'],
  ctx:'Verified (December 2026): US and Israeli strikes on Iran in late February 2026 began a war. Iran effectively closed the Strait of Hormuz, where about a fifth of the world\'s oil and liquefied gas normally passes. A ceasefire in April and an agreement in June were followed by renewed fighting. Talks over how the strait is run remain deadlocked.',
  fx:'Energy price shocks, disrupted shipping, economic damage across the Gulf and for energy importers.'},
 {id:'redsea', name:'Shipping disruption (Red Sea and other routes)', pt:'RedSea', start:1, parties:[], affected:['eu','cn','in','af'],
  ctx:'Verified: since late 2023, attacks on ships in the Red Sea have forced many to sail around Africa, adding time and cost to trade between Asia and Europe.',
  fx:'Higher shipping costs, slower trade and higher food prices.'},
 {id:'techrace', name:'US–China technological competition', pt:null, start:2, parties:['us','cn'], affected:['eu','uk','oz','in','gu'],
  ctx:'Verified: since 2022 the United States and its allies have restricted exports of advanced chips and chip-making tools to China. China has restricted exports of some critical minerals.',
  fx:'Export restrictions, rival technology blocs, chip shortages and pressure on other countries to choose sides.'},
 {id:'taiwan', name:'Tensions around Taiwan and chip supply', pt:'Taiwan', start:1, parties:['us','cn'], affected:['eu','uk','oz','in'],
  ctx:'Verified: Taiwan makes most of the world\'s most advanced chips. Military tension in the region is real, but any escalation in this game is HYPOTHETICAL.',
  fx:'Risk of severe semiconductor shortages affecting every AI and digital economy.'},
 {id:'minerals', name:'Competition over critical minerals', pt:'Congo', start:1, parties:[], affected:['af','oz','br','cn'],
  ctx:'Verified: demand for lithium, cobalt, copper and rare earths is rising fast for batteries, renewables and chips. Mining and processing are concentrated in a few countries.',
  fx:'Mineral shortages, export bans and pressure on mining regions.'},
 {id:'sahel', name:'Climate stress and insecurity in the Sahel and Horn of Africa', pt:'Sahel', start:1, parties:[], affected:['af'],
  ctx:'Verified: drought, food insecurity and armed conflict overlap in parts of the Sahel and Horn of Africa, displacing millions of people.',
  fx:'Food insecurity, displacement and instability. Rises as temperatures rise and food security falls.'}
];
const INTENSITY = ['Calm','Tension','Crisis','Severe'];

/* ---- Glossary (tooltips) --------------------------------------------------- */
/* Quick-start spending plans (shared by both versions) */
const PRESETS={
 balanced:['Balanced',{renew:.14,fossil:.05,ai:.12,digital:.08,people:.16,mitig:.08,adapt:.12,disaster:.06,security:.07,humanit:.04,develop:.08}],
 green:['Green transition',{renew:.3,fossil:0,ai:.08,digital:.04,people:.14,mitig:.16,adapt:.12,disaster:.05,security:.04,humanit:.02,develop:.05}],
 growth:['Growth first',{renew:.08,fossil:.2,ai:.18,digital:.12,people:.16,mitig:0,adapt:.08,disaster:.04,security:.1,humanit:0,develop:.04}],
 tech:['Tech race',{renew:.12,fossil:.04,ai:.3,digital:.2,people:.12,mitig:.04,adapt:.06,disaster:.03,security:.09,humanit:0,develop:0}],
 resil:['Resilience',{renew:.12,fossil:.04,ai:.06,digital:.04,people:.16,mitig:.06,adapt:.24,disaster:.14,security:.08,humanit:.03,develop:.03}]};
const GLOSSARY = {
 'real events':'Starts the game with things that really happened: the 2026 war that closed the Strait of Hormuz, sending oil and gas prices up, and the 2025 finding that warm-water coral reefs have likely passed a tipping point. Iran and Ukraine stay as they were at the end of 2026 for the first two years. Turn it off to start in a calmer, made-up world.',
 mitigation:'Climate mitigation: action that tackles the causes of climate change by cutting greenhouse gas emissions or removing them from the air.',
 adaptation:'Climate adaptation: action that reduces harm from climate impacts, such as flood defences or drought-resistant crops. It does not slow climate change.',
 'carbon budget':'Carbon budget: how much more CO2 the world can emit before warming reaches a given level. For a 50% chance of 1.5°C, about 150 billion tonnes were left from the start of 2027 (Global Carbon Budget 2026).',
 'tipping point':'Tipping point: a threshold where a part of the Earth system, such as the Amazon or an ice sheet, changes in a way that is hard or impossible to reverse. Scientists do not know exactly where these thresholds are.',
 'data sovereignty':'Data sovereignty: the idea that data is subject to the laws of the country where it is collected or stored, and that a country controls its own digital infrastructure.',
 'rebound effect':'Rebound effect: when something becomes more efficient and cheaper, people use more of it, so total resource use can rise. For example, cheaper AI per task can lead to far more AI use.',
 'climate finance':'Climate finance: money, usually from richer countries, that helps poorer countries cut emissions and adapt.',
 'loss and damage':'Loss and damage: harm from climate change that cannot be avoided by adaptation, such as homes lost to the sea. A fund was agreed at COP28 (2023).',
 'carbon pricing':'Carbon pricing: making polluters pay for each tonne of CO2 they emit, through a tax or a trading scheme.',
 'critical minerals':'Critical minerals: minerals such as lithium, cobalt, copper and rare earths that are vital for batteries, renewables and electronics, with supplies at risk.',
 'stranded assets':'Stranded assets: investments, such as coal mines or oil fields, that lose their value early because the world moves away from fossil fuels.',
 'energy security':'Energy security: reliable access to affordable energy. Countries that import most of their fuel are exposed to price shocks and supply cuts.',
 'just transition':'Just transition: moving to a low-carbon economy fairly, so workers and communities that depend on fossil fuels are not left behind.',
 'developed and developing':'Developed and developing: the two main groups of countries in UN climate talks, set in 1992. Developed countries are expected to pay climate finance. Some rich or fast-growing countries, such as China and Saudi Arabia, are still classed as developing.',
 'climate justice':'Climate justice: the idea that those who did least to cause climate change, and are most affected by it, should be treated fairly and supported by those most responsible.',
 'uneven development':'Uneven development: differences in wealth, health and opportunity between and within countries.',
 interdependence:'Interdependence: countries rely on each other for trade, energy, food, technology and security, so problems in one place spread to others.',
 SDGs:'Sustainable Development Goals (SDGs): 17 goals agreed by all UN members in 2015 for a fairer, healthier and more sustainable world by 2030.',
 COP:'COP: the Conference of the Parties, the yearly UN climate summit. COP29 was in Baku (2024), COP30 in Belém (2025) and COP31 in Antalya, Türkiye (2026).',
 consensus:'Consensus: in real UN climate talks, decisions need every country to agree, or at least not object. This game uses a two-thirds majority to keep things moving.',
 'semiconductors':'Semiconductors (chips): the tiny circuits inside every computer and phone. The most advanced chips, needed for AI, are made in very few places.',
 'emissions':'Emissions: greenhouse gases released into the air. This game counts carbon dioxide (CO2) from fossil fuels, industry and land use, in billions of tonnes (Gt) per year.',
 'feedback':'Climate feedback: a process that changes warming once it starts, such as thawing permafrost releasing more greenhouse gases.'
};

/* ---- Sources for REAL figures (shown in the About panel) ------------------ */
const SOURCES = [
 'Global Carbon Budget 2026 (Global Carbon Project, November 2026): fossil CO2 about 38.2 Gt and total CO2 about 43.3 Gt in 2026; 150 Gt left from the start of 2027 for a 50% chance of 1.5°C, 510 Gt for 1.7°C, 1,035 Gt for 2°C; CO2 about 427.7 ppm.',
 'World Meteorological Organization, State of the Climate 2026 Update (November 2026): January–September 2026 about 1.47°C above 1850–1900; 2025 about 1.43–1.44°C.',
 'IPCC Sixth Assessment Report (2021–2023): warming rises roughly in proportion to cumulative CO2; risks rise with every increment of warming; tipping points are uncertain.',
 'International Energy Agency, Energy and AI (2025) and Key Questions on Energy and AI (2026): data centres used about 1.5% of world electricity in 2025; demand grew about 17% in 2025 and could roughly double by 2030.',
 'UNFCCC and Earth Negotiations Bulletin: COP31, Antalya, 9–22 November 2026, ended without an agreed cover decision; decisions were adopted on just transition, finance and adaptation.',
 'News reporting checked on 13 December 2026 (Reuters, NPR, Al Jazeera, Atlantic Council, Institute for the Study of War) for the conflict context cards.',
 'Population: UN World Population Prospects. Historical emissions shares: Carbon Brief (2021). Energy mix: Energy Institute Statistical Review.'
];
