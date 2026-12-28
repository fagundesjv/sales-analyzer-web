"use client";

import { IconAction, IconLink } from "../src/ui/os/icon-action";
import { useEffect, useState } from "react";

import {
  Bell,
  Activity,
  Phone,
  BookOpen,
  Building2,
  CalendarCheck,
  ChartColumn,
  ClipboardList,
  FileText,
  Layers,
  MessageCircle,
  Moon,
  Settings2,
  Plug,
  Radar,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Wallet,
  Users,
  LogOut,
  Menu as MenuIcon,
} from "lucide-react";
import {
  OsShell,
  SheetPage,
  BarTitle,
  BarActions,
} from "../src/ui/os/shell/os-shell";
import {
  AccountButton,
  ColumnHead,
  ColumnNew,
  ColumnScroll,
} from "../src/ui/os/shell/column";

import { SearchField } from "@content-ventures/design-system/v3";
import { SettingsWorkspace, settingsSections, settingsFor } from "./settings-home";
import { foldText } from "../lib/conversation-queue";
import { SessionRows } from "../src/ui/os/session-rows";

import { Palette } from "../src/ui/os/palette";
import { portalEnabled } from "../lib/official-portal";
import { historyOf, primaryThread, threadsOf, channels, inboxHref } from "../lib/inbox";
import { contactsOf, destinations } from "../lib/operation";
import { zoeChatOpen } from "../lib/v2-capabilities";

const item = (id, label, icon) => ({ id, label, icon, href: "#" + id });
// Conversas is the product: it comes first and is where the company lands. The rest helps around it.
// The Radar is now the "Precisam de você" filter of Conversas (owner, 30/11); the Dashboard is Resultados.
const sections = [
  // A Visão geral da Zoe, com o visual da V1 (o dono, 21/12): o retrato do que espera resposta agora.
  item("visao", "Visão geral", Radar),
  item("entrada", "Conversas", MessageCircle),
  item("dashboard", "Resultados", ChartColumn),
];
// While the chat is closed (owner 21/12, it spends on AI) the rail shows it with an "Em breve" tag and its page says so.
const assistant = { ...item("chat", "Chat da Zoe", Sparkles), soon: !zoeChatOpen };
// On a phone the app has a tab bar (owner, 03/12: "estilo app mobile nativo"): the Zoe is a tab, the rest lives in "Mais".
const phoneZoe = { ...assistant, label: "Zoe" };
const settings = {...item("conexao", "Ajustes", Settings2), href:"#empresa"};
const families = {
  // Uso lives in Ajustes › Uso e cobrança: a tab here that leads away from the Dashboard confuses.
  dashboard: [
    item("dashboard", "Resumo", ChartColumn),
    item("resultados", "Ganhos", Trophy),
    item("oportunidades", "Negociações", Layers),
    item("performance", "Performance", Activity),
  ],
  conexao: settingsSections,
};
const tools = [
  FileText,
  Bell,
  Target,
  CalendarCheck,
  Layers,
  ChartColumn,
  Plug,
  BookOpen,
  Users,
  Building2,
  Activity,
  Phone,
  Settings2,
  Wallet,
];
const operations = destinations.map(([id, label], index) =>
  item(id, label, tools[index]),
);
const go = (url) => {
  window.location.hash = url;
};

