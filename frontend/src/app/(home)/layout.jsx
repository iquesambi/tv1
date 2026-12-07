import HomePage from '../../telas/HomePage.jsx'

// "/" e "/contato" são a mesma tela (o Menu olha o endereço e abre o contato).
// No layout ela continua montada ao ir de uma pra outra.
export default function Layout({ children }) {
  return <><HomePage />{children}</>
}
