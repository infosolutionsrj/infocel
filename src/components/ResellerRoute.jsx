import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ResellerRoute = () => {
  const { currentUser, authLoading } = useAuth();

  if (authLoading) {
    return <div>A verificar permissões...</div>;
  }

  // A verificação agora é mais simples e direta
  if (currentUser && currentUser.isReseller) {
    return <Outlet />; // Permite o acesso ao painel de revendedor
  }

  // Se não tiver permissão, redireciona para a página de login
  return <Navigate to="/login" />;
};

export default ResellerRoute;