-- GA4 BigQuery, somente leitura. Substitua projeto e conjunto de dados.
-- Use dias encerrados. Sessões são atribuídas ao período dos eventos lidos.
-- purchase representa aceite do pedido pelo servidor, sem comprovação de pagamento.
WITH events AS (
  SELECT user_pseudo_id AS visitor,
    (SELECT value.int_value FROM UNNEST(event_params) WHERE key='ga_session_id') AS session_id,
    event_name, event_timestamp, ecommerce.transaction_id AS code,
    (SELECT COALESCE(value.double_value,CAST(value.int_value AS FLOAT64),value.float_value)
      FROM UNNEST(event_params) WHERE key='value') AS amount
  FROM `project.analytics_XXXXXXXXX.events_*`
  WHERE _TABLE_SUFFIX BETWEEN @inicio AND @fim AND user_pseudo_id IS NOT NULL
    AND event_name IN ('page_view','view_item','add_to_cart','begin_checkout','purchase')
    AND REGEXP_CONTAINS((SELECT value.string_value FROM UNNEST(event_params) WHERE key='page_location'),
      r'^https://(www\.)?nutrifitjf\.com\.br/(combo-five-plus/?)?([?#].*)?$')
), sessions AS (
  SELECT visitor, session_id,
    MIN(IF(event_name='add_to_cart',event_timestamp,NULL)) AS added,
    MAX(IF(event_name='purchase',event_timestamp,NULL)) AS bought,
    LOGICAL_OR(event_name='begin_checkout') AS checkout
  FROM events WHERE session_id IS NOT NULL GROUP BY visitor, session_id
), orders AS (
  SELECT code, amount FROM events WHERE event_name='purchase' AND code IS NOT NULL AND code NOT IN ('','(not set)')
  QUALIFY ROW_NUMBER() OVER (PARTITION BY code ORDER BY event_timestamp)=1
)
SELECT COUNT(*) AS sessoes, COUNTIF(checkout) AS sessoes_checkout,
  100*SAFE_DIVIDE(COUNTIF(bought IS NOT NULL),COUNT(*)) AS conversao_pct,
  100*SAFE_DIVIDE(COUNTIF(added IS NOT NULL AND (bought IS NULL OR bought<added)),COUNT(added)) AS abandono_pct,
  (SELECT AVG(amount) FROM orders) AS ticket_medio_brl
FROM sessions;
