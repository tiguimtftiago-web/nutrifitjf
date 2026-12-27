-- Last administrative reset is not consumption; only orders explicitly carried
-- into that baseline or created afterwards may contribute to replenishment.
CREATE OR REPLACE VIEW public.inventory_purchase_order_review WITH (security_invoker=true) AS
WITH baseline AS (
  SELECT counted_at, substring(notes from 'NF-[0-9]{8}-REINICIO-ESTOQUE-[0-9]+') AS marker
  FROM public.inventory_count_sessions
  WHERE status='finalizada' AND notes ~ '^NF-[0-9]{8}-REINICIO-ESTOQUE-[0-9]+'
  ORDER BY counted_at DESC LIMIT 1
), scope AS (
  SELECT o.id AS order_id,o.order_code,o.item_count,o.status,o.created_at,o.items,o.is_personalized,o.inventory_consumed_at,
         o.status='enviado_whatsapp' AS pending_confirmation
  FROM public.customer_orders o LEFT JOIN baseline b ON true
  WHERE o.status IN ('enviado_whatsapp','confirmado','pago_recebido','em_preparo')
    AND (b.counted_at IS NULL OR o.created_at>=b.counted_at OR strpos(coalesce(o.notes,''),b.marker)>0)
    AND o.item_count>0
    AND NOT EXISTS (SELECT 1 FROM public.delivery_orders d WHERE d.order_id=o.id AND d.status='entregue' GROUP BY d.order_id HAVING sum(coalesce(d.meal_quantity,0))>=o.item_count)
), review AS (
  SELECT s.*, EXISTS(SELECT 1 FROM public.order_inventory_exceptions e WHERE e.order_id=s.order_id) AS has_exception,
   NOT EXISTS(SELECT 1 FROM public.order_inventory_requirements r WHERE r.order_id=s.order_id) AS no_requirements,
   EXISTS(SELECT 1 FROM public.order_inventory_requirements r LEFT JOIN public.inventory_items i ON i.id=r.item_id WHERE r.order_id=s.order_id AND (r.remaining_quantity IS NULL OR r.remaining_quantity<0 OR r.remaining_quantity>r.required_quantity OR i.id IS NULL OR NOT i.active)) AS invalid_requirements
  FROM scope s
)
SELECT order_id,order_code,item_count,status,created_at,pending_confirmation,
  (inventory_consumed_at IS NULL AND (has_exception OR no_requirements OR invalid_requirements)) AS requires_review,
  CASE WHEN inventory_consumed_at IS NOT NULL THEN NULL WHEN has_exception THEN 'Ficha técnica incompleta' WHEN no_requirements THEN 'Sem ficha de insumos' WHEN invalid_requirements THEN 'Conferir quantidades e insumos' ELSE NULL END AS review_reason,
  inventory_consumed_at IS NOT NULL AS food_already_consumed,
  (NOT coalesce(is_personalized,false) AND jsonb_typeof(items)='array' AND jsonb_array_length(CASE WHEN jsonb_typeof(items)='array' THEN items ELSE '[]'::jsonb END)>0
    AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(items)='array' THEN items ELSE '[]'::jsonb END) x WHERE lower(trim(coalesce(x->>'line',''))) NOT IN ('fit','performance','tradicional') OR coalesce(x->>'quantity','') !~ '^[1-9][0-9]*$')
    AND (SELECT count(*) FROM public.inventory_items pi WHERE pi.active AND pi.category='embalagem' AND pi.name IN ('Etiqueta para marmita — folha A4','Adesivo de lacre para marmita — folha A4','Adesivo grande para caixa — folha A4','Lacre redondo para caixa — folha A4','Caixa de envio CX 03 — 38 x 22 x 21 cm','Caixa de envio CX 07 — 29 x 21 x 16 cm'))=6
    AND (SELECT sum(CASE WHEN coalesce(x->>'quantity','') ~ '^[1-9][0-9]{0,5}$' THEN (x->>'quantity')::numeric ELSE 0 END) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(items)='array' THEN items ELSE '[]'::jsonb END) x)=item_count) AS standard_meal_packaging
