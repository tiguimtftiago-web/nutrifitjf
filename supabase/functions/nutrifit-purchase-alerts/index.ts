import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
import { summarizePurchaseAlerts } from "./summary.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
const META_WHATSAPP_ACCESS_TOKEN = Deno.env.get("META_WHATSAPP_ACCESS_TOKEN") ?? "";
const META_PHONE_NUMBER_ID = Deno.env.get("META_PHONE_NUMBER_ID") ?? "";
const META_ALERT_TO_PHONE = Deno.env.get("META_ALERT_TO_PHONE") ?? "5532998030038";

type Config = {
  id: number;
  vapid_public_key: string | null;
  vapid_private_key: string | null;
  cron_token: string;
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sendWhatsAppText(to: string, body: string) {
  if (!META_WHATSAPP_ACCESS_TOKEN || !META_PHONE_NUMBER_ID) return { configured: false, sent: false, reason: "whatsapp_not_configured" };
  const response = await fetch(`https://graph.facebook.com/v23.0/${META_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: "Bearer " + META_WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: false, body } }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(data));
  return { configured: true, sent: true, id: data?.messages?.[0]?.id ?? null };
}

async function ensureVapid(config: Config) {
  if (config.vapid_public_key && config.vapid_private_key) return config;
  const keys = webpush.generateVAPIDKeys();
  const { data, error } = await supabase
    .from("admin_push_config")
    .update({
      vapid_public_key: keys.publicKey,
      vapid_private_key: keys.privateKey,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id,vapid_public_key,vapid_private_key,cron_token")
    .single();
  if (error || !data) throw new Error("Não foi possível inicializar as chaves VAPID.");
  return data as Config;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return response({ error: "Method Not Allowed" }, 405);

  const { data: rawConfig, error: configError } = await supabase
    .from("admin_push_config")
    .select("id,vapid_public_key,vapid_private_key,cron_token")
    .eq("id", 1)
    .single();

  if (configError || !rawConfig) return response({ error: "Push config unavailable" }, 500);
  const config = rawConfig as Config;

  if (req.headers.get("x-nutrifit-cron") !== config.cron_token) {
    return response({ error: "Unauthorized" }, 401);
  }

  if (req.headers.get("x-nutrifit-whatsapp-test") === "1") {
    try {
      const result = await sendWhatsAppText(META_ALERT_TO_PHONE, "*NUTRIFIT • TESTE WHATSAPP*\n\nO alerta automático de estoque está conectado ao WhatsApp. Este é um teste do sistema administrativo.");
      return response({ ok: true, whatsapp: result });
    } catch (error: any) {
      return response({ ok: false, whatsapp: { configured: true, sent: false, reason: String(error?.message ?? error) } }, 502);
    }
  }

  const ready = await ensureVapid(config);
  if (req.headers.get("x-nutrifit-test") === "1") {
    webpush.setVapidDetails(
      "mailto:nutrifit.cozinhajf@gmail.com",
      ready.vapid_public_key!,
      ready.vapid_private_key!,
    );

    const { data: subscriptions, error: subError } = await supabase
      .from("admin_push_subscriptions")
      .select("id,endpoint,p256dh,auth,active")
      .eq("active", true);

    if (subError) return response({ error: "Não foi possível ler as assinaturas." }, 500);

    const payload = JSON.stringify({
      title: "Nutrifit • Teste de alerta",
      body: "As notificações de compra estão funcionando neste celular.",
      tag: "nutrifit-push-test",
      url: "/admin",
    });

    let sent = 0;
    let removed = 0;
    let lastError = "";
    let lastStatus = null;

    for (const sub of subscriptions ?? []) {
      try {
        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        }, payload);
        sent++;
      } catch (error: any) {
        const status = error?.statusCode;
        if (status === 401 || status === 403 || status === 404 || status === 410) {
          await supabase.from("admin_push_subscriptions").update({ active: false }).eq("id", sub.id);
          removed++;
        } else {
          lastError = String(error?.message ?? error);
          lastStatus = error?.statusCode ?? null;
          console.error("push test failed", sub.id, error?.message ?? error);
        }
      }
    }

    return response({ ok: true, test: true, sent, removed, lastError, lastStatus });
  }

  webpush.setVapidDetails(
    "mailto:nutrifit.cozinhajf@gmail.com",
    ready.vapid_public_key!,
    ready.vapid_private_key!,
  );

  const [alertResult, reviewResult, stateResult] = await Promise.all([
    supabase.from("inventory_purchase_alerts").select("*").order("item_id").limit(1000),
    supabase.from("inventory_purchase_order_review").select("order_code,item_count,requires_review,review_reason,pending_confirmation,standard_meal_packaging").order("order_code").limit(1000),
    supabase.from("admin_push_alert_state").select("active,fingerprint").eq("id", 1).single(),
  ]);
  if (alertResult.error || reviewResult.error || stateResult.error || !stateResult.data ||
      (alertResult.data?.length ?? 0)>=1000 || (reviewResult.data?.length ?? 0)>=1000) {
    return response({error:"Consulta de compras indisponível ou incompleta."},500);
  }
  const summary = summarizePurchaseAlerts(alertResult.data ?? [],reviewResult.data ?? []);
  const state=stateResult.data;
  if (req.headers.get("x-nutrifit-preview")==="1") return response({ok:true,preview:true,summary});
  const previousWasV2=typeof state.fingerprint==="string"&&state.fingerprint.startsWith('{"version":2,');
  if (!summary.active && (!state.active || !previousWasV2)) {
    if(state.active) await supabase.from("admin_push_alert_state").update({active:false,fingerprint:null,updated_at:new Date().toISOString()}).eq("id",1);
    return response({ok:true,sent:0,reason:"no_urgent_purchase_alerts"});
  }
  if(summary.active&&state.active&&state.fingerprint===summary.fingerprint) return response({ok:true,sent:0,reason:"unchanged"});
  const {data:subscriptions,error:subError}=await supabase.from("admin_push_subscriptions").select("id,endpoint,p256dh,auth,active").eq("active",true);
  if(subError)return response({error:"Não foi possível ler as assinaturas."},500);
  const payload=JSON.stringify({
    title:summary.active?summary.title:"NUTRIFIT | Compras em dia",
    body:summary.active?summary.body:"Não há faltas de compras nem fichas pendentes no planejamento.",
    tag:"nutrifit-purchase-alert",
    url:"/admin?aba=compras",
    actionTitle:"VER LISTA DE COMPRAS",
  });

  let sent = 0;
  let removed = 0;

  for (const sub of subscriptions ?? []) {
    try {
      await webpush.sendNotification({
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      }, payload);
      sent++;
    } catch (error: any) {
      const status = error?.statusCode;
      if (status === 404 || status === 410) {
        await supabase.from("admin_push_subscriptions").update({ active: false }).eq("id", sub.id);
        removed++;
      } else {
        console.error("push send failed", sub.id, error?.message ?? error);
      }
    }
  }

  if(sent>0 || !summary.active) await supabase.from("admin_push_alert_state").update({
    active: summary.active,
    fingerprint: summary.active ? summary.fingerprint : null,
    updated_at: new Date().toISOString(),
  }).eq("id", 1);

  return response({
    ok: true,
    sent,
    removed,
    alerts: summary.shortageCount+summary.reviewCount,
    shortage_items: summary.shortageCount,
    review_orders: summary.reviewCount,
  });
});

