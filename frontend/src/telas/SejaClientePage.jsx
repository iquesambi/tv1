'use client'
import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import Menu from '../components/Menu.jsx'
import Honeypot from '../components/Honeypot.jsx'
import { valorHoneypot, mensagemErroEnvio } from '../formularios.js'
import { useMenuData } from '../menuData.jsx'
import { STRAPI, mediaUrl } from '../utils/strapi.js'
import './OutrosAssuntosPage.css'


export default function SejaClientePage({ textos }) {
  const { logo } = useMenuData()
  const [form, setForm] = useState({ nome: '', empresa: '', contato: '', mensagem: '' })
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const footerRef = useRef(null)

  useEffect(() => {
    document.body.classList.remove('scroll-locked')
  }, [])

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setEnviando(true)
    try {
      await axios.post(`${STRAPI}/api/contato`, { tipo: 'seja-cliente', ...form, website: valorHoneypot(e) })
      setEnviado(true)
    } catch (err) {
      alert(mensagemErroEnvio(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="outros-page">

      <header className="outros-header">
        <button className="outros-logo" onClick={() => footerRef.current?.scrollIntoView({ behavior: 'smooth' })} aria-label="Home">
          {logo?.logo && <img src={mediaUrl(logo.logo)} alt="TV1" />}
        </button>
      </header>

      <main className="outros-main">

        <h1 className="outros-title">{textos.titulo}</h1>

        <div className="outros-content">

          {enviado ? (
            <div className="outros-sucesso">
              <p style={{ whiteSpace: 'pre-line' }}>{textos.mensagem_sucesso}</p>
            </div>
          ) : (
            <form className="outros-form" onSubmit={handleSubmit}>
              <Honeypot />

              <div className="outros-field">
                <label className="outros-field__label">Nome</label>
                <input
                  className="outros-field__input"
                  type="text"
                  name="nome"
                  value={form.nome}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="outros-field">
                <label className="outros-field__label">Empresa</label>
                <input
                  className="outros-field__input"
                  type="text"
                  name="empresa"
                  value={form.empresa}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="outros-field">
                <label className="outros-field__label">Contato</label>
                <input
                  className="outros-field__input"
                  type="text"
                  name="contato"
                  value={form.contato}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="outros-field">
                <label className="outros-field__label">Fale com a gente</label>
                <textarea
                  className="outros-field__textarea"
                  name="mensagem"
                  value={form.mensagem}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="outros-form__footer">
                <button
                  type="submit"
                  className="outros-btn"
                  disabled={enviando}
                >
                  {enviando ? 'Enviando...' : 'Enviar'}
                </button>
              </div>

            </form>
          )}
        </div>

      </main>

      <div ref={footerRef}><Menu /></div>

    </div>
  )
}
