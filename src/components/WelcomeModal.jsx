// src/components/WelcomeModal.jsx

import React from 'react';
import styles from './WelcomeModal.module.css';
import { FaWhatsapp } from 'react-icons/fa';

const WelcomeModal = ({ isOpen, onClose, storeName }) => {
    if (!isOpen) return null;

    // --- LÓGICA PARA CRIAR O LINK DINÂMICO ---

    // 1. Defina o número de telefone do suporte (sem espaços ou símbolos)
    const supportPhoneNumber = "5522981714165"; // SUBSTITUA PELO SEU NÚMERO

    // 2. Crie a mensagem base usando o nome da loja
    // Usamos um fallback caso a prop 'storeName' não seja passada
    const message = `Olá! Preciso de ajuda com a minha loja "${storeName || 'de Teste'}".`;

    // 3. Codifique a mensagem para ser usada em uma URL
    const encodedMessage = encodeURIComponent(message);

    // 4. Construa o link final
    const whatsappSupportLink = `https://wa.me/${supportPhoneNumber}?text=${encodedMessage}`;


    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
                <h2>Bem-vindo(a) ao Sistema! 🎉</h2>
                
                <p>Sua loja de demonstração <strong>{storeName || 'de Teste'}</strong> foi criada com sucesso!</p>
                
                <p>Explore todas as funcionalidades disponíveis. Lembre-se que, por ser uma demonstração, existem alguns limites de uso.</p>
                
                <div className={styles.modalActions}>
                    <a 
                        // Use a variável com o link dinâmico aqui
                        href={whatsappSupportLink} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className={`${styles.button} ${styles.supportButton}`}
                    >
                        Falar com o Suporte
                        <FaWhatsapp size={20} />
                    </a>

                    <button 
                        onClick={onClose} 
                        className={`${styles.button} ${styles.primaryButton}`}
                    >
                        Começar a Usar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WelcomeModal;