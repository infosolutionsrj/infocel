// src/components/SuperAdminRoute.jsx (Versão Final Corrigida)

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const SuperAdminRoute = () => {
  const { currentUser, authLoading } = useAuth();

  // 1. Se ainda estiver a carregar a informação de autenticação, espere.
  if (authLoading) {
    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
            A verificar permissões...
        </div>
    );
  }

  // =================================================================
  // CORREÇÃO APLICADA AQUI
  // Verificamos agora a flag 'isSuperAdmin' que vem do nosso AuthContext,
  // em vez do antigo 'claims.superAdmin'.
  // =================================================================
  if (currentUser && currentUser.isSuperAdmin) {
    return <Outlet />; // Permite o acesso ao painel de Super Admin.
  }
  
  // 3. Se não tiver permissão, redirecione para a página de login.
  // Esta é a forma mais segura: se não for Super Admin, não entra.
  return <Navigate to="/login" />;
};

export default SuperAdminRoute;