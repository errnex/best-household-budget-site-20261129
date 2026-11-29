/* HomeLedger — the Alvarez family budget. Plain static files, no network, no libraries.
   All data lives in this file as seed data and in localStorage once you change anything. */
'use strict';

/* ---------- constants ---------- */
var STORE_KEY = 'homeledger-v1';
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var CATS = [
  { id:'housing',      name:'Housing',       color:'#14532d', budget:1450 },
  { id:'groceries',    name:'Groceries',     color:'#16a34a', budget:760 },
  { id:'utilities',    name:'Utilities',     color:'#0f766e', budget:360 },
  { id:'transport',    name:'Transport',     color:'#0369a1', budget:290 },
  { id:'dining',       name:'Dining out',    color:'#b45309', budget:170 },
  { id:'entertainment',name:'Entertainment', color:'#7c3aed', budget:120 },
  { id:'kids',         name:'Kids & school', color:'#db2777', budget:250 },
  { id:'health',       name:'Health',        color:'#dc2626', budget:150 },
  { id:'clothing',     name:'Clothing',      color:'#475569', budget:90 },
  { id:'household',    name:'Household',     color:'#65a30d', budget:110 },
  { id:'subscriptions',name:'Subscriptions', color:'#0891b2', budget:70 },
  { id:'personal',     name:'Personal',      color:'#a16207', budget:130 }
];
var CAT_BY_ID = {};
CATS.forEach(function(c){ CAT_BY_ID[c.id] = c; });
var SAVINGS_MONTHLY = 600;
var FIRST_MONTH = '2026-06', LAST_MONTH = '2026-12';
var TODAY = new Date(); /* 29 Nov 2026 on the build machine; the site uses the real date */

/* ---------- tiny utils ---------- */
function $(s, r){ return (r||document).querySelector(s); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function money(n){ var neg = n<0; var v = Math.abs(n);
  return (neg?'-':'') + '$' + v.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2}); }
function money0(n){ var neg = n<0; var v = Math.abs(n);
  return (neg?'-':'') + '$' + Math.round(v).toLocaleString('en-US'); }
