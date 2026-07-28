function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  };
}

async function getUser(event, supabaseUrl, serviceKey) {
  const token = (event.headers.authorization || event.headers.Authorization || "").replace("Bearer ", "");
  if (!token) throw new Error("Please sign in first.");
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${token}`
    }
  });
  const user = await response.json();
  if (!response.ok || !user.id) throw new Error("Your login session could not be verified. Please sign in again.");
  return user;
}

async function getSubscription(userId, supabaseUrl, serviceKey) {
  const response = await fetch(`${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=stripe_customer_id,status&limit=1`, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error("Could not look up your subscription.");
  return data?.[0] || null;
}

exports.handler = async function(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!stripeSecretKey || !supabaseUrl || !serviceKey) {
    return json(500, { error: "Missing STRIPE_SECRET_KEY, SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY." });
  }

  try {
    const user = await getUser(event, supabaseUrl, serviceKey);
    const subscription = await getSubscription(user.id, supabaseUrl, serviceKey);
    if (!subscription?.stripe_customer_id) {
      return json(404, { error: "No Stripe customer was found for this account yet. If you just paid, wait a moment and refresh." });
    }

    const origin = event.headers.origin || "https://featherlinegenetics.com";
    const params = new URLSearchParams();
    params.append("customer", subscription.stripe_customer_id);
    params.append("return_url", `${origin}/#billing`);

    const stripeResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: params.toString()
    });
    const data = await stripeResponse.json();
    if (!stripeResponse.ok) throw new Error(data.error?.message || "Stripe customer portal could not open.");

    return json(200, { url: data.url });
  } catch (error) {
    return json(500, { error: error.message || "Customer portal failed." });
  }
};
