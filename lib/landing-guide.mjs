import {landingQuestions, planFeatures, productDefinition} from "./landing-content.mjs";
import {landingUrl} from "./landing-seo.mjs";

// An optional plain-text index of the public page, generated from its visible facts.
export function landingGuide() {
  return [
    "# Zoe — Sales Analyzer", "", "> " + productDefinition, "",
    "Resumo das informações públicas da página oficial. As telas de demonstração usam dados de exemplo.", "",
    "## Página oficial", "",
    `- [Conheça a Zoe](${landingUrl}): apresentação do produto e funcionamento.`,
    `- [Plano por acesso](${landingUrl}#plano): preços, mensagens analisadas e teste.`,
    `- [Perguntas e respostas](${landingUrl}#perguntas): dúvidas sobre o produto.`, "",
    "## Recursos", "", ...planFeatures.map(feature => "- " + feature), "",
    "## Perguntas e respostas", "",
    ...landingQuestions.flatMap(([question,answer]) => ["### " + question, "", answer, ""]),
  ].join("\n");
}
