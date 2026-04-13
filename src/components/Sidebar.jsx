// src/components/Sidebar.jsx - VERSÃO COM MENUS CONDICIONAIS

import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import styles from './Sidebar.module.css';
import { LuKeyRound } from 'react-icons/lu'; 

// Ícones (sem alterações)
const DashboardIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25a2.25 2.25 0 01-2.25-2.25v-2.25z" /></svg>;
const OSIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-6.75 3h9m-9 3H12m6-13.5V6a2.25 2.25 0 00-2.25-2.25H8.25A2.25 2.25 0 006 6v12a2.25 2.25 0 002.25 2.25h8.25a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H15M9 15.75l.75-1.335A5.002 5.002 0 0112 15a5.002 5.002 0 012.25.665l.75 1.335" /></svg>;
const EstoqueIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg>;
const PDVIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 15.75V18m-7.5-6.75h.008v.008H8.25v-.008zm0 3h.008v.008H8.25v-.008zm0 3h.008v.008H8.25v-.008zm3-6h.008v.008H11.25v-.008zm0 3h.008v.008H11.25v-.008zm0 3h.008v.008H11.25v-.008zm3-6h.008v.008H14.25v-.008zm0 3h.008v.008H14.25v-.008zm0 3h.008v.008H14.25v-.008zM6 6h12v12H6V6z" /></svg>;
const ComprasIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c.51 0 .962-.343 1.087-.835l1.823-6.841M2.25 3L2.25 4.5M3.75 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zM16.5 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0z" /></svg>;
const RelatoriosIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 14.25v2.25m3-4.5v4.5m3-6.75v6.75m3-9v9M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z" /></svg>;
const CadastrosIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-4.67c.625-.93.94-2.028.94-3.128v-.001M15 19.128c-.159.025-.32.048-.487.07M15 15.75a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
const ConfigIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12a7.5 7.5 0 0015 0m-15 0a7.5 7.5 0 1115 0m-15 0H3m18 0h-1.5m-9-5.25v.001c0 .001.001.001.001.001H12m0-2.25v.001c0 .001.001.001.001.001H12m0-2.25v.001c0 .001.001.001.001.001H12m0 9.75v.001c0 .001.001.001.001.001H12m0-2.25v.001c0 .001.001.001.001.001H12m0-2.25v.001c0 .001.001.001.001.001H12M6.343 19.657l-.001-.001M17.657 4.343l-.001-.001M5.636 5.636l-.001-.001M18.364 18.364l-.001-.001" /></svg>;
const SairIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" /></svg>;
const ChevronIcon = (props) => <svg {...props} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>;
const CatalogoIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" /><path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" /></svg>;

