// Public marketing identity; shared by the landing, crawlers and social cards.
import {landingQuestions, planFeatures, productDefinition} from "./landing-content.mjs";
import {terms} from "./seat-pricing.js";

export const publicSite = "https://zoe.salesanalyzer.app";
export const landingUrl = publicSite + "/lp/";
export const landingTitle = "Zoe: recupere vendas no WhatsApp | Sales Analyzer";
export const landingDescription = "A Zoe lê as conversas da sua equipe, encontra clientes sem resposta e prepara a próxima mensagem para vender mais pelo WhatsApp. Teste por 7 dias.";
export const landingImage = {
  url: publicSite + "/assets/lp/compartilhamento-v1.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Sales Analyzer e Zoe: encontre vendas paradas no WhatsApp e prepare a próxima resposta.",
};

export const landingMetadata = {
  title: landingTitle,
  description: landingDescription,
  metadataBase: new URL(publicSite),
  robots: {index: true, follow: true, googleBot: {index: true, follow: true, "max-image-preview": "large"}},
  alternates: {canonical: landingUrl},
  openGraph: {
    title: landingTitle, description: landingDescription, url: landingUrl,
    siteName: "Sales Analyzer", locale: "pt_BR", type: "website", images: [landingImage],
  },
  twitter: {
    card: "summary_large_image", title: landingTitle, description: landingDescription,
    images: [{url: landingImage.url, alt: landingImage.alt}],
  },
};

export const landingStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {"@type": "Organization", "@id": publicSite + "/#organization", name: "Sales Analyzer",
      url: landingUrl, logo: publicSite + "/assets/sales-mark.svg"},
    {"@type": "WebSite", "@id": publicSite + "/#website", name: "Sales Analyzer", url: landingUrl,
      inLanguage: "pt-BR", publisher: {"@id": publicSite + "/#organization"}},
    {"@type": "WebPage", "@id": landingUrl + "#webpage", url: landingUrl, name: landingTitle,
      description: landingDescription, inLanguage: "pt-BR", isPartOf: {"@id": publicSite + "/#website"},
      mainEntity: {"@id": publicSite + "/#zoe"}, hasPart: {"@id": landingUrl + "#perguntas"},
      primaryImageOfPage: {"@type": "ImageObject", url: landingImage.url, width: landingImage.width, height: landingImage.height}},
    {"@type": "SoftwareApplication", "@id": publicSite + "/#zoe", name: "Zoe", alternateName: "Zoe do Sales Analyzer",
      applicationSuite: "Sales Analyzer", applicationCategory: "BusinessApplication", operatingSystem: "Web",
      url: landingUrl, description: productDefinition, featureList: planFeatures, inLanguage: "pt-BR",
      provider: {"@id": publicSite + "/#organization"},
      offers: {"@type": "Offer", url: landingUrl + "#plano", price: (terms.seatPrice / 100).toFixed(2),
        priceCurrency: "BRL", description: "Preço por acesso e por mês."}},
    {"@type": "FAQPage", "@id": landingUrl + "#perguntas", url: landingUrl + "#perguntas",
      isPartOf: {"@id": landingUrl + "#webpage"}, about: {"@id": publicSite + "/#zoe"}, inLanguage: "pt-BR",
      mainEntity: landingQuestions.map(([name,text]) => ({"@type": "Question", name, acceptedAnswer: {"@type": "Answer", text}}))},
  ],
};
