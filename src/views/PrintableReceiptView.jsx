// src/components/PrintableReceipt.jsx (VERSÃO CORRIGIDA E DINÂMICA)
import React from 'react';

// Função para formatar valores em moeda
const formatCurrency = (value) => (value != null ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Continuamos esperando 'storeInfo'
const PrintableReceipt = ({ sale, storeInfo = {} }) => {

  if (!sale) return null;

  // --- Lógica para buscar dados da loja ---
  const storeName = storeInfo.name || 'NOME DA EMPRESA';
  const fullAddress1 = storeInfo.logradouro 
    ? `${storeInfo.logradouro}, ${storeInfo.numero || 's/n'}` 
    : 'RUA EXEMPLO, 123';
    
  const fullAddress2 = storeInfo.bairro 
    ? `${storeInfo.bairro} - ${storeInfo.cidade || ''} - ${storeInfo.estado || ''}` 
    : 'BAIRRO - CIDADE - ESTADO';
    
  const cep = storeInfo.cep || '00000-000';
  
  // ▼▼▼ ALTERAÇÃO FEITA AQUI ▼▼▼
  const cnpj = storeInfo.cpfCnpj || '00.000.000/0001-00';
  // ▲▲▲ FIM DA ALTERAÇÃO ▲▲▲

  const phone = storeInfo.storePhone || 'Telefone não informado';
  // --- Fim da lógica ---

  const receiptWidth = 42; 
  const divider = '-'.repeat(receiptWidth);

  return (
    <div className="printable-container" style={{ fontFamily: 'monospace', fontSize: '9pt', color: 'black' }}>
      
      {/* Dados da Loja agora são dinâmicos */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <p style={{ margin: 0, fontWeight: 'bold' }}>{storeName.toUpperCase()}</p>
        <p style={{ margin: 0 }}>{fullAddress1}</p>
        <p style={{ margin: 0 }}>{fullAddress2}</p>
        <p style={{ margin: 0 }}>CEP: {cep}</p>
        <p style={{ margin: 0 }}>CNPJ: {cnpj}</p>
        <p style={{ margin: 0 }}>Telefone: {phone}</p> 
      </div>

      <p style={{ margin: '5px 0' }}>{divider}</p>
      
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <p style={{ margin: '2px 0' }}>{new Date(sale.createdAt.seconds * 1000).toLocaleString('pt-BR')}</p>
        <p style={{ margin: '2px 0' }}>CUPOM NÃO FISCAL Nº: {sale.cupomNumber}</p>
        <p style={{ margin: '2px 0' }}>Vendedor: {sale.seller.name}</p>
        <p style={{ margin: '2px 0' }}>Cliente: {sale.customer.name}</p>
      </div>

      <p style={{ margin: '5px 0' }}>{divider}</p>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
        <span>DESCRIÇÃO</span>
        <span>V. TOTAL</span>
      </div>

      <div style={{ margin: '5px 0' }}>
        {sale.items.map(item => (
          <div key={item.id}>
            <p style={{ margin: '2px 0' }}>{item.quantity}x {item.name}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>  Qtd: {item.quantity} un x {formatCurrency(item.price)}</span>
              <span>{formatCurrency(item.price * item.quantity)}</span>
            </div>
          </div>
        ))}
      </div>

      <p style={{ margin: '5px 0' }}>{divider}</p>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Subtotal:</span>
          <span style={{ fontWeight: 'bold' }}>{formatCurrency(sale.subtotal)}</span>
        </div>
        {sale.discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Desconto:</span>
            <span style={{ fontWeight: 'bold' }}>- {formatCurrency(sale.discount)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '10pt' }}>
          <span>TOTAL:</span>
          <span>{formatCurrency(sale.total)}</span>
        </div>
      </div>

      <p style={{ margin: '5px 0' }}>{divider}</p>

      <div>
        {sale.paymentMethods.map((pm, index) => (
          <div key={index} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{pm.method}:</span>
            <span>{formatCurrency(pm.amount)}</span>
          </div>
        ))}
         {sale.change > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Troco:</span>
            <span>{formatCurrency(sale.change)}</span>
          </div>
        )}
      </div>

      <p style={{ margin: '5px 0' }}>{divider}</p>
      
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
        <p style={{margin: 0}}>Obrigado pela preferência!</p>
      </div>
    </div>
  );
};

export default PrintableReceipt;