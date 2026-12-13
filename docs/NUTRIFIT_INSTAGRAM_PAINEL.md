# Instagram no NutriFit 360

A aba Instagram exibe leituras diárias do Metricool para @nutrifit_jf. Não há
sincronização automática nesta etapa. A rota não devolve nenhuma métrica sem
validar a sessão e obter `true` de `public.is_admin_user()` no Supabase.

Na implantação autorizada, configure no servidor `NUTRIFIT_INSTAGRAM_SNAPSHOT`
como JSON, sem prefixo `NEXT_PUBLIC_`. Estrutura:

```json
{"handle":"nutrifit_jf","source":"Metricool","rows":[{"date":"2026-01-01","followers":100}]}
```

O número acima é um exemplo fictício. Use apenas leituras observadas, no
calendário de Brasília, sem preencher dias ausentes com zero. O formato aceita
de 1 a 120 datas únicas e contagens inteiras não negativas; a ordem é normalizada.
Recarregar no painel lê a configuração atual do servidor, não aciona o Metricool.
Mantenha conversa, pedido pago e origem geográfica como indisponíveis enquanto
não houver uma atribuição verificável. Não publique dados reais no repositório.

A conexão do Metricool usada pelo assistente não é credencial de servidor.
Sincronização futura com API externa do Metricool exige plano elegível e token
próprio; esta primeira versão não modifica assinaturas, site público ou banco.
