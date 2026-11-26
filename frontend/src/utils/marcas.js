/**
 * Textos das marcas (coleção "Agência / Marca"), compartilhados por quem
 * mostra uma marca: o bloco "Nossas Marcas" (home e Quem Somos) e a timeline
 * de /cases, que troca o logo e a descrição conforme a especialidade na tela.
 *
 * Os textos aqui são os da arte e valem ENQUANTO os campos `titulo`/`texto`
 * de cada marca não são preenchidos no CMS. Assim que forem, o CMS manda.
 * Moram num módulo só pra descrição de uma marca não divergir de uma página
 * pra outra — antes isso vivia dentro do NossasMarcas.jsx.
 */

// "Pixel.Prompt" → "pixelprompt", "x.lab" → "xlab", "Atlas.ONE" → "atlasone".
// A chave é o nome limpo, e não o slug, porque o slug de uma marca no CMS
// pode ser qualquer coisa (o da Pixel.Prompt é "agencia").
export const chaveMarca = (nome) => (nome || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const TEXTO_PADRAO = {
  tv1live: {
    titulo: 'Plataformas vivas de marca',
    texto: 'Live Marketing que gera inteligência de negócios a partir de plataformas de dados e relacionamento.',
  },
  curious: {
    titulo: 'Creative Intelligence',
    texto: 'Criatividade orientada por dados articulando comportamento, cultura e negócios.',
  },
  xlab: {
    titulo: 'Disrupting Digital',
    texto: 'Tecnologias para humanizar e revolucionar o marketing.',
  },
  atlasone: {
    titulo: 'Crafting Memories',
    texto: 'Marketing de incentivos, trade e loyalty para construir relacionamentos de valor.',
  },
  pixelprompt: {
    titulo: 'Experience Technology',
    texto: 'Tecnologias que vão do imersivo ao vídeo com IA e realidade estendida para transformar narrativas de marca em experiências inspiradoras.',
  },
  fire: {
    titulo: 'Marketplace Excellence',
    texto: 'Tecnologia proprietária para investimentos de mídia em marketplaces que potencializam ativos e maximizam retornos.',
  },
}

// Título e descrição de uma marca: o que está no CMS, caindo no texto da arte
// quando o campo ainda está vazio.
export function textoDaMarca(marca) {
  const padrao = TEXTO_PADRAO[chaveMarca(marca?.nome)] ?? {}
  return {
    titulo: marca?.titulo || padrao.titulo || '',
    texto:  marca?.texto  || padrao.texto  || '',
  }
}
