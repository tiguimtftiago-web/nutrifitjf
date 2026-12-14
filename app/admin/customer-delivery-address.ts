type Address = {
  street?: string | null; address_number?: string | null; address_complement?: string | null;
  neighborhood?: string | null; city?: string | null; state?: string | null; cep?: string | null;
};
type AddressOrder = Address & { customer_profile_id?: string | null; whatsapp?: string | null };
export type CustomerDeliveryAddress = Address & { customer_profile_id: string };

export const deliveryAddressFields = "customer_profile_id,street,address_number,address_complement,neighborhood,city,state,cep";

function normalizePhone(phone?: string | null) {
  const digits = (phone || "").replace(/\D/g, "");
  return /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
}

export function formatDeliveryAddress(address?: Address | null) {
  const street = address?.street?.trim();
  const number = address?.address_number?.trim();
  if (!street || !number) return "";
  const cep = address?.cep?.replace(/\D/g, "").replace(/^(\d{5})(\d{3})$/, "$1-$2");
  return [
    street + ", " + number,
    address?.address_complement?.trim(),
    address?.neighborhood?.trim(),
    [address?.city?.trim(), address?.state?.trim()].filter(Boolean).join(" - "),
    cep?.length === 9 ? "CEP " + cep : "",
  ].filter(Boolean).join(" · ");
}

export async function printDeliveryAddress(order: AddressOrder, read: (path: string) => Promise<unknown>, boxClass = "") {
  let profileId = order.customer_profile_id;
  let registered: CustomerDeliveryAddress | undefined;
  try {
    if (!profileId) {
      const phone = normalizePhone(order.whatsapp);
      if (/^\d{10,11}$/.test(phone)) {
        const rows = await read("customer_profiles?select=id&whatsapp_normalized=eq." + phone + "&limit=2");
        if (Array.isArray(rows) && rows.length === 1 && typeof rows[0]?.id === "string") profileId = rows[0].id;
      }
    }
    if (profileId) {
      const rows = await read("customer_delivery_addresses?select=" + deliveryAddressFields + "&customer_profile_id=eq." + encodeURIComponent(profileId) + "&limit=1");
      if (Array.isArray(rows)) registered = rows[0];
    }
  } catch { /* The current order address remains usable if the optional lookup fails. */ }
  const registeredText = formatDeliveryAddress(registered);
  const orderText = formatDeliveryAddress(order);
  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c] || c));
  if (!registeredText && !orderText) return "";
  const normalize = (s?: string | null) => (s || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\s]/g, "");
  const differs = registeredText && orderText && (
    normalize(registered?.street) !== normalize(order.street) ||
    normalize(registered?.address_number) !== normalize(order.address_number) ||
    (order.cep && registered?.cep && order.cep.replace(/\D/g,"") !== registered.cep.replace(/\D/g,""))
  );
  const contents = registeredText
    ? "<b>Endereço cadastrado:</b> " + esc(registeredText) + (differs ? "<br><b>Endereço informado neste pedido (diferente do cadastro):</b> " + esc(orderText) : (order.address_complement?.trim() && normalize(order.address_complement) !== normalize(registered?.address_complement) ? "<br><b>Complemento neste pedido:</b> " + esc(order.address_complement.trim()) : ""))
    : "<b>Endereço informado no pedido:</b> " + esc(orderText);
  return '<div class="' + esc(boxClass) + '" style="grid-column:1/-1">' + contents + '</div>';
}
