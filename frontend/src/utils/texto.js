import { marked } from 'marked'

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

/* Palavras que não podem terminar uma linha. Duas letras é o corte óbvio, mas
   sozinho ele deixa passar as de três que são igualmente átonas — foi um
   "…seis agências focadas nos / desafios…" que mostrou o furo. Daí a lista,
   com as preposições, artigos, conjunções e pronomes de três letras; é a mesma
   que a página de 40 anos já usava. Palavra de três letras com peso próprio
   ("ano", "fez", "ver") fica de fora de propósito: prender tudo encurtaria as
   linhas sem motivo. */
const PALAVRAS_CURTAS = new Set([
  'um', 'uma', 'uns', 'das', 'dos', 'nas', 'nos', 'aos', 'às',
  'mas', 'nem', 'que', 'por', 'pro', 'pra', 'com', 'sem', 'sob', 'até',
  'já', 'só', 'seu', 'sua', 'ele', 'ela', 'lhe', 'nós',
])

// Conta só letras e números: "negócios," tem 8 letras, não 9.
const curta = (palavra) => {
  const limpa = palavra.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
  return limpa.length <= 2 || PALAVRAS_CURTAS.has(limpa)
}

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

/**
 * Texto de rich text do CMS (Markdown) → HTML.
 *
 * É assim que a cliente controla as quebras: no editor do Strapi, Enter quebra
 * a linha (vira <br>, por causa do `breaks`) e linha em branco abre parágrafo.
 * O texto continua um campo só — o que ela edita é onde ele respira.
 *
 * O semViuvas roda LINHA A LINHA e antes do Markdown, por dois motivos: ele
 * junta as palavras com espaço normal, o que apagaria as quebras se rodasse no
 * texto inteiro; e depois da conversão ele veria as tags como palavras e
 * grudaria um `</p>` na última delas.
 */
export function markdownParaHtml(texto) {
  if (!texto) return ''
  const comViuvasResolvidas = String(texto)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(linha => (linha.trim() ? semViuvas(linha) : linha))
    .join('\n')
  return marked.parse(corrigirEspacoEmphasis(comViuvasResolvidas), { breaks: true })
}

// O editor do Strapi, ao marcar negrito/itálico de uma seleção que inclui o
// espaço da borda, gera markdown tipo "** texto **" — e o Markdown exige o
// marcador colado na palavra, senão mostra os asteriscos literalmente. As duas
// regras abaixo colam o marcador na palavra.
//
// Elas são específicas de propósito. A versão óbvia ("todo espaço depois de um
// marcador vai pra antes dele, e vice-versa") estraga markdown bem escrito: em
// "com **negrito**", o espaço antes do ** de abertura seria movido pra depois
// e o negrito virava asterisco na tela. Por isso cada regra exige saber de que
// lado o marcador está: abertura é a que vem depois de espaço (ou do começo) e
// tem palavra à frente; fechamento é a que tem espaço antes e espaço, pontuação
// ou fim de texto depois. (A mesma regra existe em pages/QuarentaAnosPage.jsx
// — se mudar uma, mude a outra.)
function corrigirEspacoEmphasis(texto) {
  return texto
    // "… ** texto" → "… **texto"
    .replace(/(^|\s)(\*{1,2}|_{1,2})\s+(?=\S)/g, '$1$2')
    // "texto ** …" → "texto** …"
    .replace(/\s+(\*{1,2}|_{1,2})(?=\s|$|[.,;:!?)])/g, '$1')
}
