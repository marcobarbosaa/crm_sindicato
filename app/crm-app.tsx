"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import "./workspace-branding.css";
import "./dashboard.css";
import {
  Activity,
  Building2,
  CalendarClock,
  CircleHelp,
  ContactRound,
  FileUp,
  History,
  LayoutDashboard,
  Mail,
  Menu,
  LogOut,
  Plus,
  Send,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast, Toaster } from "sonner";
import { CompanyDetail } from "./company-detail";
import { parseWorkforce } from "@/lib/company-size";

// Keep loaders at module scope so navigation reuses the resolved modules.
const CompaniesPage = lazy(() =>
  import("./companies-page").then((module) => ({ default: module.CompaniesPage })),
);
const ImportPage = lazy(() =>
  import("./import-page").then((module) => ({ default: module.ImportPage })),
);
const TemplatesPage = lazy(() =>
  import("./templates-page").then((module) => ({ default: module.TemplatesPage })),
);
const EmailsPage = lazy(() =>
  import("./emails-page").then((module) => ({ default: module.EmailsPage })),
);
const BatchEmailsPage = lazy(() =>
  import("./batch-emails-page").then((module) => ({ default: module.BatchEmailsPage })),
);
const SmartSendsPage = lazy(() =>
  import("./smart-sends-page").then((module) => ({ default: module.SmartSendsPage })),
);
const FollowUpsPage = lazy(() =>
  import("./followups-page").then((module) => ({ default: module.FollowUpsPage })),
);
const ContactsPage = lazy(() =>
  import("./contacts-page").then((module) => ({ default: module.ContactsPage })),
);
const SettingsPage = lazy(() =>
  import("./settings-page").then((module) => ({ default: module.SettingsPage })),
);

type Metrics = {
  total: number;
  notContacted: number;
  contacted: number;
  replied: number;
  followUps: number;
  sentToday: number;
  sentWeek: number;
  responseRate: number;
  activities: { id: number; description: string; createdAt: string }[];
};
type View =
  | "dashboard"
  | "companies"
  | "contacts"
  | "emails"
  | "batch"
  | "smart-sends"
  | "templates"
  | "imports"
  | "followups"
  | "settings";
