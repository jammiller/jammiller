import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { validateOjtPayment } from './ojt-payment.ts';
export const stripe = new Stripe(Deno.env.get('PULSEOS_OJT_STRIPE_SECRET_KEY')!);
export const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
export async function fulfillOjt(session: Stripe.Checkout.Session) {
  const { data: purchase, error } = await db.from('pulseos_training_purchases').select('user_id,status').eq('session_id', session.id).maybeSingle();
  if (error || !purchase) throw new Error('Purchase not yet recorded');
  if (!validateOjtPayment(session, purchase.user_id)) throw new Error('Payment validation failed');
  if (purchase.status === 'revoked') return;
  const { error: updateError } = await db.rpc('pulseos_settle_training_payment', { checkout: session.id, intent: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id, revoke: false });
  if (updateError) throw updateError;
}
