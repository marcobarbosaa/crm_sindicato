"use client";

import { useEffect, useState } from "react";
import styles from "./process-animation.module.css";

// The CRM flow from import to follow-up, with fictitious data.
const steps = ["Importar", "Organizar", "Enviar", "Retornar"];
const STEP_MS = 3600;

export function ProcessAnimation() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    // Autoplay only for people who did not ask for reduced motion.
    const start = setTimeout(() => setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches), 0);
    return () => clearTimeout(start);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const next = setTimeout(() => setStep((step + 1) % steps.length), STEP_MS);
    return () => clearTimeout(next);
  }, [playing, step]);

  return (
    <div className={styles.box} data-playing={playing || undefined}>
      <div className={styles.stage} key={step}>
        {step === 0 && <>
          <p className={styles.title}>Sua planilha entra</p>
          <p className={styles.file}>empresas.xlsx</p>
          {["Aurora Tecnologia", "Horizonte Serviços", "Vértice Comércio"].map(name =>
            <p key={name} className={styles.line}>{name}<span>Importada</span></p>)}
        </>}
        {step === 1 && <>
          <p className={styles.title}>Cada empresa ganha uma ficha</p>
          <p className={styles.name}>Aurora Tecnologia</p>
          <p className={styles.line}>Contato<span>Marina Costa</span></p>
          <p className={styles.line}>Cidade<span>São Paulo</span></p>
          <p className={styles.line}>Status<span>Não contatado</span></p>
        </>}
        {step === 2 && <>
          <p className={styles.title}>O e-mail sai com o anexo certo</p>
          <p className={styles.line}>Para<span>Marina Costa</span></p>
          <p className={styles.letter}>Olá, Marina. Gostaríamos de apresentar nossa atuação.</p>
          <p className={styles.file}>apresentacao.pdf</p>
          <p className={styles.done}>E-mail enviado</p>
        </>}
        {step === 3 && <>
          <p className={styles.title}>O retorno não se perde</p>
          <p className={styles.name}>Aurora Tecnologia</p>
          <p className={styles.line}>14 out<span>Importada da planilha</span></p>
          <p className={styles.line}>28 out<span>Apresentação enviada</span></p>
          <p className={styles.line}>04 nov<span>Retorno feito</span></p>
          <p className={styles.done}>Em negociação</p>
        </>}
      </div>
      <div className={styles.track}>
        {steps.map((label, index) => (
          <button key={label} type="button" aria-current={index === step ? "step" : undefined} data-past={index < step || undefined} onClick={() => { setStep(index); setPlaying(false); }}>
            <i />{label}
          </button>
        ))}
      </div>
      <button type="button" className={styles.toggle} onClick={() => setPlaying(!playing)}>{playing ? "Pausar" : "Reproduzir"}</button>
    </div>
  );
}
