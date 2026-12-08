import { History, Mail, ShieldCheck, Table2 } from "lucide-react";
import styles from "./about.module.css";

const reasons = [
  [Table2, "Sua planilha vira cadastro", "Você indica as colunas, revisa os dados e começa a trabalhar sem digitar empresa por empresa."],
  [Mail, "Os e-mails saem do seu Gmail", "As empresas recebem do endereço que já conhecem."],
  [ShieldCheck, "Nada sai sem revisão", "Nos Envios Inteligentes, o envio só acontece depois da sua confirmação."],
  [History, "O histórico fica com a empresa", "Quem retomar a conversa vê o que já foi enviado e o que ficou combinado."],
] as const;

const questions = [
  ["Preciso instalar alguma coisa?", "Não. A Conecta Core funciona no navegador."],
  ["Consigo trazer a planilha que já uso?", "Sim. Na importação você relaciona as colunas e confere os dados antes de gravar."],
  ["De qual conta os e-mails são enviados?", "Da conta Gmail que você conectar nas configurações."],
  ["Os PDFs são enviados assim que eu subo os arquivos?", "Não. O sistema identifica as empresas pelo CNPJ e espera você revisar e confirmar."],
  ["Quem pode acessar o CRM?", "Apenas as pessoas autorizadas, que precisam se identificar para entrar."],
];

export function About({ className }: { className: string }) {
  return (
    <>
      <section id="por-que" className={styles.why}>
        <div className={className}>
          <h2>Por que a Conecta Core?</h2>
          <ul>
            {reasons.map(([Icon, title, text]) => <li key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>)}
          </ul>
        </div>
      </section>
      <section id="perguntas" className={`${className} ${styles.faq}`}>
        <h2>Perguntas frequentes</h2>
        <div>
          {questions.map(([question, answer]) => <details key={question} name="perguntas">
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
    </>
  );
}
