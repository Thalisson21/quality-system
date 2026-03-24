import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Card, Badge, Button, Modal, Input, Select } from '../components/ui';
import type { Client, DocumentType } from '../../domain/entities/Client';
import { Plus, Search, Pencil, Trash2, Users } from 'lucide-react';

const EMPTY: Omit<Client, 'id'> = {
  name: '',
  documentType: 'CNPJ',
  document: '',
  email: '',
  phone: '',
  address: '',
};

export function ClientsPage() {
  const { clients, contracts, createClient, updateClient, deleteClient } = useApp();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<Omit<Client, 'id'>>(EMPTY);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    if (!search) return clients;
    const q = search.toLowerCase();
    return clients.filter(
      (c) => c.name.toLowerCase().includes(q) || c.document.includes(search),
    );
  }, [clients, search]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY });
    setError('');
    setModalOpen(true);
  }

  function openEdit(c: Client) {
    setEditing(c);
    setForm({ ...c });
    setError('');
    setModalOpen(true);
  }

  function handleSubmit() {
    if (!form.name.trim()) { setError('Nome é obrigatório'); return; }
    if (!form.document.trim()) { setError('Documento é obrigatório'); return; }
    try {
      if (editing) updateClient(editing.id, form);
      else createClient(form);
      setModalOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function handleDelete(id: string) {
    const hasActive = contracts.some(
      (c) => c.clientId === id && c.status === 'ACTIVE',
    );
    if (hasActive) { alert('Este cliente possui contratos ativos.'); return; }
    if (!confirm('Deseja excluir este cliente?')) return;
    deleteClient(id);
  }

  function patch(key: keyof Omit<Client, 'id'>, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function contractCount(clientId: string) {
    return contracts.filter((c) => c.clientId === clientId && c.status === 'ACTIVE').length;
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-40 relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou documento…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} /> Novo Cliente
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
          <Users size={16} className="text-gray-400" />
          <span className="text-sm font-medium text-gray-700">{filtered.length} clientes</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Documento</th>
                <th className="px-4 py-3 font-medium">Contato</th>
                <th className="px-4 py-3 font-medium">Contratos ativos</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const active = contractCount(c.id);
                return (
                  <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                    <td className="px-4 py-3">
                      <Badge variant="gray">{c.documentType}</Badge>
                      <span className="ml-2 text-gray-600 font-mono text-xs">{c.document}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <div>{c.email}</div>
                      <div className="text-gray-400 text-xs">{c.phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      {active > 0
                        ? <Badge variant="blue">{active} ativo{active > 1 ? 's' : ''}</Badge>
                        : <span className="text-gray-400 text-xs">–</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 cursor-pointer">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => handleDelete(c.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 cursor-pointer">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    Nenhum cliente encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Cliente' : 'Novo Cliente'}>
        <div className="space-y-4">
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <Input label="Nome / Razão Social" value={form.name} onChange={(e) => patch('name', e.target.value)} />
          <Select
            label="Tipo de documento"
            value={form.documentType}
            onChange={(e) => patch('documentType', e.target.value as DocumentType)}
          >
            <option value="CNPJ">CNPJ</option>
            <option value="CPF">CPF</option>
          </Select>
          <Input label="Documento" value={form.document} onChange={(e) => patch('document', e.target.value)} placeholder="00.000.000/0001-00" />
          <Input label="E-mail" type="email" value={form.email} onChange={(e) => patch('email', e.target.value)} />
          <Input label="Telefone" value={form.phone} onChange={(e) => patch('phone', e.target.value)} placeholder="(11) 99999-9999" />
          <Input label="Endereço" value={form.address} onChange={(e) => patch('address', e.target.value)} />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">Cancelar</Button>
            <Button onClick={handleSubmit} className="flex-1">{editing ? 'Salvar' : 'Criar'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
