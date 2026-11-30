// Porte da V1 (lib/propostas/proposta-html.ts): o documento da proposta, um HTML de slides 1920 × 1080 com o CSS de /propostas/proposta.css.
export const SEM_NOME = "[Nome do cliente]";
export const SITE = "salesanalyzer.app";
/** Quantos slides a proposta tem: dez, e onze quando a equipe preencheu as metas ("Primeiro, a venda"). */
export const totalDeSlides = dados => retornoDe(dados).length ? 11 : 10;

// Pose "happy" da Zoe: caixas das camadas sobre o corpo, em frações (as mesmas do deck do evento).
const ZOE = [
  ["happy_body.png", [0, 0, 1, 1]],
  ["happy_leftEye.png", [0.2783, 0.3732, 0.4314, 0.4617]],
  ["happy_rightEye.png", [0.5670, 0.3724, 0.7209, 0.4617]],
  ["happy_mouth.png", [0.4298, 0.4793, 0.5670, 0.5415]],
];

// Os valores vêm da equipe em centavos: inteiro mostra inteiro, com centavo mostra o centavo.
const reais = valor => "R$ " + (Number.isInteger(valor) ? valor : Math.round(valor * 100) / 100).toLocaleString("pt-BR", Number.isInteger(valor) ? {} : {minimumFractionDigits:2, maximumFractionDigits:2});
const positivo = valor => Number.isFinite(valor) && valor > 0;
/** As linhas de "Primeiro, a venda" que a equipe preencheu: meta e valor, e quantas vezes a meta cobre o valor. */
export function retornoDe(dados) {
  return [["adesao", dados.metaAdesao, dados.adesao], ["mensalidade", dados.metaMensalidade, dados.mensalidade]].filter(([, meta, paga]) => positivo(meta) && positivo(paga));
}

const escapar = (valor) => valor
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const tom = valor => (valor ? { verde: "green", vermelho: "red", amarelo: "amber" }[valor] : "");

/** Data AAAA-MM-DD somada de dias, sem depender do fuso de quem gera. */
function dia(iso, somar = 0) {
  const [ano, mes, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, d + somar));
}

const curta = data => `${String(data.getUTCDate()).padStart(2, "0")}/${String(data.getUTCMonth() + 1).padStart(2, "0")}/${data.getUTCFullYear()}`;

export function datasDaProposta(dados) {
  const emissao = dia(dados.data);
  const dias = Number.isFinite(dados.validadeDias) && dados.validadeDias > 0 ? Math.round(dados.validadeDias) : 15;
  const compacta = `${emissao.getUTCFullYear()}${String(emissao.getUTCMonth() + 1).padStart(2, "0")}${String(emissao.getUTCDate()).padStart(2, "0")}`;
  return { emissao: curta(emissao), validade: curta(dia(dados.data, dias)), numero: dados.numero.trim() || `SA-${compacta}-01` };
}

/** Campos que a proposta ainda mostra vazios ou genéricos. */
export function pendenciasDaProposta(dados) {
  return [
    ["Nome do cliente", dados.cliente.trim()],
    ["Adesão", dados.adesao],
    ["Mensalidade", dados.mensalidade],
    ["Telefone de contato", dados.telefone.trim()],
    ["E-mail de contato", dados.email.trim()],
    ["WhatsApps", dados.whatsapps],
    ["Vendedores", dados.vendedores],
  ].filter(([, valor]) => !valor).map(([rotulo]) => rotulo);
}

