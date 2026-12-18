import test from 'node:test';
import assert from 'node:assert/strict';
import {compare, waiverCheck, FieldError} from '../web/model.mjs';
import {quick, examples} from '../web/config.mjs';

const base = () => structuredClone(examples[0]);
const issue = key => e => e instanceof FieldError && e.field === key;

test('annual fee trade-off, rate gap and exact break-even duration', () => {
  const q = waiverCheck(quick);
  assert.deepEqual([q.avoided,q.forgone,q.net,q.breakEvenRate,q.needed],[18000,12000,6000,4.5,8]);
  assert.equal(waiverCheck({...quick, months:'11'}).net,4500);
  assert.equal(waiverCheck({...quick, months:'8'}).net,0);
  assert.equal(waiverCheck({...quick, months:'7'}).net,-1500);
  assert.equal(waiverCheck({...quick, gap:'3.0001'}).needed,8);
  assert.equal(waiverCheck({...quick, gap:'3.0002'}).needed,9);
});

test('zero and half-cent outcomes', () => {
  assert.equal(waiverCheck({...quick, fund:0}).breakEvenRate,null);
  assert.equal(waiverCheck({...quick, fee:0}).needed,null);
  assert.equal(waiverCheck({...quick, fee:0, fund:0}).needed,0);
  assert.equal(waiverCheck({...quick,fund:'.5',gap:1}).forgone,1);
  assert.equal(waiverCheck({...quick,fund:0.49,gap:1}).forgone,0);
  assert.equal(waiverCheck({...quick,fee:'4.25',months:5}).avoided,2125);
});

test('reject malformed and out-of-range values before comparing', () => {
  for (const [key, values] of Object.entries({
    fee:['',null,'  ','-1','1.005','100000.01'], gap:['NaN','3.00001','101'],
    months:[-1,13,1.5], fund:['1e3','Infinity','4,000','<img>','100000001']
  })) {
    for (const item of values) assert.throws(()=>waiverCheck({...quick,[key]:item}),issue(key));
  }
});

test('each example balances at row, plan and difference levels', () => {
  for (const item of examples) {
    const result = compare(item);
    for (const plan of [result.a,result.b]) {
      assert.equal(plan.rows.length,12);
      plan.rows.forEach(row=>assert.equal(row.net,row.earned-row.charge-row.debitFees));
      for (const [key,value] of Object.entries(plan.totals)) {
        assert.equal(value,plan.rows.reduce((sum,row)=>sum+row[key],0));
      }
    }
    assert.equal(result.difference,result.a.totals.net-result.b.totals.net);
  }
});

test('waiver threshold is inclusive, until a single low day', () => {
  const input = base();
  const before = compare(input);
  assert.equal(before.a.waived,12);
  assert.equal(before.a.totals.charge,0);
  assert.equal(before.b.totals.charge,4800);
  assert.equal(before.difference,3000);
  input.usage.dipMonth='4';
  input.usage.dip='3999.99';
  const after = compare(input);
  assert.equal(after.a.waived,11);
  assert.equal(after.a.rows[3].charge,1500);
  assert.equal(after.a.rows[2].charge,0);
  assert.equal(after.difference,1500);
  assert.equal(after.b.totals.earned,before.b.totals.earned);
});

test('promo ends before the first regular month, fees never compound', () => {
  const input = base();
  const {b} = compare(input);
  assert.deepEqual(b.totals,{earned:9000,charge:4800,debitFees:7200,net:-3000});
  assert.equal(b.rows[2].annual,4.5);
  assert.equal(b.rows[3].annual,1.5);
  assert.equal(b.rows[2].net,500);
  assert.equal(b.rows[3].net,-500);
  input.b.term=12;
  assert.equal(compare(input).b.totals.earned,18000);
  input.b.term=0;
  assert.equal(compare(input).b.totals.earned,6000);
});

test('blank allowance is unlimited, zero allowance means every debit costs', () => {
  const input=base();
  input.a.extraFee=1.55;
  assert.equal(compare(input).a.excess,0);
  input.a.included='0';
  assert.equal(compare(input).a.totals.debitFees,18*155*12);
  input.a.included='18';
  assert.equal(compare(input).a.totals.debitFees,0);
  input.a.included='17';
  assert.equal(compare(input).a.totals.debitFees,155*12);
});

test('invalid fields are named, inactive fields are ignored', () => {
  for (const [group,key,bad] of [
      ['usage','low',4001],['usage','debits',-3],['usage','average',''],
      ['a','waiver','-1'],['b','extraFee',null],['b','included',1.1],['a','term',13],
      ['b','promo','-1'],['a','rate',-1]]) {
    const input=base();
    input[group][key]=bad;
    assert.throws(()=>compare(input),issue((group==='usage'?'':group+'-')+key));
  }
  const input=base();
  input.a.promo='-1';
  input.a.extraFee='';
  input.usage.dip=5000;
  assert.equal(compare(input).difference,3000);
  input.usage.dipMonth=2;
  assert.throws(()=>compare(input),issue('dip'));
});

test('additional custom account with a yearly tie and a half-cent monthly interest', () => {
  const sample = {usage:{average:6,low:5,debits:1,dipMonth:0},
    a:{fee:1,waiver:5,included:3,extraFee:.25,rate:1,term:0}};
  sample.b=structuredClone(sample.a);
  const {a,b,difference}=compare(sample);
  assert.equal(a.rows[0].earned,1);
  assert.equal(a.totals.earned,12);
  assert.deepEqual(a,b);
  assert.equal(difference,0);
});
