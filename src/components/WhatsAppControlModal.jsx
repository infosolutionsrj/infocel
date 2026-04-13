// src/components/WhatsAppControlModal.jsx

import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import QRCode from "react-qr-code";
import styles from './WhatsAppControlModal.module.css';
import { LuX, LuPlay, LuCircleStop, LuRefreshCw, LuScanLine } from 'react-icons/lu';
import toast from 'react-hot-toast';

// Componente de Status
const StatusIndicator = ({ status }) => {
    let statusClass = styles.disconnected;
    let statusText = status;
    if (status === 'Conectado') statusClass = styles.connected;
    if (['Conectando', 'Aguardando QR Code', 'Verificando...'].includes(status)) {
        statusClass = styles.connecting;
    }
    if (status === 'Aguardando verificação') statusClass = styles.neutral;
  
    return (
      <div className={`${styles.statusIndicator} ${statusClass}`}>
        <div className={styles.dot}></div>
        <span>{statusText}</span>
      </div>
    );
};

const WhatsAppControlModal = ({ store, onClose, onStatusUpdate }) => {
    const [status, setStatus] = useState('Aguardando verificação');
    const [qrCode, setQrCode] = useState('');
    const socketRef = useRef(null);

    useEffect(() => {
        const SERVER_URL = import.meta.env.VITE_BAILEYS_SERVER_URL; 
        const socket = io(SERVER_URL);
        socketRef.current = socket;

        socket.on('connect', () => {
            console.log(`Socket conectado para a loja ${store.id}`);
        });

        socket.on('connect_error', () => {
            toast.error("Falha ao conectar ao servidor WhatsApp. Verifique se ele está online.");
            const errorStatus = 'Desconectado';
            setStatus(errorStatus);
            if (onStatusUpdate) onStatusUpdate(errorStatus); // Envia o status também no erro
        });

        socket.on('qr', (data) => {
            if (data.storeId === store.id) {
                setQrCode(data.qr);
                const newStatus = 'Aguardando QR Code';
                setStatus(newStatus);
                if (onStatusUpdate) onStatusUpdate(newStatus); // Envia o status real
            }
        });

        socket.on('status', (data) => {
             if (data.storeId === store.id) {
                const newStatus = data.status;
                setStatus(newStatus);
                if (onStatusUpdate) onStatusUpdate(newStatus); // Envia o status real
                if (newStatus === 'Conectado') {
                    setQrCode('');
                }
             }
        });

        return () => {
            socket.disconnect();
        };
    }, [store.id, onStatusUpdate]);

    const handleCheckStatus = () => {
        if (socketRef.current?.connected) {
            const newStatus = 'Verificando...';
            setStatus(newStatus);
            // if (onStatusUpdate) onStatusUpdate(newStatus); // LINHA REMOVIDA - Esta era a causa do erro
            socketRef.current.emit('get-status', { storeId: store.id });

            const statusTimeout = setTimeout(() => {
                setStatus(prevStatus => {
                    if (prevStatus === 'Verificando...') {
                        toast.error("O servidor não respondeu. A sessão pode estar desconectada.");
                        const errorStatus = 'Desconectado';
                        if (onStatusUpdate) onStatusUpdate(errorStatus); // Envia o status de erro
                        return errorStatus;
                    }
                    return prevStatus;
                });
            }, 7000);

            socketRef.current.once('status', () => {
                clearTimeout(statusTimeout);
            });

        } else {
            toast.error("Não foi possível conectar ao servidor. Tente novamente.");
            const errorStatus = 'Desconectado';
            setStatus(errorStatus);
            if (onStatusUpdate) onStatusUpdate(errorStatus); // Envia o status de erro
        }
    };
    
    const handleAction = (action) => {
        if (socketRef.current?.connected) {
            const newStatus = 'Conectando';
            setStatus(newStatus);
            // if (onStatusUpdate) onStatusUpdate(newStatus); // LINHA REMOVIDA - Esta era a causa do erro
            setQrCode('');
            socketRef.current.emit(action, { storeId: store.id });
        } else {
             toast.error("Não foi possível conectar ao servidor. Verifique o status primeiro.");
        }
    };
    
    const handleRestart = () => {
        if (socketRef.current?.connected) {
            handleAction('logout-session');
            setTimeout(() => {
                handleAction('start-session');
            }, 2000);
        } else {
            toast.error("Não foi possível conectar ao servidor. Verifique o status primeiro.");
        }
    };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className={styles.closeButton}><LuX /></button>
                <h2 className={styles.title}>Gerir WhatsApp: {store.name}</h2>
                
                <div className={styles.statusBox}>
                    <StatusIndicator status={status} />
                </div>
                
                <div className={styles.mainArea}>
                    {status === 'Aguardando verificação' && (
                        <div className={styles.initialMessage}>
                            <p>Clique no botão abaixo para consultar o status da conexão.</p>
                        </div>
                    )}
                    
                    {qrCode && (
                        <div className={styles.qrContainer}>
                            <p>Leia o QR Code com o seu WhatsApp.</p>
                            <QRCode value={qrCode} size={220} />
                        </div>
                    )}

                    {status === 'Conectado' && <p className={styles.feedbackMessage}>✅ Conexão ativa!</p>}
                    {status === 'Desconectado' && <p className={styles.feedbackMessage}>❗️ Sessão desconectada.</p>}
                </div>

                <div className={styles.actions}>
                    <button onClick={handleCheckStatus} className={`${styles.actionButton} ${styles.verifyButton}`}>
                        <LuScanLine /> Verificar Status
                    </button>
                    <button onClick={() => handleAction('start-session')} className={styles.actionButton}>
                        <LuPlay /> Iniciar
                    </button>
                    <button onClick={handleRestart} className={styles.actionButton}>
                        <LuRefreshCw /> Reiniciar
                    </button>
                    <button onClick={() => handleAction('logout-session')} className={styles.actionButton}>
                        <LuCircleStop /> Parar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WhatsAppControlModal;