/** Nome do PDF que a janela de impressão sugere. */
export function nomeDoArquivo(dados) {
  const nome = dados.cliente.replace(/[\\/:*?"<>|]/g, "").trim();
  return `Proposta Sales Analyzer - ${nome || "rascunho"}`;
}

class Montador {
  constructor(oferta, dados) {
    this.oferta = oferta;
    this.dados = dados;
    this.nome = dados.cliente.trim();
    this.datas = datasDaProposta(dados);
  }

  /** Escapa; **verde**, ~~vermelho~~, <br> e "R$" colado no valor. */
  t(texto) {
    let saida = escapar(texto)
      .replaceAll("{cliente}", escapar(this.nome || "vocês"))
      .replaceAll("{validade}", escapar(this.datas.validade));
    saida = saida.replaceAll("&lt;br&gt;", "<br>").replaceAll("R$ ", "R$\u00a0");
    return saida.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/~~(.+?)~~/g, "<em>$1</em>");
  }

  nota(texto) {
    return texto ? `<p class="nota">${this.t(texto)}</p>` : "";
  }

  check(itens) {
    return `<ul class="check">${itens.map((item) => `<li>${this.t(item)}</li>`).join("")}</ul>`;
  }

  zoe() {
    const camadas = ZOE.map(([arquivo, [x0, y0, x1, y1]]) => `<img src="/propostas/zoe/${arquivo}" alt="" style="left:${(x0 * 100).toFixed(2)}%;top:${(y0 * 100).toFixed(2)}%;width:${((x1 - x0) * 100).toFixed(2)}%;height:${((y1 - y0) * 100).toFixed(2)}%">`).join("");
    return `<div class="zoe-fig">${camadas}</div>`;
  }

  cabeca(bloco, leadClasse = "lead") {
    const lead = bloco.lead ? `<p class="${leadClasse}">${this.t(bloco.lead)}</p>` : "";
    return `<span class="eyebrow">${this.t(bloco.rotulo)}</span><h2 class="title">${this.t(bloco.titulo)}</h2>${lead}`;
  }

  // Slides: cada um devolve o fundo e o corpo -------------------------------
  capa() {
    const nome = this.nome || SEM_NOME;
    const base = nome.length <= 18 ? nome.length : Math.max(...nome.split(/\s+/).map((parte) => parte.length));
    const tamanho = Math.max(96, Math.min(210, Math.floor(1120 / (0.66 * Math.max(base, 6)))));
    const classe = this.nome ? "cliente grad" : "cliente vazio";
    const { capa } = this.oferta;
    return `<section class="slide capa">
  <div class="marca"><img src="/propostas/brand/logo-horizontal-on-dark.svg" alt="Sales Analyzer"></div><span class="numero">Proposta nº ${escapar(this.datas.numero)}</span>
  <div class="copy">
    <div class="t1">${this.t(capa.acima)}</div>
    <div class="${classe}" style="font-size:${tamanho}px">${escapar(nome)}</div>
    <div class="t3">${this.t(capa.abaixo)}</div>
  </div>
  <div class="chips"><span class="chip"><i></i>Emissão <b>${this.datas.emissao}</b></span><span class="chip"><i></i>Válida até <b>${this.datas.validade}</b></span></div>
</section>`;
  }

  mercado() {
    const s = this.oferta.mercado;
    const cards = s.cards.map((c) => `<div class="glass stat"><span class="v ${tom(c.tom)}">${this.t(c.valor)}</span><p class="t">${this.t(c.texto)}</p><p class="f">${this.t(c.fonte)}</p></div>`).join("");
    return ["", `${this.cabeca(s)}<div class="cards${s.cards.length >= 5 ? " c5" : ""}" style="grid-template-columns:repeat(${s.cards.length},1fr)">${cards}</div>`];
  }

  zoeSlide() {
    const s = this.oferta.zoe;
    const numeros = s.numeros.map((n) => `<div class="glass"><b>${this.t(n.valor)}</b><span>${this.t(n.texto)}</span></div>`).join("");
    return ["", `<div class="zoe-grid"><div>${this.cabeca(s)}<div class="numeros">${numeros}</div>${this.nota(s.nota)}</div>${this.zoe()}</div>`];
  }

  como() {
    const s = this.oferta.como;
    const passos = s.passos.map((p, i) => `<div class="glass passo3"><span class="n">${i + 1}</span><div><b>${this.t(p.titulo)}</b><p>${this.t(p.texto)}</p></div></div>`).join("");
    return ["", `${this.cabeca(s)}<div class="como"><div>${passos}</div>
  <div><div class="glass tela"><div class="barra"><i></i><i></i><i></i></div><img src="/propostas/platform-screen.webp" alt=""></div>${this.nota(s.notaTela)}</div></div>`];
  }

  time() {
    const s = this.oferta.time;
    const linhas = s.linhas.map((l) => {
      const cor = tom(l.tom);
      const celulas = s.colunas.map((c) => `<td class="${c.cor ? cor : c.verde && cor === "green" ? "green" : ""}">${this.t(l[c.campo])}</td>`).join("");
      return `<tr${l.tom === "vermelho" ? ' class="pior"' : ""}><td><span class="nome"><i>${escapar(l.sigla)}</i>${escapar(l.nome)}</span></td>${celulas}</tr>`;
    }).join("");
    const cabecalho = `<th>Vendedor</th>${s.colunas.map((c) => `<th>${this.t(c.titulo)}</th>`).join("")}`;
    return ["", `${this.cabeca(s, "lead largo")}<div class="glass tabela"><table><thead><tr>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table></div>${this.nota(s.nota)}`];
  }

  implantacao() {
    const s = this.oferta.implantacao;
    const dias = s.dias.map((x) => `<div class="glass dia-card${x.destaque ? " destaque" : ""}"><span class="d grad">${this.t(x.dia)}</span><h3>${this.t(x.titulo)}</h3>${this.check(x.itens)}</div>`).join("");
    return ["", `${this.cabeca(s, "lead largo")}<div class="dias" style="grid-template-columns:repeat(${s.dias.length},1fr)">${dias}</div>`];
  }

  acompanhamento() {
    const s = this.oferta.acompanhamento;
    const r = s.relatorio;
    const kvs = r.linhas.map((l) => `<div class="kv"><span>${this.t(l.rotulo)}</span><span class="${tom(l.tom)}">${this.t(l.valor)}</span></div>`).join("");
    // Os marcos de vendas ficam no slide "retorno", depois do preço: ao lado do relatório confundiam.
    return ["", `<span class="eyebrow">${this.t(s.rotulo)}</span><h2 class="title menor">${this.t(s.titulo)}</h2>
<div class="acomp"><div><div class="glass relatorio"><div class="quem"><i><img src="/propostas/brand/symbol-green.svg" alt=""></i><div><b>Relatório das ${escapar(r.hora.slice(0, 2))}h</b><span>Exemplo</span></div></div>${kvs}</div></div>
  <div class="glass foco-card"><span>${this.t(s.focoRotulo)}</span><p>${this.t(r.feedback)}</p></div></div>`];
  }

  investimento() {
    const s = this.oferta.investimento;
    const { whatsapps, vendedores, mostrarCloser } = this.dados;
    const meses = this.dados.mesesMensalidade;
    // Só aparece o cartão do valor que a equipe preencheu: nada de linha vazia nem de "R$ 0".
    const precos = s.precos.filter((p) => positivo(this.dados[p.id])).map((p) => {
      const prazo = p.id === "mensalidade" && positivo(meses);
      return `<div class="glass preco${p.destaque ? " destaque" : ""}"><span class="r">${this.t(p.rotulo)}</span><span class="v">${this.t(reais(this.dados[p.id]))}</span>`
        + `<span class="p">${this.t(prazo ? `por mês, nos ${meses} primeiros meses` : p.periodo)}</span><p>${this.t(prazo ? `A partir do ${meses + 1}º mês, sob consulta.` : p.texto)}</p></div>`;
    }).join("");
    const extras = s.extras.filter((e) => mostrarCloser || !e.opcional)
      .map((e) => `<div class="glass extra${e.opcional ? " opcional" : ""}"><div><b>${this.t(e.rotulo)}</b><span>${this.t(e.texto)}</span></div><span class="vv">${this.t(e.valor)}</span></div>`).join("");
    const partes = [
      whatsapps ? `<b>${whatsapps} ${whatsapps === 1 ? "número" : "números"} de WhatsApp</b>` : "",
      vendedores ? `<b>${vendedores} ${vendedores === 1 ? "vendedor" : "vendedores"}</b>` : "",
    ].filter(Boolean);
    const escopo = partes.length ? `<p class="escopo">Para ${partes.join(" e ")}.</p>` : "";
    return ["", `<span class="eyebrow">${this.t(s.rotulo)}</span><h2 class="title">${this.t(s.titulo)}</h2>
<div class="invest">${precos}<div class="glass inclui"><h3>${this.t(s.incluiTitulo)}</h3>${escopo}${this.check(s.inclui)}</div><div class="extras">${extras}</div></div>`];
  }

  retorno() {
    const s = this.oferta.retorno;
    const meses = this.dados.mesesMensalidade;
    const linhas = retornoDe(this.dados).map(([id, meta, paga]) => {
      const base = s.linhas.find((l) => l.id === id);
      return { ...base, quando: id === "mensalidade" && positivo(meses) ? `do 1º ao ${meses}º mês` : base.quando, meta: reais(meta), paga: reais(paga), vezes: `${Math.round(meta / paga)}×` };
    });
    const contas = linhas.map((l) => `<div class="conta"><div class="quando"><b>${this.t(l.rotulo)}</b><span>${this.t(l.quando)}</span></div>`
      + `<div class="glass lado meta"><span>${this.t(s.metaRotulo)}</span><b>${this.t(l.meta)}</b></div>`
      + `<div class="glass lado"><span>${this.t(s.pagaRotulo)}</span><b>${this.t(l.paga)}</b></div>`
      + `<div class="vezes"><b>${this.t(l.vezes)}</b><span>${this.t(l.vezesTexto)}</span></div></div>`).join("");
    return ["", `${this.cabeca(s)}<div class="contas">${contas}</div><p class="conta-txt">${this.t(s.texto)}</p>`];
  }

  passos() {
    const s = this.oferta.passos;
    const etapas = s.passos.map((p, i) => `<div class="etapa"><span class="n">${i + 1}</span><b>${this.t(p.titulo)}</b><p>${this.t(p.texto)}</p></div>`).join("");
    const fora = `<ul class="x">${s.fora.map((item) => `<li>${this.t(item)}</li>`).join("")}</ul>`;
    return ["", `<span class="eyebrow">${this.t(s.rotulo)}</span><h2 class="title">${this.t(s.titulo)}</h2><div class="trilha">${etapas}</div>
<div class="cond"><div class="glass"><h3>${this.t(s.condicoesTitulo)}</h3>${this.check(s.condicoes)}</div><div class="glass"><h3>${this.t(s.foraTitulo)}</h3>${fora}</div></div>`];
  }

  fechamento() {
    const contato = [SITE, this.dados.telefone.trim(), this.dados.email.trim()].filter(Boolean).map(escapar).join(" · ");
    return ["baixo", `<div class="zoe-grid fecha"><div>${this.cabeca(this.oferta.fechamento)}<p class="contato">${contato}</p></div>${this.zoe()}</div>`];
  }

  // Montagem -------------------------------------------------------------
  html() {
    const miolo = [this.mercado(), this.zoeSlide(), this.como(), this.time(), this.implantacao(), this.acompanhamento(),
      this.investimento(), ...(retornoDe(this.dados).length ? [this.retorno()] : []), this.passos(), this.fechamento()];
    const total = miolo.length + 1;
    const destino = this.nome ? ` · ${escapar(this.nome)}` : "";
    const slides = [this.capa(), ...miolo.map(([fundo, corpo], i) => `<section class="slide${fundo ? ` ${fundo}` : ""}"><div class="marca"><img src="/propostas/brand/logo-horizontal-on-dark.svg" alt="Sales Analyzer"></div><span class="contador">${String(i + 2).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span>
${corpo}
<div class="rodape"><span>Proposta nº ${escapar(this.datas.numero)}${destino} · Documento confidencial</span><span>${SITE}</span></div></section>`)];
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${escapar(nomeDoArquivo(this.dados))}</title>
<link rel="stylesheet" href="/propostas/proposta.css"></head><body>
${slides.join("\n")}
</body></html>`;
  }
}

/** O documento completo da proposta, pronto para a prévia e para a impressão em PDF. */
export function montarProposta(oferta, dados) {
  return new Montador(oferta, dados).html();
}
