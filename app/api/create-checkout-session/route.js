import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import pool from "@/lib/db";
import stripe from "@/lib/stripe";
import { getCheckoutPlan } from "@/lib/checkoutPlans";

const JSON_HEADERS = { "Content-Type": "application/json" };
const CHECKOUT_UNAVAILABLE_MESSAGE =
  "Checkout is temporarily unavailable. Please contact support if you need credits right away.";

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }

  let requestedKey = "pro-monthly";
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      const body = await request.json();
      if (body?.priceKey && typeof body.priceKey === "string") {
        requestedKey = body.priceKey;
      }
    } catch (_) {
      // ignore malformed JSON and fall back to default plan
    }
  }

  const plan = getCheckoutPlan(requestedKey) || getCheckoutPlan("pro-monthly");
  if (!plan) {
    return new Response(JSON.stringify({ error: "Plan unavailable" }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const [userRows] = await pool.query(
    `SELECT u.id, u.email, u.name
     FROM users u
     WHERE u.email=?
     LIMIT 1`,
    [session.user.email],
  );
  const user = userRows[0];
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }

  const hasStripeCredentials = Boolean(process.env.STRIPE_SECRET_KEY);
  const hasPriceId = Boolean(plan.priceId);

  if (!hasStripeCredentials || !hasPriceId) {
    console.error(
      "Checkout requested without complete Stripe billing configuration",
      {
        userId: user.id,
        planKey: plan.key,
        hasStripeCredentials,
        hasPriceId,
      },
    );
    return new Response(
      JSON.stringify({ error: CHECKOUT_UNAVAILABLE_MESSAGE }),
      { status: 503, headers: JSON_HEADERS },
    );
  }

  let customerId = null;
  let subscriptionRow = null;
  const [subRows] = await pool.query(
    "SELECT id, stripe_customer_id, status FROM subscriptions WHERE user_id=? LIMIT 1",
    [user.id],
  );
  if (subRows.length > 0) {
    subscriptionRow = subRows[0];
    customerId = subscriptionRow.stripe_customer_id || null;
  }

  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email || undefined,
      name: user.name || undefined,
      metadata: { userId: String(user.id) },
    });
    customerId = customer.id;
    const nextStatus =
      plan.mode === "subscription"
        ? "incomplete"
        : subscriptionRow?.status || "one_time";
    if (subscriptionRow) {
      await pool.query(
        "UPDATE subscriptions SET stripe_customer_id=?, status=? WHERE id=?",
        [customerId, nextStatus, subscriptionRow.id],
      );
    } else {
      await pool.query(
        "INSERT INTO subscriptions (user_id, stripe_customer_id, status) VALUES (?, ?, ?)",
        [user.id, customerId, nextStatus],
      );
    }
  }

  const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
  const successUrl = new URL(
    plan.successPath || "/upload?checkout=success",
    baseUrl,
  ).toString();
  const cancelUrl = new URL(plan.cancelPath || "/#pricing", baseUrl).toString();

  const sessionParams = {
    mode: plan.mode,
    customer: customerId,
    line_items: [{ price: plan.priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      userId: String(user.id),
      priceKey: plan.key,
      credits: String(plan.credits || 0),
    },
    allow_promotion_codes: true,
  };

  if (plan.mode === "subscription") {
    sessionParams.subscription_data = {
      metadata: {
        userId: String(user.id),
        priceKey: plan.key,
      },
    };
  }

  const checkout = await stripe.checkout.sessions.create(sessionParams);

  return new Response(JSON.stringify({ url: checkout.url }), {
    status: 200,
    headers: JSON_HEADERS,
  });
}
