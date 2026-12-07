// Título e mensagem de sucesso das páginas de contato vêm do Strapi
// ("Textos dos Formulários"). Campo vazio lá — ou o Strapi fora do ar —
// cai nestes valores, então a página nunca fica sem texto.
const PADRAO = {
  seja_cliente: {
    titulo: 'Seja cliente',
    mensagem_sucesso: 'Mensagem enviada! Em breve entraremos em contato.',
  },
  outros_assuntos: {
    titulo: 'Outros assuntos',
    mensagem_sucesso: 'Mensagem enviada! Em breve entraremos em contato.',
  },
  trabalhe_conosco: {
    titulo: 'Quero ser um TVÚnico!',
    mensagem_sucesso: 'Candidatura enviada! Em breve entraremos em contato.',
  },
}

// pagina: 'seja_cliente' | 'outros_assuntos' | 'trabalhe_conosco'
export const textosDaPagina = (pagina, doCms) => {
  const textos = { ...PADRAO[pagina] }
  for (const chave of Object.keys(textos)) {
    const valor = doCms?.[chave]
    if (typeof valor === 'string' && valor.trim()) textos[chave] = valor
  }
  return textos
}
