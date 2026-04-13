// src/components/ProtectedRoute.jsx - VERSÃO FINAL ANTI-LOOP

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ProtectedRoute = ({ allowedRoles }) => {
  const { currentUser, permissions, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        A verificar permissões...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const userRole = permissions?.type || currentUser?.role;

  // Se a rota exige uma permissão e o usuário não a tem...
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    // ...redireciona o usuário para a sua própria página inicial, em vez de uma genérica.
    // Isso evita o loop de redirecionamento.
    let homePath = '/login'; // Rota de segurança
    
    switch (userRole) {
      case 'customer':
        homePath = '/pedidos';
        break;
      case 'admin':
      case 'employee':
        homePath = '/dashboard';
        break;
      case 'superadmin':
        homePath = '/superadmin';
        break;
      case 'reseller':
        homePath = '/revendedor';
        break;
      default:
        // Se a role for desconhecida, desloga para segurança
        console.error("Função (role) de usuário desconhecida:", userRole);
        break;
    }
    
    return <Navigate to={homePath} replace />;
  }

  // Se o usuário está logado e tem a permissão correta, renderiza a página.
  return <Outlet />;
};

export default ProtectedRoute;