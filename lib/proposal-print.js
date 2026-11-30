"use client";
// Porte da V1 (components/internal/proposal-print.ts): imprime a proposta num quadro fora da tela; a janela de impressão do navegador salva o PDF,
// uma página de 1920 × 1080 por slide (@page do /propostas/proposta.css). O título vira o nome do arquivo.
const fundos = ["verde", "baixo", "capa"].map(nome => "/propostas/fundos/" + nome + ".jpg");

/** Fontes, imagens e fundos carregados antes da impressão, para o PDF não sair sem a aurora ou a Zoe. */
async function aguardarRecursos(documento) {
  const janela = documento.defaultView;
  const pronto = janela ? fundos.map(src => {const imagem = new janela.Image();imagem.src = src;return imagem.decode().catch(() => undefined);}) : [];
  const imagens = Array.from(documento.images).map(imagem => imagem.decode().catch(() => undefined));
  await Promise.all([documento.fonts.ready, ...pronto, ...imagens]);
}
function carregar(quadro) {
  return new Promise((resolve, reject) => {
    const limite = window.setTimeout(() => reject(new Error("A proposta não carregou a tempo")), 20000);
    quadro.addEventListener("load", () => {window.clearTimeout(limite);resolve();}, {once:true});
  });
}
export async function imprimirProposta(html, titulo) {
  const quadro = document.createElement("iframe");
  quadro.setAttribute("aria-hidden", "true");quadro.tabIndex = -1;
  Object.assign(quadro.style, {position:"fixed", left:"-10000px", top:"0", width:"1920px", height:"1080px", border:"0"});
  const pronto = carregar(quadro);
  quadro.srcdoc = html;document.body.append(quadro);
  const anterior = document.title;let encerrado = false;
  const encerrar = () => {if (encerrado) return;encerrado = true;document.title = anterior;quadro.remove();};
  try {
    await pronto;
    const janela = quadro.contentWindow;
    if (!janela || !quadro.contentDocument) throw new Error("A proposta não abriu");
    await aguardarRecursos(quadro.contentDocument);
    document.title = titulo;
    // O Chrome segura o print() até a janela fechar; o Safari volta antes e avisa no afterprint.
    janela.addEventListener("afterprint", encerrar, {once:true});
    window.setTimeout(encerrar, 120000);
    janela.focus();janela.print();
  } catch (erro) {encerrar();throw erro;}
}
