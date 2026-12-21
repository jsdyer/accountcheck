# Account Check

[Compare bank account fees and interest](https://coolcode.ca/accountcheck/) · By Jeffrey Dyer

Use the terms from a Canadian chequing or savings account agreement to compare fees and interest in Canadian dollars. All three calculators run in your browser. The three fictional plan examples illustrate everyday use, an infrequently used backup account and a short introductory rate.

<!-- coolcode:guide -->
Compare fee waivers and two plans, or try the savings promo example. Moving $10,000 from 3% to 5% for 120 days earns $43.01 extra after two days in transit and $20 in fees. Leave the money there at 1% after expiry and the gain disappears in 79 days.
<!-- /coolcode:guide -->

## Choose a calculation

### Fee waiver

Enter the extra money you need to keep aside, the monthly fee, the annual rate gap in percentage points and how many months you expect to meet the waiver rule. For a 4% savings rate and a 1% chequing rate the gap is 3. Only count the extra balance tied up to qualify. Use the plan comparison if chequing pays more or the offers differ in other ways.

The alternative pays the account fee every month and keeps the extra cash in savings for a year. Both scenarios hold their balances constant. The waiver advantage is the monthly fee times the number of waived months, less the extra cash times the rate gap divided by 100. The break-even rate gap divides fees avoided by the extra balance, then multiplies by 100. There is no such rate when no extra cash is needed. The minimum whole months needed to cover the extra interest use the annual interest rounded to cents.

The slider runs the same annual estimate for every possible number of waived months. Each bar shows the difference from the savings alternative on one symmetric scale. Positive values extend above the centre line and negative values below it. The selected count updates the input, the dollar amounts and the break-even text. Use the left and right arrow keys to change the count one month at a time.

### Compare two plans

[Open the annual comparison](https://coolcode.ca/accountcheck/#plans). The link opens the two-plan view directly and carries no figures. Choose a fictional example and select **Load example**, or replace any number. Both plans use the same average balance, usual lowest balance and number of monthly debits. To simulate a missed waiver in just one month, choose that month and change its lowest balance. This changes eligibility without changing the monthly average used for interest.

- The monthly fee applies unless the lowest balance equals or exceeds the waiver minimum. Leave that minimum blank for a fee that always applies.
- A blank debit allowance means unlimited. Use 0 if every transaction costs money. Count the same types of chargeable debits on both sides.
- The promotional rate is the total annual rate covering the entire average balance for the initial number of months specified. After that the regular rate applies. Set promo months to 0 to skip it.
- Monthly net equals simple interest on the average balance at the applicable annual percentage divided by 1,200, less the account fee and the price of any debits above the allowance. The yearly net sums all twelve monthly amounts. A negative number means charges exceeded interest.
- Example A starts with a $15 monthly fee waived at $4,000 and earns no interest. Example B at $4,000 earns $90 over a year, pays $48 in monthly fees and incurs $72 in extra debit fees at 18 debits per month. A finishes $30 ahead. A single drop to $3,900 cuts that lead to $15.

In **Month by month**, choose a month to line up the two plans’ rates, fees and net amounts. Both schedules highlight that same month. Choosing a lower month selects it in the comparison. Loading a new example returns the comparison to month one.

The estimates are before tax and exclude compounding, daily accrual, tiers, caps, rewards, overdrafts, service charges outside the specified fees and promotional eligibility restrictions. The waiver check rounds interest once per year. Plan comparisons round it each month. Both round half cents up. Actual bank calculations and terms may differ. This is an illustration, with no bank endorsements or personalized advice.

### Is a savings promo worth switching for?

[Open the savings promo calculator](https://coolcode.ca/accountcheck/savings-promo/). Enter the amount you could move between non-registered savings accounts, your current annual rate, the total annual promo rate including the base, the destination's regular rate and the extra cost of moving. Use the actual transfer start and last qualifying day. The 120-day and 153-day buttons set an inclusive end date relative to the start. They assume the offer begins on that date. Check activation, expiry, access and eligibility rules before comparing.

- Staying earns interest on the full amount for every day in the inclusive period. Moving earns zero during the specified delay and earns interest at the destination for the remaining days.
- For new money only, enter the gap between the bank’s reference balance and the current balance there, floored at zero. Subtract the gap from the amount transferred, floor at zero, then apply the remaining cap. For all transfers, apply only the cap. Blank is unlimited and zero leaves no room. The rest earns the regular rate.
- Each portion earns balance times annual percentage divided by 100 times earning days divided by 365, even across leap years. Each account’s total interest rounds once to cents, half up. Subtract extra fees and interest from staying from the destination’s interest. The minimum promo rate is the lowest supported rate that covers both after rounding. It is undefined without eligible money or earning days.
- The table recalculates the difference at half and double the transfer amount, and half a percentage point either side of the promo rate, within the supported limits. Fees, cap, excluded amount and dates stay fixed. These are before-tax illustrations with constant balances and rates. They omit compounding, payout conditions, special tiers and registered-account rules.
- The after-expiry check shows the total gain or loss 30 and 90 days later. Add the full transfer times the difference between the regular and stay rates, as decimals, times the extra days divided by 365. Round that change once to cents, with half cents away from zero. It assumes no further fees or transfers. If moving was ahead at expiry but pays less afterwards, the first day the rounded loss equals or exceeds that gain is shown. In the example at a 1% regular rate, the $43.01 gain falls to $26.57 after 30 days and becomes a $6.31 loss after 90 days.

## Sources and privacy

The [Financial Consumer Agency of Canada’s chequing guide](https://www.canada.ca/en/financial-consumer-agency/services/banking/bank-accounts/chequing-accounts.html) explains account fees, waivers and extra transactions. Its [savings guide](https://www.canada.ca/en/financial-consumer-agency/services/banking/bank-accounts/savings-account.html) covers interest calculations. The [federal Account Comparison Tool](https://itools-ioutils.fcac-acfc.gc.ca/ACT-OCC/SearchFilter-eng.aspx) can help you find real offers. Check each fee schedule and the fine print with the institution before acting. These references were reviewed on December 18, 2026. The examples do not quote any bank or current market rates.

For an example of new-money rules, see [Simplii's January to March 2024 terms (PDF)](https://www.simplii.com/content/dam/simplii-public-assets/documents/pdf/promotional-savings-rate-offer-hisa-bb1.pdf), reviewed December 21, 2026. The savings promo example is independent of that historical offer.

Enter only dates and figures. The share button copies the public example URL and excludes all entries. No sign-in, bank connection, statement upload or account identifiers are needed. The calculator never sends or stores the entries. Opening another site follows an ordinary link. The shared CoolCode aggregate counter receives no financial figures. Print only when you want to include your inputs and outputs in a paper copy or a local PDF.

## Expand or customize

The browser reads `web/config.mjs` directly. Edit `quick` to change the fee example. To add a scenario, copy an object in `examples`, give it a new title and change `usage`, `a` and `b`. The menu is generated from the array. The first example opens by default. Keep at least one. Example values use dollars and annual percentage points.

```js
{
  title: 'Low debit volume',
  usage: {average: 1500, low: 1000, debits: 6, dipMonth: 2, dip: 900},
  a: {fee: 5, waiver: 1000, included: 8, extraFee: 1, rate: 0, promo: 0, term: 0},
  b: {fee: 0, waiver: '', included: 4, extraFee: 1, rate: 1, promo: 2, term: 3}
}
```

Use `dipMonth: 0` to disable the exceptional month. Use a blank string for an absent waiver or unlimited allowance. Enter nonnegative whole counts, up to two decimal places for money and up to four for rates. The configurable `limits` bound balances, individual fees, monthly debit counts and percentage rates. If increasing those bounds, keep annual totals within the safe integer range in cents and retest rounding. The model lives in `web/model.mjs` and the interface in `web/app.mjs`.

Edit `offerExample` in `web/config.mjs` to change the savings promo example. Use ISO dates, `eligibility: 'new'` for a reference gap or `'all'` to ignore it, and `cap: ''` for unlimited. To add another date shortcut, append a positive whole number of days up to `maxOfferDays` to `offerLengths` and rebuild. Keep the static fallback example in `common-pages/savings-promo.html` and tests in sync. The build uses `common-pages/manifest.json` for discovery and metadata. The comparison lives in `web/model.mjs` with UI in `web/offer.mjs` and `web/offer.css`.

There is no live price feed, key, data refresh, scheduled collector or watchdog dispatch. Refresh references manually by reviewing the links in `web/index.html`, `common-pages/savings-promo.html` and this guide. Update the review date after checking them. Review `tool.json`, the worked examples and tests alongside any formula or default changes.

## Test, preview and publish

Use Python 3.12 and Node.js 24. Only the browser tests require Playwright. The site builds offline.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Open the preview at `http://localhost:8000/`. Set `CHROMIUM_PATH` only to use a locally installed Chromium executable. Browser tests also check deployment at the project path, invalid numbers, all three calculators, privacy, mobile layout and print mode.

Publish the tested source to `main`. The Pages workflow checks and builds the project, runs Chromium and publishes only `dist/`. Pull requests do not publish. Keep the final navigation pass after any future page generators. Verify the live calculator on desktop and phone, then follow the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) in the hub. Import the listing and guide with `python3 scripts/sync_guides.py --with-manifests --tool accountcheck` and run `python3 scripts/sync_readme.py` after catalogue registration.
