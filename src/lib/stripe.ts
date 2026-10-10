import Stripe from 'stripe'

let _stripe: Stripe | null = null

/**
 * Lazy Stripe client getter — prevents build crash when STRIPE_SECRET_KEY is absent.
 * Client instantiated only when actually used, not at module load time.
 */
export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  }
  return _stripe
}

export const STRIPE_PLANS = {
  automate: {
    essential: { monthly: 700, annual: 469 },
    pro: { monthly: 1100, annual: 737 },
    max: { monthly: 1600, annual: 1072 },
  },
  create: {
    essential: { monthly: 700, annual: 469 },
    pro: { monthly: 1100, annual: 737 },
    max: { monthly: 1600, annual: 1072 },
  },
  build: {
    essential: { monthly: 700, annual: 469 },
    pro: { monthly: 1100, annual: 737 },
    max: { monthly: 1600, annual: 1072 },
  },
  complete: {
    essential: { monthly: 2200, annual: 1474 },
    pro: { monthly: 3300, annual: 2211 },
    max: { monthly: 4400, annual: 2948 },
  },
} as const

export async function createCheckoutSession(
  customerId: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string
) {
  return getStripe().checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    payment_method_types: ['card', 'paypal', 'link'],
    allow_promotion_codes: true,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: { app_slug: 'vida-langue' },
    subscription_data: { metadata: { app_slug: 'vida-langue' } },
  }, {
    idempotencyKey: `checkout:${customerId}:${priceId}:${new Date().toISOString().slice(0, 10)}`,
  })
}

export async function createPortalSession(customerId: string, returnUrl: string) {
  return getStripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  })
}
