"use client";

import { useState } from "react";
import styles from "./landing.module.css";

// Interactive illustration of the CRM: fictitious data, local state only.
const menu = ["Visão geral", "Empresas", "Contatos", "E-mails", "Envios Inteligentes", "Follow-ups"] as const;
type View = (typeof menu)[number];
type Status = "Em negociação" | "Contatado" | "Não contatado";
type Company = { name: string; city: string; contact: string; role: string; status: Status; history: [string, string][] };

const initialCompanies: Company[] = [
  { name: "Aurora Tecnologia", city: "São Paulo", contact: "Marina Costa", role: "compras", status: "Em negociação", history: [["Hoje", "Retornar sobre a proposta"], ["28 out", "E-mail com a apresentação enviado"], ["21 out", "Marina Costa adicionada como contato"], ["14 out", "Empresa importada da planilha"]] },
  { name: "Horizonte Serviços", city: "Campinas", contact: "Rafael Lima", role: "financeiro", status: "Contatado", history: [["30 out", "Ligação: pediu a proposta por e-mail"], ["22 out", "E-mail com a apresentação enviado"], ["14 out", "Empresa importada da planilha"]] },
  { name: "Vértice Comércio", city: "Santos", contact: "Joana Prado", role: "administrativo", status: "Contatado", history: [["27 out", "E-mail com a apresentação enviado"], ["14 out", "Empresa importada da planilha"]] },
  { name: "Nova Serra Alimentos", city: "Sorocaba", contact: "Bruno Teixeira", role: "diretoria", status: "Não contatado", history: [["14 out", "Empresa importada da planilha"]] },
  { name: "Porto Claro Logística", city: "Santos", contact: "Lívia Nunes", role: "recursos humanos", status: "Não contatado", history: [["14 out", "Empresa importada da planilha"]] },
];
const filters = ["Todas", "Em negociação", "Contatado", "Não contatado"] as const;
const templates = [
  ["Apresentação", "Gostaríamos de apresentar nossa atuação e conhecer melhor a sua empresa."],
  ["Retorno de proposta", "Passando para saber se ficou alguma dúvida sobre a proposta que enviamos."],
];
const documents = [["boleto-aurora.pdf", "Aurora Tecnologia"], ["boleto-horizonte.pdf", "Horizonte Serviços"], ["declaracao-vertice.pdf", "Vértice Comércio"]];
// E-mails of the six previous days; today comes from the demo state.
const week = [["qua", 6], ["qui", 9], ["sex", 7], ["sáb", 0], ["dom", 0], ["seg", 11]] as const;
const sentBefore = 5;
const activity = [
  ["Hoje", "Follow-up agendado", "Aurora Tecnologia"],
  ["30 out", "Ligação registrada", "Horizonte Serviços"],
  ["27 out", "E-mail enviado", "Vértice Comércio"],
];
const initialTasks = [
  { date: "Hoje", company: "Aurora Tecnologia", text: "Retornar sobre a proposta", done: false },
  { date: "03 nov", company: "Horizonte Serviços", text: "Confirmar recebimento da proposta", done: false },
  { date: "28 out", company: "Vértice Comércio", text: "Enviar apresentação", done: true },
];

