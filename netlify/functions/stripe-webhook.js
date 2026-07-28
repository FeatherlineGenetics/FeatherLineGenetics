const crypto = require("crypto");

function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  };
}

function verifyStripeSignature(payload, signatureHeader, secret) {
  if (!signatureHeader || !secret) throw new Error("Missing Stripe signature or webhook secret.");
  const parts = Object.fromEntries(signatureHeader.split(",").map(part => {
    const [key, value] = part.split("=");
    return [key, value];
  }));
  const timestamp = parts.t;
  const expected = parts.v1;
  if (!timestamp || !expected) throw new Error("Invalid Stripe signature header.");

  const signedPayload = `${timestamp}.${payload}`;
  const computed = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const computedBuffer = Buffer.from(computed, "hex");
  if (expectedBuffer.length !== computedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, computedBuffer)) {
    throw new Error("Stripe webhook signature verification failed.");
  }
}

async function stripeGet(path, stripeSecretKey) {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    headers: { "Authorization": `Bearer ${stripeSecretKey}` }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Stripe API request failed.");
  return data;
}

async function supabaseUpsertSubscription(row, supabaseUrl, serviceKey) {
  const response = await fetch(`${supabaseUrl}/rest/v1/subscriptions?on_conflict=user_id`, {
    method: "POST",
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      "Prefer": "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase subscription upsert failed: ${text}`);
  }
}

async function supabaseFindByCustomer(customerId, supabaseUrl, serviceKey) {
  if (!customerId) return null;
  const response = await fetch(`${supabaseUrl}/rest/v1/subscriptions?stripe_customer_id=eq.${encodeURIComponent(customerId)}&select=user_id`, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`
    }
  });
  const data = await response.json();
  if (!response.ok) return null;
  return data?.[0]?.user_id || null;
}

function periodEndFromUnix(seconds) {
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

exports.handler = async function(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!stripeSecretKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    return json(500, { error: "Missing Stripe webhook or Supabase environment variables." });
  }

  const payload = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  try {
    verifyStripeSignature(payload, event.headers["stripe-signature"] || event.headers["Stripe-Signature"], webhookSecret);
  } catch (error) {
    return json(400, { error: error.message });
  }

  const stripeEvent = JSON.parse(payload);

  try {
    if (stripeEvent.type === "checkout.session.completed") {
      const session = stripeEvent.data.object;
      const userId = session.metadata?.supabase_user_id || session.client_reference_id;
      if (!userId) return json(200, { received: true, note: "No Supabase user ID on session." });

      let subscription = null;
      if (session.subscription) subscription = await stripeGet(`/subscriptions/${session.subscription}`, stripeSecretKey);

      await supabaseUpsertSubscription({
        user_id: userId,
        stripe_customer_id: session.customer || subscription?.customer || null,
        stripe_subscription_id: session.subscription || subscription?.id || null,
        status: subscription?.status || "active",
        plan: "full_access",
        current_period_end: periodEndFromUnix(subscription?.current_period_end),
        updated_at: new Date().toISOString()
      }, supabaseUrl, serviceKey);
    }

    if (stripeEvent.type === "customer.subscription.created" || stripeEvent.type === "customer.subscription.updated" || stripeEvent.type === "customer.subscription.deleted") {
      const subscription = stripeEvent.data.object;
      const userId = subscription.metadata?.supabase_user_id || await supabaseFindByCustomer(subscription.customer, supabaseUrl, serviceKey);
      if (!userId) return json(200, { received: true, note: "No matching Supabase user ID for subscription." });

      await supabaseUpsertSubscription({
        user_id: userId,
        stripe_customer_id: subscription.customer || null,
        stripe_subscription_id: subscription.id || null,
        status: subscription.status || "canceled",
        plan: "full_access",
        current_period_end: periodEndFromUnix(subscription.current_period_end),
        updated_at: new Date().toISOString()
      }, supabaseUrl, serviceKey);
    }

    if (stripeEvent.type === "invoice.payment_failed") {
      const invoice = stripeEvent.data.object;
      const userId = await supabaseFindByCustomer(invoice.customer, supabaseUrl, serviceKey);
      if (userId) {
        await supabaseUpsertSubscription({
          user_id: userId,
          stripe_customer_id: invoice.customer,
          stripe_subscription_id: invoice.subscription || null,
          status: "past_due",
          plan: "full_access",
          updated_at: new Date().toISOString()
        }, supabaseUrl, serviceKey);
      }
    }

    return json(200, { received: true });
  } catch (error) {
    return json(500, { error: error.message || "Webhook failed." });
  }
};