function ymOf(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); }
function monthLabel(ym){ var p = ym.split('-'); return MONTHS[+p[1]-1] + ' ' + p[0]; }
function daysInMonth(ym){ var p = ym.split('-'); return new Date(+p[0], +p[1], 0).getDate(); }
function shiftMonth(ym, d){ var p = ym.split('-'); var t = new Date(+p[0], +p[1]-1+d, 1); return ymOf(t); }
function mulberry32(a){ return function(){ a|=0; a = a+0x6D2B79F5|0; var t = Math.imul(a^a>>>15, 1|a);
  t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function pick(rng, arr){ return arr[Math.floor(rng()*arr.length)]; }
function amt(rng, lo, hi){ return Math.round((lo + rng()*(hi-lo))*100)/100; }

/* ---------- seed data: a realistic household, Jun–Dec 2026 ---------- */
var MERCHANTS = {
  groceries: ['GreenMart Supermarket','GreenMart Supermarket','FreshLine Grocers','Corner Market','BulkBuy Warehouse','Farmers Market Stall'],
  dining: ['Luigi\u2019s Pizzeria','Sushi House','Taco Corner','The Daily Grind Cafe','Burger Barn','Noodle Bar'],
  transport: ['Shell Fuel Station','City Transit Pass','QuickLube Oil Change','Parking Garage Downtown','RideShare — Airport Trip'],
  entertainment: ['Cinema City Tickets','Family Movie Night','Board Game Cafe','Streaming Rental','Concert Tickets — School Fair'],
  kids: ['Music Lessons — Piano','School Lunch Fees','Kids Bookstore','Soccer Club Fees','Art Supplies Shop'],
  health: ['City Pharmacy','Dental Checkup — Sofia','Eye Care — Daniel','Vitamins & First Aid'],
  clothing: ['Thread & Co.','Kids Shoes Outlet','Winter Jackets Sale'],
  household: ['Home Depot — Light Bulbs','CleanCo Supplies','IKEA — Storage Boxes','Hardware Store'],
  personal: ['Barber — Daniel','Salon — Maya','Bookstore — Maya','Gift — Grandma\u2019s Birthday'],
  subscriptions: ['Streaming Bundle','Cloud Storage 200GB','News Subscription','Music Streaming']
};
var BILLS = [
  { id:'rent',     name:'Rent — 12 Maple Street',   amount:1450,  due:1,  cat:'housing' },
  { id:'stream',   name:'Streaming bundle',         amount:24.98, due:3,  cat:'subscriptions' },
  { id:'gym',      name:'Family gym membership',    amount:39,    due:5,  cat:'health' },
  { id:'electric', name:'Electric bill',            amount:96,    due:8,  cat:'utilities' },
  { id:'music',    name:'Piano lessons — Sofia',    amount:120,   due:10, cat:'kids' },
  { id:'water',    name:'Water bill',               amount:54,    due:12, cat:'utilities' },
  { id:'internet', name:'Internet 500 Mbps',        amount:79,    due:15, cat:'utilities' },
  { id:'mobile',   name:'Mobile plans (2 lines)',   amount:112,   due:18, cat:'utilities' },
  { id:'carins',   name:'Car insurance',            amount:148,   due:22, cat:'transport' }
];
var GOALS_SEED = [
  { id:'g1', name:'Emergency fund',        target:10000, saved:7250, note:'6 months of essentials, kept in a high-yield savings account' },
  { id:'g2', name:'Family vacation — Bali',target:2800,  saved:1850, note:'Flights + 7 nights, aiming to book by February' },
  { id:'g3', name:'New car down payment',  target:6000,  saved:3400, note:'Replacing the 2014 sedan next summer' },
  { id:'g4', name:'Kids\u2019 college fund', target:5000,  saved:1200, note:'$100 a month, auto-transfer on the 2nd' }
];

function seedMonth(ym){
  var p = ym.split('-'), y = +p[0], m = +p[1];
  var rng = mulberry32(y*100 + m*7 + 11);
  var txs = [], n = 0;
  function add(day, desc, cat, amount, type){
    txs.push({ id: ym + '-' + (++n), date: ym + '-' + String(day).padStart(2,'0'),
      desc: desc, cat: cat, amount: amount, type: type || 'expense' });
  }
  /* income */
  add(1,  'Salary — Maya Alvarez (teacher)', 'income', 3400, 'income');
  add(15, 'Salary — Daniel Alvarez (electrician)', 'income', 2150, 'income');
  add(20, 'Freelance — Maya, weekend tutoring', 'income', amt(rng, 240, 420), 'income');
  /* savings transfer, 2nd of the month */
  add(2, 'Transfer to savings', 'savings', SAVINGS_MONTHLY, 'expense');
  /* fixed bills as transactions */
  BILLS.forEach(function(b){
    var a = b.amount;
    if (b.id === 'electric') a = amt(rng, 82, 118);
    if (b.id === 'water') a = amt(rng, 46, 63);
    add(b.due, b.name, b.cat, a, 'expense');
  });
  /* variable spending */
  var dim = daysInMonth(ym);
  var i, day;
  for (i = 0; i < 9; i++){ day = 2 + Math.floor(rng()*(dim-3)); add(day, pick(rng, MERCHANTS.groceries), 'groceries', amt(rng, 48, 118)); }
  for (i = 0; i < 3; i++){ day = 3 + Math.floor(rng()*(dim-4)); add(day, pick(rng, MERCHANTS.dining), 'dining', amt(rng, 18, 52)); }
  for (i = 0; i < 3; i++){ day = 2 + Math.floor(rng()*(dim-3)); add(day, pick(rng, MERCHANTS.transport), 'transport', amt(rng, 26, 58)); }
  for (i = 0; i < 2; i++){ day = 4 + Math.floor(rng()*(dim-5)); add(day, pick(rng, MERCHANTS.entertainment), 'entertainment', amt(rng, 22, 64)); }
  for (i = 0; i < 3; i++){ day = 2 + Math.floor(rng()*(dim-3)); add(day, pick(rng, MERCHANTS.kids), 'kids', amt(rng, 14, 58)); }
  for (i = 0; i < 2; i++){ day = 3 + Math.floor(rng()*(dim-4)); add(day, pick(rng, MERCHANTS.household), 'household', amt(rng, 18, 72)); }
  if (rng() < 0.8) add(6 + Math.floor(rng()*20), pick(rng, MERCHANTS.health), 'health', amt(rng, 16, 88));
  add(5 + Math.floor(rng()*20), pick(rng, MERCHANTS.clothing), 'clothing', amt(rng, 24, 96));
  add(4 + Math.floor(rng()*20), pick(rng, MERCHANTS.personal), 'personal', amt(rng, 15, 62));
  if (rng() < 0.6) add(9 + Math.floor(rng()*15), pick(rng, MERCHANTS.subscriptions), 'subscriptions', amt(rng, 9, 16));
  txs.sort(function(a,b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return txs;
}
function seedState(){
  var txs = [], ym = FIRST_MONTH;
  while (ym <= LAST_MONTH){ txs = txs.concat(seedMonth(ym)); ym = shiftMonth(ym, 1); }
  var budgets = {}; CATS.forEach(function(c){ budgets[c.id] = c.budget; });
  var goals = GOALS_SEED.map(function(g){ return { id:g.id, name:g.name, target:g.target, saved:g.saved, note:g.note }; });
  var paid = {};
  /* rent, streaming, gym and music are already paid this month; the rest are due */
  ['rent','stream','gym','music','electric','water','internet','mobile'].forEach(function(id){ paid['2026-11|' + id] = true; });
  return { txs: txs, budgets: budgets, goals: goals, paid: paid };
}

/* ---------- state ---------- */
var state;
try { state = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch(e){ state = null; }
if (!state || !state.txs || !state.budgets){ state = seedState(); save(); }
function save(){ try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch(e){} }

var currentMonth = '2026-11';
var txFilter = { cat:'all', q:'', type:'all' };

function monthTxs(ym){
  return state.txs.filter(function(t){ return t.date.slice(0,7) === ym; });
}
function monthTotals(ym){
  var t = { income:0, spent:0, saved:0, byCat:{} };
  CATS.forEach(function(c){ t.byCat[c.id] = 0; });
  monthTxs(ym).forEach(function(x){
    if (x.type === 'income'){ t.income += x.amount; }
    else if (x.cat === 'savings'){ t.saved += x.amount; }
    else { t.spent += x.amount; if (t.byCat[x.cat] !== undefined) t.byCat[x.cat] += x.amount; }
  });
  t.remaining = t.income - t.spent - t.saved;
  t.budgetTotal = CATS.reduce(function(s,c){ return s + (state.budgets[c.id]||0); }, 0);
  return t;
}
function budgetStatus(ym){
  var tot = monthTotals(ym);
  return CATS.map(function(c){
    var b = state.budgets[c.id] || 0, s = tot.byCat[c.id] || 0;
    return { cat:c, budget:b, spent:s, left:b - s, pct: b > 0 ? s/b : 0 };
  });
}
function daysElapsed(ym){
  if (ym === ymOf(TODAY)) return TODAY.getDate();
  if (ym < ymOf(TODAY)) return daysInMonth(ym);
  return 0;
}
function nextTxId(){ return 'u' + Date.now().toString(36) + Math.floor(Math.random()*999); }

/* ---------- charts (canvas, no libraries) ---------- */
function setupCanvas(cv, w, h){
  var dpr = window.devicePixelRatio || 1;
  cv.width = w*dpr; cv.height = h*dpr; cv.style.width = w+'px'; cv.style.height = h+'px';
  var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); return ctx;
}
function drawDonut(cv, slices, centerLabel, centerValue){
  var ctx = setupCanvas(cv, 210, 210), cx = 105, cy = 105, r = 82, ir = 52;
  var total = slices.reduce(function(s,x){ return s + x.value; }, 0) || 1;
  var a = -Math.PI/2;
  slices.forEach(function(s){
    var sweep = s.value/total * Math.PI*2;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a, a+sweep); ctx.closePath();
    ctx.fillStyle = s.color; ctx.fill(); a += sweep;
  });
  ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI*2); ctx.fillStyle = '#fffdf8'; ctx.fill();
  ctx.fillStyle = '#6b7568'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(centerLabel, cx, cy-6);
  ctx.fillStyle = '#1d2a20'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(centerValue, cx, cy+14);
}
function drawBars(cv, labels, a, b, aLabel, bLabel){
  var W = 560, H = 210, padL = 46, padB = 26, padT = 14;
  var ctx = setupCanvas(cv, W, H);
  var max = Math.max.apply(null, a.concat(b)) * 1.12 || 1;
  var gw = (W - padL - 14) / labels.length, bw = Math.min(20, (gw-14)/2);
  ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#6b7568';
  for (var g = 0; g <= 4; g++){
    var y = padT + (H-padB-padT) * (1 - g/4), v = max*g/4;
    ctx.fillText('$' + Math.round(v).toLocaleString(), padL-8, y+4);
    ctx.strokeStyle = '#eee9da'; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W-8, y); ctx.stroke();
  }
  labels.forEach(function(lb, i){
    var x0 = padL + i*gw + (gw - bw*2 - 6)/2;
    var h1 = (H-padB-padT) * a[i]/max, h2 = (H-padB-padT) * b[i]/max;
    ctx.fillStyle = '#166534'; ctx.fillRect(x0, H-padB-h1, bw, h1);
    ctx.fillStyle = '#d97706'; ctx.fillRect(x0+bw+6, H-padB-h2, bw, h2);
    ctx.fillStyle = '#6b7568'; ctx.textAlign = 'center';
    ctx.fillText(lb, padL + i*gw + gw/2, H-8);
  });
  ctx.textAlign = 'left'; ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#166534'; ctx.fillText('■ ' + aLabel, W-190, 12);
  ctx.fillStyle = '#d97706'; ctx.fillText('■ ' + bLabel, W-110, 12);
}

/* ---------- shared bits ---------- */
function catOptions(sel){
  var h = '<option value="all">All categories</option>';
  CATS.forEach(function(c){ h += '<option value="'+c.id+'"'+(sel===c.id?' selected':'')+'>'+c.name+'</option>'; });
  return h;
}
function txRow(t){
  var c = CAT_BY_ID[t.cat];
  var cls = t.type === 'income' ? 'up' : '';
  var amtHtml = (t.type === 'income' ? '+' : '−') + money(t.amount).slice(0);
  return '<tr><td class="num">'+esc(t.date)+'</td><td><strong>'+esc(t.desc)+'</strong><br><span class="cat">'+
    (t.type==='income' ? 'Income' : (c ? c.name : (t.cat === 'savings' ? 'Savings' : esc(t.cat)))) +'</span></td>'+
    '<td class="amt num '+cls+'">'+(t.type==='income'?'+':'−')+money(t.amount)+'</td>'+
    '<td><button type="button" class="rowbtn" data-action="edit-tx" data-id="'+t.id+'">Edit</button>'+
    '<button type="button" class="rowbtn danger" data-action="del-tx" data-id="'+t.id+'">Delete</button></td></tr>';
}
function kpiCard(label, value, sub, pill){
  return '<div class="card"><div class="label">'+label+'</div><div class="value num">'+value+'</div>'+
    '<div class="sub">'+sub+(pill ? ' ' + pill : '')+'</div></div>';
}

/* ---------- dashboard ---------- */
function viewDashboard(){
  var tot = monthTotals(currentMonth);
  var el = daysElapsed(currentMonth), dim = daysInMonth(currentMonth);
  var pace = el > 0 ? tot.spent / el * dim : 0;
  var over = budgetStatus(currentMonth).filter(function(b){ return b.pct > 1; });
  var bs = budgetStatus(currentMonth).slice().sort(function(a,b){ return b.spent - a.spent; });
  var top = bs.slice(0, 6);
  var recent = monthTxs(currentMonth).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).slice(0, 8);
  var dueSoon = BILLS.filter(function(b){ return !state.paid[currentMonth+'|'+b.id]; })
    .sort(function(a,b){ return a.due - b.due; }).slice(0, 5);
  var goalTop = state.goals.slice().sort(function(a,b){ return (b.saved/b.target) - (a.saved/a.target); })[0];
  var savedPct = Math.round(tot.saved / (tot.income || 1) * 100);
  var months = [], inc = [], exp = [];
  for (var i = 5; i >= 0; i--){ var ym = shiftMonth(currentMonth, -i); months.push(MONTHS[+ym.slice(5,7)-1].slice(0,3));
    var tt = monthTotals(ym); inc.push(Math.round(tt.income)); exp.push(Math.round(tt.spent)); }

  var h = '<h1>Good evening, Alvarez family</h1>' +
    '<p class="lede">Here is where the household stands in ' + monthLabel(currentMonth) + ': what came in, what went out, what is left, and what is due next.</p>';
  if (over.length){
    h += '<div class="insight amber"><strong>Heads up:</strong> ' + over.map(function(b){ return b.cat.name + ' is ' + money0(b.spent - b.budget) + ' over its ' + money0(b.budget) + ' budget'; }).join('; ') + '. See <a href="#/budgets">Budgets</a> to adjust or move money between categories.</div>';
  } else {
    h += '<div class="insight"><strong>On track:</strong> every category is inside its budget so far in ' + monthLabel(currentMonth) + '. ' + money0(tot.remaining) + ' is still unspent after savings.</div>';
  }
  h += '<div class="kpi">' +
    kpiCard('Income · ' + monthLabel(currentMonth), money0(tot.income), 'Salaries $5,550 + freelance ' + money0(tot.income - 5550)) +
    kpiCard('Spent', money0(tot.spent), 'Across ' + monthTxs(currentMonth).filter(function(t){return t.type!=='income';}).length + ' transactions', over.length ? '<span class="pill red">'+over.length+' over budget</span>' : '<span class="pill green">within budget</span>') +
    kpiCard('Saved', money0(tot.saved), savedPct + '% of income · $600 auto-transfer on the 2nd') +
    kpiCard('Remaining', money0(tot.remaining), 'Left to spend or save before Dec 1', tot.remaining < 0 ? '<span class="pill red">overspent</span>' : '<span class="pill green">healthy</span>') +
    '</div>';

  h += '<div class="grid g32"><div class="card"><h2>Where the money went <span class="small">by category</span></h2>' +
    '<div class="donut-wrap"><canvas id="donut" width="210" height="210" role="img" aria-label="Donut chart of spending by category"></canvas>' +
    '<ul class="legend">' + top.map(function(b){
      return '<li><span><span class="cat-dot" style="background:'+b.cat.color+'"></span>'+b.cat.name+'</span><strong class="num">'+money0(b.spent)+'</strong></li>';
    }).join('') + '<li><span>Everything else</span><strong class="num">'+money0(tot.spent - top.reduce(function(s,b){return s+b.spent;},0))+'</strong></li></ul></div>' +
    '<p class="pace">Spending pace: <b>'+money0(tot.spent / Math.max(el,1))+' a day</b> over ' + el + ' days — at this pace the month ends near <b>'+money0(pace)+'</b>, vs a ' + money0(tot.budgetTotal) + ' budget.</p></div>' +
    '<div class="card"><h2>Income vs spending <span class="small">last 6 months</span></h2>' +
    '<canvas id="bars" width="560" height="210" role="img" aria-label="Bar chart of income versus spending for the last six months" style="max-width:100%"></canvas>' +
    '<p class="pace">November is the strongest month yet: income ' + money0(tot.income) + ' against ' + money0(tot.spent) + ' spent.</p></div></div>';

  h += '<div class="grid g32" style="margin-top:16px"><div class="card"><h2>Recent transactions <span class="small"><a href="#/transactions">See all →</a></span></h2>' +
    '<table><thead><tr><th>Date</th><th>Description</th><th class="amt">Amount</th><th></th></tr></thead><tbody>' +
    recent.map(txRow).join('') + '</tbody></table></div>' +
    '<div><div class="card"><h2>Bills coming up</h2>' +
    (dueSoon.length ? dueSoon.map(function(b){
      var late = b.due < el;
      return '<div class="bill"><div class="due'+(late?' late':'')+'">'+b.due+'</div><div class="info"><strong>'+esc(b.name)+'</strong><span>Due ' + monthLabel(currentMonth) + ' ' + b.due + (late ? ' · overdue' : '') + '</span></div><div class="amt"><b class="num">'+money(b.amount)+'</b><button type="button" class="rowbtn" data-action="pay-bill" data-id="'+b.id+'">Mark paid</button></div></div>';
    }).join('') : '<p class="muted">All bills for ' + monthLabel(currentMonth) + ' are paid. Nice work.</p>') +
    '<p class="small" style="margin-top:10px">' + BILLS.filter(function(b){ return state.paid[currentMonth+'|'+b.id]; }).length + ' of ' + BILLS.length + ' bills already paid in ' + monthLabel(currentMonth) + ' · <a href="#/bills">All bills &amp; recurring →</a></p></div>' +
    '<div class="card" style="margin-top:16px"><h2>Savings spotlight</h2>' +
    '<p style="margin:0 0 6px"><strong>'+esc(goalTop.name)+'</strong> — '+money0(goalTop.saved)+' of '+money0(goalTop.target)+'</p>' +
    '<div class="bar"><i style="width:'+Math.min(100, goalTop.saved/goalTop.target*100)+'%"></i></div>' +
    '<p class="small" style="margin:8px 0 0">'+money0(goalTop.target - goalTop.saved)+' to go · ' + Math.round(goalTop.saved/goalTop.target*100) + '% funded</p>' +
    '<p class="small"><a href="#/goals">All 4 savings goals →</a></p></div></div></div>';

  return { html: h, after: function(){
    drawDonut($('#donut'), top.map(function(b){ return { value: Math.round(b.spent), color: b.cat.color }; }), 'Spent', money0(tot.spent));
    drawBars($('#bars'), months, inc, exp, 'Income', 'Spent');
  }};
}

