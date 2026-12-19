"use client";
import {Button,SearchField,Select} from '@content-ventures/design-system/v3';
import {Archive} from 'lucide-react';
import {Pills} from '../../../src/ui/os/pills';
import {focusCuts} from '../../../lib/crm-work-rules.mjs';
import css from './crm-board.module.css';

/** One bar for the whole CRM: the search, what asks for someone and how many, whose it is, and the archived ones. `counts` is null when the page does not have them all. */
export function Cuts({f,set,team,chips,counts}){
 return <div className={css.bar}>
  <div className={css.search}><SearchField label="Buscar no CRM" placeholder="Buscar" value={f.q} onValueChange={value=>set('q',value)} maxLength={120} /></div>
  {chips&&<div className={css.chips}><Pills label="O que fazer" value={f.focus} onChange={value=>set('focus',value)} items={focusCuts.map(c=>({...c,count:c.value&&counts?counts[c.value]:undefined}))} />
   <Button className={css.archived} variant={f.archived?'secondary':'ghost'} icon={Archive} aria-pressed={f.archived} title={f.archived?'Voltar às negociações ativas':'Ver as negociações arquivadas'} onClick={()=>set('archived',!f.archived)}>Arquivadas</Button></div>}
  {team&&<div className={css.owner}><Select label="Responsável" value={f.responsible} onChange={value=>set('responsible',value)} options={[{value:'',label:'Toda a equipe'},{value:'none',label:'Sem responsável'},...team.map(p=>({value:p.id,label:p.name}))]} /></div>}
 </div>;
}
