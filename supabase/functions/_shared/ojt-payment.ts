// Pure validation shared by the Stripe handlers and executable regression tests.
export const OJT_AMOUNT = 39900;
export function validateOjtPayment(session: {
  mode: string | null; payment_status: string; amount_total: number | null;
  currency: string | null; client_reference_id: string | null;
  metadata: Record<string, string> | null;
}, userId: string) {
  return session.mode === 'payment' && session.payment_status === 'paid'
    && session.amount_total === OJT_AMOUNT && session.currency === 'usd'
    && session.client_reference_id === userId
    && session.metadata?.product === 'pulseos_ojt';
}