/* ---------- transactions ---------- */
function viewTransactions(){
  var list = monthTxs(currentMonth).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; });
  var f = txFilter;
  if (f.type !== 'all') list = list.filter(function(t){ return t.type === f.type; });
  if (f.cat !== 'all') list = list.filter(function(t){ return t.cat === f.cat; });
  if (f.q) list = list.filter(function(t){ return t.desc.toLowerCase().indexOf(f.q.toLowerCase()) !== -1; });
  var inc = list.filter(function(t){ return t.type==='income'; }).reduce(function(s,t){ return s+t.amount; },0);
  var out = list.filter(function(t){ return t.type!=='income'; }).reduce(function(s,t){ return s+t.amount; },0);

  var h = '<h1>Transactions</h1><p class="lede">Every dollar in and out in ' + monthLabel(currentMonth) + '. Add one, fix a typo, or delete a duplicate — the dashboard, budgets and report all update.</p>';
  h += '<div class="card" style="margin-bottom:16px"><h2>Add a transaction</h2>' +
    '<form id="tx-form"><div class="form-grid">' +
    '<div class="field"><label for="tx-date">Date</label><input id="tx-date" name="date" type="date" value="'+currentMonth+'-29" required></div>' +
    '<div class="field"><label for="tx-type">Type</label><select id="tx-type" name="type"><option value="expense">Expense</option><option value="income">Income</option></select></div>' +
    '<div class="field"><label for="tx-desc">Description</label><input id="tx-desc" name="desc" type="text" placeholder="e.g. GreenMart Supermarket" required maxlength="80"></div>' +
    '<div class="field"><label for="tx-cat">Category</label><select id="tx-cat" name="cat">' + CATS.map(function(c){ return '<option value="'+c.id+'">'+c.name+'</option>'; }).join('') + '<option value="savings">Savings transfer</option></select></div>' +
    '<div class="field"><label for="tx-amount">Amount ($)</label><input id="tx-amount" name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required></div>' +
    '<div class="field"><label>&nbsp;</label><button class="btn" type="submit">Add transaction</button></div>' +
    '</div><p class="small" id="tx-form-msg"></p></form></div>';

  h += '<div class="card"><h2>'+list.length+' transactions <span class="small">in '+money0(inc)+' · out '+money0(out)+'</span></h2>' +
    '<div class="toolbar">' +
    '<div class="field"><label for="f-q">Search</label><input id="f-q" type="search" placeholder="Search descriptions…" value="'+esc(f.q)+'"></div>' +
    '<div class="field"><label for="f-cat">Category</label><select id="f-cat">'+catOptions(f.cat)+'</select></div>' +
    '<div class="field"><label for="f-type">Type</label><select id="f-type"><option value="all"'+(f.type==='all'?' selected':'')+'>All</option><option value="expense"'+(f.type==='expense'?' selected':'')+'>Expenses</option><option value="income"'+(f.type==='income'?' selected':'')+'>Income</option></select></div>' +
    '</div>' +
    (list.length ? '<table><thead><tr><th>Date</th><th>Description</th><th class="amt">Amount</th><th><span class="hide-sm">Actions</span></th></tr></thead><tbody>' + list.map(txRow).join('') + '</tbody></table>'
      : '<div class="empty">No transactions match these filters. <button type="button" class="linklike" data-action="clear-filters">Clear filters</button></div>') +
    '</div>';
  return { html: h, after: function(){
    $('#tx-form').addEventListener('submit', function(ev){
      ev.preventDefault();
      var fd = new FormData(ev.target);
      var t = { id: nextTxId(), date: String(fd.get('date')), desc: String(fd.get('desc')).trim(),
        cat: String(fd.get('cat')), amount: Math.round(parseFloat(fd.get('amount'))*100)/100, type: String(fd.get('type')) };
      if (!t.desc || !(t.amount > 0)){ $('#tx-form-msg').textContent = 'Please fill in a description and an amount over $0.'; return; }
      state.txs.push(t); save();
      if (t.date.slice(0,7) !== currentMonth) currentMonth = t.date.slice(0,7);
      render();
      var m = $('#tx-form-msg'); if (m) m.textContent = 'Added: ' + t.desc + ' — ' + money(t.amount) + '.';
    });
    $('#f-q').addEventListener('input', function(ev){ txFilter.q = ev.target.value; var pos = ev.target.selectionStart; render(false); var nq = $('#f-q'); if (nq){ nq.focus(); nq.setSelectionRange(pos, pos); } });
    $('#f-cat').addEventListener('change', function(ev){ txFilter.cat = ev.target.value; render(false); });
    $('#f-type').addEventListener('change', function(ev){ txFilter.type = ev.target.value; render(false); });
  }};
}

