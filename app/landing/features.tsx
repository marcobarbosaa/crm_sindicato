"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import styles from "./features.module.css";

// Each scene starts when it scrolls into view. "at" is its delay in seconds.
const at = (seconds: number) => ({ "--at": `${seconds}s` }) as CSSProperties;

function Companies() {
  return <>
    <p className={styles.search}><span className={styles.typed}>Santos</span></p>
    {[["Aurora Tecnologia", "São Paulo"], ["Vértice Comércio", "Santos"], ["Horizonte Serviços", "Campinas"], ["Porto Claro Logística", "Santos"]].map(([name, city]) =>
      <p key={name} className={`${styles.card} ${city === "Santos" ? styles.match : styles.fade}`} style={at(1.6)}>{name}<small>{city}</small></p>)}
  </>;
}

function Emails() {
  return <>
    <p className={`${styles.letter} ${styles.pop}`} style={at(0)}><b>Vamos conversar?</b>Gostaríamos de apresentar nossa atuação.<em>apresentacao.pdf</em></p>
    {["Marina Costa", "Rafael Lima", "Joana Prado"].map((name, index) =>
      <p key={name} className={`${styles.card} ${styles.slide}`} style={at(0.7 + index * 0.35)}>{name}
        <span className={`${styles.badge} ${styles.pop}`} style={at(1.9 + index * 0.35)}>Enviado</span></p>)}
  </>;
}

function SmartSends() {
  return <>
    {[["boleto-01.pdf", "Aurora Tecnologia"], ["boleto-02.pdf", "Vértice Comércio"], ["declaracao.pdf", "Porto Claro Logística"]].map(([file, name], index) =>
      <div key={file} className={styles.pair}>
        <p className={`${styles.file} ${styles.slide}`} style={at(index * 0.3)}>{file}</p>
        <i className={styles.wire} style={at(1.1 + index * 0.4)} />
        <p className={`${styles.card} ${styles.pop}`} style={at(1.6 + index * 0.4)}>{name}</p>
      </div>)}
    <p className={`${styles.confirm} ${styles.pop}`} style={at(3)}>Revisar e confirmar</p>
  </>;
}

function FollowUps() {
  return <>
    {[["Hoje", "Retornar sobre a proposta"], ["03 nov", "Confirmar recebimento"], ["10 nov", "Agendar visita"]].map(([date, task], index) =>
      <p key={task} className={`${styles.card} ${styles.slide}`} style={at(index * 0.25)}>
        <i className={index < 2 ? styles.check : styles.box} style={at(1.3 + index * 0.8)} />
        <span className={index < 2 ? styles.strike : undefined} style={at(1.5 + index * 0.8)}>{task}</span>
        <small>{date}</small>
      </p>)}
  </>;
}

const features: [string, string, () => ReactNode][] = [
  ["Empresas e contatos", "Importe sua planilha e encontre cada empresa por região, cidade ou status, com as pessoas e o histórico na mesma ficha.", Companies],
  ["E-mails", "Escreva uma vez, salve como modelo com anexos e envie pelo Gmail, para uma empresa ou em lote.", Emails],
  ["Envios Inteligentes", "Suba os PDFs e o sistema identifica cada empresa pelo CNPJ. Nada sai antes de você revisar e confirmar.", SmartSends],
  ["Follow-ups", "Marque a data do retorno, anote o que foi combinado e veja o que ainda está pendente.", FollowUps],
];

export function Features({ className }: { className: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-run", "");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.45 });
    root.current?.querySelectorAll("[data-scene]").forEach(scene => observer.observe(scene));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root} className={`${className} ${styles.features}`}>
      {features.map(([title, text, Scene]) => (
        <section key={title} id={title.toLowerCase().replaceAll(" ", "-")} className={styles.feature}>
          <div>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
          <div className={styles.scene} data-scene aria-hidden="true"><Scene /></div>
        </section>
      ))}
    </div>
  );
}
