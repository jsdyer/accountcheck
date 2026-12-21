// Illustrative Canadian-dollar examples only. All rates are annual percentages.
// Leave the waiver threshold empty for no waiver, or the debit allowance empty for unlimited.
export const quick = {fund:4000, fee:15, gap:3, months:12};
export const examples = [
  {
    title:'Everyday banking',
    usage:{average:4000, low:4000, debits:18, dipMonth:0, dip:3900},
    a:{fee:15, waiver:4000, included:'', extraFee:0, rate:0, promo:0, term:0},
    b:{fee:4, waiver:'', included:12, extraFee:1, rate:1.5, promo:4.5, term:3}
  },
  {
    title:'Backup account',
    usage:{average:500, low:300, debits:2, dipMonth:0, dip:150},
    a:{fee:0, waiver:'', included:0, extraFee:1.25, rate:0.5, promo:0, term:0},
    b:{fee:4, waiver:500, included:12, extraFee:1, rate:0, promo:0, term:0}
  },
  {
    title:'Short promo vs steady rate',
    usage:{average:12000, low:10000, debits:0, dipMonth:0, dip:8000},
    a:{fee:0, waiver:'', included:2, extraFee:1, rate:1, promo:5, term:3},
    b:{fee:0, waiver:'', included:2, extraFee:1, rate:2.25, promo:0, term:0}
  }
];

export const limits = {balance:100000000, fee:100000, count:100000, rate:100};

// A fictional, non-registered savings offer. An empty cap means no limit.
// Dates include both endpoints. Durations are shortcuts, not eligibility rules.
export const offerExample = {
  amount:10000, stayRate:3, promoRate:5, regularRate:1, fees:20,
  start:'2027-01-01', end:'2027-04-30', delay:2,
  eligibility:'all', excluded:0, cap:''
};
export const offerLengths = [120, 153];
export const maxOfferDays = 730;
