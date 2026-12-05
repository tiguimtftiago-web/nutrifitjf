import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Exclusão de Dados | Nutrifit",
  description: "Como solicitar a exclusão de dados pessoais tratados pela Nutrifit.",
  alternates: { canonical: "/exclusao-de-dados" },
};

export default function DataDeletionPage() {
  return (
    <main className="nf-store min-h-screen bg-(--shop-base) px-5 py-10 text-white">
      <article className="mx-auto max-w-3xl space-y-6 text-sm leading-7">
        <Link href="/" className="font-bold text-(--shop-leaf)">Voltar ao site</Link>
        <h1 className="text-3xl font-black">Solicitação de exclusão de dados</h1>
        <p>A Nutrifit, CNPJ 64.776.469/0001-08, disponibiliza este canal para titulares solicitarem a exclusão de dados pessoais, inclusive dados fornecidos pelo WhatsApp, conforme a LGPD.</p>
        <h2 className="text-lg font-bold text-(--shop-leaf)">Como solicitar</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Envie um e-mail com o assunto Solicitação de exclusão de dados ou entre em contato pelo WhatsApp oficial.</li>
          <li>Informe seu nome, telefone associado ao atendimento e quais dados deseja excluir. Não envie senhas nem códigos de acesso.</li>
          <li>A equipe poderá confirmar sua identidade e informará o andamento e o resultado da solicitação pelo canal de contato.</li>
        </ol>
        <p>Os dados elegíveis serão eliminados ou anonimizados. Registros cuja conservação seja necessária por obrigação legal ou outra hipótese autorizada pela LGPD poderão ser mantidos pelo prazo aplicável, com acesso restrito. A solicitação não exclui automaticamente dados mantidos pela Meta ou outros controladores independentes.</p>
        <p>Você também pode solicitar a interrupção de mensagens promocionais sem excluir seu cadastro.</p>
        <div className="space-y-2 rounded-2xl border border-white/10 p-5">
          <a className="block break-all font-bold text-(--shop-leaf) underline" href="mailto:NutriFit.cozinhajf@gmail.com?subject=Solicita%C3%A7%C3%A3o%20de%20exclus%C3%A3o%20de%20dados">NutriFit.cozinhajf@gmail.com</a>
          <a className="block font-bold text-(--shop-leaf) underline" href="https://wa.me/5532998030038">WhatsApp: (32) 99803-0038</a>
        </div>
        <Link href="/privacidade" className="underline">Política de Privacidade</Link>
      </article>
    </main>
  );
}