FROM review;

-- Keep original columns and types for existing callers. Partial/incomplete orders
-- are visible in the review view but do not manufacture an apparently complete bill.
CREATE OR REPLACE VIEW public.inventory_purchase_order_demand WITH (security_invoker=true) AS
WITH food_by_order AS (
 SELECT r.item_id,o.order_id,o.order_code,o.pending_confirmation,sum(r.remaining_quantity) AS remaining_quantity
 FROM public.order_inventory_requirements r
 JOIN public.inventory_purchase_order_review o ON o.order_id=r.order_id
 WHERE NOT o.requires_review AND NOT o.food_already_consumed AND r.remaining_quantity>0
 GROUP BY r.item_id,o.order_id,o.order_code,o.pending_confirmation
), box_plan AS (
 SELECT o.*, (item_count/15 + CASE WHEN item_count%15>5 THEN 1 ELSE 0 END) AS cx03,
   CASE WHEN item_count%15 BETWEEN 1 AND 5 THEN 1 ELSE 0 END AS cx07
 FROM public.inventory_purchase_order_review o WHERE standard_meal_packaging
), packaging_by_order AS (
 SELECT i.id AS item_id,o.order_id,o.order_code,o.pending_confirmation,
   greatest(p.quantity-coalesce((SELECT sum(m.quantity) FROM public.inventory_movements m WHERE m.item_id=i.id AND m.reference_type='customer_order' AND m.reference_id=o.order_id::text AND m.movement_type='consumo'),0),0) AS remaining_quantity
 FROM box_plan o CROSS JOIN LATERAL (VALUES
   ('Etiqueta para marmita — folha A4',o.item_count::numeric/12),
   ('Adesivo de lacre para marmita — folha A4',o.item_count::numeric/16),
   ('Adesivo grande para caixa — folha A4',(o.cx03+o.cx07)::numeric/6),
   ('Lacre redondo para caixa — folha A4',(o.cx03+o.cx07)::numeric/6),
   ('Caixa de envio CX 03 — 38 x 22 x 21 cm',o.cx03::numeric),
   ('Caixa de envio CX 07 — 29 x 21 x 16 cm',o.cx07::numeric)
 ) p(name,quantity)
 JOIN public.inventory_items i ON i.name=p.name AND i.active AND i.category='embalagem'
 WHERE p.quantity>0
), per_order AS (
 -- max rather than addition prevents repeated demand if a packaging requirement already exists.
 SELECT item_id,order_id,order_code,pending_confirmation,max(remaining_quantity) AS remaining_quantity
 FROM (SELECT * FROM food_by_order UNION ALL SELECT * FROM packaging_by_order) all_lines
 GROUP BY item_id,order_id,order_code,pending_confirmation
)
 SELECT item_id,sum(remaining_quantity) AS required_quantity,count(DISTINCT order_id) AS order_count,
   array_agg(DISTINCT order_code ORDER BY order_code) AS order_codes,bool_or(pending_confirmation) AS pending_confirmation
 FROM per_order WHERE remaining_quantity>0 GROUP BY item_id;
REVOKE ALL ON public.inventory_purchase_order_demand FROM PUBLIC,anon;
GRANT SELECT ON public.inventory_purchase_order_demand TO authenticated,service_role;

