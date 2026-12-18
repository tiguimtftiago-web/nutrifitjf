-- Apply this migration before switching the checkout Edge Function.
BEGIN;

CREATE OR REPLACE FUNCTION public.create_customer_order_with_coupon(p_order jsonb, p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_coupon public.coupons%rowtype;
  v_order public.customer_orders%rowtype;
  v_now timestamptz;
  v_subtotal_cents numeric := round((p_order->>'subtotal')::numeric * 100);
  v_personalization_cents numeric := round(coalesce((p_order->>'personalization_amount')::numeric, 0) * 100);
  v_delivery_cents numeric := round((p_order->>'delivery_fee')::numeric * 100);
  v_base_cents numeric := v_subtotal_cents - v_personalization_cents;
  v_discount_cents numeric;
BEGIN
  IF v_base_cents IS NULL OR v_delivery_cents IS NULL OR
     v_base_cents < 0 OR v_personalization_cents < 0 OR v_delivery_cents < 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Valores do pedido inválidos.';
  END IF;

  BEGIN
    SELECT c.* INTO STRICT v_coupon
    FROM public.coupons c
    WHERE upper(btrim(c.code)) = upper(btrim(p_code))
    FOR UPDATE;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION USING ERRCODE = 'NF001', MESSAGE = 'Cupom indisponível.';
  END;
  v_now := clock_timestamp();
  IF v_coupon.active IS DISTINCT FROM true
     OR (v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > v_now)
     OR (v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < v_now)
     OR (v_coupon.max_uses IS NOT NULL AND coalesce(v_coupon.uses_count, 0) >= v_coupon.max_uses)
     OR v_base_cents < round(coalesce(v_coupon.minimum_order_value, 0) * 100) THEN
    RAISE EXCEPTION USING ERRCODE = 'NF001', MESSAGE = 'Cupom indisponível.';
  END IF;

  v_discount_cents := least(v_base_cents, greatest(0,
    CASE WHEN v_coupon.discount_type IN ('percentage', 'percent')
      THEN round(v_base_cents * coalesce(v_coupon.discount_value, 0) / 100)
      ELSE round(coalesce(v_coupon.discount_value, 0) * 100)
    END));

  UPDATE public.coupons
  SET uses_count = coalesce(uses_count, 0) + 1
  WHERE id = v_coupon.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'NF001', MESSAGE = 'Cupom indisponível.';
  END IF;

  INSERT INTO public.customer_orders (
    customer_name, whatsapp, email, customer_profile_id,
    items, item_count, subtotal, delivery_fee, total, discount,
    cep, neighborhood, acquisition_source, acquisition_campaign,
    acquisition_medium, acquisition_content, notes, street, address_number,
    address_complement, city, state, address_reference,
    is_personalized, personalization_percent, personalization_amount
  ) VALUES (
    p_order->>'customer_name', p_order->>'whatsapp', p_order->>'email', NULL,
    p_order->'items', (p_order->>'item_count')::integer,
    v_subtotal_cents / 100, v_delivery_cents / 100,
    (v_subtotal_cents - v_discount_cents + v_delivery_cents) / 100,
    v_discount_cents / 100,
    p_order->>'cep', p_order->>'neighborhood',
    p_order->>'acquisition_source', p_order->>'acquisition_campaign',
    p_order->>'acquisition_medium', p_order->>'acquisition_content', p_order->>'notes',
    p_order->>'street', p_order->>'address_number', p_order->>'address_complement',
    p_order->>'city', p_order->>'state', p_order->>'address_reference',
    (p_order->>'is_personalized')::boolean,
    (p_order->>'personalization_percent')::numeric, v_personalization_cents / 100
  )
  RETURNING * INTO v_order;
  IF NOT FOUND OR v_order.id IS NULL OR v_order.order_code IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Pedido não confirmado.';
  END IF;

  RETURN jsonb_build_object('id', v_order.id, 'order_code', v_order.order_code,
    'discount', v_order.discount, 'total', v_order.total);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_customer_order_with_coupon(jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_customer_order_with_coupon(jsonb, text) TO service_role;

COMMIT;
