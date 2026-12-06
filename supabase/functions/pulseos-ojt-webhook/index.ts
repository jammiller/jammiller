import { stripe, db, fulfillOjt } from '../_shared/ojt-stripe.ts';
import type Stripe from 'npm:stripe@17.7.0';
Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, Deno.env.get('PULSEOS_OJT_WEBHOOK_SECRET')!);
  } catch { return new Response('Invalid signature', { status: 400 }); }
  try {
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.metadata?.product === 'pulseos_ojt' && session.payment_status === 'paid') await fulfillOjt(session);
    }
    if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
      const object = event.data.object as Stripe.Charge | Stripe.Dispute;
      const intent = typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id;
      if (intent) {
        // Any refund/dispute suspends access for manual review; no auto-reinstatement.
        const { error } = await db.rpc('pulseos_settle_training_payment', { checkout: '', intent, revoke: true });
        if (error) throw error;
      }
    }
    // Acknowledge only after durable access update, so Stripe retries failures.
    return Response.json({ received: true });
  } catch { return new Response('Payment processing failed; retry required', { status: 500 }); }
});
