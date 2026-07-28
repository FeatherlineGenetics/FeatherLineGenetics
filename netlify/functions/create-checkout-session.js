exports.handler = async function(event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const priceId = process.env.STRIPE_PRICE_ID;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!stripeSecretKey || !priceId || !supabaseUrl || !supabaseServiceKey) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing STRIPE_SECRET_KEY, STRIPE_PRICE_ID, SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY in Netlify environment variables." })
    };
  }

  const token = (event.headers.authorization || event.headers.Authorization || "").replace("Bearer ", "");
  if (!token) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Please sign in before upgrading." })
    };
  }

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      "apikey": supabaseServiceKey,
      "Authorization": `Bearer ${token}`
    }
  });
  const user = await userResponse.json();
  if (!userResponse.ok || !user.id) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Your login session could not be verified. Please sign in again." })
    };
  }

  const origin = event.headers.origin || event.headers.referer?.replace(/\/[^/]*$/, "") || "https://featherlinegenetics.com";
  const params = new URLSearchParams();
  params.append("mode", "subscription");
  params.append("line_items[0][price]", priceId);
  params.append("line_items[0][quantity]", "1");
  params.append("success_url", `${origin}/#checkout-success`);
  params.append("cancel_url", `${origin}/#billing`);
  params.append("allow_promotion_codes", "true");
  params.append("billing_address_collection", "auto");
  params.append("customer_email", user.email);
  params.append("client_reference_id", user.id);
  params.append("metadata[supabase_user_id]", user.id);
  params.append("metadata[email]", user.email);
  params.append("subscription_data[metadata][supabase_user_id]", user.id);
  params.append("subscription_data[metadata][email]", user.email);

  try {
    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: params.toString()
    });

    const data = await stripeResponse.json();
    if (!stripeResponse.ok) {
      return {
        statusCode: stripeResponse.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: data.error?.message || "Stripe rejected the checkout request." })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: data.url })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message || "Stripe checkout failed." })
    };
  }
};
