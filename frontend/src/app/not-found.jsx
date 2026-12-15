import Menu from '../components/Menu.jsx'

export const metadata = { title: 'Página não encontrada' }

// O rodapé do site é o próprio menu: quem caiu aqui já tem pra onde ir
export default function NotFound() {
  return (
    <div style={{ fontFamily: 'Gilroy, sans-serif' }}>
      <h1 style={{ padding: '48px 24px', fontWeight: 500, fontSize: 24, textAlign: 'center' }}>
        Página não encontrada
      </h1>
      <Menu isHome footerHome />
    </div>
  )
}
