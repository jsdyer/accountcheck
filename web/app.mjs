import {quick, examples} from './config.mjs';
import {waiverCheck, compare, months, year, FieldError} from './model.mjs';

const $ = id => document.getElementById(id);
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const cad = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'});
const money = cents => cad.format(cents/100);
const pct = value => value.toLocaleString('en-CA',{maximumFractionDigits:4}) + '%';
const plural = (n,unit) => n + ' ' + unit + (n === 1 ? '' : 's');
const fields = {
  quick: [
    ['fund','Extra cash kept aside','$'], ['fee','Monthly fee','$'],
    ['gap','Annual rate gap','pts'], ['months','Months waived','count']
  ],
  usage: [
    ['average','Average balance','$'], ['low','Usual low','$'], ['debits','Debits per month','count'],
    ['dipMonth','Lower month','select'], ['dip','Low that month','$']
  ],
  plan: [
    ['fee','Monthly fee','$'], ['waiver','Waiver minimum','$','Never'],
    ['included','Debits included','count','Unlimited'], ['extraFee','Per extra debit','$'],
    ['rate','Regular rate','%'], ['term','Promo months','count'], ['promo','Promo rate','%']
  ]
};
const groups = new Map();

function createFields(group, prefix, definitions, accessiblePrefix='') {
  const controls = new Map();
  for (const [key, title, unit, placeholder] of definitions) {
    const wrap = node('label');
    if (accessiblePrefix) wrap.append(node('span',accessiblePrefix+' ','sr'));
    wrap.append(node('span',title));
    const container = node('span',undefined,'input');
    const input = node(unit === 'select' ? 'select' : 'input');
    input.id = prefix + key;
    input.autocomplete = 'off';
    if (unit === 'select') {
      input.add(new Option('None','0'));
      for (const n of months) input.add(new Option('Month '+n, String(n)));
    } else {
      input.type = 'text';
      input.inputMode = unit === 'count' ? 'numeric' : 'decimal';
      input.spellcheck = false;
      input.required = !placeholder;
      if (placeholder) input.placeholder = placeholder;
    }
    container.append(input);
    if (unit !== 'count' && unit !== 'select') {
      const sign = node('span',unit,'unit');
      if (unit === '$') container.prepend(sign);
      else container.append(sign);
    }
    const error = node('span',undefined,'error');
    error.id = input.id + '-error';
    input.setAttribute('aria-describedby',error.id);
    wrap.append(container,error);
    $(group+'-fields').append(wrap);
    controls.set(key,input);
  }
  if (group === 'a' || group === 'b') {
    const net = node('div',undefined,'plan-net');
    const amount = node('b');
    amount.id = group+'-subtotal';
    net.append(node('span','Year one net'),amount);
    $(group+'-fields').append(net);
  }
  groups.set(group,controls);
}
function fill(group, initial) {
  for (const [key,control] of groups.get(group)) control.value = initial[key];
}
function values(group) {
  const result = {};
  for (const [key,control] of groups.get(group)) {
    result[key] = control.value;
    control.removeAttribute('aria-invalid');
    $(control.id+'-error').textContent = '';
  }
  return result;
}
function showIssue(error, target) {
  if (!(error instanceof FieldError)) throw error;
  const input = $(error.field);
  input.setAttribute('aria-invalid','true');
  $(input.id+'-error').textContent = error.message;
  const label = input.closest('label').querySelector('span:not(.sr)').textContent;
  const plan = input.closest('fieldset')?.querySelector('legend')?.textContent;
  target.textContent = 'Check '+(plan ? plan+' · ' : '')+label.toLowerCase();
}

function verdict(el, net, a,b) {
  if (!net) {
    el.textContent='The two options break even';
    return;
  }
  const amount = node('strong', money(Math.abs(net)));
  el.replaceChildren(amount, node('span', (net>0?a:b)+' comes out ahead'));
}