/* ---------- budgets ---------- */
function viewBudgets(){
  var tot = monthTotals(currentMonth);
  var bs = budgetStatus(currentMonth);
  var spentAll = tot.spent, budgetAll = tot.budgetTotal;
  var over = bs.filter(function(b){ return b.pct > 1; });
  var h = '<h1>Budgets — ' + monthLabel(currentMonth) + '</h1>' +
    '<p class="lede">One monthly limit per category. Tap a budget amount to change it; the bar and the dashboard follow immediately.</p>';
  h += '<div class="statline" style="margin-bottom:16px"><span>Total budget <b class="num">'+money0(budgetAll)+'</b></span><span>Spent so far <b class="num">'+money0(spentAll)+'</b></span><span>Left in all budgets <b class="num">'+money0(budgetAll - spentAll)+'</b></span><span>Categories over budget <b class="num '+(over.length?'down':'up')+'">'+over.length+' of '+bs.length+'</b></span></div>';
  h += '<div class="card"><h2>Category budgets</h2>' +
    bs.slice().sort(function(a,b){ return b.pct - a.pct; }).map(function(b){
      var cls = b.pct > 1 ? 'red' : b.pct > 0.85 ? 'amber' : '';
      var tag = b.pct > 1 ? '<span class="pill red">over by '+money0(b.spent - b.budget)+'</span>'
        : b.pct > 0.85 ? '<span class="pill amber">almost there</span>' : '<span class="pill green">'+money0(b.left)+' left</span>';
      return '<div class="bar-row" style="grid-template-columns:170px 1fr 210px"><span><span class="cat-dot" style="background:'+b.cat.color+'"></span>'+b.cat.name+'</span>' +
        '<span><span class="bar"><i class="'+cls+'" style="width:'+Math.min(100, b.pct*100)+'%"></i></span>' +
        '<span class="small">'+money0(b.spent)+' of '+money0(b.budget)+' · '+Math.round(b.pct*100)+'%</span></span>' +
        '<span class="amt">'+tag+' <button type="button" class="rowbtn" data-action="edit-budget" data-id="'+b.cat.id+'">Edit budget</button></span></div>';
    }).join('') + '</div>';
  h += '<div class="grid g2" style="margin-top:16px"><div class="card"><h2>How the budgets are set</h2>' +
    '<p>Housing is the fixed rent. Groceries ($760) and transport ($290) are the two flexible ones the family watches most — last month groceries came in just under budget. The $600 savings transfer is separate from spending: it leaves the checking account on the 2nd, before anything else is spent.</p>' +
    '<p class="small">Tip: if a category keeps going over, move money from one with room instead of raising the total — the total stays honest that way.</p></div>' +
    '<div class="card"><h2>Budget vs actual</h2>' +
    '<table><thead><tr><th>Category</th><th class="amt">Budget</th><th class="amt">Actual</th><th class="amt">Difference</th></tr></thead><tbody>' +
    bs.slice().sort(function(a,b){ return (a.left) - (b.left); }).slice(0,6).map(function(b){
      return '<tr><td>'+b.cat.name+'</td><td class="amt num">'+money0(b.budget)+'</td><td class="amt num">'+money0(b.spent)+'</td><td class="amt num '+(b.left<0?'down':'up')+'">'+(b.left<0?'−':'+')+money0(Math.abs(b.left))+'</td></tr>';
    }).join('') + '</tbody></table><p class="small">Six tightest categories — smallest cushion first.</p></div></div>';
  return { html: h, after: function(){} };
}

