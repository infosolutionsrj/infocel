// src/views/LoginWithTokenView.jsx

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuth, signInWithCustomToken } from 'firebase/auth';

const LoginWithTokenView = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [message, setMessage] = useState('A autenticar, por favor, aguarde...');

    useEffect(() => {
        const token = new URLSearchParams(location.search).get('token');

        if (!token) {
            setMessage('Token de autenticação não encontrado. O link pode ter expirado.');
            return;
        }

        const auth = getAuth();
        signInWithCustomToken(auth, token)
            .then(() => {
                setMessage('Autenticado com sucesso! A redirecionar...');
                // Redireciona para o dashboard da loja após o login
                navigate('/'); 
            })
            .catch((error) => {
                console.error("Erro ao autenticar com token:", error);
                setMessage(`Falha na autenticação: ${error.message}`);
            });
            
    }, [location, navigate]);

    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column' }}>
            <h2>Acesso via Personificação</h2>
            <p>{message}</p>
        </div>
    );
};

export default LoginWithTokenView;