CREATE OR REPLACE VIEW public.inventory_purchase_alerts WITH (security_invoker=true) AS
WITH amounts AS (
 SELECT i.id AS item_id,i.name,i.category,i.unit,i.current_quantity,i.minimum_quantity,
   coalesce(d.required_quantity,0::numeric) AS required_quantity,
   greatest(coalesce(d.required_quantity,0::numeric)-i.current_quantity,0::numeric) AS shortage_quantity,
   coalesce(d.order_count,0::bigint) AS order_count,
   CASE WHEN coalesce(d.required_quantity,0::numeric)>i.current_quantity THEN 'COMPRAR'::text
        WHEN i.minimum_quantity>0 AND i.current_quantity<=i.minimum_quantity THEN 'ESTOQUE BAIXO'::text ELSE 'OK'::text END AS status,
   i.average_cost,
   CASE WHEN i.category='embalagem' AND i.name LIKE 'Caixa de envio CX %' AND i.average_cost>0 THEN 1::numeric WHEN i.unit='folha' AND i.average_cost>0 AND coalesce(i.purchase_pack_size,0)<=0 THEN 1::numeric ELSE i.purchase_pack_size END AS purchase_pack_size,
   CASE WHEN i.category='embalagem' AND i.name LIKE 'Caixa de envio CX %' AND i.average_cost>0 THEN i.average_cost WHEN i.unit='folha' AND i.average_cost>0 AND coalesce(i.purchase_pack_size,0)<=0 THEN i.average_cost ELSE i.purchase_pack_cost END AS purchase_pack_cost,i.supplier,
   coalesce(d.order_codes,ARRAY[]::text[]) AS order_codes,coalesce(d.pending_confirmation,false) AS pending_confirmation
 FROM public.inventory_items i LEFT JOIN public.inventory_purchase_order_demand d ON d.item_id=i.id
 WHERE i.active AND (coalesce(d.required_quantity,0::numeric)>i.current_quantity OR (i.minimum_quantity>0 AND i.current_quantity<=i.minimum_quantity))
)
SELECT item_id,name,category,unit,current_quantity,minimum_quantity,required_quantity,shortage_quantity,order_count,status,
  CASE WHEN shortage_quantity<=0 THEN 0::numeric
       WHEN purchase_pack_size>0 AND purchase_pack_cost>0 THEN ceil(shortage_quantity/purchase_pack_size)*purchase_pack_cost
       WHEN unit='folha' AND average_cost>0 THEN ceil(shortage_quantity)*average_cost
       WHEN average_cost>0 THEN shortage_quantity*average_cost ELSE NULL::numeric END AS estimated_cost,
  CASE WHEN shortage_quantity>0 AND purchase_pack_size>0 AND purchase_pack_cost>0 THEN ceil(shortage_quantity/purchase_pack_size) ELSE NULL::numeric END AS packages_to_buy,
  purchase_pack_size,purchase_pack_cost,order_codes,pending_confirmation,supplier
FROM amounts ORDER BY CASE status WHEN 'COMPRAR' THEN 0 ELSE 1 END,shortage_quantity DESC,name;
REVOKE ALL ON public.inventory_purchase_order_review FROM PUBLIC,anon;
GRANT SELECT ON public.inventory_purchase_order_review TO authenticated,service_role;

-- Preserve the legacy catalogue-wide planning interface, but replace historical
-- demand with the same scoped outstanding demand. Minimum stock stays a reserve,
-- not an urgent order notification.
CREATE OR REPLACE VIEW public.inventory_purchase_needs WITH (security_invoker=true) AS
SELECT i.id AS item_id,i.name,i.unit,i.current_quantity,i.minimum_quantity,i.average_cost,
 coalesce(d.required_quantity,0::numeric) AS required_for_orders,
 greatest(coalesce(d.required_quantity,0::numeric)+i.minimum_quantity-i.current_quantity,0::numeric) AS quantity_to_buy,
 CASE WHEN i.purchase_pack_size>0 AND i.purchase_pack_cost>0 THEN
   ceil(greatest(coalesce(d.required_quantity,0::numeric)+i.minimum_quantity-i.current_quantity,0::numeric)/i.purchase_pack_size)*i.purchase_pack_cost
 ELSE greatest(coalesce(d.required_quantity,0::numeric)+i.minimum_quantity-i.current_quantity,0::numeric)*i.average_cost END AS estimated_cost,
 i.purchase_pack_size,i.purchase_pack_cost,
 CASE WHEN i.purchase_pack_size>0 THEN ceil(greatest(coalesce(d.required_quantity,0::numeric)+i.minimum_quantity-i.current_quantity,0::numeric)/i.purchase_pack_size) ELSE NULL::numeric END AS packages_to_buy
FROM public.inventory_items i LEFT JOIN public.inventory_purchase_order_demand d ON d.item_id=i.id WHERE i.active;
