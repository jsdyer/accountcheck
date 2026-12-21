import {offerExample, offerLengths, limits} from './config.mjs';
import {FieldError, offerCheck, offerEnd} from './model.mjs';

const byId = id => document.getElementById(id);
const fields = [...byId('inputs').querySelectorAll('input,select')];
const money = new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const signed = new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',signDisplay:'exceptZero'});
const percent = new Intl.NumberFormat('en-CA',{maximumFractionDigits:4});
const day = new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const cash = cents => money.format(cents/100);
const rate = pct => percent.format(pct) + '%';
const plural = n => n + (n===1 ? ' day' : ' days');
const write = (id, text) => { byId(id).textContent = text; };

function sensitivity(result) {
  const table = byId('cases');
  table.tHead.replaceChildren();
  table.tBodies[0].replaceChildren();
  const header = table.tHead.insertRow();
  function heading(row, scope, label) {
    const th = document.createElement('th');
    th.scope = scope;
    th.textContent = label;
    row.appendChild(th);
  }
  heading(header,'col','Amount');
  for (const apr of result.rates) heading(header,'col',rate(apr));
  for (const {cents,nets} of result.scenarios) {
    const row = table.tBodies[0].insertRow();
    heading(row,'row',cash(cents).replace(/\.00$/,''));
    nets.forEach((net,i) => {
      const cell = row.insertCell();
      cell.textContent = signed.format(net/100);
      if (cents === result.amount && result.rates[i] === result.promoRate) {
        cell.setAttribute('aria-current','true');
      }
    });
  }
}

function showAfter(input, result) {
  const regular = Number(input.regularRate);
  const stay = Number(input.stayRate);
  const {at30,at90,catchUp} = result.after;
  write('after-rates','After expiry, the full '+cash(result.amount)+' earns '+rate(regular)+
    ' versus '+rate(stay)+' if you stayed. Totals include the promo and fees.');
  for (const [id,total] of [['day30',at30],['day90',at90]]) {
    write(id,total === 0 ? 'Even' : cash(Math.abs(total)) + (total > 0 ? ' ahead' : ' behind'));
    byId(id).dataset.direction = total > 0 ? 'gain' : total < 0 ? 'loss' : 'even';
  }
  let summary;
  if (catchUp !== null) {
    const crossing = new Date(input.end);
    crossing.setUTCDate(crossing.getUTCDate()+catchUp);
    const date = crossing.getUTCFullYear() <= 9999 ? ' ('+day.format(crossing)+')' : '';
    summary = 'The '+cash(result.net)+' gain disappears '+plural(catchUp)+' after expiry'+date+'.';
  } else if (regular === stay) {
    summary = 'Both accounts pay the same rate after expiry, so the difference holds steady.';
  } else if (regular > stay) {
    summary = 'After expiry, the higher regular rate works in favour of moving.';
  } else {
    summary = 'Moving has no lead at expiry. Staying earns more each day after that.';
  }
  write('catch-up',summary);
}

function show(input, result) {
  const {net, days, earning, delay, eligible, amount, minimumRate} = result;
  const change = net === 0 ? 'Moving and staying break even' : net > 0 ? 'more by moving' : 'less by moving';
  write('net',cash(Math.abs(net)));
  write('outcome',change + ' after fees, before tax');
  write('jump', net === 0 ? 'Break even · See details ↓' : cash(Math.abs(net))+' '+change+' ↓');
  write('period',plural(days) + ' through ' + day.format(new Date(input.end)));
  write('move',cash(result.move));
  write('cost',cash(result.fees));
  write('stay',cash(result.stay));
  byId('lost').style.width = (delay/days*100)+'%';
  write('timing',plural(delay)+' in transit · '+plural(earning)+' earning interest');
  write('split', !earning ? '' : amount===eligible ? 'The entire '+cash(amount)+' qualifies for '+rate(result.promoRate)+'.' :
    cash(eligible)+' qualifies for '+rate(result.promoRate)+'. '+cash(amount-eligible)+' earns '+rate(Number(input.regularRate))+'.');
  const threshold = !earning ? 'There are no earning days left.' :
    !eligible ? 'No dollars qualify, so changing the promo rate has no effect.' :
    minimumRate == null ? 'Even a '+rate(limits.rate)+' promo falls short.' :
    'Moving matches or beats staying at '+rate(minimumRate)+' or higher.';
  write('threshold',threshold);
  sensitivity(result);
  showAfter(input,result);
  byId('after').hidden = byId('breakdown').hidden = byId('variants').hidden = false;
  byId('print').disabled = false;
}

function refresh(setDays) {
  byId('gap').hidden = byId('eligibility').value !== 'new';
  byId('excluded').disabled = byId('gap').hidden;
  for (const field of fields) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-errormessage');
  }
  write('error','');
  try {
    if (setDays) byId('end').value = offerEnd(byId('start').value,setDays);
    const input = Object.fromEntries(fields.map(field => [field.id,field.value]));
    show(input,offerCheck(input));
  } catch (error) {
    if (!(error instanceof FieldError)) throw error;
    const field = byId(error.field);
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-errormessage','error');
    const label = field.labels[0].firstChild.textContent.trim();
    write('error',label+' — '+error.message);
    write('jump','Check '+label.toLowerCase()+' ↓');
    byId('jump').href = '#'+error.field;
    write('period','Comparison paused');
    write('net','');
    write('outcome',label+' — '+error.message);
    byId('after').hidden = byId('breakdown').hidden = byId('variants').hidden = true;
    byId('print').disabled = true;
    return;
  }
  byId('jump').href = '#receipt';
}

function reset() {
  for (const [id,value] of Object.entries(offerExample)) byId(id).value = value;
  refresh();
}

for (const duration of offerLengths) {
  const button = document.createElement('button');
  button.textContent = plural(duration);
  button.addEventListener('click',()=>refresh(duration));
  byId('lengths').appendChild(button);
}
byId('inputs').addEventListener('input',()=>refresh());
byId('reset').addEventListener('click',reset);
byId('print').addEventListener('click',()=>window.print());
byId('share').addEventListener('click',async () => {
  const url = document.querySelector('link[rel="canonical"]')?.href || location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    write('copied','Link copied. It opens the example without your entries.');
  } catch {
    write('copied','Copy this link to the example — '+url);
  }
});

reset();
byId('calculator').hidden = false;
