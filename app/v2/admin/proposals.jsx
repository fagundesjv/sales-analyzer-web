"use client";
import {useEffect, useMemo, useRef, useState} from "react";
import {Alert, Button, Field, Input} from "@content-ventures/design-system/v3";
import {Download, FilePen} from "lucide-react";
import {DetailPage} from "../../../src/ui/os/detail";
import {Pills} from "../../../src/ui/os/pills";
import {OFERTA_PADRAO} from "../../../lib/proposals-offer.mjs";
import {totalDeSlides, montarProposta, nomeDoArquivo, pendenciasDaProposta} from "../../../lib/proposals-deck.mjs";
import {staffRequest, useStaffRead} from "../../../lib/staff-client";
import {can} from "../../../lib/staff-rules.mjs";
import {ExampleDot} from "./parts";
import {imprimirProposta} from "../../../lib/proposal-print";
import css from "./proposals.module.css";

// Só o contato da Sales Analyzer é lembrado, neste navegador: os dados do cliente não ficam guardados.
const contato = "sales-analyzer:propostas:contato", slide = {largura:1920, altura:1080, respiro:40}, alturaDoDeck = total => total * slide.altura + (total - 1) * slide.respiro;
const hoje = () => {const agora = new Date();return agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0") + "-" + String(agora.getDate()).padStart(2, "0");};
function contatoLembrado() {
  try {const salvo = JSON.parse(window.localStorage.getItem(contato) ?? "null");return {telefone:typeof salvo?.telefone === "string" ? salvo.telefone : "", email:typeof salvo?.email === "string" ? salvo.email : ""};}
  catch {return {telefone:"", email:""};}
}
const inteiro = valor => {const numero = Number.parseInt(valor, 10);return Number.isFinite(numero) && numero > 0 ? numero : null;};
const dinheiro = valor => {const numero = Number.parseFloat(String(valor).replace(",", "."));return Number.isFinite(numero) && numero > 0 ? Math.round(numero * 100) / 100 : null;};
// O que a equipe guarda, em centavos, e o que o formulário mostra, em reais.
const campos = [["adesaoCents", "adesao"], ["mensalidadeCents", "mensalidade"], ["mesesMensalidade", "mesesMensalidade"], ["metaAdesaoCents", "metaAdesao"], ["metaMensalidadeCents", "metaMensalidade"]];
const emReais = valores => Object.fromEntries(campos.map(([chave, campo]) => [campo, valores[chave] === null ? null : chave.endsWith("Cents") ? valores[chave] / 100 : valores[chave]]));
const emCentavos = (dados, version) => ({...Object.fromEntries(campos.map(([chave, campo]) => [chave, dados[campo] === null || dados[campo] === undefined ? null : chave.endsWith("Cents") ? Math.round(dados[campo] * 100) : dados[campo]])), version});
const iguais = (dados, valores) => campos.every(([chave, campo]) => (dados[campo] ?? null) === (valores[chave] === null ? null : chave.endsWith("Cents") ? valores[chave] / 100 : valores[chave]));

/** A prévia recarrega o documento inteiro: ela espera a digitação parar em vez de piscar a cada tecla. */
function usePrevia(html) {
  const [previa, setPrevia] = useState(html);
  useEffect(() => {const espera = window.setTimeout(() => setPrevia(html), 400);return () => window.clearTimeout(espera);}, [html]);
  return previa;
}
function useEscala() {
  const ref = useRef(null), [escala, setEscala] = useState(0.3);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    const medir = () => setEscala(elemento.clientWidth / slide.largura || 0.3);
    medir();
    const observador = new ResizeObserver(medir);observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  return {ref, escala};
}

/** Propostas, a da V1: os campos do cliente, a prévia dos slides e o PDF pela impressão do navegador. */
export function Proposals({session}) {
  const [dados, setDados] = useState(() => ({cliente:"", data:hoje(), validadeDias:15, numero:"", whatsapps:null, vendedores:null, mostrarCloser:true, telefone:"", email:"", adesao:null, mensalidade:null, mesesMensalidade:null, metaAdesao:null, metaMensalidade:null}));
  // Só a prévia traz valores fictícios, de exemplo; no produto os valores são da equipe e começam vazios.
  const preview = useStaffRead("preview/desk"), example = preview.data?.proposal ?? null;
  // Os valores da equipe, da API: dono e gerente leem e gravam; quem só visualiza não os recebe e preenche à mão.
  const pode = can(session.staff.role, "operate"), terms = useStaffRead(pode ? "proposal-terms" : null), valores = terms.data, [salvando, setSalvando] = useState(false), [aviso, setAviso] = useState(null), aplicada = useRef(null);
  useEffect(() => {if (valores && aplicada.current === null) {aplicada.current = valores.version;if (valores.version > 0) setDados(atual => ({...atual, ...emReais(valores)}));}}, [valores]);
  const exemplo = example && valores?.version === 0 ? example : null;
  useEffect(() => {if (exemplo) setDados(atual => atual.adesao || atual.mensalidade ? atual : {...atual, ...exemplo});}, [exemplo]);
  const [imprimindo, setImprimindo] = useState(false), [erro, setErro] = useState(null), {ref, escala} = useEscala();
  useEffect(() => {setDados(atual => ({...atual, ...contatoLembrado()}));}, []);
  const [tocou, setTocou] = useState(false), mudar = parte => {if (campos.some(([, campo]) => campo in parte)) setTocou(true);setDados(atual => ({...atual, ...parte}));};
  const lembrar = () => {try {window.localStorage.setItem(contato, JSON.stringify({telefone:dados.telefone, email:dados.email}));} catch { /* Opcional. */ }};
  const html = useMemo(() => montarProposta(OFERTA_PADRAO, dados), [dados]), previa = usePrevia(html), faltam = pendenciasDaProposta(dados), alto = alturaDoDeck(totalDeSlides(dados));
  const mudou = pode && valores && !iguais(dados, valores) && !(exemplo && !tocou), invalido = (dados.mesesMensalidade ?? 0) > 120 || [dados.adesao, dados.mensalidade, dados.metaAdesao, dados.metaMensalidade].some(valor => (valor ?? 0) > 1000000000);
  const usarDaEquipe = () => {if (valores) {setDados(atual => ({...atual, ...emReais(valores)}));setTocou(false);setAviso(null);}};
  const guardar = async () => {
    setSalvando(true);setAviso(null);
    try {
      const guardado = await staffRequest("proposal-terms", {method:"PUT", body:emCentavos(dados, valores.version)});
      aplicada.current = guardado.version;terms.retry();setAviso({tom:"success", texto:"Valores guardados para a equipe."});
    } catch (falha) {
      if (falha.code === "stale_proposal_terms") {aplicada.current = null;terms.retry();setAviso({tom:"warning", texto:"Os valores da equipe mudaram enquanto você olhava. Carreguei os novos; confira e guarde de novo."});}
      else setAviso({tom:"danger", texto:falha.message});
    } finally {setSalvando(false);}
  };
  const baixar = async () => {
    setImprimindo(true);setErro(null);
    try {await imprimirProposta(html, nomeDoArquivo(dados));}
    catch {setErro("Não foi possível abrir a impressão. Recarregue a página e tente de novo.");}
    finally {setImprimindo(false);}
  };
  return <DetailPage icon={FilePen} title="Propostas" description="Preencha os dados do cliente e baixe o PDF da proposta comercial.">
    <section className={css.area} aria-label="Gerador de propostas">
      <form className={css.form} onSubmit={evento => {evento.preventDefault();baixar();}}>
        <Field id="prop-cliente" label="Nome do cliente">{() => <Input id="prop-cliente" value={dados.cliente} onChange={e => mudar({cliente:e.target.value})} placeholder="Ex.: Distribuidora Aurora" autoComplete="off" />}</Field>
        <div className={css.pair}>
          <Field id="prop-data" label="Data de emissão">{() => <Input id="prop-data" type="date" value={dados.data} onChange={e => e.target.value && mudar({data:e.target.value})} required />}</Field>
          <div className={css.hinted}><Field id="prop-validade" label="Validade (dias)">{() => <Input id="prop-validade" type="number" min={1} max={90} inputMode="numeric" value={dados.validadeDias || ""} onChange={e => mudar({validadeDias:inteiro(e.target.value) ?? 0})} />}</Field><small>Vazio: 15 dias</small></div>
        </div>
        <div className={css.pair}>
          <div className={css.hinted}><Field id="prop-whatsapps" label="WhatsApps">{() => <Input id="prop-whatsapps" type="number" min={1} inputMode="numeric" value={dados.whatsapps ?? ""} onChange={e => mudar({whatsapps:inteiro(e.target.value)})} />}</Field><small>Números conectados</small></div>
          <div className={css.hinted}><Field id="prop-vendedores" label="Vendedores">{() => <Input id="prop-vendedores" type="number" min={1} inputMode="numeric" value={dados.vendedores ?? ""} onChange={e => mudar({vendedores:inteiro(e.target.value)})} />}</Field><small>Pessoas do time</small></div>
        </div>
        <Field id="prop-numero" label="Número da proposta">{() => <Input id="prop-numero" value={dados.numero} onChange={e => mudar({numero:e.target.value})} placeholder={"Automático: SA-" + dados.data.replaceAll("-", "") + "-01"} autoComplete="off" />}</Field>
        <div className={css.pair}>
          <div className={css.hinted}><Field id="prop-telefone" label="Telefone de contato">{() => <Input id="prop-telefone" type="tel" value={dados.telefone} onChange={e => mudar({telefone:e.target.value})} onBlur={lembrar} placeholder="+55 (11) 99999-0000" autoComplete="off" />}</Field><small>O da Sales Analyzer</small></div>
          <Field id="prop-email" label="E-mail de contato">{() => <Input id="prop-email" type="email" value={dados.email} onChange={e => mudar({email:e.target.value})} onBlur={lembrar} placeholder="comercial@salesanalyzer.app" autoComplete="off" />}</Field>
        </div>
        <fieldset className={css.values}><legend>Valores da proposta{exemplo && !tocou && <ExampleDot />}</legend>
          <div className={css.pair}>
            <Field id="prop-adesao" label="Adesão (R$)">{() => <Input id="prop-adesao" type="number" min={0.01} step="0.01" inputMode="decimal" value={dados.adesao ?? ""} onChange={e => mudar({adesao:dinheiro(e.target.value)})} />}</Field>
            <Field id="prop-mensalidade" label="Mensalidade (R$)">{() => <Input id="prop-mensalidade" type="number" min={0.01} step="0.01" inputMode="decimal" value={dados.mensalidade ?? ""} onChange={e => mudar({mensalidade:dinheiro(e.target.value)})} />}</Field>
          </div>
          <div className={css.pair}>
            <Field id="prop-meta-adesao" label="Meta na adesão (R$)">{() => <Input id="prop-meta-adesao" type="number" min={0.01} step="0.01" inputMode="decimal" value={dados.metaAdesao ?? ""} onChange={e => mudar({metaAdesao:dinheiro(e.target.value)})} />}</Field>
            <Field id="prop-meta-mensalidade" label="Meta na mensalidade (R$)">{() => <Input id="prop-meta-mensalidade" type="number" min={0.01} step="0.01" inputMode="decimal" value={dados.metaMensalidade ?? ""} onChange={e => mudar({metaMensalidade:dinheiro(e.target.value)})} />}</Field>
          </div>
          <div className={css.hinted}><Field id="prop-meses" label="Meses da mensalidade">{() => <Input id="prop-meses" type="number" min={1} max={120} inputMode="numeric" value={dados.mesesMensalidade ?? ""} onChange={e => mudar({mesesMensalidade:inteiro(e.target.value)})} />}</Field><small>Vazio: sem prazo. A meta é meta, não garantia: só aparece com o valor.</small></div>
          {pode ? <div className={css.team} data-slot="team">
            <p>{terms.error ? "Não foi possível ler os valores da equipe." : !valores ? "Lendo os valores da equipe…" : valores.version === 0 ? "A equipe ainda não guardou valores. Os que você pôr aqui servem só para esta proposta, a não ser que guarde." : "Valores da equipe, versão " + valores.version + "."}</p>
            {aviso && <Alert tone={aviso.tom} compact role={aviso.tom === "danger" ? "alert" : "status"}>{aviso.texto}</Alert>}
            <div className={css.teamActions}>
              <Button type="button" size="sm" variant="secondary" loading={salvando} disabled={!mudou || invalido} onClick={guardar}>Guardar para a equipe</Button>
              {mudou && valores.version > 0 && <Button type="button" size="sm" variant="ghost" onClick={usarDaEquipe}>Voltar aos da equipe</Button>}
            </div></div> : <p className={css.teamNote}>O seu papel só visualiza: os valores da equipe ficam com quem libera contas.</p>}
        </fieldset>
        <div className={css.closer}><span id="prop-closer">Closer humano</span><Pills size="sm" label="Closer humano" value={dados.mostrarCloser ? "mostrar" : "esconder"} onChange={valor => mudar({mostrarCloser:valor === "mostrar"})} items={[{value:"mostrar", label:"Mostrar"}, {value:"esconder", label:"Esconder"}]} /></div>
        {faltam.length > 0 && <Alert tone="warning" compact role="status"><b>Ainda falta preencher</b> {faltam.join(", ")}.</Alert>}
        {erro && <Alert tone="danger" compact role="alert">{erro}</Alert>}
        <Button type="submit" variant="primary" loading={imprimindo} className={css.download}><Download size={16} aria-hidden="true" /> Baixar PDF</Button>
        <p className={css.tip}>Na janela que abrir, escolha <strong>Salvar como PDF</strong>. Funciona melhor no Chrome.</p>
      </form>
      <div className={css.preview} ref={ref} aria-label="Prévia da proposta">
        <iframe title="Prévia da proposta" srcDoc={previa} tabIndex={-1} className={css.deck} style={{width:slide.largura, height:alto, transform:"scale(" + escala + ")"}} />
        <div style={{height:alto * escala}} aria-hidden="true" />
      </div>
    </section>
  </DetailPage>;
}
