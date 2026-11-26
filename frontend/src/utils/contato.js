/**
 * Páginas que aparecem quando CONTATO é aberto.
 *
 * São três telas que mostram a MESMA lista e antes tinham cada uma a sua cópia
 * escrita no código: o menu do desktop (e o rodapé das páginas internas), o
 * menu mobile e a faixa preta da home. Estavam até desencontradas — no mobile
 * o primeiro item levava pra home com o menu aberto, no desktop ia direto pra
 * página.
 *
 * Agora saem da Navegação no Strapi (campo "contato_links"). A lista abaixo é
 * só o padrão enquanto ele não é preenchido lá — mesma ideia dos outros textos
 * da home.
 */

const CONTATO_PADRAO = [
  { label: 'Contato e Novos Negócios', url: '/contato/seja-cliente' },
  { label: 'Trabalhe com a Gente',     url: '/contato/trabalhe-conosco/formulario' },
  { label: 'Outros Assuntos',          url: '/contato/outros-assuntos' },
]

export function getContatoLinks(nav) {
  const doCms = (nav?.contato_links ?? []).filter(l => l?.label && l?.url)
  return doCms.length ? doCms : CONTATO_PADRAO
}
