/**
 * Tipografia dos textos que vêm do CMS.
 *
 * Nenhuma linha pode terminar com palavra solta. São dois casos, e os dois se
 * resolvem com espaço inquebrável — o texto continua um só no CMS, quem decide
 * onde quebrar é o layout:
 *
 * 1. Palavra curta (até duas letras: a, e, o, de, da, no, em...) nunca fica
 *    pendurada no fim da linha: ela gruda na palavra seguinte. Era o caso de
 *    "...inteligência de negócios a / partir de plataformas...".
 * 2. A última palavra gruda na penúltima, pra não sobrar sozinha na última
 *    linha — a viúva clássica.
 *
 * Fica aqui, e não em cada componente, porque vale pra todo texto corrido que
 * o CMS manda (descrição de marca na home, no Quem Somos e no topo da timeline
 * de cases).
 */

const NBSP = ' '

// Conta só letras e números: "negócios," tem 8 letras, não 9.
const curta = (palavra) => palavra.replace(/[^\p{L}\p{N}]/gu, '').length <= 2

export function semViuvas(texto) {
  const palavras = String(texto || '').split(/\s+/).filter(Boolean)
  if (palavras.length < 2) return palavras.join('')
  return palavras.reduce((acc, palavra, i) => {
    // Gruda quando a palavra ANTERIOR é curta (ela é que não pode ficar no fim
    // da linha) ou quando esta é a última.
    const gruda = curta(palavras[i - 1]) || i === palavras.length - 1
    return acc + (gruda ? NBSP : ' ') + palavra
  })
}
