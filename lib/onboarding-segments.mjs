// The API keeps one id of its list and, when there is a more precise word for it, the word.
const list = [
  ["alimentacao","Alimentação"],["automotivo","Automotivo"],["beleza","Beleza e estética"],["construcao","Construção e reforma"],["educacao","Educação"],["imoveis","Imóveis"],
  ["moda","Moda e acessórios"],["varejo","Móveis e decoração","Móveis e decoração"],["saude","Saúde"],["servicos","Serviços"],["tecnologia","Tecnologia"],
  ["servicos","Turismo e eventos","Turismo e eventos"],["varejo","Varejo"],["outro","Outro"],
].map(([id,label,text]) => ({id,label,...(text ? {text} : {})}));
export const segments = list.map(({label}) => ({value:label,label}));
/** What goes to the API for what the person picked. */
export function segmentOf(label) {
  const found = list.find(item => item.label === label);
  return found ? {id:found.id,...(found.text ? {text:found.text} : {})} : null;
}
/** What the person reads for what the API has. */
export function segmentLabel(segment) {
  if (!segment) return "";
  return segment.text || list.find(item => item.id === segment.id && !item.text)?.label || "";
}
/** In the middle of a sentence: "vende moda e acessórios", "vende produtos variados". */
export const segmentSaid = label => ({Varejo:"produtos variados",Outro:"outros produtos"})[label] ?? label.charAt(0).toLocaleLowerCase("pt-BR") + label.slice(1);
