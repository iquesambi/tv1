'use client'
import marcaTv1 from '../assets/Marca TV1.svg'
import { mediaUrl, externalUrl } from '../utils/strapi.js'
import { useGoTo } from '../transition.jsx'
import './RodapeHome.css'

/**
 * Faixa preta que fecha a home: marca, atalhos de contato, redes, endereço e
 * a linha legal. Só a home usa — as outras páginas continuam terminando no
 * rodapé branco com o menu grande (o Menu montado sem `isHome`).
 */

// A política e os termos vivem num domínio à parte, fora deste site.
const URL_PRIVACIDADE = 'https://privacidade.tv1.com.br/'

// O campo do CMS vem como "CNPJ 00.000.000/0001-00"; a linha legal escreve o
// rótulo do seu jeito ("CNPJ: "), então aqui fica só o número — e continua
// funcionando se alguém salvar o campo sem o prefixo.
const soONumero = (texto) => String(texto || '').replace(/^\s*CNPJ[:\s]*/i, '').trim()

export default function RodapeHome({ links = [], endereco, cnpj, redes }) {
  const goTo = useGoTo()
  // Ano do relógio de quem acessa: em janeiro o rodapé vira sozinho, sem
  // ninguém lembrar de trocar (a referência que recebemos ainda dizia 2022).
  const ano = new Date().getFullYear()

  return (
    <footer className="rodape-home">
      <div className="rodape-home__marca">
        <img src={marcaTv1.src} alt="TV1" />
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
      </div>

      {/* Linha legal, fechando a faixa de ponta a ponta. O CNPJ mora aqui (e
          não mais solto acima): é ele que a Meta procura pra verificar que
          este é o site oficial da TV1, por isso precisa estar na home, e
          repetido duas vezes na mesma faixa não ajudava ninguém. */}
      <p className="rodape-home__legal">
        TV1
        {cnpj && <> {' | '} CNPJ: {soONumero(cnpj)}</>}
        {' | '} © {ano} – Todos os direitos reservados –{' '}
        <a
          className="rodape-home__legal-link"
          href={URL_PRIVACIDADE}
          target="_blank"
          rel="noreferrer"
        >
          Política de Privacidade e Termos de Uso
        </a>
      </p>
    </footer>
  )
}
