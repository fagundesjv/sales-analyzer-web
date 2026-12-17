"use client";
import {useEffect,useState} from 'react';
import {Alert,Badge,Button,Drawer,Field,Select,Tabs,Textarea,Timeline} from '@content-ventures/design-system/v3';
import {Building2,CalendarDays,ExternalLink,FileText,History,Mail,Pencil,Phone} from 'lucide-react';
import {ResponsiveDialog} from '../../../src/ui/os/responsive-dialog';
import {useStaffAction,useStaffRead} from '../../../lib/staff-client';
import {brl,crmStages} from '../../../lib/internal-console-rules.mjs';
import {dateLabel,nextWork} from '../../../lib/crm-work-rules.mjs';
import {Failed,Loading} from './parts';
import {Playbook} from './crm-playbook';
import {DealForm} from './crm-deal-form';
import {DealTasks,DealProposals,Discard} from './crm-work-items';
import css from './crm.module.css';

const blank=staffId=>({title:'',contact:'',email:'',phone:'',companyId:null,stage:'new',amountCents:null,responsibleId:staffId,nextAction:'',dueDay:null,lostReason:'',archived:false});
function ActivityLog({data,writable,changed,onDirty}){
 const [text,setText]=useState(''),[kind,setKind]=useState('Nota'),action=useStaffAction();
 const save=type=>action.run('crm/'+data.deal.id+'/activities','POST',{kind:type==='note'&&kind==='Primeira resposta'?'first_reply':type,text:type==='task_done'?'Concluiu: '+data.deal.nextAction:(['Nota','Primeira resposta'].includes(kind)?'':kind+': ')+text.trim(),version:data.deal.version},()=>{setText('');onDirty(false);changed();});
 return <div className={css.section}>
  {writable&&<><h3>Registrar contato</h3><p className={css.muted}>Registre um contato realizado e combine o próximo passo na aba Tarefas.</p><Select label="Tipo de atividade" value={kind} options={['Nota','Primeira resposta','Ligação','E-mail','Reunião','WhatsApp'].map(value=>({value,label:value}))} onChange={setKind} />
   <Field id="crm-note" label="Como foi o contato?">{()=> <Textarea id="crm-note" value={text} maxLength={1950} onChange={e=>{setText(e.target.value);onDirty(Boolean(e.target.value));}} />}</Field><div className={css.actions}><Button disabled={!text.trim()} loading={action.pending} onClick={()=>save('note')}>Registrar atividade</Button></div>
   {data.deal.nextAction&&<Button variant="secondary" loading={action.pending} onClick={()=>save('task_done')}>Concluir próxima ação</Button>}
  </>}
  {action.error&&<Alert tone="danger" compact>{action.error}<Button size="sm" variant="ghost" onClick={changed}>Atualizar</Button></Alert>}
  <Timeline label="Histórico da negociação" items={data.activities.map(a=>({id:a.id,title:a.staffName,description:<p className={css.pre}>{a.text}</p>,date:new Date(a.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),dateTime:a.at}))} />
 </div>;
}
function DealOverview({deal,writable,edit}){
 const next=nextWork(deal),phone=deal.phone.replace(/\D/g,'');
 return <div className={css.section}>
  <div className={css.dealHero}><Badge tone={deal.stage==='won'?'green':deal.stage==='lost'?'red':'gray'}>{crmStages.find(s=>s.value===deal.stage)?.label}</Badge>{deal.priority==='high'&&<Badge tone="amber">Alta prioridade</Badge>}{deal.archived&&<Badge>Arquivada</Badge>}<strong>{brl(deal.amountCents)}</strong><p className={css.muted}>Valor da negociação</p></div>
  <div className={css.sectionHead}><h3>Sobre a negociação</h3>{writable&&<Button size="sm" variant="secondary" icon={Pencil} onClick={edit}>Editar negociação</Button>}</div>
  <dl className={css.facts}><div><dt>Contato</dt><dd>{deal.contact||'Não informado'}</dd></div><div><dt>Responsável</dt><dd>{deal.responsibleName??'Sem responsável'}</dd></div><div><dt>Origem</dt><dd>{deal.source||'Não informada'}</dd></div><div><dt>Fechamento previsto</dt><dd>{dateLabel(deal.expectedDay)}</dd></div><div><dt>E-mail</dt><dd>{deal.email||'Não informado'}</dd></div><div><dt>Telefone</dt><dd>{deal.phone||'Não informado'}</dd></div></dl>
  <div className={css.actions}>{deal.email&&<a href={'mailto:'+encodeURIComponent(deal.email)}><Mail size={14} /> E-mail</a>}{phone&&<a href={'tel:+'+phone}><Phone size={14} /> Ligar</a>}{phone.length>=10&&<a href={'https://wa.me/'+phone} target="_blank" rel="noopener noreferrer">WhatsApp</a>}</div>
  {!!deal.tags?.length&&<div className={css.actions}>{deal.tags.map(t=><Badge key={t}>{t}</Badge>)}</div>}
  {deal.description&&<p className={css.pre}>{deal.description}</p>}
  {next&&<section className={css.section}><h3>Próxima ação</h3><p>{next.label}</p><p className={css.muted}>{dateLabel(next.day)}{next.time?' às '+next.time:''}</p></section>}
  {deal.companyId&&<section className={css.section}><h3>Conta vinculada</h3><a href={'#contas/'+deal.companyId}>{deal.companyName??'Abrir conta do cliente'} <ExternalLink size={13} /></a><p className={css.muted}>Os marcos automáticos refletem a atividade real desta empresa.</p></section>}
  {deal.lostReason&&deal.stage==='lost'&&<Alert tone="danger" compact>Motivo da perda: {deal.lostReason}</Alert>}
 </div>;
}
export function DealDialog({id,team,staffId,writable,close,done,onChanged}){
 const read=useStaffRead(id==='new'?null:'crm/'+id),data=id==='new'?{deal:blank(staffId),activities:[]}:read.data;
 const [tab,setTab]=useState('summary'),[editing,setEditing]=useState(false),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState(null);
 const changed=()=>{read.retry();onChanged();};
 const guard=action=>dirty?setDiscard({action}):action();
 const requestClose=()=>guard(close);
 useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const content=read.error&&!data?<Failed error={read.error} retry={read.retry} />:!data?<Loading />:<>
  {read.error&&<Failed error={read.error} retry={read.retry} />}
  {editing||id==='new'?<DealForm deal={data.deal} team={team} writable={writable} onDirty={setDirty} reload={()=>guard(()=>{setEditing(false);read.retry();})} done={saved=>{setDirty(false);if(id==='new')done(saved);else{setEditing(false);changed();}}} />:<>
   <Tabs label="Detalhes da negociação" value={tab} onChange={v=>guard(()=>setTab(v))} items={[{value:'summary',label:'Resumo',icon:Building2},{value:'tasks',label:'Tarefas',icon:CalendarDays,count:data.deal.openTasks??0},{value:'proposals',label:'Propostas',icon:FileText,count:data.proposals?.length??0},{value:'history',label:'Atividades',icon:History},{value:'playbook',label:'Playbook'}]} />
   <div className={css.tabBody}>{tab==='playbook'?<Playbook stage={data.deal.stage} />:tab==='summary'?<DealOverview deal={data.deal} writable={writable} edit={()=>setEditing(true)} />:tab==='tasks'?<DealTasks data={data} team={team} staffId={staffId} writable={writable} changed={changed} />:tab==='proposals'?<DealProposals data={data} writable={writable} changed={changed} />:<ActivityLog data={data} writable={writable} changed={changed} onDirty={setDirty} />}</div>
  </>}
 </>;
 return <>{id==='new'?<ResponsiveDialog open size="lg" title="Novo lead" description="Carteira compartilhada da equipe interna." onClose={requestClose}>{content}</ResponsiveDialog>:<Drawer open size="lg" dismissible={!dirty} title={data?.deal.title??'Negociação'} description="Carteira compartilhada · Sales Analyzer" onClose={requestClose} footer={editing?<Button variant="secondary" onClick={()=>guard(()=>setEditing(false))}>Cancelar edição</Button>:undefined}>{content}</Drawer>}{discard&&<Discard close={()=>setDiscard(null)} discard={()=>{const next=discard.action;setDirty(false);setDiscard(null);next();}} />}</>;
}
