import assert from 'node:assert/strict';
import test from 'node:test';
import {limits, maxOfferDays, offerExample} from '../web/config.mjs';
import {offerCheck, offerEnd, FieldError} from '../web/model.mjs';

const offer = overrides => offerCheck({...offerExample, ...overrides});

test('the fictional offer compares the same days and counts each fee once', () => {
  const result = offer();
  assert.deepEqual([result.days,result.earning,result.move,result.stay,result.net], [120,118,16164,9863,4301]);
  assert.equal(result.minimumRate,3.6694);
  assert.equal(offer({promoRate:3.6694}).net,0);
  assert.equal(offer({promoRate:3.6693}).net,-1);
  assert.deepEqual(result.rates,[4.5,5,5.5]);
  assert.deepEqual(result.scenarios.map(row=>row.cents), [500000,1000000,2000000]);
  assert.equal(result.scenarios[1].nets[1],result.net);
});

test('apply the reference shortfall before the remaining cap and pay regular interest on the rest', () => {
  const terms = {eligibility:'new',excluded:3000,cap:4000};
  const result = offer(terms);
  assert.equal(result.eligible,400000);
  assert.equal(result.move,8405);
  assert.equal(result.net,-3458);
  assert.equal(result.scenarios[0].nets[2],offer({...terms,amount:5000,promoRate:5.5}).net);
  assert.equal(offer({...terms,cap:''}).eligible,700000);
  assert.equal(offer({...terms,eligibility:'all',cap:''}).eligible,1000000);
  assert.equal(offer({...terms,cap:0}).eligible,0);
  assert.equal(offer({...terms,excluded:12000}).minimumRate,null);
});

test('in transit earns zero including when the whole window is lost', () => {
  const result = offer({delay:120});
  assert.equal(result.move,0);
  assert.equal(result.net,-11863);
  assert.equal(result.minimumRate,null);
  assert.equal(offer({amount:1,fees:100}).minimumRate,null);
  assert.equal(offer({fees:0,stayRate:0}).minimumRate,0);
});

test('includes both dates across DST, leap day and year boundaries', () => {
  assert.equal(offerEnd('2027-01-01',153),'2027-06-02');
  assert.equal(offerEnd('2028-02-28',2),'2028-02-29');
  assert.equal(offerEnd('2028-12-31',2),'2029-01-01');
  assert.equal(offer({start:'2028-02-29',end:'2028-03-31'}).days,32);
  assert.equal(offer({start:'2027-10-11',end:'2027-10-11',delay:0}).days,1);
});

test('round the combined rate tiers once and accept maximum supported inputs', () => {
  const both = offer({start:'2027-01-01',end:'2027-12-31',delay:0,amount:1,
    promoRate:0.5,regularRate:0.5,cap:0.5,fees:0,stayRate:0.5});
  assert.equal(both.move,1);
  assert.equal(both.net,0);
  const max = offer({amount:limits.balance,promoRate:limits.rate,delay:0,end:offerEnd(offerExample.start,maxOfferDays)});
  assert.equal(max.move,Math.round(limits.balance*limits.rate*maxOfferDays/365));
  assert.equal(max.rates.length,2);
  assert.equal(max.scenarios.length,2);
});

test('invalid inputs identify the field to repair', () => {
  for (const [field,value] of [['amount',0],['amount','1.111'],['cap',-1],['fees','abc'],
    ['promoRate',101],['excluded','-1'],['start','2027-02-29'],['end','2026-12-31'],
    ['end',''],['delay','1.5'],['delay',121],['end',offerEnd(offerExample.start,maxOfferDays+1)]]) {
    assert.throws(() => offer({eligibility:'new',[field]:value}), e => e instanceof FieldError && e.field === field);
  }
});

test('leaving the transfer at the regular rate can erase the through-expiry gain', () => {
  const example = offer();
  assert.equal(example.net,4301);
  assert.deepEqual(example.after,{at30:2657,at90:-631,catchUp:79});
  // For the $10,000 example, day 78 loses $42.74, and day 79 loses $43.29.
  assert.deepEqual(offer({regularRate:3}).after,{at30:4301,at90:4301,catchUp:null});
  assert.deepEqual(offer({regularRate:5}).after,{at30:5945,at90:9233,catchUp:null});
  assert.deepEqual(offer({cap:4000}).after,{at30:-5102,at90:-8390,catchUp:null});
});

test('a half-cent post-expiry loss rounds up to erase a one-cent advantage on day one', () => {
  const result = offer({end:offerExample.start,delay:0,amount:365,fees:0,stayRate:0.5,promoRate:2,regularRate:0});
  assert.equal(result.net,1);
  assert.deepEqual(result.after,{at30:-14,at90:-44,catchUp:1});
});