const nav = [
  ["dashboard", "Visão geral", LayoutDashboard],
  ["companies", "Empresas", Building2],
  ["contacts", "Contatos", ContactRound],
  ["emails", "E-mails", Mail],
  ["batch", "Envio em lote", Send],
  ["smart-sends", "Envios Inteligentes", FileUp],
  ["templates", "Templates", Sparkles],
  ["imports", "Importações", FileUp],
  ["followups", "Follow-ups", CalendarClock],
  ["settings", "Configurações", Settings],
] as const;
export function CrmApp() {
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [templateDirty, setTemplateDirty] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [view, setView] = useState<View>("dashboard"),
    [menuOpen, setMenuOpen] = useState(false),
    [metrics, setMetrics] = useState<Metrics | null>(null),
    [refreshKey, setRefreshKey] = useState(0),
    [dashboardError, setDashboardError] = useState(false),
    [dialogOpen, setDialogOpen] = useState(false),
    [selectedCompany, setSelectedCompany] = useState<number | null>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const menuButton = menuButtonRef.current;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMenuOpen(false); };
    closeOnDesktop();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => {
      sidebarRef.current?.querySelector<HTMLButtonElement>(".mobile-close")?.focus();
    });
    const keyboard = (event: KeyboardEvent) => {
      // Portaled dialogs retain their own keyboard and focus handling.
      if (document.querySelector('[role="dialog"]')) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
      }
      if (event.key !== "Tab") return;
      const items = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [tabindex="0"]',
      ) ?? []).filter((element) => element.getClientRects().length > 0);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keyboard);
      desktop.removeEventListener("change", closeOnDesktop);
      if (!desktop.matches) menuButton?.focus();
    };
  }, [menuOpen]);
  useEffect(() => {
    const show = () =>
        toast.info(
          "Use o menu lateral para acessar empresas, contatos, envios, follow-ups e configurações.",
          { duration: 6000 },
        ),
      help = (event: Event) => {
        const target = event.target as HTMLElement;
        if (target.closest(".icon-button") || target.closest(".sidebar-help"))
          show();
      },
      keyboard = (event: Event) => {
        const key = event as KeyboardEvent;
        if (key.key === "Enter" || key.key === " ") {
          key.preventDefault();
          show();
        }
      };
    document.addEventListener("click", help);
    const card = document.querySelector(".sidebar-help");
    card?.setAttribute("role", "button");
    card?.setAttribute("tabindex", "0");
    card?.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("click", help);
      card?.removeEventListener("keydown", keyboard);
    };
  }, []);
  useEffect(() => {
    // Match the server's first render before restoring a URL-selected section.
    void Promise.resolve().then(() => {
      const query = new URLSearchParams(window.location.search);
      if (query.has("settings")) setView("settings");
      else if (query.has("gmail")) setView("emails");
    });
  }, []);
  const refreshCompanies = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);
  const closeCompany = useCallback(() => setSelectedCompany(null), []);
  useEffect(() => {
    if (view !== "dashboard") return;
    const controller = new AbortController();
    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard", { signal: controller.signal });
        if (!response.ok) throw new Error();
        const nextMetrics = await response.json() as Metrics;
        // Cleanup invalidates this request even if fetch has already resolved.
        if (!controller.signal.aborted) {
          setMetrics(nextMetrics);
          setDashboardError(false);
        }
      } catch {
        if (!controller.signal.aborted) setDashboardError(true);
      }
    }
    void loadDashboard();
    return () => {
      controller.abort();
    };
  }, [view, refreshKey]);
  async function removeCompany(id: number, name: string) {
    if (
      !confirm(`Excluir ${name}? O histórico relacionado também será removido.`)
    )
      return;
    const r = await fetch(`/api/companies?id=${id}`, { method: "DELETE" });
    if (r.ok) {
      toast.success("Empresa excluída.");
      refreshCompanies();
    } else toast.error("Não foi possível excluir a empresa.");
  }
  function navigate(next: View) {
    if (next === view) { setMenuOpen(false); return; }
    if ((view === "settings" && settingsDirty || view === "templates" && templateDirty) &&
        !confirm("Descartar as alterações não salvas?")) return;
    const url = new URL(window.location.href);
    if (next === "settings") url.searchParams.set("settings", "general");
    else url.searchParams.delete("settings");
    window.history.pushState({ ...window.history.state, crmView: next }, "", url);
    setSettingsDirty(false);
    setView(next);
    setMenuOpen(false);
  }
  useEffect(() => {
    const pop = (event: PopStateEvent) => {
      const next = new URLSearchParams(window.location.search).has("settings") ? "settings" : event.state?.crmView || "dashboard";
      if (view === "settings" && next !== view && settingsDirty && !confirm("Descartar as alterações não salvas?")) {
        const url = new URL(window.location.href);
        url.searchParams.set("settings", "general");
        window.history.pushState({ ...window.history.state, crmView: "settings" }, "", url);
        window.dispatchEvent(new Event("popstate"));
        return;
      }
      setView(next); if (next !== "settings") setSettingsDirty(false);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [view, settingsDirty]);
  return (
    <div className="app-shell">
      <aside ref={sidebarRef} id="workspace-navigation" className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="conecta-brand-copy">
            {/* Official symbol: serve the supplied artwork unchanged. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/branding/conecta-core-simbolo.svg"
              alt=""
              width={44}
              height={44}
              className="conecta-brand-logo"
            />
            <strong className="conecta-brand-name">conecta <span>core</span></strong>
          </div>
          <button
            className="mobile-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <X />
          </button>
        </div>
        <nav aria-label="Navegação principal">
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={view === id ? "active" : ""}
              aria-current={view === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              <Icon />
              <span>{label}</span>
              {id === "followups" && metrics?.followUps ? (
                <em>{metrics.followUps}</em>
              ) : null}
            </button>
          ))}
        </nav>
        {view !== "settings" && view !== "batch" && view !== "smart-sends" && <div className="crm-sidebar-create" hidden={view === "companies" || view === "dashboard"}>
          <CompanyDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onSaved={refreshCompanies}
          />
        </div>}
        <div className="sidebar-help">
          <CircleHelp />
          <div>
            <strong>Precisa de ajuda?</strong>
            <span>Consulte o guia do projeto</span>
          </div>
        </div>
        <div className="profile">
          <div className="avatar">MB</div>
          <div>
            <strong>Minha conta</strong>
            <span>Administrador</span>
          </div>
          <form method="post" action="/auth/logout" className="profile-logout">
            <button type="submit" aria-label="Sair" title="Sair"><LogOut /></button>
          </form>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="overlay"
          onClick={() => setMenuOpen(false)}
          aria-label="Fechar menu"
        />
      )}
      <main inert={menuOpen}>
        <div className="content">
          <button
            className="menu-button crm-mobile-menu"
            ref={menuButtonRef}
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            aria-controls="workspace-navigation"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/branding/conecta-core-simbolo.svg" alt="" width={24} height={24} />
            <span>Menu</span>
            <Menu />
          </button>
          <Suspense fallback={<SectionLoading view={view} />}>
            {view === "dashboard" ? (
              <Dashboard
                metrics={metrics}
                error={dashboardError}
                onAdd={() => setDialogOpen(true)}
                onCompanies={() => setView("companies")}
              />
            ) : view === "companies" ? (
              <CompaniesPage
                refreshKey={refreshKey}
                onAdd={() => setDialogOpen(true)}
                onOpen={setSelectedCompany}
                onImport={() => setView("imports")}
                onRemove={removeCompany}
              />
            ) : view === "imports" ? (
              <ImportPage onImported={refreshCompanies} />
            ) : view === "templates" ? (
              <TemplatesPage onDirtyChange={setTemplateDirty} />
            ) : view === "settings" ? (
              <SettingsPage navigate={navigate} onDirtyChange={setSettingsDirty} />
            ) : view === "emails" ? (
              <EmailsPage />
            ) : (
              <ComingSoon view={view} onCompanies={() => setView("companies")} />
            )}
          </Suspense>
        </div>
      </main>
      <CompanyDetail
        companyId={selectedCompany}
        onClose={closeCompany}
        onChanged={refreshCompanies}
      />
      <Toaster richColors position="bottom-right" />
    </div>
  );
}

function SectionLoading({ view }: { view: View }) {
  return (
    <section className="page-intro compact" role="status" aria-live="polite">
      <div>
        <h1>{nav.find(([id]) => id === view)?.[1]}</h1>
        <p>Carregando seção...</p>
      </div>
    </section>
  );
}

function Dashboard({
  metrics,
  error,
  onAdd,
  onCompanies,
}: {
  metrics: Metrics | null;
  error: boolean;
  onAdd: () => void;
  onCompanies: () => void;
}) {
  const loading = metrics === null && !error;
  const showFirstCompany = metrics?.total === 0 && !error;
  const formatNumber = (value: number | undefined) => value?.toLocaleString("pt-BR");
  const cards = [
    {
      label: "Empresas",
      value: metrics?.total,
      Icon: Building2,
    },
    {
      label: "Empresas que responderam",
      value: metrics?.replied,
      Icon: ContactRound,
    },
    {
      label: "E-mails enviados hoje",
      value: metrics?.sentToday,
      Icon: Mail,
    },
    {
      label: "Follow-ups pendentes",
      value: metrics?.followUps,
      Icon: CalendarClock,
    },
  ];
  const performance = [
    {
      label: "Enviados hoje",
      description: "Envios registrados no dia",
      value: formatNumber(metrics?.sentToday),
      Icon: Mail,
    },
    {
      label: "Enviados nos últimos 7 dias",
      description: "Total de envios no período",
      value: formatNumber(metrics?.sentWeek),
      Icon: Send,
    },
    {
      label: "Taxa de resposta",
      description: "Empresas que responderam sobre o total",
      value: metrics ? `${formatNumber(metrics.responseRate)}%` : undefined,
      Icon: ContactRound,
    },
  ];
  return (
    <section className="conecta-dashboard" aria-labelledby="dashboard-title">
      <header className="dashboard-intro">
        <div>
          <h1 id="dashboard-title">Visão geral</h1>
          <p>Acompanhe empresas, comunicações e relacionamentos em um só lugar.</p>
        </div>
        <div className="dashboard-actions">
          <Button className="dashboard-secondary-action" variant="outline" onClick={onCompanies}>
            Ver empresas
          </Button>
          <Button className="dashboard-primary-action" onClick={onAdd}>
            <Plus aria-hidden="true" />
            Nova empresa
          </Button>
        </div>
      </header>
      {error && (
        <p className="dashboard-notice" role="status">
          {metrics
            ? "Não foi possível atualizar agora. Exibindo os últimos dados disponíveis."
            : "Não foi possível carregar os dados agora. Os indicadores estão indisponíveis."}
        </p>
      )}
      {loading && <p className="sr-only" role="status">Carregando visão geral...</p>}
      <section className="dashboard-metrics" aria-label="Indicadores gerais" aria-busy={loading}>
        {cards.map(({ label, value, Icon }) => (
          <article className="dashboard-metric" key={label}>
            <div className="dashboard-metric-icon">
              <Icon aria-hidden="true" />
            </div>
            <div className="dashboard-metric-copy">
              <h2>{label}</h2>
              <DashboardValue loading={loading} value={formatNumber(value)} />
            </div>
          </article>
        ))}
      </section>
      <div className="dashboard-panels">
        <section className="dashboard-panel" aria-labelledby="dashboard-performance-title" aria-busy={loading}>
          <header className="dashboard-panel-heading">
            <div>
              <h2 id="dashboard-performance-title">Desempenho de e-mails</h2>
              <p>Envios e relacionamento com sua base</p>
            </div>
            <Mail aria-hidden="true" />
          </header>
          <dl className="dashboard-performance">
            {performance.map(({ label, description, value, Icon }) => (
              <div className="dashboard-performance-row" key={label}>
                <dt>
                  <span className="dashboard-performance-icon"><Icon aria-hidden="true" /></span>
                  <span><span className="dashboard-performance-label">{label}</span><small>{description}</small></span>
                </dt>
                <dd><DashboardValue loading={loading} value={value} /></dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="dashboard-panel" aria-labelledby="dashboard-activity-title" aria-busy={loading}>
          <header className="dashboard-panel-heading">
            <div>
              <h2 id="dashboard-activity-title">Atividades recentes</h2>
              <p>Últimas ações registradas</p>
            </div>
            <Activity aria-hidden="true" />
          </header>
          {loading ? (
            <div className="dashboard-activity-loading" aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <div key={item}>
                  <Skeleton className="dashboard-activity-line" />
                  <Skeleton className="dashboard-activity-date" />
                </div>
              ))}
            </div>
          ) : metrics?.activities.length ? (
            <ul className="dashboard-activities">
              {metrics.activities.map((a) => (
                <li key={a.id}>
                  <span className="dashboard-activity-dot" aria-hidden="true" />
                  <div>
                    <p>{a.description}</p>
                    <time dateTime={new Date(a.createdAt).toISOString()}>
                      {new Date(a.createdAt).toLocaleString("pt-BR", {
                        day: "2-digit", month: "2-digit", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          ) : metrics ? (
            <EmptyActivity onAdd={showFirstCompany ? onAdd : undefined} />
          ) : (
            <div className="dashboard-empty">
              <History aria-hidden="true" />
              <strong>Atividades indisponíveis</strong>
              <p>Não foi possível carregar os registros no momento.</p>
            </div>
          )}
        </section>
      </div>
      {showFirstCompany && (
        <section className="dashboard-first-company" aria-labelledby="dashboard-first-company-title">
          <div className="dashboard-first-company-icon"><Building2 aria-hidden="true" /></div>
          <div>
            <h2 id="dashboard-first-company-title">Sua base começa com a primeira empresa</h2>
            <p>Cadastre uma empresa para começar a organizar seus contatos e relacionamentos.</p>
          </div>
          <Button className="dashboard-primary-action" onClick={onAdd}>Cadastrar empresa</Button>
        </section>
      )}
    </section>
  );
}

function DashboardValue({ loading, value }: { loading: boolean; value: string | undefined }) {
  return loading
    ? <Skeleton className="dashboard-value-skeleton" aria-hidden="true" />
    : <strong className="dashboard-value" aria-label={value === undefined ? "Indisponível" : undefined}>{value ?? "—"}</strong>;
}

function CompanyDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false),
    [employeeCount, setEmployeeCount] = useState("");
  const companySize = parseWorkforce(employeeCount).companySize;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const response = await fetch("/api/companies", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) {
      toast.error(body.error || "Não foi possível cadastrar.");
      return;
    }
    toast.success("Empresa cadastrada com sucesso.");
    setEmployeeCount("");
    onOpenChange(false);
    onSaved();
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) setEmployeeCount("");
        onOpenChange(value);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Nova empresa
        </Button>
      </DialogTrigger>
      <DialogContent className="company-dialog">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Cadastrar empresa</DialogTitle>
            <DialogDescription>
              Cadastre os dados empresariais. O porte será calculado
              automaticamente pelo quadro de funcionários.
            </DialogDescription>
          </DialogHeader>
          <div className="form-grid">
            <Field
              id="name"
              label="Nome fantasia *"
              required
              placeholder="Ex.: Aurora Tecnologia"
            />
            <Field
              id="tradeName"
              label="Razão social"
              placeholder="Ex.: Aurora Tecnologia Ltda."
            />
            <Field
              id="cnpj"
              label="CNPJ"
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
            />
            <Field
              id="primaryEmail"
              label="E-mail"
              type="email"
              placeholder="contato@empresa.com"
            />
            <Field id="phone" label="Telefone" placeholder="(11) 3333-4444" />
            <WhatsAppStatusField
              name="phoneWhatsAppStatus"
              label="WhatsApp do telefone"
            />
            <Field id="mobile" label="Celular" placeholder="(11) 99999-9999" />
            <WhatsAppStatusField
              name="mobileWhatsAppStatus"
              label="WhatsApp do celular"
            />
            <Field
              id="address"
              label="Endereço"
              wide
              placeholder="Rua, número e complemento"
            />
            <Field
              id="region"
              label="Região"
              type="number"
              min="1"
              max="17"
              step="1"
              placeholder="1 a 17"
            />
            <Field id="city" label="Cidade" placeholder="São Paulo" />
            <Field id="state" label="Estado / UF" placeholder="SP" />
            <Field
              id="employeeCount"
              label="Quadro de funcionários"
              value={employeeCount}
              onChange={(event) => setEmployeeCount(event.target.value)}
              placeholder="Ex.: 25 ou 3 A 9 COLABORADORES"
            />
            <div className="field">
              <Label>Porte calculado</Label>
              <div className={`size-preview ${companySize ? "defined" : ""}`}>
                <strong>{companySize || "Sem porte automático"}</strong>
                <small>
                  {employeeCount && !companySize
                    ? "Esta faixa não possui classificação definida."
                    : "Calculado pelo quadro de funcionários."}
                </small>
              </div>
            </div>
            <Field id="website" label="Site" placeholder="empresa.com.br" />
            <div className="field"><Label>CNAE</Label><p>As atividades econômicas podem ser consultadas pelo CNPJ após salvar a empresa.</p></div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Cadastrar empresa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WhatsAppStatusField({ name, label }: { name: string; label: string }) {
  return (
    <div className="field">
      <Label>{label}</Label>
      <Select name={name} defaultValue="UNKNOWN">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="UNKNOWN">Não verificado</SelectItem>
          <SelectItem value="YES">Possui WhatsApp</SelectItem>
          <SelectItem value="NO">Não possui</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
function Field({
  id,
  label,
  wide,
  ...props
}: { id: string; label: string; wide?: boolean } & React.ComponentProps<
  typeof Input
>) {
  return (
    <div className={`field ${wide ? "wide" : ""}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} {...props} />
    </div>
  );
}
function EmptyActivity({ onAdd }: { onAdd?: () => void }) {
  return (
    <div className="dashboard-empty">
      <History aria-hidden="true" />
      <strong>Nenhuma atividade ainda</strong>
      <p>As ações do CRM aparecerão aqui automaticamente.</p>
      {onAdd && <Button className="dashboard-secondary-action" variant="outline" onClick={onAdd}>Cadastrar empresa</Button>}
    </div>
  );
}
function ComingSoon({
  view,
  onCompanies,
}: {
  view: View;
  onCompanies: () => void;
}) {
  if (view === "batch") return <BatchEmailsPage />;
  if (view === "smart-sends") return <SmartSendsPage />;
  if (view === "followups") return <FollowUpsPage />;
  if (view === "contacts") return <ContactsPage />;

  const item = nav.find(([id]) => id === view);
  const Icon = item?.[2] || Settings;
  return (
    <section className="coming">
      <div className="coming-icon">
        <Icon />
      </div>
      <p className="eyebrow">PRÓXIMA ETAPA</p>
      <h1>{item?.[1]}</h1>
      <p>
        A estrutura deste módulo já está prevista na arquitetura. Ele será
        implementado depois que a base de empresas estiver validada.
      </p>
      <Button onClick={onCompanies}>Ir para empresas</Button>
    </section>
  );
}
