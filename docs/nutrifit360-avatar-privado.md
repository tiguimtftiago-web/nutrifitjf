# Avatar privado no NutriFit 360

O painel autenticado carrega apenas o arquivo `<auth-user-id>/avatar.jpg` do próprio login. Uma conta sem imagem continua com o avatar padrão. A cena principal fica intacta. Não incluir imagens de clientes, IDs reais nem senhas no repositório.

## Preparação em homologação

1. No Storage, crie um bucket **privado** chamado `nutrifit360-private-avatars`, aceitando apenas JPEG e tamanho máximo de 512 KiB.
2. Adicione as políticas abaixo. A restritiva também protege o bucket de políticas permissivas já existentes em `storage.objects`. Não use URL pública ou assinada.
3. No painel autorizado, verifique o UID da conta do solicitante. Faça upload do JPEG em `<UID>/avatar.jpg`, com cache privado ou desabilitado. Não configure outros usuários. Não registre o UID ou o arquivo no Git.
4. Em ambiente isolado, valide no celular: conta titular vê a imagem, outra conta mantém seu avatar e não lê o objeto da primeira, e sem login não há imagem. Confirme ainda que sair do painel e entrar em outra conta descarta a imagem anterior. Publicação só após homologação.

```sql
create policy "nf360_avatar_isolation" on storage.objects
as restrictive for select to public
using (
  bucket_id <> 'nutrifit360-private-avatars'
  or name = (select auth.uid())::text || '/avatar.jpg'
);

create policy "nf360_avatar_owner_get" on storage.objects
for select to authenticated
using (
  bucket_id = 'nutrifit360-private-avatars'
  and name = (select auth.uid())::text || '/avatar.jpg'
);
```
