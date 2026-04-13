import React, { memo } from 'react';

// Este componente recebe os dados de um único cliente e as funções de ação
const ClientListItem = ({ client, onEdit, onDetails, onDelete }) => {
  console.log(`Renderizando item: ${client.name}`); // Para fins de teste
  
  return (
    <tr>
      <td>{client.name}</td>
      <td>{client.phone}</td>
      <td>
        <button onClick={() => onEdit(client.id)}>Editar</button>
        <button onClick={() => onDetails(client.id)}>Detalhes</button>
        <button onClick={() => onDelete(client)}>Excluir</button>
      </td>
    </tr>
  );
};

// Envolvemos o item da lista com memo. Ele só será renderizado novamente
// se as props 'client', 'onEdit', 'onDetails', ou 'onDelete' mudarem.
export default memo(ClientListItem);
