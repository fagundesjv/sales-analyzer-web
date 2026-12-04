import {ButtonLink, ThemeV3} from "@content-ventures/design-system/v3";
import {Eye, QrCode, Smartphone} from "lucide-react";
import qrcode from "qrcode-generator";
import {brandSvg} from "../../lib/brand-qr";
import skin from "../../src/ui/os/os-theme.module.css";
import {QrCard} from "../v2/onboarding/padrao/scene";
import {Features} from "./features";
import {HeroScene} from "./hero-scene";
import {Plan} from "./plan";
import {AppScreens} from "./app-screens";
import {Reveal} from "./reveal";
import {Rhythm} from "./rhythm";
import {Stats} from "./stats";
import {ZoeLive} from "./zoe-live";
import s from "./landing.module.css";

const site = "https://zoe.salesanalyzer.app";
const title = "Sales Analyzer · Tem dinheiro parado no WhatsApp da sua loja";
const description = "A Zoe lê as conversas de venda do WhatsApp da sua equipe, mostra quem ficou sem resposta e quanto vale, e deixa a próxima mensagem pronta para fechar. Teste por 7 dias.";

// The public page of the product: it is meant to be found, unlike the app behind it.
export const metadata = {
  title, description,
  robots:{index:true, follow:true},
  alternates:{canonical:site + "/lp/"},
  openGraph:{title, description, url:site + "/lp/", siteName:"Sales Analyzer", locale:"pt_BR", type:"website"},
};

/** A code for the QR card, already in the brand's drawing. It opens the sign-up when read by a phone camera; the code that connects the WhatsApp is made inside the account. */
function signUpCode() {
  const code = qrcode(0,"H");
  code.addData(site + "/criar-conta");
  code.make();
  const n = code.getModuleCount(), grid = Array.from({length:n},(_,r) => Array.from({length:n},(_,c) => code.isDark(r,c)));
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(brandSvg(grid));
}

const Brand = () => <a className={s.brand} href="/lp/" aria-label="Sales Analyzer, início"><i aria-hidden="true"><img src="/assets/sales-mark.svg" width="18" height="18" alt="" /></i><b>Sales Analyzer</b></a>;
const Go = ({size = "lg"}) => <ButtonLink href="/criar-conta" variant="primary" size={size} shape="pill" className={s.go}>Testar por 7 dias</ButtonLink>;

