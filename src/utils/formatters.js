// src/utils/formatters.js

import { format } from 'date-fns';

/**
 * Formata de forma segura qualquer tipo de data vinda do Firebase (Timestamp, objeto serializado ou string).
 * @param {any} date - O valor da data a ser formatado.
 * @returns {string} - A data formatada como dd/MM/yyyy ou uma mensagem de erro.
 */
export const formatDate = (date) => {
    if (!date) return '—';

    let jsDate;
    
    // 1. Verifica se a data é um objeto com a propriedade `_seconds` (formato do Firebase Functions)
    if (date && typeof date._seconds === 'number') {
        jsDate = new Date(date._seconds * 1000);
    }
    // 2. Verifica se é um objeto Timestamp do Firestore (se os dados vierem do frontend)
    else if (typeof date.toDate === 'function') {
        jsDate = date.toDate();
    }
    // 3. Tenta converter qualquer outra coisa (como uma string de data)
    else {
        jsDate = new Date(date);
    }

    // Garante que a data é válida antes de tentar formatar
    if (isNaN(jsDate.getTime())) {
        return 'Data inválida';
    }

    return format(jsDate, 'dd/MM/yyyy');
};