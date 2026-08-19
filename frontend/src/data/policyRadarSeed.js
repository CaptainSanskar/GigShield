// Seeded policy document pairs for the Policy Change Radar demo.
// Each platform has an old version (v1) and a new version (v2) to simulate
// a real policy update. All text is short (~10-15 clause lines) and
// flavoured like real gig-platform terms so the LLM has realistic material.

export const PLATFORM_META = {
  Swiggy: { color: '#FC8019', label: 'Swiggy' },
  Zomato: { color: '#E23744', label: 'Zomato' },
  Uber: { color: '#000000', label: 'Uber' },
};

// Pre-seeded document versions.
// Each entry: { id, platform, doc_name, version, text, created_at }
export const POLICY_DOCS = [
  // ────────────────── Swiggy ──────────────────
  {
    id: 'swiggy_cancel_v1',
    platform: 'Swiggy',
    doc_name: 'Cancellation Policy',
    version: 1,
    text: `Swiggy Delivery Partner Cancellation Policy v1

1. Purpose. This policy governs order cancellations by delivery partners.

2. Definitions. "Late cancellation" means cancelling an accepted order after arriving at the merchant.

3. Late Cancellation Fee. A late cancellation incurs a fee of ₹20 per occurrence.

4. No-Show Fee. Failing to arrive at the merchant within 20 minutes of acceptance is a no-show and incurs a fee of ₹50.

5. Fee Waiver. Fees are waived if the merchant is closed, the order is unassignable, or the partner provides valid proof of emergency within 24 hours.

6. Dispute Window. Partners may dispute a fee within 7 calendar days via the Partner Support portal.

7. Payment Deduction. Undisputed fees are deducted from the next weekly payout.

8. Policy Updates. Swiggy may update this policy with 14 days' in-app notice.

9. Governing Law. This policy is governed by the laws of India.

10. Contact. For questions, contact partner-support@swiggy.in.`,
    created_at: '2025-01-15T00:00:00.000Z',
  },
  {
    id: 'swiggy_cancel_v2',
    platform: 'Swiggy',
    doc_name: 'Cancellation Policy',
    version: 2,
    text: `Swiggy Delivery Partner Cancellation Policy v2

1. Purpose. This policy governs order cancellations by delivery partners.

2. Definitions. "Late cancellation" means cancelling an accepted order after arriving at the merchant.

3. Late Cancellation Fee. A late cancellation incurs a fee of ₹50 per occurrence.

4. No-Show Fee. Failing to arrive at the merchant within 15 minutes of acceptance is a no-show and incurs a fee of ₹75.

5. Fee Waiver. Fees are waived if the merchant is closed, the order is unassignable, or the partner provides valid proof of emergency within 24 hours.

6. Dispute Window. Partners may dispute a fee within 5 calendar days via the Partner Support portal.

7. Payment Deduction. Undisputed fees are deducted from the next weekly payout.

8. Policy Updates. Swiggy may update this policy with 7 days' in-app notice.

9. Governing Law. This policy is governed by the laws of India.

10. Contact. For questions, contact partner-support@swiggy.in.`,
    created_at: '2025-06-15T00:00:00.000Z',
  },

  // ────────────────── Zomato ──────────────────
  {
    id: 'zomato_incentive_v1',
    platform: 'Zomato',
    doc_name: 'Delivery Partner Incentive Policy',
    version: 1,
    text: `Zomato Delivery Partner Incentive Policy v1

1. Purpose. This policy defines weekly incentives for active delivery partners.

2. Eligibility. Partners must maintain a 90% attendance rate and 4.5+ rating.

3. Weekly Incentive. Eligible partners earn ₹1,200 after completing 10 deliveries in a calendar week (Mon–Sun).

4. Peak Hour Bonus. Additional ₹50 per delivery between 12:00–14:00 and 19:00–21:00.

5. Rain Bonus. ₹30 extra per delivery during declared rain alerts.

6. Payout Schedule. Incentives are credited by Wednesday of the following week.

7. Clawback. Incentives are clawed back if fraud or policy violation is detected.

8. Policy Updates. Zomato reserves the right to modify incentives with 15 days' notice.

9. Disputes. Raise disputes within 10 days via the Partner App help section.

10. Governing Law. Subject to the jurisdiction of courts in Bengaluru.`,
    created_at: '2025-02-01T00:00:00.000Z',
  },
  {
    id: 'zomato_incentive_v2',
    platform: 'Zomato',
    doc_name: 'Delivery Partner Incentive Policy',
    version: 2,
    text: `Zomato Delivery Partner Incentive Policy v2

1. Purpose. This policy defines weekly incentives for active delivery partners.

2. Eligibility. Partners must maintain a 95% attendance rate and 4.7+ rating.

3. Weekly Incentive. Eligible partners earn ₹800 after completing 15 deliveries in a calendar week (Mon–Sun).

4. Peak Hour Bonus. Additional ₹40 per delivery between 12:00–14:00 and 19:00–21:00.

5. Rain Bonus. ₹25 extra per delivery during declared rain alerts.

6. Payout Schedule. Incentives are credited by Thursday of the following week.

7. Clawback. Incentives are clawed back if fraud or policy violation is detected.

8. Policy Updates. Zomato reserves the right to modify incentives with 10 days' notice.

9. Disputes. Raise disputes within 7 days via the Partner App help section.

10. Governing Law. Subject to the jurisdiction of courts in Bengaluru.`,
    created_at: '2025-07-01T00:00:00.000Z',
  },

  // ────────────────── Uber ──────────────────
  {
    id: 'uber_fee_v1',
    platform: 'Uber',
    doc_name: 'Driver Service Fee Terms',
    version: 1,
    text: `Uber Driver Service Fee Terms v1

1. Purpose. These terms describe the service fee Uber deducts from each trip.

2. Service Fee. Uber charges a 20% service fee on the gross fare of every completed trip.

3. Fee Calculation. Fee = gross_fare × 0.20. Gross fare includes base, time, distance, and surge.

4. Minimum Fee. The minimum service fee per trip is ₹10.

5. Payout Timing. Net earnings are deposited to the driver's bank account every Monday.

6. Fee Adjustments. Uber may adjust the service fee with 30 days' in-app notice.

7. Promotions. Promotional earnings are excluded from the service fee calculation.

8. Disputes. Drivers may dispute a fee within 14 days via the Driver App.

9. Tax Responsibility. Drivers are responsible for applicable taxes on net earnings.

10. Governing Law. Governed by the laws of India.`,
    created_at: '2025-01-10T00:00:00.000Z',
  },
  {
    id: 'uber_fee_v2',
    platform: 'Uber',
    doc_name: 'Driver Service Fee Terms',
    version: 2,
    text: `Uber Driver Service Fee Terms v2

1. Purpose. These terms describe the service fee Uber deducts from each trip.

2. Service Fee. Uber charges a 30% service fee on the gross fare of every completed trip.

3. Fee Calculation. Fee = gross_fare × 0.30. Gross fare includes base, time, distance, and surge.

4. Minimum Fee. The minimum service fee per trip is ₹15.

5. Payout Timing. Net earnings are deposited to the driver's bank account every Tuesday.

6. Fee Adjustments. Uber may adjust the service fee with 15 days' in-app notice.

7. Promotions. Promotional earnings are excluded from the service fee calculation.

8. Disputes. Drivers may dispute a fee within 10 days via the Driver App.

9. Tax Responsibility. Drivers are responsible for applicable taxes on net earnings.

10. Governing Law. Governed by the laws of India.`,
    created_at: '2025-06-20T00:00:00.000Z',
  },
];

// Helper to get the two latest versions (old, new) for a platform+doc_name
export function getLatestTwoVersions(platform, docName) {
  const filtered = POLICY_DOCS.filter(d => d.platform === platform && d.doc_name === docName).sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  if (filtered.length < 2) return null;
  return [filtered[0], filtered[filtered.length - 1]];
}

// Get all unique platform+doc_name pairs available in seeds
export function getSeededPairs() {
  const seen = new Set();
  const pairs = [];
  for (const doc of POLICY_DOCS) {
    const key = `${doc.platform}|${doc.doc_name}`;
    if (!seen.has(key)) {
      seen.add(key);
      pairs.push({ platform: doc.platform, doc_name: doc.doc_name });
    }
  }
  return pairs;
}
