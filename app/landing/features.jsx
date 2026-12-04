import {shot} from "./shots";
import f from "./features.module.css";

// The features the owner named, each with a crop of the official interface (claude/adm-motor, 03/12), local preview with example data.
const features = [
  {id:"foco", title:"Foco da Zoe", text:"Atenda um cliente por vez: aperte Começar e a rodada passa pelas conversas que precisam de você, com cronômetro.",
    img:"foco", w:1480, h:932, alt:"Foco da Zoe em andamento, com o cronômetro sobre a lista de conversas que precisam de você"},
  {id:"corte", title:"Ponto de corte", text:"A Zoe aprende quanto tempo a sua loja costuma levar para responder e marca, dentro da conversa, o momento em que passou desse tempo.",
    img:"corte", w:1288, h:1108, alt:"Conversa com a linha do ponto de corte e a marca Passou do tempo da loja"},
  {id:"analise", title:"O que fazer agora", text:"Em cada conversa, a Zoe diz o próximo passo e o que entendeu: o risco, o que o cliente disse, o valor citado e se a venda é provável.",
    img:"analise", w:714, h:1120, alt:"Painel O que fazer agora e O que a Zoe entendeu, com risco, valor citado e venda provável"},
  {id:"sugestao", title:"Sugestão da Zoe", text:"A Zoe escreve a resposta. Você usa, ajusta se quiser e envia: nada sai sozinho.",
    img:"sugestao", w:1312, h:734, alt:"Sugestão da Zoe embaixo da conversa, com o botão Usar na resposta"},
  {id:"catalogo", title:"Produtos e serviços", text:"Acompanhe preço, código e disponibilidade de cada produto, do jeito que a equipe consulta no atendimento.",
    img:"catalogo", w:2000, h:1144, alt:"Catálogo de produtos com preço, código e disponibilidade"},
  {id:"produtos", title:"Subir a planilha", text:"Importe o catálogo em XLSX ou CSV, ou cole a lista. A Zoe passa a reconhecer seus produtos e preços nas conversas.",
    img:"produtos", w:968, h:728, alt:"Janela para importar a planilha de produtos"},
];

export function Features() {
  return <div className={f.grid}>{features.map((item,i) => <article key={item.id} className={f.card} data-area={item.id} data-reveal style={{"--d":(i % 2) * 110 + "ms"}}>
    <div className={f.text}><h3>{item.title}</h3><p>{item.text}</p></div>
    <div className={f.picture}><img src={shot(item.img)} width={item.w} height={item.h} alt={item.alt} loading="lazy" decoding="async" /></div>
  </article>)}</div>;
}