function Conversations({ threads, current }) {
  const [query, setQuery] = useState("");
  const needle = foldText(query);
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  const yesterday = new Date(day);
  yesterday.setDate(yesterday.getDate() - 1);
  const groups = ["Hoje", "Ontem", "Anteriores"].map((label) => ({
    id: label.toLowerCase(),
    label,
    rows: [],
  }));
  for (const [id, turns] of Object.entries(threads)
    .filter(([, turns]) => turns.length)
    .sort((a, b) => (b[1].at(-1).at || 0) - (a[1].at(-1).at || 0))) {
    if (
      needle &&
      !turns.some((t) => foldText([t.q, t.a].join(" ")).includes(needle))
    )
      continue;
    const at = turns.at(-1).at || 0;
    const group = at >= day.getTime() ? 0 : at >= yesterday.getTime() ? 1 : 2;
    groups[group].rows.push({
      id: "zoe/" + id,
      href: "#zoe/" + id,
      title: turns[0].q,
      meta: String(turns.length),
    });
  }
  return (
    <>
        {Object.keys(threads).length > 0 && (
          <div className="zoe-history-search">
            <SearchField
              label="Buscar histórico da Zoe"
              placeholder="Buscar no histórico…"
              value={query}
              onValueChange={setQuery}
            />
          </div>
        )}
        <SessionRows
          label="Perguntas anteriores"
          current={current}
          groups={groups}
          empty={
            needle
              ? "Nenhuma pergunta encontrada."
              : "Suas perguntas à Zoe aparecem aqui."
          }
        />
    </>
  );
}