/* ---------- goals ---------- */
function viewGoals(){
  var totalSaved = state.goals.reduce(function(s,g){ return s+g.saved; },0);
  var totalTarget = state.goals.reduce(function(s,g){ return s+g.target; },0);
  var h = '<h1>Savings goals</h1><p class="lede">'+money0(totalSaved)+' saved toward '+money0(totalTarget)+' across '+state.goals.length+' goals — '+Math.round(totalSaved/totalTarget*100)+'% of the way there. Add money whenever there is room left in the month.</p>';
  h += '<div class="grid g2"><div>' + state.goals.map(function(g){
    var pct = Math.round(g.saved/g.target*100);
    return '<div class="goal"><div class="goal-head"><strong>'+esc(g.name)+'</strong><span class="pill '+(pct>=100?'green':pct>=50?'amber':'grey')+'">'+pct+'%</span></div>' +
      '<div class="bar"><i style="width:'+Math.min(100,pct)+'%"></i></div>' +
      '<div class="goal-meta"><span><b class="num">'+money0(g.saved)+'</b> saved</span><span>Goal <b class="num">'+money0(g.target)+'</b></span><span><b class="num">'+money0(g.target-g.saved)+'</b> to go</span></div>' +
      '<p class="small" style="margin:8px 0 0">'+esc(g.note)+'</p>' +
      '<div class="goal-actions"><input type="number" min="1" step="1" placeholder="$ amount" aria-label="Amount to add to '+esc(g.name)+'" data-goal-amt="'+g.id+'">' +
      '<button type="button" class="btn small" data-action="add-goal" data-id="'+g.id+'">Add money</button>' +
      '<button type="button" class="btn small ghost" data-action="add-goal-50" data-id="'+g.id+'">+ $50</button>' +
      '<button type="button" class="rowbtn danger" data-action="del-goal" data-id="'+g.id+'">Remove goal</button></div></div>';
  }).join('') + '</div>' +
  '<div><div class="card"><h2>Start a new goal</h2>' +
  '<form id="goal-form"><div class="field"><label for="goal-name">What are you saving for?</label><input id="goal-name" name="name" type="text" placeholder="e.g. Christmas gifts" required maxlength="60"></div>' +
  '<div class="form-grid"><div class="field"><label for="goal-target">Target ($)</label><input id="goal-target" name="target" type="number" min="1" step="1" placeholder="500" required></div>' +
  '<div class="field"><label for="goal-saved">Already saved ($)</label><input id="goal-saved" name="saved" type="number" min="0" step="1" value="0"></div></div>' +
  '<div class="field"><label for="goal-note">Note</label><input id="goal-note" name="note" type="text" placeholder="e.g. $50 a month from January" maxlength="120"></div>' +
  '<button class="btn" type="submit">Create goal</button><p class="small" id="goal-form-msg"></p></form></div>' +
  '<div class="card" style="margin-top:16px"><h2>The savings habit</h2>' +
  '<p>The $600 monthly transfer runs on the 2nd — before groceries, before anything. That alone is $7,200 a year. On top of that, whatever is left unspent at month-end gets swept into the emergency fund.</p>' +
  '<p class="small">Emergency fund target: 6 months of essentials ($10,000). At the current pace it is fully funded in about 5 months.</p></div></div></div>';
  return { html: h, after: function(){
    $('#goal-form').addEventListener('submit', function(ev){
      ev.preventDefault();
      var fd = new FormData(ev.target);
      var g = { id: nextTxId(), name: String(fd.get('name')).trim(), target: Math.round(parseFloat(fd.get('target'))||0),
        saved: Math.round(parseFloat(fd.get('saved'))||0), note: String(fd.get('note')).trim() || 'New goal' };
      if (!g.name || !(g.target > 0)){ $('#goal-form-msg').textContent = 'Give the goal a name and a target over $0.'; return; }
      state.goals.push(g); save(); render();
    });
  }};
}

