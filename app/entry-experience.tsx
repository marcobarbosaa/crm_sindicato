import { Bricolage_Grotesque } from "next/font/google";
import Image from "next/image";
import { About } from "./landing/about";
import { Features } from "./landing/features";
import { ProcessAnimation } from "./landing/process-animation";
import { ProductScreen } from "./landing/product-screen";
import styles from "./landing/landing.module.css";

const font = Bricolage_Grotesque({ subsets: ["latin"], display: "swap" });

function Brand() {
  return <span className={styles.brand}>
    <Image src="/branding/conecta-core-simbolo.svg" alt="" width={34} height={34} unoptimized />
    <span>conecta <strong>core</strong></span>
  </span>;
}

export function EntryExperience({ accessHref }: { accessHref: string }) {
  return (
    <div className={`${styles.landing} ${font.className}`}>
      <header id="topo" className={`${styles.wrap} ${styles.bar}`}>
        <Brand />
        <a className={styles.enter} href={accessHref}>Entrar</a>
      </header>
      <main>
        <section id="como-funciona" className={`${styles.wrap} ${styles.hero}`}>
          <div className={styles.intro}>
            <h1>Cada empresa, com sua história em dia.</h1>
            <p>Cadastro, e-mails e retornos no mesmo lugar, para a próxima conversa começar de onde a última parou.</p>
            <a className={styles.primary} href={accessHref}>Entrar no CRM</a>
          </div>
          <ProcessAnimation />
        </section>
        <div id="exemplo" className={styles.stage}>
          <div className={styles.wrap}><ProductScreen /></div>
        </div>
        <Features className={styles.wrap} />
        <About className={styles.wrap} />
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div className={styles.closing}>
            <h2>A próxima conversa já pode começar.</h2>
            <a className={styles.closingAction} href={accessHref}>Entrar no CRM</a>
          </div>
          <div className={styles.footerGrid}>
            <div>
              <Brand />
              <p>Empresas, contatos, e-mails e retornos no mesmo lugar.</p>
            </div>
            <nav aria-label="Produto">
              <h3>Produto</h3>
              <a href="#empresas-e-contatos">Empresas e contatos</a>
              <a href="#e-mails">E-mails</a>
              <a href="#envios-inteligentes">Envios Inteligentes</a>
              <a href="#follow-ups">Follow-ups</a>
            </nav>
            <nav aria-label="Descubra">
              <h3>Descubra</h3>
              <a href="#por-que">Por que a Conecta Core</a>
              <a href="#como-funciona">Como funciona</a>
              <a href="#exemplo">Testar o exemplo</a>
            </nav>
            <nav aria-label="Ajuda">
              <h3>Ajuda</h3>
              <a href="#perguntas">Perguntas frequentes</a>
              <a href={accessHref}>Entrar no CRM</a>
              <a href="#topo">Voltar ao início</a>
            </nav>
          </div>
          <p className={styles.legal}>© {new Date().getFullYear()} Conecta Core</p>
        </div>
      </footer>
    </div>
  );
}
