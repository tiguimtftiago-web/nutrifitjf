# Avatar privado no NutriFit 360

O painel busca apenas o JPEG da conta autenticada pela API do Supabase. Não inclua imagens, IDs reais ou credenciais no Git. Sem imagem, o avatar padrão permanece.

A estrutura de produção já foi provisionada; não reaplique ao banco ativo. Em homologação, crie a estrutura abaixo e insira apenas uma imagem sintética por canal administrativo. Verifique a conta titular, uma segunda conta, logout e acesso anônimo antes da publicação.

```sql
create table public.nutrifit360_private_avatars (
 user_id uuid primary key references auth.users(id) on delete cascade,
 jpeg_base64 text not null check (length(jpeg_base64) between 4 and 699052 and left(jpeg_base64,4)='/9j/')
);
alter table public.nutrifit360_private_avatars enable row level security;
revoke all on public.nutrifit360_private_avatars from public, anon, authenticated;
grant select on public.nutrifit360_private_avatars to authenticated;
create policy nf360_read_own_avatar on public.nutrifit360_private_avatars for select to authenticated using ((select auth.uid()) = user_id);
```