// Each position is the same annual estimate under a different number of waived months.
const totals = [0,...months].map(count => {
  const tick = node('span');
  const bar = node('i');
  tick.append(bar,node('b',String(count)));
  $('outcomes').append(tick);
  return {tick,bar};
});
$('waiver-count').max = year;
$('waiver-count').oninput = event => {
  $('months').value = event.target.value;
  quickView();
};
function waiverStrip(input, q) {
  const options = totals.map((_,count) => waiverCheck({...input,months:String(count)}));
  const extent = Math.max(1,...options.map(item => Math.abs(item.net)));
  for (const [index, {tick,bar}] of totals.entries()) {
    const {net} = options[index];
    tick.dataset.direction = net < 0 ? 'loss' : net > 0 ? 'gain' : 'even';
    tick.classList.toggle('current',index === q.waived);
    bar.style.height = net ? Math.abs(net) / extent * 50 + '%' : '2px';
  }
  const value = plural(q.waived,'month') + ' waived';
  $('chosen').textContent = q.waived + ' of ' + year;
  $('waiver-count').value = q.waived;
  $('waiver-count').setAttribute('aria-valuetext',value + '. ' + $('quick-result').innerText.replace(/\n/g,' '));
}
function quickView() {
  try {
    const input = values('quick');
    const q = waiverCheck(input);
    $('quick-detail').hidden = $('quick-summary').hidden = false;
    $('miss').disabled = q.waived === 0;
    verdict($('quick-result'), q.net, 'The waiver', 'Earning interest');
    waiverStrip(input, q);
    for (const name of ['avoided','forgone']) {
      $(name).textContent = money(q[name]);
      $(name+'-bar').style.width = (100*q[name]/Math.max(q.avoided,q.forgone,1))+'%';
    }
    const threshold = q.breakEvenRate === null ? 'No extra balance, so there is no interest trade-off.' :
      'Break-even rate gap of ' + (q.breakEvenRate>0 && q.breakEvenRate < .005 ? 'under 0.01' : q.breakEvenRate.toLocaleString('en-CA',{minimumFractionDigits:2,maximumFractionDigits:2})) + ' percentage points.';
    $('threshold').textContent = threshold;
    $('months-needed').textContent = q.needed === null || q.needed > year ?
      'Even a full year of waivers falls short of the interest.' :
      q.needed === 0 ? 'There is no interest to make up.' :
      'You need '+plural(q.needed,'waived month')+' to match or beat the extra interest.';
    $('quick-formula').textContent = 'Fees saved = '+money(q.monthly)+' × '+q.waived+'. Interest = '+money(q.fund)+' × '+pct(q.gap)+'.';
  } catch (error) {
    showIssue(error,$('quick-result'));
    $('quick-detail').hidden = $('quick-summary').hidden = true;
    $('miss').disabled = true;
  }
}

