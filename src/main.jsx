import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import 'react-datepicker/dist/react-datepicker.css'

// --- INÍCIO DAS NOVAS LINHAS ---
import { registerLocale } from 'react-datepicker'
import { ptBR } from 'date-fns/locale/pt-BR'
registerLocale('pt-BR', ptBR)
// --- FIM DAS NOVAS LINHAS ---

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)