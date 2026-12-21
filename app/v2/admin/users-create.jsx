"use client";
import {useState} from "react";
import {Select} from "@content-ventures/design-system/v3";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {useStaffRead} from "../../../lib/staff-client";
import {Buttons, Failed, Loading} from "./parts";
import {InviteDialog} from "./account-dialogs";
import css from "./users.module.css";

/**
 * One more person for a company that already exists: which company, then the invitation. Nobody of the team chooses or sees a client's password. A new client is a
 * company ("Nova empresa") and a person of the team is made in Equipe; each has its own button.
 */
export function CreateUser({close, done}) {
  const [picked, setPicked] = useState(false), [companyId, setCompanyId] = useState(""), companies = useStaffRead("companies"), company = companies.data?.items.find(x => x.id === companyId);
  if (picked && company) return <InviteDialog company={{id:company.id, name:company.name}} close={close} done={() => {done("Convite enviado para a " + company.name + ".");close();}} />;
  return <ResponsiveDialog open size="sm" title="Nova pessoa" description="Gestor ou vendedor de um cliente que já existe." onClose={close}>
    <form className={css.dialog} onSubmit={event => {event.preventDefault();setPicked(true);}}>
      {companies.error && !companies.data ? <Failed error={companies.error} retry={companies.retry} /> : !companies.data ? <Loading label="Carregando os clientes…" /> :
        <label>Em qual cliente?<Select label="Em qual cliente?" value={companyId} searchable options={[{value:"", label:"Escolha o cliente"}, ...companies.data.items.map(x => ({value:x.id, label:x.name}))]} onChange={setCompanyId} /></label>}
      <Buttons pending={false} disabled={!companyId} submit="Continuar" close={close} />
    </form>
  </ResponsiveDialog>;
}