/* ---------- bills ---------- */
function viewBills(){
  var el = daysElapsed(currentMonth), dim = daysInMonth(currentMonth);
  var totalDue = BILLS.reduce(function(s,b){ return s + b.amount; }, 0);
  var paidSum = BILLS.filter(function(b){ return state.paid[currentMonth+'|'+b.id]; }).reduce(function(s,b){ return s+b.amount; },0);
  var firstDow = new Date(+currentMonth.slice(0,4), +currentMonth.slice(5,7)-1, 1).getDay();
  var cells = '';
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(d){ cells += '<div class="dow">'+d+'</div>'; });
  for (var i = 0; i < firstDow; i++) cells += '<div class="day other"></div>';
  for (var d = 1; d <= dim; d++){
    var bills = BILLS.filter(function(b){ return b.due === d; });
    var cls = 'day' + (d === TODAY.getDate() && currentMonth === ymOf(TODAY) ? ' today' : '');
    cells += '<div class="'+cls+'">'+d + bills.map(function(b){
      var paid = !!state.paid[currentMonth+'|'+b.id];
      return '<span class="mark'+(paid?' paid':'')+'" title="'+esc(b.name)+' — '+money(b.amount)+(paid?' (paid)':'')+'"></span><span class="amt">'+money0(b.amount)+'</span>';
    }).join('') + '</div>';
  }
  var h = '<h1>Bills &amp; recurring</h1><p class="lede">Everything that repeats every month, on the day it is due. Mark a bill paid and it moves out of the upcoming list — the amount is already in the transactions.</p>';
  h += '<div class="statline" style="margin-bottom:16px"><span>Recurring total <b class="num">'+money0(totalDue)+'</b> / month</span><span>Paid in '+monthLabel(currentMonth)+' <b class="num">'+money0(paidSum)+'</b></span><span>Still to pay <b class="num">'+money0(totalDue - paidSum)+'</b></span></div>';
  h += '<div class="grid g32"><div class="card"><h2>All recurring bills</h2>' +
    BILLS.slice().sort(function(a,b){ return a.due - b.due; }).map(function(b){
      var paid = !!state.paid[currentMonth+'|'+b.id];
      var late = !paid && b.due < el;
      return '<div class="bill"><div class="due'+(late?' late':'')+'">'+b.due+'</div><div class="info"><strong>'+esc(b.name)+'</strong><span>'+(CAT_BY_ID[b.cat]?CAT_BY_ID[b.cat].name:'')+' · due the '+b.due+'th of every month</span></div>' +
      '<div class="amt"><b class="num">'+money(b.amount)+'</b>' + (paid
        ? '<span class="pill green">Paid</span> <button type="button" class="rowbtn" data-action="unpay-bill" data-id="'+b.id+'">Undo</button>'
        : '<span class="pill '+(late?'red':'amber')+'">'+(late?'Overdue':'Due')+'</span> <button type="button" class="rowbtn" data-action="pay-bill" data-id="'+b.id+'">Mark paid</button>') + '</div></div>';
    }).join('') + '</div>' +
    '<div class="card"><h2>'+monthLabel(currentMonth)+' calendar</h2><div class="cal">'+cells+'</div>' +
    '<p class="small" style="margin-top:10px"><span class="cat-dot" style="background:#d97706"></span> bill due &nbsp; <span class="cat-dot" style="background:#16a34a"></span> paid</p>' +
    '<p class="small">Biggest day is the 1st: rent ($1,450) lands the same day Maya\u2019s salary arrives, so the account never runs low.</p></div></div>';
  return { html: h, after: function(){} };
}

