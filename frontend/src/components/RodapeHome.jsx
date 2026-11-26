import marcaTv1 from '../assets/Marca TV1.svg'
import { mediaUrl, externalUrl } from '../utils/strapi.js'
import { useGoTo } from '../transition.jsx'
import './RodapeHome.css'

/**
 * Faixa preta que fecha a home: marca, atalhos de contato, redes e endereço.
 * Só a home usa — as outras páginas continuam terminando no rodapé branco com
 * o menu grande (o Menu montado sem `isHome`).
 */

export default function RodapeHome({ links = [], endereco, cnpj, redes }) {
  const goTo = useGoTo()

  return (
    <footer className="rodape-home">
      <div className="rodape-home__marca">
        <img src={marcaTv1} alt="TV1" />
      </div>

      {/* As mesmas páginas do menu de CONTATO, com os mesmos nomes — saem da
          Navegação no Strapi (ver utils/contato.js) */}
      <nav className="rodape-home__links">
        {links.map(link => (
          <a
            key={link.url}
            href={link.url}
            className="rodape-home__link"
            onClick={(e) => { e.preventDefault(); goTo(link.url) }}
          >
            {link.label}
          </a>
        ))}
      </nav>

      <div className="rodape-home__contato">
        {redes?.length > 0 && (
          <div className="rodape-home__redes">
            {redes.map((rede, i) => (
              <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer">
                <img src={mediaUrl(rede.icone)} alt="" />
              </a>
            ))}
          </div>
        )}
        {endereco && <p className="rodape-home__endereco">{endereco}</p>}
        {/* O CNPJ é o que a Meta procura pra verificar que este é o site
            oficial da TV1 — por isso ele fica na home, e não só nas páginas
            de contato. */}
        {cnpj && <p className="rodape-home__cnpj">{cnpj}</p>}
      </div>
    </footer>
  )
}
