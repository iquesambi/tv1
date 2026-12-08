/**
 * Texto das marcas (coleção "Agência / Marca"), compartilhado por quem mostra
 * uma marca: o bloco "Nossas Marcas" (home e Quem Somos) e a timeline de
 * /cases, que troca o logo e a descrição conforme a especialidade na tela.
 *
 * O conteúdo vem inteiro do CMS. Até 30/11/2025 estes textos moravam aqui,
 * num mapa por marca, porque os campos `titulo` e `texto` estavam vazios no
 * painel — a cliente via o texto no site e não achava onde editar. Eles foram
 * migrados pros campos (ver backend/src/migrar-textos-marcas.ts) e o mapa saiu
 * daqui junto: com ele presente, esvaziar um campo no painel não apagava o
 * texto da tela, ressuscitava a versão antiga, que é pior que não mudar nada.
 *
 * A função continua existindo, mesmo fazendo pouco, porque é o contrato entre
 * as duas telas: elas leem a marca do mesmo jeito e nenhuma descrição diverge
 * de uma página pra outra.
 */

// Título e descrição de uma marca, como estão no CMS.
export function textoDaMarca(marca) {
  return {
    titulo: marca?.titulo || '',
    texto:  marca?.texto  || '',
  }
}