/* ---------- reports ---------- */
function viewReports(){
  var tot = monthTotals(currentMonth);
  var bs = budgetStatus(currentMonth);
  var months = [], inc = [], exp = [];
  for (var i = 5; i >= 0; i--){ var ym = shiftMonth(currentMonth, -i); months.push(MONTHS[+ym.slice(5,7)-1].slice(0,3));
    var tt = monthTotals(ym); inc.push(Math.round(tt.income)); exp.push(Math.round(tt.spent)); }
  var avgSpent = Math.round(exp.reduce(function(s,v){return s+v;},0)/6);
  var avgIncome = Math.round(inc.reduce(function(s,v){return s+v;},0)/6);
  var biggest = monthTxs(currentMonth).filter(function(t){ return t.type!=='income'; })
    .slice().sort(function(a,b){ return b.amount - a.amount; }).slice(0,5);
  var spentCats = bs.filter(function(b){ return b.spent > 0; });
  var bestCat = spentCats.slice().sort(function(a,b){ return (a.spent/a.budget) - (b.spent/b.budget); })[0];
  var worstCat = bs.slice().sort(function(a,b){ return (b.spent/b.budget) - (a.spent/a.budget); })[0];
  var saveRate = Math.round((tot.saved + Math.max(tot.remaining,0)) / (tot.income||1) * 100);

  var h = '<h1>Monthly report — ' + monthLabel(currentMonth) + '</h1>' +
    '<p class="lede">The whole month on one page: income, spending, savings and the categories that moved the needle.</p>';
  h += '<div class="report-kpis">' +
    '<div class="box"><div class="label">Income</div><div class="value num">'+money0(tot.income)+'</div><div class="small">6-mo average '+money0(avgIncome)+'</div></div>' +
    '<div class="box"><div class="label">Spent</div><div class="value num">'+money0(tot.spent)+'</div><div class="small">6-mo average '+money0(avgSpent)+'</div></div>' +
    '<div class="box"><div class="label">Saved + left over</div><div class="value num">'+money0(tot.saved + Math.max(tot.remaining,0))+'</div><div class="small">Save rate '+saveRate+'% of income</div></div>' +
    '<div class="box"><div class="label">Remaining</div><div class="value num">'+money0(tot.remaining)+'</div><div class="small">After spending and savings</div></div></div>';
  h += '<div class="insight"><strong>What stood out:</strong> '+bestCat.cat.name+' was the most disciplined category ('+Math.round(bestCat.pct*100)+'% of budget used), while '+worstCat.cat.name+' ran hottest ('+Math.round(worstCat.pct*100)+'% of budget). The single biggest expense was '+esc(biggest[0].desc)+' at '+money(biggest[0].amount)+'.</div>';
  h += '<div class="grid g2"><div class="card"><h2>Income vs spending — 6 months</h2>' +
    '<canvas id="bars2" width="560" height="210" role="img" aria-label="Bar chart of income versus spending for the last six months" style="max-width:100%"></canvas>' +
    '<p class="pace">November spent '+money0(tot.spent - avgSpent)+' '+(tot.spent >= avgSpent ? 'more' : 'less')+' than the 6-month average, on '+money0(tot.income - avgIncome)+' '+(tot.income >= avgIncome ? 'more' : 'less')+' income.</p></div>' +
    '<div class="card"><h2>Spending by category</h2><table><thead><tr><th>Category</th><th class="amt">Spent</th><th class="amt">Budget</th><th class="amt">Share</th></tr></thead><tbody>' +
    bs.slice().sort(function(a,b){ return b.spent - a.spent; }).map(function(b){
      return '<tr><td><span class="cat-dot" style="background:'+b.cat.color+'"></span>'+b.cat.name+'</td><td class="amt num">'+money0(b.spent)+'</td><td class="amt num">'+money0(b.budget)+'</td><td class="amt num">'+Math.round(b.spent/(tot.spent||1)*100)+'%</td></tr>';
    }).join('') + '<tr><td><strong>Total spending</strong></td><td class="amt num"><strong>'+money0(tot.spent)+'</strong></td><td class="amt num"><strong>'+money0(tot.budgetTotal)+'</strong></td><td class="amt num"><strong>100%</strong></td></tr></tbody></table></div></div>';
  h += '<div class="grid g2" style="margin-top:16px"><div class="card"><h2>Biggest expenses</h2><table><thead><tr><th>Date</th><th>Description</th><th class="amt">Amount</th></tr></thead><tbody>' +
    biggest.map(function(t){ return '<tr><td class="num">'+esc(t.date)+'</td><td>'+esc(t.desc)+'</td><td class="amt num">'+money(t.amount)+'</td></tr>'; }).join('') +
    '</tbody></table></div>' +
    '<div class="card"><h2>Take this report with you</h2>' +
    '<p>Download the month\u2019s transactions as a CSV file — it opens in any spreadsheet, and it is the same data this page is built from.</p>' +
    '<div class="btnrow"><button type="button" class="btn" data-action="export-csv">Download CSV — '+monthLabel(currentMonth)+'</button>' +
    '<button type="button" class="btn ghost" onclick="window.print()">Print this report</button></div>' +
    '<p class="small" style="margin-top:12px">Report generated from '+monthTxs(currentMonth).length+' transactions in '+monthLabel(currentMonth)+' · HomeLedger keeps the data in this browser only.</p></div></div>';
  return { html: h, after: function(){ drawBars($('#bars2'), months, inc, exp, 'Income', 'Spent'); } };
}

