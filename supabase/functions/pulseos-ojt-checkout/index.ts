import { stripe, db, fulfillOjt } from '../_shared/ojt-stripe.ts';
import { OJT_AMOUNT } from '../_shared/ojt-payment.ts';

Deno.serve(async req => {
  const origin = Deno.env.get('PULSEOS_SITE_URL') ?? '';
  const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
  const reply = (body: object, status = 200) => Response.json(body, { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    if (!origin.startsWith('https://') || new URL(origin).origin !== origin) return reply({ error: 'Checkout is not configured.' }, 503);
    const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
    if (!token) return reply({ error: 'Sign in first.' }, 401);
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return reply({ error: 'Sign in first.' }, 401);
    const body = await req.json();
    if (body.action === 'verify') {
      if (typeof body.session_id !== 'string' || !body.session_id.startsWith('cs_')) return reply({ error: 'Invalid checkout session.' }, 400);
      const { data: purchase, error } = await db.from('pulseos_training_purchases').select('user_id').eq('session_id', body.session_id).maybeSingle();
      if (error || purchase?.user_id !== user.id) return reply({ error: 'Checkout not found.' }, 404);
      const session = await stripe.checkout.sessions.retrieve(body.session_id);
      if (session.payment_status !== 'paid') return reply({ paid: false });
      await fulfillOjt(session);
      const { data: current, error: currentError } = await db.from('pulseos_training_purchases').select('status').eq('session_id', session.id).single();
      if (currentError) throw currentError;
      return reply({ paid: current.status === 'paid' });
    }
    // Server-side switches only. A client cannot choose its amount, product or redirects.
    if (Deno.env.get('PULSEOS_OJT_CHECKOUT_ENABLED') !== 'true') return reply({ error: 'OJT checkout is not open yet. No payment has been taken.' }, 503);
    const { count, error: catalogError } = await db.from('pulseos_training_catalog').select('id', { count: 'exact', head: true }).eq('published', true);
    if (catalogError || !count) return reply({ error: 'OJT courses are not ready for purchase. No payment has been taken.' }, 503);
    const { count: paid, error: purchaseError } = await db.from('pulseos_training_purchases').select('session_id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'paid');
    if (purchaseError) throw purchaseError;
    if (paid) return reply({ url: `${origin}/ojt-learning` });
    // Reuse an open session so retries/double-clicks do not create duplicate charges.
    const { data: pending, error: pendingError } = await db.from('pulseos_training_purchases').select('session_id,status').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (pendingError) throw pendingError;
    if (pending?.status === 'revoked') return reply({ error: 'Payment access requires review. Contact PulseOS before purchasing again.' }, 409);
    if (pending) {
      const previous = await stripe.checkout.sessions.retrieve(pending.session_id);
      if (previous.payment_status === 'paid') { await fulfillOjt(previous); return reply({ url: `${origin}/ojt-learning` }); }
      if (previous.status === 'open' && previous.url) return reply({ url: previous.url });
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', payment_method_types: ['card'], customer_email: user.email,
      client_reference_id: user.id, metadata: { product: 'pulseos_ojt' },
      line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: OJT_AMOUNT, product_data: { name: 'PulseOS OJT training — one-time access' } } }],
      success_url: `${origin}/ojt-learning?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/ojt-learning?cancelled=1`,
    }, { idempotencyKey: `pulseos-ojt-${user.id}-${pending?.session_id ?? 'initial'}` });
    const { error: saveError } = await db.from('pulseos_training_purchases').upsert({ session_id: session.id, user_id: user.id }, { onConflict: 'session_id', ignoreDuplicates: true });
    if (saveError) throw saveError;
    return reply({ url: session.url });
  } catch {
    return reply({ error: 'Unable to confirm checkout. If you already paid, do not pay again; refresh access or contact PulseOS.' }, 500);
  }
});
