import {limits, maxOfferDays} from './config.mjs';

export const year = 12;
export const months = Array.from({length:year}, (_,i) => i + 1);
const percentScale = 10000; // up to four decimals in the annual percentage
const divisor = 100 * percentScale;

export class FieldError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

// Keep money in integer cents. Round interest once per model period, half up.
// BigInt avoids losing a cent even at the upper end of the supported balances.
function interest(cents, rate, periods = 1) {
  const denominator = BigInt(divisor * periods);
  return Number((BigInt(cents) * BigInt(rate) + denominator / 2n) / denominator);
}

function scaled(value, key, maximum, digits, optional = false) {
  const text = String(value ?? '').trim();
  if (!text && optional) return null;
  const parsed = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!parsed || !(parsed[1] || parsed[2]) || (parsed[2]?.length ?? 0) > digits) {
    throw new FieldError(key, digits ? 'Use a number from 0 with up to ' + digits + ' decimal places. Use a dot and no commas.' : 'Enter a whole number from 0 to ' + maximum + '.');
  }
  const integer = Number(parsed[1] + (parsed[2] ?? '').padEnd(digits, '0'));
  if (!Number.isSafeInteger(integer) || integer > maximum * 10 ** digits) {
    throw new FieldError(key, 'Choose a number from 0 to ' + maximum + '.');
  }
  return integer;
}
const balance = (v,k,optional=false) => scaled(v,k,limits.balance,2,optional);
const fee = (v,k) => scaled(v,k,limits.fee,2);
const rate = (v,k) => scaled(v,k,limits.rate,4);
const term = (v,k) => scaled(v,k,year,0);

export function waiverCheck(input) {
  const fund = balance(input.fund,'fund');
  const monthly = fee(input.fee,'fee');
  const gap = rate(input.gap,'gap');
  const waived = term(input.months,'months');
  const avoided = monthly * waived;
  const forgone = interest(fund,gap);
  return {
    fund, monthly, gap:gap/percentScale, waived, avoided, forgone,
    net:avoided-forgone,
    breakEvenRate:fund ? 100*avoided/fund : null,
    needed:forgone === 0 ? 0 : monthly === 0 ? null : Math.ceil(forgone/monthly)
  };
}

function activity(input) {
  const average = balance(input.average,'average');
  const low = balance(input.low,'low');
  const debits = scaled(input.debits,'debits',limits.count,0);
  const dipMonth = term(input.dipMonth,'dipMonth');
  const dip = dipMonth ? balance(input.dip,'dip') : null;
  if (low > average) throw new FieldError('low','The lowest balance cannot exceed the average.');
  if (dipMonth && dip > low) throw new FieldError('dip','Enter a low balance no higher than your usual low.');
  return {average, low, debits, dipMonth, dip};
}

function terms(plan,prefix) {
  const monthly = fee(plan.fee,prefix+'fee');
  const waiver = monthly ? balance(plan.waiver,prefix+'waiver',true) : null;
  const included = scaled(plan.included,prefix+'included',limits.count,0,true);
  const extraFee = included === null ? 0 : fee(plan.extraFee,prefix+'extraFee');
  const standard = rate(plan.rate,prefix+'rate');
  const duration = term(plan.term,prefix+'term');
  const promo = duration ? rate(plan.promo,prefix+'promo') : null;
  return {monthly, waiver, included, extraFee, standard, duration, promo};
}

function projection(plan,usage) {
  const excess = plan.included === null ? 0 : Math.max(0,usage.debits - plan.included);
  const debitFees = excess * plan.extraFee;
  const rows = months.map(month => {
    const low = month === usage.dipMonth ? usage.dip : usage.low;
    const waived = plan.waiver !== null && low >= plan.waiver;
    const charge = waived ? 0 : plan.monthly;
    const promo = month <= plan.duration;
    const annual = promo ? plan.promo : plan.standard;
    const earned = interest(usage.average,annual,year);
    return {month, low, waived, promo, annual:annual/percentScale, charge,
            debitFees, earned, net:earned - charge - debitFees};
  });
  const totals = {earned:0, charge:0, debitFees:0, net:0};
  for (const row of rows) {
    for (const field of Object.keys(totals)) totals[field] += row[field];
  }
  return {rows, totals, waived:rows.filter(row => row.waived).length, excess};
}

export function compare(input) {
  const usage = activity(input.usage);
  const a = projection(terms(input.a,'a-'),usage);
  const b = projection(terms(input.b,'b-'),usage);
  return {a,b,usage, difference:a.totals.net - b.totals.net};
}