/* ---------- routing & actions ---------- */
var VIEWS = { '': viewDashboard, '/': viewDashboard, '/transactions': viewTransactions,
  '/budgets': viewBudgets, '/goals': viewGoals, '/bills': viewBills, '/reports': viewReports };
var NAVS = { '': 'dashboard', '/': 'dashboard', '/transactions': 'transactions',
  '/budgets': 'budgets', '/goals': 'goals', '/bills': 'bills', '/reports': 'reports' };

function render(keepFocus){
  var path = (location.hash || '#/').slice(1);
  var fn = VIEWS[path] || viewDashboard;
  var out = fn();
  $('#view').innerHTML = out.html;
  document.querySelectorAll('[data-nav]').forEach(function(a){
    a.classList.toggle('active', a.getAttribute('data-nav') === (NAVS[path] || 'dashboard'));
  });
  $('#month-label').textContent = monthLabel(currentMonth);
  if (out.after) out.after();
  window.__shotReady = true;
}

document.addEventListener('click', function(ev){
  var el = ev.target.closest('[data-action]');
  if (!el) return;
  var action = el.getAttribute('data-action'), id = el.getAttribute('data-id');
  if (action === 'pay-bill'){ state.paid[currentMonth+'|'+id] = true; save(); render(); }
  if (action === 'unpay-bill'){ delete state.paid[currentMonth+'|'+id]; save(); render(); }
  if (action === 'del-tx'){
    var t = state.txs.find(function(x){ return x.id === id; });
    if (t && confirm('Delete "' + t.desc + '" (' + money(t.amount) + ')?')){ state.txs = state.txs.filter(function(x){ return x.id !== id; }); save(); render(); }
  }
  if (action === 'edit-tx'){
    var tx = state.txs.find(function(x){ return x.id === id; });
    if (!tx) return;
    var nd = prompt('Description', tx.desc); if (nd === null) return;
    var na = prompt('Amount ($)', String(tx.amount)); if (na === null) return;
    var v = Math.round(parseFloat(na)*100)/100;
    if (nd.trim() && v > 0){ tx.desc = nd.trim(); tx.amount = v; save(); render(); }
  }
  if (action === 'edit-budget'){
    var cur = state.budgets[id];
    var nb = prompt('Monthly budget for ' + (CAT_BY_ID[id]?CAT_BY_ID[id].name:id) + ' ($)', String(cur));
    if (nb === null) return;
    var bv = Math.round(parseFloat(nb));
    if (bv >= 0){ state.budgets[id] = bv; save(); render(); }
  }
  if (action === 'add-goal' || action === 'add-goal-50'){
    var g = state.goals.find(function(x){ return x.id === id; });
    if (!g) return;
    var add = action === 'add-goal-50' ? 50 : Math.round(parseFloat((document.querySelector('[data-goal-amt="'+id+'"]')||{}).value || '0'));
    if (add > 0){ g.saved += add; save(); render(); }
  }
  if (action === 'del-goal'){
    var gg = state.goals.find(function(x){ return x.id === id; });
    if (gg && confirm('Remove the goal "' + gg.name + '"?')){ state.goals = state.goals.filter(function(x){ return x.id !== id; }); save(); render(); }
  }
  if (action === 'clear-filters'){ txFilter = { cat:'all', q:'', type:'all' }; render(); }
  if (action === 'export-csv'){
    var rows = [['Date','Description','Category','Type','Amount']];
    monthTxs(currentMonth).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).forEach(function(t){
      rows.push([t.date, '"' + t.desc.replace(/"/g,'""') + '"', t.cat, t.type, t.amount.toFixed(2)]);
    });
    var blob = new Blob([rows.map(function(r){ return r.join(','); }).join('\n')], { type:'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'homeledger-' + currentMonth + '.csv'; a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
  }
});

$('#month-prev').addEventListener('click', function(){
  if (currentMonth > FIRST_MONTH){ currentMonth = shiftMonth(currentMonth, -1); render(); }
});
$('#month-next').addEventListener('click', function(){
  if (currentMonth < LAST_MONTH){ currentMonth = shiftMonth(currentMonth, 1); render(); }
});
$('#reset-data').addEventListener('click', function(){
  if (confirm('Reset HomeLedger to the original demo data? Your changes will be lost.')){
    localStorage.removeItem(STORE_KEY); state = seedState(); save(); currentMonth = '2026-11'; render();
  }
});
window.addEventListener('hashchange', function(){ render(); });
render();