const Sidebar = ({ toggleSidebar = () => {} }) => {
    const { currentUser, currentStore, logout, loading, permissions } = useAuth();
    const navigate = useNavigate();
    const [openMenu, setOpenMenu] = useState('');

    const handleLogout = async () => {
        toggleSidebar();
        await logout();
        navigate('/login');
    };

    const toggleMenu = (menuName) => {
        setOpenMenu(prevOpenMenu => prevOpenMenu === menuName ? '' : menuName);
    };

    if (loading || !currentUser || !currentStore || !permissions) {
        return ( <aside className={styles.sidebar}><div className={styles.header}><div className={`${styles.logo} ${styles.skeleton}`} /><div className={`${styles.titleSkeleton}`} /></div></aside> );
    }

    const p = permissions || {};
    const canViewRelatorios = p.canViewReportInventario || p.canViewReportVendas || p.canViewReportOS || p.canViewReportCaixa;
    const canViewCadastros = p.canRegisterClientes || p.canRegisterFuncionarios || p.canRegisterFormasPagamento || p.canRegisterFornecedores;
    const canViewConfiguracoes = p.canAccessWhatsAppConfig || p.canManagePermissions;

    return (
        <aside className={styles.sidebar}>
            <div className={styles.header}>
                <img src={currentStore?.logoUrl || '/logo.png'} alt="Logo da Loja" className={styles.logo} onError={(e) => { e.target.onerror = null; e.target.src = '/logo.png'; }} />
                <h1 className={styles.title}>{currentStore?.name || 'Minha Loja'}</h1>
            </div>

            <div className={styles.scrollableContent}>
                <nav className={styles.nav}>
                    {p.canViewDashboard && (<NavLink to="/dashboard" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar} end><DashboardIcon /><span>Dashboard</span></NavLink>)}
                    {p.canAccessOS && (<NavLink to="/os" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}><OSIcon /><span>Ordem de Serviço</span></NavLink>)}
                    {p.canAccessEstoque && (<NavLink to="/inventario" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}><EstoqueIcon /><span>Estoque</span></NavLink>)}
                    
                    {/* ▼▼▼ MENU CATÁLOGO (JÁ ESTAVA CORRETO) ▼▼▼ */}
                    {currentStore?.catalogModule && p.canAccessEstoque && (<NavLink to="/catalogo" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>
                            <CatalogoIcon />
                            <span>Meu Catálogo</span>
                        </NavLink>
                    )}

                    {p.canAccessPDV && (<NavLink to="/pdv" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}><PDVIcon /><span>PDV</span></NavLink>)}
                    {p.canAccessCompras && (<NavLink to="/compras" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}><ComprasIcon /><span>Compras</span></NavLink>)}

                    {canViewRelatorios && (
                        <>
                            <button onClick={() => toggleMenu('relatorios')} className={`${styles.navLink} ${styles.menuToggle}`}>
                                <div className={styles.menuLabel}><RelatoriosIcon /><span>Relatórios</span></div>
                                <ChevronIcon className={`${styles.chevron} ${openMenu === 'relatorios' ? styles.chevronOpen : ''}`} />
                            </button>
                            {openMenu === 'relatorios' && (
                                <div className={styles.subMenu}>
                                    {p.canViewReportInventario && <NavLink to="/relatorios/inventario" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Inventário</NavLink>}
                                    {p.canViewReportVendas && <NavLink to="/relatorios/vendas" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Vendas</NavLink>}
                                    {p.canViewReportOS && <NavLink to="/relatorios/os" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Ordens de Serviço</NavLink>}
                                    {p.canViewReportCaixa && <NavLink to="/relatorios/fechamento-caixa" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Fechamento de Caixa</NavLink>}
                                    
                                    {/* ▼▼▼ RELATÓRIO DE PEDIDOS ONLINE ▼▼▼ */}
                                    {currentStore?.catalogModule && p.canViewReportVendas && <NavLink to="/relatorios/pedidos-online" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Pedidos Online</NavLink>}
                                </div>
                            )}
                        </>
                    )}

                    {canViewCadastros && (
                        <>
                            <button onClick={() => toggleMenu('cadastros')} className={`${styles.navLink} ${styles.menuToggle}`}>
                                <div className={styles.menuLabel}><CadastrosIcon /><span>Cadastros</span></div>
                                <ChevronIcon className={`${styles.chevron} ${openMenu === 'cadastros' ? styles.chevronOpen : ''}`} />
                            </button>
                            {openMenu === 'cadastros' && (
                                <div className={styles.subMenu}>
                                    {p.canRegisterClientes && <NavLink to="/clientes" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Clientes</NavLink>}
                                    {p.canRegisterFuncionarios && <NavLink to="/cadastros/funcionarios" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Funcionários</NavLink>}
                                    {p.canRegisterFormasPagamento && <NavLink to="/cadastros/formaspagamento" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Formas de Pagamento</NavLink>}
                                    {p.canRegisterFornecedores && <NavLink to="/cadastros/fornecedores" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Fornecedores</NavLink>}
                                    {p.canRegisterFornecedores && <NavLink to="/cadastros/categorias" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Categorias</NavLink>}
                                </div>
                            )}
                        </>
                    )}

                    {canViewConfiguracoes && (
                        <>
                            <button onClick={() => toggleMenu('configuracoes')} className={`${styles.navLink} ${styles.menuToggle}`}>
                                <div className={styles.menuLabel}><ConfigIcon /><span>Configurações</span></div>
                                <ChevronIcon className={`${styles.chevron} ${openMenu === 'configuracoes' ? styles.chevronOpen : ''}`} />
                            </button>
                            {openMenu === 'configuracoes' && (
                                <div className={styles.subMenu}>
                                    {/* ▼▼▼ CONFIGURAÇÕES DA LOJA E CATÁLOGO ▼▼▼ */}
                                    {currentStore?.catalogModule && p.canManagePermissions && <NavLink to="/configuracoes/loja" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Loja e Catálogo</NavLink>}
                                    
                                    {p.canAccessWhatsAppConfig && <NavLink to="/configuracoes/conexao-whatsapp" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}>Conexão WhatsApp</NavLink>}
                                    {p.canManagePermissions && <NavLink to="/configuracoes/permissoes" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`} onClick={toggleSidebar}><LuKeyRound /><span>Permissões</span></NavLink>}
                                </div>
                            )}
                        </>
                    )}
                </nav>
            </div>

            <div className={styles.footer}>
                <div className={styles.userName}><span>{currentUser.name}</span><span className={styles.userRole}>{permissions?.role}</span></div>
                <button onClick={handleLogout} className={styles.logoutButton}><SairIcon /><span>Sair</span></button>
            </div>
        </aside>
    );
};

export default Sidebar;