export function SalesFrame({
  onReset,
  live,
  route,
  area,
  title,
  ops,
  threads,
  chatHistory,
  changeTheme,
  dark,
  ask,
  children,
}) {
  const [searching, setSearching] = useState(false);
  // On a phone the strip of sections scrolls sideways: the open one is always in sight.
  useEffect(() => {
    if (!window.matchMedia("(max-width: 600px)").matches) return;
    const active = document.querySelector(".sales-context-nav a[aria-current]");
    const strip = active?.parentElement;
    if (strip) strip.scrollLeft = active.offsetLeft - strip.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }, [route]);
  useEffect(() => {
    const shortcut = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) setSearching(true);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const signals = live ? [] : contactsOf(ops);
  const isChat = area === "chat" && zoeChatOpen;
  const path = route.split("/")[0];
  const [, contactId, threadId] = route.split("/");
  const sourceContact = path === "conversa" && signals.find(contact => contact.id === contactId);
  const originatingThread = path === "conversa"
    ? (live ? contactId : threadId || (sourceContact && primaryThread(sourceContact)))
    : path === "entrada" ? threadId : null;
  const zoeHref = originatingThread ? "#chat/origem/" + originatingThread : "#chat/" + path;
  const selected =
    path === "conversa"
      ? "entrada"
      : path === "crm"
      ? "oportunidades"
      : path === "operacao"
        ? "radar"
        : path;
  const settingsUsage = path === "uso" && (live || contactId === "ajustes");
  const family = path === "ajustes" || settingsUsage ? "conexao" : isChat
    ? "chat"
    : Object.keys(families).find((key) =>
        families[key].some((link) => link.id === selected),
      ) || area;
  const links = [
    ...new Map(
      [
        // The hand-made agenda of Retornos left the portal (owner, 22/12); only the old demo still has it.
        ...(live ? operations.filter((x) => x.id !== "tarefas") : operations),
        ...sections,
        assistant,
        item("oportunidades", "Negociações", Layers),
      ].map((link) => [link.id, link]),
    ).values(),
  ];
  const found = searching ? [
    ...links.map((x) => ({
      id: x.id,
      scope: x.id === "entrada/rodada" ? "cases" : "screens",
      group: x.id === "entrada/rodada" ? "Conversas" : "Áreas",
      label: x.label,
      icon: x.icon,
      first: true,
      onSelect: () => go(x.id),
    })),
    ...(live ? [] : threadsOf(ops)).map((thread) => {
      const messages = historyOf(ops, thread);
      const contact = signals.find((s) => s.id === thread.contactId);
      return {
        id: thread.id,
        scope: "cases",
        group: "Atendimentos",
        label: contact?.name || thread.account,
        detail: [channels[thread.channel], thread.subject || messages.at(-1)?.text].filter(Boolean).join(" · "),
        keywords: [thread.account, ...messages.map((m) => m.text)].join(" "),
        icon: MessageCircle,
        onSelect: () => go(inboxHref(thread.id)),
      };
    }),
    ...signals.map((s) => ({
      id: s.id,
      scope: "cases",
      group: "Oportunidades",
      label: s.name,
      detail: s.title,
      keywords: s.product,
      icon: MessageCircle,
      first: true,
      onSelect: () => go("conversa/" + s.id),
    })),
    ...(live ? [] : ops.tasks).map((task) => ({
      id: "task-" + task.id,
      scope: "tasks",
      group: "Retornos",
      label: task.text,
      detail: task.owner + " · " + (task.done ? "Concluído" : "A fazer"),
      meta: task.due,
      icon: CalendarCheck,
      keywords: signals.find((s) => s.id === task.contact)?.name,
      onSelect: () => go("tarefas"),
      first: !task.done,
    })),
    ...Object.entries(threads)
      .filter(([, h]) => h.length)
      .map(([key, h]) => ({
        id: "thread-" + key,
        scope: "cases",
        group: "Histórico da Zoe",
        label: h.at(-1).q,
        icon: Sparkles,
        onSelect: () => go("zoe/" + key),
      })),
  ] : [];
  // A conversation open on a phone is a pushed screen: its own bar, no tab bar.
  const phoneThread = path === "conversa" || (path === "entrada" && (!!threadId || contactId === "rodada"));
  const accountName = live ? live.session.user.name : ops.profile.name;
  const personal = live?.session.capabilities?.personalProfile && !live.session.support;
  const seller = live?.session.workspace.role==="seller" && !live.session.support;
  const quick = seller ? [item("whatsapps","Meus WhatsApps",Phone), item("performance","Minha performance",Activity)] : [];
  const menuSettings = settingsFor(seller).filter(x=>!quick.some(link=>link.id===x.id));
  const phoneMore = {
    label: "Mais",
    icon: MenuIcon,
    title: accountName || "Minha conta",
    subtitle: live?.session.workspace.name || undefined,
    owns: ["conexao","perfil","ajuda",...quick.map(link=>link.id)],
    groups: [
      ...(seller?[{id:"pessoal",label:"Meu trabalho",items:quick}]:[]),
      ...[...new Set(menuSettings.map((x) => x.group))].map((group) => ({
        id: group,
        label: group,
        items: menuSettings
          .filter((x) => x.group === group)
          .map((x) => ({ id: x.id, label: x.title, icon: x.icon, href: x.href || (x.id === "uso" ? "#uso/ajustes" : "#" + x.id) })),
      })),
      {
        id: "conta",
        label: "Conta",
        items: [
          ...(live&&!live.session.support?[{id:"ajuda",label:"Ajuda e tour",icon:BookOpen,href:"#ajuda"}]:[]),
          ...(personal ? [{id:"perfil",label:"Meu perfil",icon:Users,href:"#perfil"}] : []),
          { id: "tema", label: "Tema escuro", icon: dark ? Moon : Sun, detail: dark ? "Ligado" : "Desligado", onSelect: changeTheme },
          ...(live ? [{ id: "sair", label: "Sair da conta", icon: LogOut, onSelect: live.logout, danger: true }] : []),
        ],
      },
    ],
  };
  return (
    <>
      <OsShell
        product="Sales Analyzer"
        mark={
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <use href="/assets/sales-mark.svg#mark" />
          </svg>
        }
        home={live ? "#visao" : "#entrada"}
        areas={seller?[...sections,...quick]:sections}
        phoneAreas={!phoneThread ? [...sections, ...(zoeChatOpen ? [phoneZoe] : [])] : undefined}
        phoneMore={phoneMore}
        phoneBarHidden={phoneThread}
        phoneBackToMore={family === "conexao" && path !== "conversa"}
        lower={[assistant, settings]}
        active={quick.some(link=>link.id===path)?path:family}
        location={route}
        onSearch={() => setSearching(true)}
        onBack={() => window.history.back()}
        onForward={() => window.history.forward()}
        notice={live || process.env.NEXT_PUBLIC_SALES_ACCESS_MODE === "public" ? undefined : portalEnabled && ["uso","whatsapps"].includes(path) ? "Portal da empresa" : "Dados de exemplo"}
        wide={isChat}
        columnLabel="Histórico da Zoe"
        column={
          isChat ? (
            <>
              <ColumnHead title="Histórico da Zoe" />
              <ColumnNew href="#chat" label="Nova pergunta" />
              <ColumnScroll>{chatHistory ?? <Conversations threads={threads} current={route} />}</ColumnScroll>
            </>
          ) : undefined
        }
        account={
          <AccountButton
            name={live ? live.session.user.name : ops.profile.name}
            sections={[
              {
                label: live?.session.workspace.name || "Conta",
                items: [
                  ...(live&&!live.session.support?[{label:"Ajuda e tour",icon:BookOpen,onSelect:()=>go("ajuda")}]:[]),
                  ...(personal ? [{label:"Meu perfil",icon:Users,onSelect:()=>go("perfil")}] : []),
                  ...(live ? [{label:"Sair da V2", icon:Users, onSelect:live.logout}] : []),
                  {
                    label: "Dados da empresa",
                    icon: Building2,
                    onSelect: () => go("empresa"),
                  },
                ],
              },
              {
                label: "Aparência",
                items: [
                  {
                    label: dark ? "Usar tema claro" : "Usar tema escuro",
                    icon: dark ? Sun : Moon,
                    onSelect: changeTheme,
                  },
                ],
              },
            ]}
          />
        }
        back={
          route.startsWith("conversa/")
            ? route.split("/")[2]
              ? { label: "Conversa", href: inboxHref(route.split("/")[2]) }
              : { label: "Negociações", href: "#oportunidades" }
            : undefined
        }
      >
        {family !== "conexao" && <BarTitle><span className="sales-location">{title}</span></BarTitle>}
        <BarActions>
          <IconAction
            className="sales-theme-switch"
            type="button"
            role="switch"
            aria-label="Tema escuro"
            aria-checked={dark}
            title={dark ? "Usar tema claro" : "Usar tema escuro"}
            onClick={changeTheme}
          >
            <Sun size={13} />
            <Moon size={13} />
          </IconAction>
          {!isChat && zoeChatOpen && (
            <IconLink
              className="sales-product-entry"
              href={zoeHref}
              aria-label="Perguntar à Zoe"
            >
              <Sparkles size={14} />
              <span>Perguntar à Zoe</span>
            </IconLink>
          )}
        </BarActions>
        <SheetPage
          key={family === "conexao" ? "ajustes" : area === "entrada" || path === "oportunidades" ? area : route}
          docked={isChat || area === "entrada"}
        >
          {family !== "conexao" && families[family]?.length > 1 && path !== "conversa" && (
            <nav
              className="sales-context-nav"
              aria-label={
                "Seções de " +
                ([...sections, settings].find((x) => x.id === family)?.label ||
                  title)
              }
            >
              {families[family].map((x) => (
                <a
                  key={x.id}
                  href={x.href}
                  aria-current={x.id === selected ? "page" : undefined}
                >
                  {seller && x.id==="performance"?"Minha performance":x.label}
                </a>
              ))}
            </nav>
          )}
          {family === "conexao" && path !== "conversa" ? (
            <SettingsWorkspace seller={seller} onReset={onReset} current={path === "ajustes" ? "empresa" : path}>{children}</SettingsWorkspace>
          ) : children}
        </SheetPage>
      </OsShell>
      <Palette
        open={searching}
        onClose={() => setSearching(false)}
        label="Pedir ou buscar"
        placeholder="Buscar conversas, oportunidades e áreas…"
        scopes={[
          { id: "screens", label: "Áreas" },
          { id: "cases", label: "Conversas" },
          ...(live ? [] : [{ id: "tasks", label: "Retornos" }]),
        ]}
        items={found}
        typed={live || !zoeChatOpen ? undefined : (text) => ({
          id: "ask",
          scope: "ask",
          group: "Zoe",
          label: text,
          detail: "Perguntar à Zoe",
          icon: Sparkles,
          onSelect: () => ask(text),
        })}
      />
    </>
  );
}