export default function Conheca() {
  return <ThemeV3 mode="light" className={skin.brand}><ThemeV3 className={skin.mono + " " + s.page}>
    <Reveal />
    <a className={s.skip} href="#conteudo">Ir para o conteúdo</a>
    <header className={s.header}>
      <div className={s.wrap + " " + s.headerRow}>
        <Brand />
        <nav className={s.doors} aria-label="Conta">
          <ButtonLink href="/" variant="secondary" size="md" shape="pill" className={s.enter}>Entrar</ButtonLink>
          <Go size="md" />
        </nav>
      </div>
    </header>

    <main id="conteudo">
      <section className={s.wrap + " " + s.hero} aria-labelledby="titulo">
        <div className={s.pitch}>
          <h1 id="titulo">Tem dinheiro parado no WhatsApp da sua loja.</h1>
          <p>A Zoe lê as conversas de venda da sua equipe, mostra quem ficou sem resposta e quanto vale, e deixa a próxima mensagem pronta para fechar. Você revisa e envia.</p>
          <div className={s.actions}><Go /><a className={s.textLink} href="/">Já tenho conta</a></div>
          <p className={s.ease}>Conecta pelo QR Code · 7 dias de teste a partir da conexão</p>
        </div>
        <HeroScene />
      </section>

      <section className={s.wrap} aria-label="Sales Analyzer em números"><Stats /></section>

      <section className={s.wrap + " " + s.section} aria-labelledby="como">
        <h2 id="como" className={s.statement} data-reveal>Tudo começa na conversa. <span>A Zoe lê cada uma e mostra o que está acontecendo e o que fazer agora.</span></h2>
        <div data-reveal style={{"--d":"120ms"}}><AppScreens /></div>
      </section>

      {/* The one dark band of the page: the screens of the app stand out on it. */}
      <section className={s.band} aria-labelledby="recursos">
        <div className={s.wrap}>
          <h2 id="recursos" className={s.statement} data-reveal>Feito para não deixar venda na mesa. <span>Foco da Zoe, ponto de corte, o que fazer agora, a sugestão de resposta e o seu catálogo.</span></h2>
          <Features />
          <p className={s.exampleNote}>Telas do Sales Analyzer com dados de exemplo.</p>
        </div>
      </section>

      <section className={s.wrap + " " + s.section} aria-labelledby="comeco">
        <h2 id="comeco" className={s.statement} data-reveal>Começa com um QR Code. <span>Sem instalar nada e sem mudar o jeito que a equipe atende no WhatsApp.</span></h2>
        <div className={s.bento}>
          <article className={s.cell} data-span="qr" data-reveal>
            <h3>Conecte pelo QR Code</h3>
            <p>No celular, abra o WhatsApp, vá em Aparelhos conectados e aponte para o código.</p>
            <div className={s.cellPicture} aria-hidden="true"><QrCard compact whatsapp={{qr:signUpCode(), status:"Exemplo do código", pairing:null}} /></div>
          </article>
          <article className={s.cell} data-span="rhythm" data-reveal style={{"--d":"100ms"}}>
            <h3>Você escolhe o ritmo</h3>
            <p>De quanto em quanto tempo a Zoe lê e quanto do histórico ela considera, de 7 a 90 dias.</p>
            <div className={s.cellPicture}><Rhythm /></div>
          </article>
          <article className={s.cell} data-span="trial" data-reveal style={{"--d":"200ms"}}>
            <h3>Teste por 7 dias</h3>
            <p>Os 7 dias contam a partir da conexão do WhatsApp. Depois, o plano é por acesso: um por vendedor.</p>
            <b className={s.seven} aria-hidden="true">7<small>dias</small></b>
            <img className={s.peek} src="/assets/idle_thumbnail.png" width="384" height="384" alt="" />
          </article>
        </div>
      </section>

      {/* The objection left: "what if it writes something wrong to my customer?" One sentence and three facts, no cards. */}
      <section className={s.wrap + " " + s.section + " " + s.trust} aria-labelledby="confianca">
        <h2 id="confianca" data-reveal>A Zoe só lê. <span>Quem envia é você.</span></h2>
        <ul className={s.facts} data-reveal style={{"--d":"160ms"}}>
          <li><QrCode aria-hidden="true" />Conecta como um aparelho, pelo QR Code</li>
          <li><Smartphone aria-hidden="true" />Você desconecta pelo celular quando quiser</li>
          <li><Eye aria-hidden="true" />Ela sugere a mensagem, mas nunca envia sozinha</li>
        </ul>
      </section>

      {/* The plan on a band of receipt paper: fine ruled lines behind the estimate. */}
      <section className={s.paper} aria-labelledby="plano">
        <div className={s.wrap}>
          <h2 id="plano" className={s.statement} data-reveal>Um preço por acesso. <span>A análise das mensagens vem junto, e você sabe o total antes de começar.</span></h2>
          <div data-reveal style={{"--d":"120ms"}}><Plan /></div>
        </div>
      </section>

      <section className={s.wrap + " " + s.section} aria-labelledby="fim">
        <div className={s.close} data-reveal>
          <div className={s.closeCopy}>
            <h2 id="fim">Descubra quantas vendas estão na mesa da sua loja.</h2>
            <div className={s.actions}><Go /><a className={s.textLink} href="/">Já tenho conta</a></div>
          </div>
          <ZoeLive />
          <svg className={s.floor} viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 50C200 18 360 84 620 74S1000 22 1200 52V120H0Z" /><path d="M0 70C200 40 360 100 620 90S1000 44 1200 72V120H0Z" /><path d="M0 90C200 62 360 116 620 106S1000 66 1200 92V120H0Z" />
          </svg>
        </div>
      </section>
    </main>

    <footer className={s.wrap + " " + s.footer}>
      <Brand />
      <nav aria-label="Rodapé"><a href="/">Entrar</a><a href="/criar-conta">Criar conta</a></nav>
      <small>© 2026 Sales Analyzer</small>
    </footer>
  </ThemeV3></ThemeV3>;
}
