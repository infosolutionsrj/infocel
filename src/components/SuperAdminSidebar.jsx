// src/components/SuperAdminSidebar.jsx - VERSÃO COM IMPORTS CORRIGIDOS

import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import styles from './Sidebar.module.css';

// ▼▼▼ CORREÇÃO APLICADA AQUI: As duas linhas foram unidas numa só ▼▼▼
import { LuMail, LuUsers, LuHistory } from 'react-icons/lu'; 

// Ícones
const DashboardIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25a2.25 2.25 0 01-2.25-2.25v-2.25z" /></svg>);
const ResellerIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m-7.5-2.962a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM12 21a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72M12 3a9.094 9.094 0 013.741.479 3 3 0 01-4.682 2.72m-7.5 2.962a3.75 3.75 0 117.5 0 3.75 3.75 0 01-7.5 0z" /></svg>);
const StoreIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.25a.75.75 0 01-.75-.75v-7.5a.75.75 0 01.75-.75h11.25m-4.5 0V3.75A.75.75 0 0110.5 3h3a.75.75 0 01.75.75v7.5m-4.5 0h4.5m-4.5 0a.75.75 0 01-.75-.75V3.75a.75.75 0 01.75-.75h3.75a.75.75 0 01.75.75v7.5a.75.75 0 01-.75-.75h-3.75a.75.75 0 01-.75-.75z" /></svg>);
const SairIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" /></svg>);

const SuperAdminSidebar = () => {
    const { currentUser, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <aside className={styles.sidebar}>
            <div className={styles.header}>
                <img src="/logo.png" alt="InfoCel Logo" className={styles.logo} />
                <h1 className={styles.title}>Super Admin</h1>
            </div>
            <div className={styles.scrollableContent}>
                <nav className={styles.nav}>
                    <NavLink to="/superadmin" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} end>
                        <DashboardIcon /><span>Dashboard</span>
                    </NavLink>
                    <NavLink to="/superadmin/revendedores" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <ResellerIcon /><span>Revendedores</span>
                    </NavLink>
                    <NavLink to="/superadmin/lojas" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <StoreIcon /><span>Lojas</span>
                    </NavLink>
                    <NavLink to="/superadmin/comunicacoes" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <LuMail /><span>Comunicações</span>
                    </NavLink>
                    <NavLink to="/superadmin/cadastros" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <LuUsers /><span>Cadastros</span>
                    </NavLink>
                    <NavLink to="/superadmin/logs" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                        <LuHistory /><span>Logs de Atividade</span>
                    </NavLink>
                </nav>
            </div>
            <div className={styles.footer}>
                <div className={styles.userName}>
                    <span>{currentUser.email}</span>
                    <span className={styles.userRole}>Super Administrador</span>
                </div>
                <button onClick={handleLogout} className={styles.logoutButton}><SairIcon /><span>Sair</span></button>
            </div>
        </aside>
    );
};

export default SuperAdminSidebar;