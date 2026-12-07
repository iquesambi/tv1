'use client'
import { createContext, useContext } from 'react'

// Navegação, logo, agências, redes e 40 anos. Vêm do layout (src/app/layout.jsx),
// já prontos no HTML, e servem ao menu, ao rodapé e aos cabeçalhos.
const Ctx = createContext(null)
export const useMenuData = () => useContext(Ctx)
export function MenuDataProvider({ dados, children }) {
  return <Ctx.Provider value={dados}>{children}</Ctx.Provider>
}