// Temporary savings offers. UTC calendar days keep DST and local time zones
// out of the calculation. Include the first and last days of the comparison.
const dayMs = 86400000;
function ordinal(date, key) {
  const millis = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(millis) ||
      new Date(millis).toISOString().slice(0,10) !== date || date.startsWith('0000')) {
    throw new FieldError(key, 'Choose a valid calendar date.');
  }
  return millis / dayMs;
}

export function offerEnd(start, days) {
  const last = new Date((ordinal(start,'start') + days - 1) * dayMs).toISOString();
  if (last.startsWith('+')) throw new FieldError('start','Choose an earlier start date.');
  return last.slice(0,10);
}

// Rates are ten-thousandths of a percentage point. Sum both tiers before
// rounding either account's total interest to whole cents, half up.
const dailyDivisor = BigInt(divisor * 365);
function dailyInterest(days, ...tiers) {
  const weighted = tiers.reduce((sum,[amount,apr]) => sum + BigInt(amount) * BigInt(apr), 0n);
  return Number((weighted * BigInt(days) + dailyDivisor / 2n) / dailyDivisor);
}

// Preserve the expiry totals. After expiry the whole transfer earns the regular
// rate. Round the cumulative rate difference once, so the projection is monotone.
function afterExpiry(net, amount, stayRate, regularRate) {
  const gap = regularRate - stayRate;
  const at = days => net + Math.sign(gap) * dailyInterest(days,[amount,Math.abs(gap)]);
  let catchUp = null;
  if (net > 0 && gap < 0) {
    // First whole day whose lost interest rounds to at least the expiry gain.
    const dailyLoss = BigInt(amount) * BigInt(-gap);
    const threshold = BigInt(net) * dailyDivisor - dailyDivisor / 2n;
    catchUp = Number((threshold + dailyLoss - 1n) / dailyLoss);
  }
  return {at30:at(30), at90:at(90), catchUp};
}

export function offerCheck(input) {
  const amount = balance(input.amount,'amount');
  if (!amount) throw new FieldError('amount','Enter at least $0.01 to compare.');
  const stayRate = rate(input.stayRate,'stayRate');
  const promoRate = rate(input.promoRate,'promoRate');
  const regularRate = rate(input.regularRate,'regularRate');
  const fees = fee(input.fees,'fees');
  const start = ordinal(input.start,'start');
  const days = ordinal(input.end,'end') - start + 1;
  if (days < 1 || days > maxOfferDays) {
    throw new FieldError('end','Choose a last day on or after the start, within ' + maxOfferDays + ' days inclusive.');
  }
  const delay = scaled(input.delay,'delay',days,0);
  const earning = days - delay;
  const excluded = input.eligibility === 'new' ? balance(input.excluded,'excluded') : 0;
  const cap = balance(input.cap,'cap',true) ?? Infinity;
  const eligibleFor = cents => Math.min(Math.max(0, cents - excluded), cap);
  const stayFor = cents => dailyInterest(days,[cents,stayRate]);
  function moveFor(cents,apr) {
    const eligible = eligibleFor(cents);
    return dailyInterest(earning,[eligible,apr],[cents-eligible,regularRate]);
  }
  const eligible = eligibleFor(amount);
  const stay = stayFor(amount);
  const move = moveFor(amount,promoRate);
  const net = move - stay - fees;

  // Find the lowest four-decimal rate that covers fees after cent rounding.
  const maxRate = limits.rate * percentScale;
  let minimumRate = null;
  if (eligible && earning && moveFor(amount,maxRate) >= stay + fees) {
    let lo = 0, hi = maxRate;
    while (lo < hi) {
      const mid = Math.floor((lo+hi)/2);
      if (moveFor(amount,mid) < stay + fees) lo = mid + 1;
      else hi = mid;
    }
    minimumRate = lo/percentScale;
  }

  // Apply the same dollar exclusion, remaining cap and flat fees to each case.
  const halfPoint = percentScale / 2;
  const rates = [...new Set([Math.max(0,promoRate-halfPoint), promoRate, Math.min(maxRate,promoRate+halfPoint)])];
  const balances = [...new Set([Math.max(1,Math.round(amount/2)), amount, Math.min(limits.balance*100,amount*2)])];
  const scenarios = balances.map(cents => ({
    cents, nets:rates.map(apr => moveFor(cents,apr) - stayFor(cents) - fees)
  }));
  return {amount, days, delay, earning, eligible, stay, move, fees, net, minimumRate,
    after:afterExpiry(net,amount,stayRate,regularRate),
    promoRate:promoRate/percentScale, rates:rates.map(x=>x/percentScale), scenarios};
}
