// src/components/SuperAdminRoutesGuard.jsx
import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const SuperAdminRoutesGuard = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return <p>Verificando permissões...</p>;
  }

  // Se o utilizador não for um superadmin, redireciona para a página inicial dele
  if (currentUser?.role !== 'superadmin') {
    return <Navigate to="/" replace />;
  }

  // Se for um superadmin, permite o acesso às rotas aninhadas
  return <Outlet />;
};

export default SuperAdminRoutesGuard;