export function ProductScreen() {
  const [view, setView] = useState<View>("Empresas");
  const [companies, setCompanies] = useState(initialCompanies);
  const [selected, setSelected] = useState(initialCompanies[0].name);
  const [filter, setFilter] = useState<(typeof filters)[number]>("Todas");
  const [template, setTemplate] = useState(0);
  const [sent, setSent] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [tasks, setTasks] = useState(initialTasks);

  const company = companies.find(item => item.name === selected) ?? companies[0];
  const visible = companies.filter(item => filter === "Todas" || item.status === filter);
  const pending = tasks.filter(task => !task.done);
  const wasSent = sent.includes(`${company.name}:${template}`);

  const today = sentBefore + sent.length;
  const days = [...week, ["hoje", today] as const];
  const total = days.reduce((sum, [, value]) => sum + value, 0);
  const peak = Math.max(...days.map(([, value]) => value));
  const recent = [
    ...sent.map(key => ["Agora", "E-mail enviado", key.split(":")[0]]).reverse(),
    ...activity,
  ].slice(0, 4);

  function toggle(index: number) {
    setTasks(tasks.map((item, i) => i === index ? { ...item, done: !item.done } : item));
  }

  function open(name: string) {
    setSelected(name);
    setFilter("Todas");
    setView("Empresas");
  }

  function send() {
    setSent([...sent, `${company.name}:${template}`]);
    setCompanies(companies.map(item => item.name !== company.name ? item : {
      ...item,
      status: item.status === "Não contatado" ? "Contatado" : item.status,
      history: [["Agora", `E-mail "${templates[template][0]}" enviado`], ...item.history],
    }));
  }

  return (
    <>
      <div className={styles.screen}>
        <nav className={styles.side} aria-label="Menu do exemplo">
          {menu.map(item => <button key={item} type="button" aria-current={item === view ? "page" : undefined} onClick={() => setView(item)}>{item}</button>)}
        </nav>
        <div className={styles.view}>
          {view === "Visão geral" && <div className={styles.pane}>
            <b>Visão geral</b>
            <div className={styles.totals}>
              <button type="button" onClick={() => setView("Empresas")}><strong>{companies.length}</strong>Empresas</button>
              <button type="button" onClick={() => { setFilter("Em negociação"); setView("Empresas"); }}><strong>{companies.filter(item => item.status === "Em negociação").length}</strong>Responderam</button>
              <button type="button" onClick={() => setView("E-mails")}><strong>{today}</strong>E-mails hoje</button>
              <button type="button" onClick={() => setView("Follow-ups")}><strong>{pending.length}</strong>Follow-ups pendentes</button>
            </div>
            <div className={styles.boards}>
              <section>
                <h3>E-mails nos últimos 7 dias<span>{total} no total</span></h3>
                <ul className={styles.chart}>
                  {days.map(([day, value]) => <li key={day} title={`${day}: ${value} e-mails`}>
                    <span>{value}</span>
                    <i style={{ height: `${(value / peak) * 90}px` }} />
                    <small>{day}</small>
                  </li>)}
                </ul>
              </section>
              <section>
                <h3>Base por status</h3>
                {filters.slice(1).map(status => {
                  const count = companies.filter(item => item.status === status).length;
                  return <button key={status} type="button" className={styles.meter} onClick={() => { setFilter(status); setView("Empresas"); }}>
                    <span>{status}<span>{count}</span></span>
                    <i><i style={{ width: `${(count / companies.length) * 100}%` }} /></i>
                  </button>;
                })}
              </section>
              <section>
                <h3>Próximos follow-ups</h3>
                {tasks.map((task, index) => !task.done && <label key={task.company} className={styles.row}>
                  <input type="checkbox" checked={false} onChange={() => toggle(index)} />
                  <span>{task.text}<small>{task.company}</small></span>
                  <em>{task.date}</em>
                </label>)}
                {pending.length === 0 && <p className={styles.note}>Tudo em dia.</p>}
              </section>
              <section>
                <h3>Atividades recentes</h3>
                {recent.map(([date, event, name], index) => <button key={recent.length - index} type="button" className={styles.row} onClick={() => open(name)}>
                  <span>{event}<small>{name}</small></span>
                  <em>{date}</em>
                </button>)}
              </section>
            </div>
          </div>}

          {view === "Empresas" && <div className={styles.split}>
            <div className={styles.pane}>
              <b>Empresas</b>
              <div className={styles.filters} role="group" aria-label="Filtrar por status">
                {filters.map(item => <button key={item} type="button" aria-pressed={item === filter} onClick={() => setFilter(item)}>{item}</button>)}
              </div>
              {visible.map(item => <button key={item.name} type="button" className={styles.row} aria-pressed={item.name === company.name} onClick={() => setSelected(item.name)}>
                <span>{item.name}<small>{item.city}</small></span>
                <em data-status={item.status}>{item.status}</em>
              </button>)}
              {visible.length === 0 && <p className={styles.note}>Nenhuma empresa com esse status.</p>}
            </div>
            <div className={styles.record}>
              <b>{company.name}</b>
              <small>{company.contact}, {company.role}</small>
              <button type="button" className={styles.action} onClick={() => setView("E-mails")}>Escrever e-mail</button>
              <ol>
                {company.history.map(([date, event], index) => <li key={company.history.length - index}><small>{date}</small>{event}</li>)}
              </ol>
            </div>
          </div>}

          {view === "Contatos" && <div className={styles.pane}>
            <b>Contatos</b>
            {companies.map(item => <button key={item.name} type="button" className={styles.row} onClick={() => open(item.name)}>
              <span>{item.contact}<small>{item.name}, {item.role}</small></span>
              <em>Ver ficha</em>
            </button>)}
          </div>}

          {view === "E-mails" && <div className={styles.pane}>
            <b>Novo e-mail</b>
            <label className={styles.field}>Para
              <select value={company.name} onChange={event => setSelected(event.target.value)}>
                {companies.map(item => <option key={item.name} value={item.name}>{item.contact} ({item.name})</option>)}
              </select>
            </label>
            <div className={styles.filters} role="group" aria-label="Modelo">
              {templates.map(([name], index) => <button key={name} type="button" aria-pressed={index === template} onClick={() => setTemplate(index)}>{name}</button>)}
            </div>
            <p className={styles.letter}>Olá, {company.contact.split(" ")[0]}. {templates[template][1]}</p>
            <button type="button" className={styles.action} disabled={wasSent} onClick={send}>{wasSent ? "E-mail enviado" : "Enviar e-mail"}</button>
            {wasSent && <button type="button" className={styles.link} onClick={() => setView("Empresas")}>Ver no histórico</button>}
          </div>}

          {view === "Envios Inteligentes" && <div className={styles.pane}>
            <b>Envios Inteligentes</b>
            <p className={styles.note}>{confirmed ? "Envio confirmado." : "Três PDFs identificados pelo CNPJ. Revise antes de enviar."}</p>
            {documents.map(([file, name]) => <div key={file} className={styles.row}>
              <span>{file}<small>{name}</small></span>
              <em data-status={confirmed ? "Contatado" : "Em negociação"}>{confirmed ? "Enviado" : "Aguardando revisão"}</em>
            </div>)}
            <button type="button" className={styles.action} onClick={() => setConfirmed(!confirmed)}>{confirmed ? "Refazer exemplo" : "Confirmar envio"}</button>
          </div>}

          {view === "Follow-ups" && <div className={styles.pane}>
            <b>Follow-ups</b>
            {tasks.map((task, index) => <label key={task.company} className={styles.row} data-done={task.done || undefined}>
              <input type="checkbox" checked={task.done} onChange={() => toggle(index)} />
              <span>{task.text}<small>{task.company}</small></span>
              <em>{task.date}</em>
            </label>)}
          </div>}
        </div>
      </div>
      <p className={styles.caption}>Pode clicar. É um exemplo com dados fictícios, nada é enviado nem salvo.</p>
    </>
  );
}
