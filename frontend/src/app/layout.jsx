// A ordem é a do site antes do Next: base primeiro, depois menu e timeline.
import '../index.css'
import '../App.css'
import '../components/Menu.css'
import '../telas/ClientePage.css'
import '../components/CasesTimeline.css'
import { MenuDataProvider } from '../menuData.jsx'
import { TransitionProvider } from '../transition.jsx'
import { getMenuData } from '../lib/conteudo.js'
import { SITE } from '../lib/seo.js'

export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'TV1', template: '%s | TV1' },
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
}

// Consent Mode do Google: estado PADRÃO de consentimento, negado em tudo menos
// segurança. Roda ANTES do gtag.js: é o que vale enquanto ninguém respondeu o
// banner. Quem troca "denied" por "granted" é o Cookiebot, que avisa o gtag
// sozinho. wait_for_update dá 500ms pra ele responder; ads_data_redaction limpa
// os identificadores enquanto o consentimento de anúncio está negado.
const CONSENTIMENTO = `
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('consent', 'default', {
  ad_personalization: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  analytics_storage: 'denied',
  functionality_storage: 'denied',
  personalization_storage: 'denied',
  security_storage: 'granted',
  wait_for_update: 500,
});
gtag('set', 'ads_data_redaction', true);
gtag('set', 'url_passthrough', false);
`

// O gtag.js entra por aqui, e não como <script async src>: o React puxaria essa
// tag pro alto do head, antes do consentimento.
const GTAG = `
gtag('js', new Date());
gtag('config', 'G-279PERSVFT');
(function () {
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=G-279PERSVFT';
  document.head.appendChild(s);
})();
`

export default async function Layout({ children }) {
  const menu = await getMenuData()
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Cookiebot, o banner de cookies: síncrono e antes do gtag, porque é
            ele que decide o que pode rodar antes do aceite. A declaração de
            cookies (cd.js) desenha uma tabela no lugar em que é escrita: entra
            quando houver página de privacidade neste site. */}
        <script id="Cookiebot" src="https://consent.cookiebot.com/uc.js" data-cbid="fe794e5f-14d8-46a7-a491-7aa35408710a" type="text/javascript" />
        {/* "ignore": sem isso o próprio Cookiebot bloquearia este script */}
        <script data-cookieconsent="ignore" dangerouslySetInnerHTML={{ __html: CONSENTIMENTO }} />
        <script dangerouslySetInnerHTML={{ __html: GTAG }} />
      </head>
      <body suppressHydrationWarning>
        <div id="root">
          <MenuDataProvider dados={menu}>
            <TransitionProvider>{children}</TransitionProvider>
          </MenuDataProvider>
        </div>
      </body>
    </html>
  )
}
