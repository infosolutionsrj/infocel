// src/views/WhatsAppConnectionView.jsx (Versão Final com Loading State)

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { io } from 'socket.io-client';
import QRCode from "react-qr-code";
import styles from './WhatsAppConnectionView.module.css';
import toast from 'react-hot-toast';

const StatusIndicator = ({ status }) => {
  let statusClass = '';
  let statusText = 'Aguardando...';

  switch (status) {
    case 'Conectado':
      statusClass = styles.connected;
      statusText = 'Conectado';
      break;
    case 'Conectando':
    case 'Aguardando QR Code':
    case 'Verificando...':
      statusClass = styles.connecting;
      statusText = status;
      break;
    case 'Desconectado':
      statusClass = styles.disconnected;
      statusText = 'Desconectado';
      break;
    case 'Indeterminado':
      statusClass = styles.neutral;
      statusText = 'Aguardando consulta de status';
      break;
    default:
        statusClass = styles.neutral;
        statusText = status || 'Indeterminado';
        break;
  }

  return (
    <div className={`${styles.statusIndicator} ${statusClass}`}>
      <div className={styles.dot}></div>
      <span>{statusText}</span>
    </div>
  );
};

const WhatsAppConnectionView = () => {
  const { currentStore } = useAuth();
const currentStoreId = currentStore?.id;
  const [status, setStatus] = useState('Indeterminado');
  const [qrCode, setQrCode] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    // A guarda continua aqui como uma segurança extra, mas o loading state deve resolver antes.
    if (!currentStoreId) {
      return;
    }

    const SERVER_URL = import.meta.env.VITE_BAILEYS_SERVER_URL;
    const newSocket = io(SERVER_URL);
    socketRef.current = newSocket;

    console.log(`ID da loja ${currentStoreId} recebido. Tentando conectar ao servidor em ${SERVER_URL}`);

    newSocket.on('connect', () => {
        toast.success("Conectado ao servidor de comunicação!");
        setStatus('Verificando...');
        newSocket.emit('get-status', { storeId: currentStoreId });
    });

    newSocket.on('connect_error', (err) => {
        toast.error("Falha na conexão com o servidor WhatsApp.");
        console.error("Erro de conexão Socket.IO:", err);
        setStatus('Desconectado');
    });

    newSocket.on('status', (data) => {
        if (data.storeId === currentStoreId) {
            setStatus(data.status);
            if (data.status === 'Conectado') {
              setQrCode('');
            }
        }
    });
    
    newSocket.on('qr', (data) => {
      if (data.storeId === currentStoreId) {
          setQrCode(data.qr);
          setStatus('Aguardando QR Code');
      }
    });

    return () => {
        if(newSocket) newSocket.disconnect();
    };
  }, [currentStoreId]); // O useEffect será re-executado quando o currentStoreId finalmente chegar

  // =================================================================
  // AQUI ESTÁ A CORREÇÃO PRINCIPAL
  // =================================================================
  if (!currentStoreId) {
    return (
      <div className={styles.container}>
        <h1>Conexão com WhatsApp</h1>
        <div className={styles.card}>
          <p>A carregar informações da loja...</p>
        </div>
      </div>
    );
  }
  // =================================================================


  // Funções de clique
  const handleCheckStatus = () => {
    if (socketRef.current && socketRef.current.connected) {
        setStatus('Verificando...');
        socketRef.current.emit('get-status', { storeId: currentStoreId });
    } else {
        toast.error("Não há conexão com o servidor para verificar o status.");
    }
  };
  
  const handleStartConnection = () => {
      if (socketRef.current && socketRef.current.connected) {
        setStatus('Conectando');
        setQrCode('');
        socketRef.current.emit('start-session', { storeId: currentStoreId });
      } else {
         toast.error("Não há conexão para iniciar uma sessão.");
      }
  };

  const handleLogout = () => {
       if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('logout-session', { storeId: currentStoreId });
      } else {
         toast.error("Não há conexão para desconectar.");
      }
  };

  // Renderização principal (só acontece se currentStoreId existir)
  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Conexão com WhatsApp</h1>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Status da Conexão</h2>
        <StatusIndicator status={status} />
        <div className={styles.content}>
          <div className={styles.actionsPanel}>
            <button onClick={handleCheckStatus} className={styles.verifyButton}>
              Verificar Status
            </button>
            {(status === 'Desconectado' || status === 'Indeterminado') && (
              <button onClick={handleStartConnection} className={styles.connectButton}>
                Conectar / Gerar QR Code
              </button>
            )}
            {status === 'Conectado' && (
              <button onClick={handleLogout} className={styles.logoutButton}>
                Desconectar
              </button>
            )}
          </div>
          <div className={styles.feedbackArea}>
            {status === 'Conectado' && <p className={styles.feedbackMessage}>✅ Sua loja está conectada ao WhatsApp!</p>}
            {status === 'Desconectado' && <p className={styles.feedbackMessage}>❗️ O WhatsApp está desconectado. Clique em "Conectar" para gerar um novo QR Code.</p>}
            {(status === 'Indeterminado' || status === 'Verificando...') && <p className={styles.feedbackMessage}>A consultar o estado da sua conexão...</p>}
            {status === 'Aguardando QR Code' && qrCode && (
              <div className={styles.qrContainer}>
                <p>Abra o WhatsApp no seu celular e leia o QR Code abaixo.</p>
                <div className={styles.qrCode}><QRCode value={qrCode} size={256} /></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppConnectionView;