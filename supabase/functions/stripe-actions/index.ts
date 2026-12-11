import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function formEncode(obj: Record<string, unknown>, prefix = ""): string {
  const parts: string[] = [];
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined || val === null) continue;
    const k = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        if (typeof item === "object" && item !== null) {
          parts.push(formEncode(item as Record<string, unknown>, `${k}[${idx}]`));
        } else {
          parts.push(`${encodeURIComponent(`${k}[${idx}]`)}=${encodeURIComponent(String(item))}`);
        }
      });
    } else if (typeof val === "object") {
      parts.push(formEncode(val as Record<string, unknown>, k));
    } else {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(val))}`);
    }
  }
  return parts.filter(Boolean).join("&");
}

async function stripeApi(
  method: string,
  path: string,
  secretKey: string,
  payload?: Record<string, unknown>,
  connectedAccountId?: string
) {
  const headers: Record<string, string> = {
    Authorization: "Basic " + btoa(`${secretKey}:`),
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (connectedAccountId) {
    headers["Stripe-Account"] = connectedAccountId;
  }

  const res = await fetch(`https://api.stripe.com${path}`, {
    method,
    headers,
    body: method === "POST" && payload ? formEncode(payload) : undefined,
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || `Stripe error (${res.status})`);
  }
  return data;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      throw new Error("STRIPE_SECRET_KEY is not set in Supabase secrets.");
    }

    const body = await req.json();
    const action = body.action;

    if (action === "create_connect_link") {
      let accountId = body.stripe_account_id;
      if (!accountId) {
        const acct = await stripeApi("POST", "/v1/accounts", stripeKey, {
          type: "express",
          country: body.country || "GB",
          capabilities: {
            card_payments: { requested: "true" },
            transfers: { requested: "true" },
          },
        });
        accountId = acct.id;
      }

      const returnBase = body.return_url || "https://example.com";
      const link = await stripeApi("POST", "/v1/account_links", stripeKey, {
        account: accountId,
        refresh_url: returnBase,
        return_url: returnBase,
        type: "account_onboarding",
      });

      return new Response(
        JSON.stringify({ stripe_account_id: accountId, onboarding_url: link.url }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "check_account_status") {
      const acct = await stripeApi(
        "GET",
        `/v1/accounts/${encodeURIComponent(body.stripe_account_id)}`,
        stripeKey
      );
      return new Response(
        JSON.stringify({ charges_enabled: Boolean(acct.charges_enabled) }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "create_checkout") {
      const currency = String(body.currency || "usd").toLowerCase();
      const totalAmount = Number(body.total || 0);
      const feePercent = Number(body.application_fee_percent || 0);
      const unitAmount = Math.round(totalAmount * 100);
      const returnBase = body.return_url || "https://example.com";

      const payload: Record<string, unknown> = {
        mode: "payment",
        success_url: `${returnBase}?paid_job=${encodeURIComponent(body.job_id || "")}`,
        cancel_url: returnBase,
        line_items: [
          {
            price_data: {
              currency,
              product_data: { name: `Job ${body.job_id} — ${body.summary || "AC Service Quote"}` },
              unit_amount: unitAmount,
            },
            quantity: 1,
          },
        ],
        metadata: { job_id: body.job_id || "", quote_id: body.quote_id || "" },
      };

      if (feePercent > 0 && unitAmount > 0) {
        const feeCents = Math.round(unitAmount * (feePercent / 100));
        if (feeCents > 0) {
          payload.payment_intent_data = { application_fee_amount: feeCents };
        }
      }

      const session = await stripeApi(
        "POST",
        "/v1/checkout/sessions",
        stripeKey,
        payload,
        body.stripe_account_id
      );

      return new Response(
        JSON.stringify({ session_id: session.id, checkout_url: session.url }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "check_payment") {
      const session = await stripeApi(
        "GET",
        `/v1/checkout/sessions/${encodeURIComponent(body.session_id)}`,
        stripeKey,
        undefined,
        body.stripe_account_id
      );
      const paid = session.payment_status === "paid";
      const amount = Number(((session.amount_total || 0) / 100).toFixed(2));
      return new Response(
        JSON.stringify({ paid, payment_status: session.payment_status, amount }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    throw new Error("Unknown action");
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});