const BASE_SUCCESS_PATH = '/upload?checkout=success'
const BASE_CANCEL_PATH = '/#pricing'

const PLAN_CONFIG = {
	'pro-monthly': {
		priceId: process.env.STRIPE_PRICE_ID_PRO || process.env.STRIPE_PRICE_ID || null,
		mode: 'subscription',
		credits: 250,
		successPath: '/dashboard?success=1',
		cancelPath: '/dashboard?canceled=1'
	},
	'creator-pack': {
		priceId: process.env.STRIPE_PRICE_ID_CREATOR_PACK || null,
		mode: 'payment',
		credits: 250,
		successPath: BASE_SUCCESS_PATH,
		cancelPath: BASE_CANCEL_PATH
	},
	'studio-pack': {
		priceId: process.env.STRIPE_PRICE_ID_STUDIO_PACK || null,
		mode: 'payment',
		credits: 750,
		successPath: BASE_SUCCESS_PATH,
		cancelPath: BASE_CANCEL_PATH
	},
	'concurrency-addon': {
		priceId: process.env.STRIPE_PRICE_ID_CONCURRENCY_ADDON || null,
		mode: 'subscription',
		credits: 0,
		successPath: '/dashboard?concurrency=enabled',
		cancelPath: '/#pricing'
	}
}

const PRICE_TO_PLAN = Object.entries(PLAN_CONFIG).reduce((acc, [key, plan]) => {
	if (plan.priceId) {
		acc[plan.priceId] = { key, plan }
	}
	return acc
}, {})

export function getCheckoutPlan(planKey) {
	const plan = PLAN_CONFIG[planKey]
	return plan ? { key: planKey, ...plan } : null
}

export function getCheckoutPlanByPriceId(priceId) {
	if (!priceId) return null
	const match = PRICE_TO_PLAN[priceId]
	return match ? { key: match.key, ...match.plan } : null
}

export function listCheckoutPlans() {
	return Object.entries(PLAN_CONFIG).map(([key, plan]) => ({ key, ...plan }))
}