function schedule(name, plan) {
  const table = node('table');
  const caption = table.createCaption();
  caption.textContent = name;
  const head = table.createTHead().insertRow();
  for (const label of ['Month','Rate','Interest','Fee','Debits','Net']) {
    const th = node('th',label);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const row of plan.rows) {
    const tr = body.insertRow();
    const number = node('th',String(row.month));
    number.scope = 'row';
    tr.append(number);
    tr.insertCell().textContent = pct(row.annual) + (row.promo?'*':'');
    tr.insertCell().textContent = money(row.earned);
    tr.insertCell().textContent = row.waived?'Waived':money(row.charge);
    tr.insertCell().textContent = money(row.debitFees);
    tr.insertCell().textContent = money(row.net);
  }
  const scroll = node('div',undefined,'scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('role','region');
  scroll.setAttribute('aria-label',name+' monthly amounts');
  scroll.append(table);
  return scroll;
}
const inspector = $('inspect-month');
for (const m of months) inspector.add(new Option('Month '+m,String(m)));
let lastProjection;
function inspectMonth() {
  if (!lastProjection) return;
  const selectedMonth = Number(inspector.value);
  $('prior').disabled = selectedMonth === 1;
  $('following').disabled = selectedMonth === year;
  const [a,b] = [lastProjection.a,lastProjection.b].map(plan=>plan.rows[selectedMonth-1]);
  const label = 'Month ' + selectedMonth;
  $('month-label').textContent = label;
  const tbody = $('month-lines').tBodies[0];
  tbody.replaceChildren();
  const entries = [
    ['Annual rate', row => pct(row.annual) + (row.promo ? '*' : '')],
    ['Interest', row => money(row.earned)],
    ['Account fee', row => row.waived ? 'Waived' : money(row.charge)],
    ['Extra debits', row => money(row.debitFees)],
    ['Net', row => money(row.net)]
  ];
  for (const [key,format] of entries) {
    const tr = tbody.insertRow();
    const th = node('th',key);
    th.scope = 'row';
    tr.append(th);
    tr.insertCell().textContent = format(a);
    tr.insertCell().textContent = format(b);
  }
  $('month-summary').textContent = label + ' net. Plan A ' + money(a.net) + ', Plan B ' + money(b.net) + '.';
  for (const table of $('schedules').querySelectorAll('tbody')) {
    for (const row of table.rows)
      row.classList.toggle('marked',row.sectionRowIndex === selectedMonth-1);
  }
}
inspector.onchange = inspectMonth;
for (const [id,step] of [['prior',-1],['following',1]]) {
  $(id).onclick = () => {
    inspector.value = String(Number(inspector.value) + step);
    inspectMonth();
    if ($(id).disabled) inspector.focus({preventScroll:true});
  };
}
function planView() {
  const input = {usage:values('usage'), a:values('a'), b:values('b')};
  $('dip').disabled = input.usage.dipMonth === '0';
  for (const key of ['a','b']) {
    $(key+'-waiver').disabled = Number(input[key].fee) === 0;
    $(key+'-extraFee').disabled = input[key].included.trim() === '';
    $(key+'-promo').disabled = Number(input[key].term) === 0;
  }
  try {
    const result = compare(input);
    $('plan-summary').hidden = $('breakdown').hidden = false;
    $('plan-result').nextElementSibling.hidden = false;
    verdict($('plan-result'),result.difference,'Plan A','Plan B');
    const explanations = [];
    for (const key of ['a','b']) {
      const p = result[key];
      $(key+'-subtotal').textContent = money(p.totals.net);
      for (const [field,value] of Object.entries(p.totals)) {
        $(key+'-'+field).textContent = money(value);
      }
      explanations.push('Plan '+key.toUpperCase()+' has '+plural(p.waived,'waived month')+' and '+plural(p.excess,'extra debit')+' per month.');
    }
    $('plan-detail').textContent = explanations.join(' ') + ' Rates are annual. An asterisk (*) marks a promotion. The debits column shows extra charges.';
    $('schedules').replaceChildren(schedule('Plan A',result.a),schedule('Plan B',result.b));
    lastProjection = result;
    inspectMonth();
  } catch (error) {
    lastProjection = undefined;
    showIssue(error,$('plan-result'));
    $('a-subtotal').textContent = $('b-subtotal').textContent = '—';
    $('plan-summary').hidden = $('breakdown').hidden = true;
    $('plan-result').nextElementSibling.hidden = true;
  }
}

function setView(mode) {
  for (const key of ['quick','plans']) {
    $(key).hidden = key !== mode;
    $(key+'-tab').setAttribute('aria-pressed',String(key===mode));
  }
}
function restoreQuick() {
  fill('quick',quick);
  quickView();
}
function loadExample() {
  inspector.value = '1';
  const sample = examples[$('scenario').selectedIndex];
  for (const group of ['usage','a','b']) fill(group,sample[group]);
  planView();
}
createFields('quick','',fields.quick);
createFields('usage','',fields.usage);
createFields('a','a-',fields.plan,'Plan A');
createFields('b','b-',fields.plan,'Plan B');
for (const example of examples) $('scenario').add(new Option(example.title));
restoreQuick();
loadExample();
$('quick-fields').addEventListener('input',quickView);
document.querySelector('.plan-fields').addEventListener('input', event => {
  if (event.target.id === 'dipMonth' && event.target.value !== '0') inspector.value = event.target.value;
  if (event.target.id !== 'scenario') planView();
});
$('miss').onclick = () => {
  $('months').value = Number($('months').value)-1;
  quickView();
};
$('restore-quick').onclick = restoreQuick;
$('load').onclick = loadExample;
$('print').onclick = () => window.print();
// Keep shared links on the selected calculator without including form data.
for (const mode of ['quick','plans']) {
  $(mode+'-tab').onclick = () => {
    setView(mode);
    const url = new URL(location.href);
    url.hash = mode === 'plans' ? 'plans' : '';
    history.replaceState(history.state,'',url);
  };
}
function linkedView() {
  if (!location.hash || ['#quick','#quick-result'].includes(location.hash)) setView('quick');
  if (['#plans','#plan-result','#breakdown'].includes(location.hash)) setView('plans');
}
document.querySelector('.switches').hidden = document.querySelector('.tools').hidden = false;
setView('quick');
linkedView();
window.addEventListener('hashchange',linkedView);
