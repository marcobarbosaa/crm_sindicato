import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import Image from "next/image";
import styles from "./login.module.css";

const font = Bricolage_Grotesque({ subsets: ["latin"], display: "swap" });
const errors: Record<string, string> = {
  acesso: "Essa conta Google não tem acesso ao CRM. Entre com outra conta ou peça a liberação do seu e-mail.",
  falha: "Não foi possível concluir a entrada. Tente novamente.",
  configuracao: "O login ainda não foi configurado neste ambiente.",
};

export const metadata: Metadata = {
  title: "Entrar — Conecta Core",
  icons: { icon: "/branding/favicon.svg", shortcut: "/branding/favicon.svg" },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const message = erro && Object.hasOwn(errors, erro) ? errors[erro] : null;
  return (
    <main className={`${styles.page} ${font.className}`}>
      <div className={styles.card}>
        <Image src="/branding/conecta-core-simbolo.svg" alt="" width={56} height={56} unoptimized />
        <h1>Entrar na Conecta Core</h1>
        <p>Use a conta Google que foi liberada para o CRM.</p>
        {message && <p className={styles.error} role="alert">{message}</p>}
        {/* Plain links: the first one leaves the app through a server redirect. */}
        <a className={styles.google} href="/auth/google">Entrar com Google</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={styles.back} href="/">Voltar ao site</a>
      </div>
    </main>
  );
}
