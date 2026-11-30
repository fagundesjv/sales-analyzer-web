"use client";
import {useState} from "react";
import {Select} from "@content-ventures/design-system/v3";
import {Building2, UserPlus, Users} from "lucide-react";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffRead} from "../../../lib/staff-client";
import {can} from "../../../lib/staff-rules.mjs";
import {Buttons, Failed, Loading} from "./parts";
import {NewCompany} from "./accounts";
import {InviteDialog} from "./account-dialogs";
import css from "./users.module.css";

const choices = [
  {id:"client", icon:Building2, title:"Cliente novo", text:"Abre uma empresa e convida o primeiro gestor pelo e-mail."},
  {id:"person", icon:UserPlus, title:"Pessoa numa empresa", text:"Convida mais um gestor ou vendedor para uma empresa que já existe."},
  {id:"team", icon:Users, title:"Pessoa da equipe", text:"Dá um acesso da equipe à Central. O código aparece uma vez, em Equipe."},
];
/**
 * "Criar usuário", as the V1 asks it, without the V1's passwords: nobody of the team chooses or sees a client's password. A new client is a company opened by
 * the team, one more person is an invitation to a company, and a person of the team is made in Equipe. Each is the route that already exists.
 */
export function CreateUser({role, close, done}) {
  const [step, setStep] = useState("choose"), [companyId, setCompanyId] = useState(""), companies = useStaffRead(step === "pick" || step === "invite" ? "companies" : null), owner = can(role, "team");
  if (step === "client") return <NewCompany close={close} />;
  if (step === "invite") {const company = companies.data?.items.find(x => x.id === companyId);return company ? <InviteDialog company={{id:company.id, name:company.name}} close={close} done={() => {done("Convite enviado.");close();}} /> : null;}
  if (step === "pick") return <ResponsiveDialog open size="sm" title="Em qual empresa?" onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();setStep("invite");}}>
      {companies.error && !companies.data ? <Failed error={companies.error} retry={companies.retry} /> : !companies.data ? <Loading label="Carregando as empresas…" /> :
        <label>Empresa<Select label="Empresa" value={companyId} searchable options={[{value:"", label:"Escolha a empresa"}, ...companies.data.items.map(x => ({value:x.id, label:x.name}))]} onChange={setCompanyId} /></label>}
      <Buttons pending={false} disabled={!companyId} submit="Continuar" close={close} />
    </form>
  </ResponsiveDialog>;
  return <ResponsiveDialog open size="sm" title="Criar usuário" onClose={close}>
    <ul className={css.choices} aria-label="Que usuário criar">
      {choices.map(({id, icon: Icon, title, text}) => {
        const blocked = id === "team" && !owner;
        return <li key={id}><button type="button" className={css.choice} disabled={blocked} onClick={() => {if (id === "team") {close();window.location.hash = "ajustes/equipe";} else setStep(id === "person" ? "pick" : id);}}>
          <Icon size={18} aria-hidden="true" /><span><b>{title}</b><small>{blocked ? "Só o dono da equipe cria acessos da equipe." : text}</small></span></button></li>;
      })}
    </ul>
  </ResponsiveDialog>;
}
