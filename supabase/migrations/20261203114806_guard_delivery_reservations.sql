-- Serialize reservations with delivery confirmations on the same parent row.
CREATE FUNCTION public.guard_delivery_reservations() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  contracted integer;
  order_state text;
  committed bigint;
BEGIN
  IF NEW.order_id IS NULL OR NEW.status NOT IN ('pendente', 'em_rota', 'entregue') THEN
    RETURN NEW;
  END IF;
  -- Permit corrections that release capacity, including on historical orders.
  IF TG_OP = 'UPDATE' AND OLD.order_id = NEW.order_id
     AND OLD.status IN ('pendente', 'em_rota', 'entregue')
     AND NEW.meal_quantity <= OLD.meal_quantity THEN
    RETURN NEW;
  END IF;
  SELECT item_count, status INTO contracted, order_state
    FROM public.customer_orders WHERE id = NEW.order_id FOR UPDATE;
  IF contracted IS NULL OR lower(order_state) IN ('cancelado','cancelada','canceled','cancelled') THEN
    RAISE EXCEPTION 'Pedido indisponível para entrega.';
  END IF;
  IF NEW.meal_quantity IS NULL OR NEW.meal_quantity <= 0 THEN
    RAISE EXCEPTION 'Informe uma quantidade positiva para a entrega.';
  END IF;
  SELECT coalesce(sum(meal_quantity),0) INTO committed
    FROM public.delivery_orders
    WHERE order_id = NEW.order_id AND status IN ('pendente','em_rota','entregue')
      AND (TG_OP = 'INSERT' OR id <> OLD.id);
  IF committed + NEW.meal_quantity > contracted THEN
    RAISE EXCEPTION 'Saldo insuficiente. Confira as entregas agendadas, em rota e confirmadas.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_delivery_reservations() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_delivery_reservations
BEFORE INSERT OR UPDATE OF status, meal_quantity, order_id ON public.delivery_orders
FOR EACH ROW EXECUTE FUNCTION public.guard_delivery_reservations();
