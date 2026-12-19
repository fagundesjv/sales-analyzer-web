"use client";
import {Card} from "@content-ventures/design-system/v3";
import {Moon, Sun} from "lucide-react";
import {IconAction} from "../../../src/ui/os/icon-action";
import {useIntegratedTheme} from "../integrated-theme";
import s from "./access.module.css";

const messages = {
  customer: {
    title: "Toda venda começa com uma conversa.",
    detail: "A Zoe mostra quem espera uma resposta no WhatsApp e sugere o que dizer.",
  },
  team: {
    title: "Por trás de cada atendimento.",
    detail: "Acompanhe as contas e dê suporte às equipes que usam a Zoe.",
  },
  ai: {
    title: "Inteligência por trás da Zoe.",
    detail: "Gerencie os modelos e acompanhe o uso da IA em cada etapa da análise.",
  },
};

// A continuous ribbon inspired by Zoe's conversation waves. No animation or remote artwork.
const curves = Array.from({length: 33}, (_, i) => {
  const t = i / 32;
  return <path key={i} d={`M-40 ${95 + 200*t} C145 ${-40 + 240*t} 225 ${400 - 330*t} 390 ${187 - 20*t} S580 ${-45 + 385*t} 700 ${75 + 200*t}`} />;
});

export function AccessPage({children, footer, audience = "customer"}) {
  const {title, detail} = messages[audience];
  const [dark, changeTheme] = useIntegratedTheme();
  return <main className={s.access}>
    <Card as="div" padding="sm" className={s.frame}>
      <div className={s.scene}>
        <div className={s.masthead}>
          <img className={s.brand} src={dark ? "/assets/logo-horizontal-on-dark.svg" : "/assets/logo-horizontal-on-light.svg"}
            width="216" height="44" alt="Sales Analyzer" />
          <IconAction className="sales-theme-switch" type="button" role="switch" aria-label="Tema escuro"
            aria-checked={dark} title={dark ? "Usar tema claro" : "Usar tema escuro"} onClick={changeTheme}>
            <Sun size={13} /><Moon size={13} />
          </IconAction>
        </div>
        <div className={s.story}>
          <p>{title}</p>
          <span>{detail}</span>
        </div>
        <svg className={s.wave} viewBox="0 0 620 360" preserveAspectRatio="none" aria-hidden="true">
          <path className={s.glow} d="M-40 120 C145 -25 225 380 390 187 S580 -25 700 95" />
          <g>{curves}</g>
        </svg>
      </div>
      <div className={s.column}>
        <div className={s.body}>
          {children}
          {footer && <footer className={s.foot}>{footer}</footer>}
        </div>
      </div>
    </Card>
  </main>;
}
