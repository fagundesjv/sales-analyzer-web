"use client";
import {useState} from "react";
import {AccountAccess} from "./account-access";
import {AccountsPage} from "./contas";
import {Failed, Loading} from "./parts";
import {UserList} from "./users-list";
import {useUsersState} from "./users-state";

/** "Pessoas": everyone who enters the accounts of the clients, beside the companies they enter. One line each, with the way to its file and the way in as them. */
export function People({session, route}) {
  const {state, set, data, read, query} = useUsersState(route), [enter, setEnter] = useState(null), role = session.staff.role;
  return <AccountsPage current="pessoas" role={role} onMade={read.retry}>
    {query === null ? <p>Escolha o primeiro e o último dia do período.</p> : read.error && !data ? <Failed error={read.error} retry={read.retry} /> : !data ? <Loading label="Carregando as pessoas…" /> :
      <UserList data={data} state={state} setState={set} reading={read.loading} onEnter={setEnter} />}
    {enter && <AccountAccess {...enter} role={role} close={() => setEnter(null)} />}
  </AccountsPage>;
}
