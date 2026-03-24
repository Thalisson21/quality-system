import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { useApp } from '../context/AppContext';
import { Card, Badge, Button, Modal, Input, Select } from '../components/ui';
import type { Container, ContainerStatus } from '../../domain/entities/Container';
import { Plus, Search, Pencil, Trash2, Container as ContainerIcon } from 'lucide-react';

const STATUS_BADGE: Record<ContainerStatus, { variant: 'green' | 'blue' | 'yellow'; label: string }> = {
  AVAILABLE: { variant: 'green', label: 'Disponível' },
  RENTED: { variant: 'blue', label: 'Alugado' },
  MAINTENANCE: { variant: 'yellow', label: 'Manutenção' },
};

const EMPTY: Omit<Container, 'id'> = {
  serialNumber: '',
  typeId: '',
  status: 'AVAILABLE',
  expectedAvailableDate: null,
  baseValue: 2800,
  currentContractId: null,
  acquisitionCost: 25000,
  acquisitionDate: new Date().toISOString().split('T')[0],
};

export function ContainersPage() {
  const { containers, containerTypes, createContainer, updateContainer, deleteContainer } = useApp();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Container | null>(null);
  const [form, setForm] = useState<Omit<Container, 'id'>>(EMPTY);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    return containers.filter((c) => {
      const matchSearch =
        !search ||
        c.serialNumber.toLowerCase().includes(search.toLowerCase());
      const matchType = !filterType || c.typeId === filterType;
      const matchStatus = !filterStatus || c.status === filterStatus;
      return matchSearch && matchType && matchStatus;
    });
  }, [containers, search, filterType, filterStatus]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY, typeId: containerTypes[0]?.id ?? '' });
    setError('');
    setModalOpen(true);
  }

  function openEdit(c: Container) {
    setEditing(c);
    setForm({ ...c });
    setError('');
    setModalOpen(true);
  }

  function handleSubmit() {
    if (!form.serialNumber.trim()) { setError('Número de série é obrigatório'); return; }
    if (!form.typeId) { setError('Selecione um tipo'); return; }
    try {
      if (editing) {
        updateContainer(editing.id, form);
      } else {
        createContainer(form);
      }
      setModalOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function handleDelete(id: string) {
    if (!confirm('Deseja excluir este contêiner?')) return;
    try {
      deleteContainer(id);
    } catch (e) {
      alert((e as Error).message);
    }
  }

  function patch(key: keyof Omit<Container, 'id'>, value: unknown) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-40 relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número de série…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
        >
          <option value="">Todos os tipos</option>
          {containerTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
        >
          <option value="">Todos os status</option>
          <option value="AVAILABLE">Disponível</option>
          <option value="RENTED">Alugado</option>
          <option value="MAINTENANCE">Manutenção</option>
        </select>
        <Button onClick={openCreate} className="ml-auto">
          <Plus size={16} /> Novo Contêiner
        </Button>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
          <ContainerIcon size={16} className="text-gray-400" />
          <span className="text-sm font-medium text-gray-700">{filtered.length} contêineres</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 font-medium">Nº de Série</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Próx. Disponível</th>
                <th className="px-4 py-3 font-medium text-right">Valor Base</th>
                <th className="px-4 py-3 font-medium text-right">Custo Aq.</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const type = containerTypes.find((t) => t.id === c.typeId);
                const statusCfg = STATUS_BADGE[c.status];
                return (
                  <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-medium text-gray-900">{c.serialNumber}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: type?.color ?? '#9ca3af' }}
                        />
                        <span className="text-gray-700">{type?.name ?? '–'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {c.expectedAvailableDate
                        ? format(new Date(c.expectedAvailableDate), 'dd/MM/yyyy')
                        : <span className="text-emerald-600 font-medium">Agora</span>}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-700">
                      {c.baseValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500 text-xs">
                      {c.acquisitionCost.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                    Nenhum contêiner encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Contêiner' : 'Novo Contêiner'}
      >
        <div className="space-y-4">
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <Input
            label="Número de série"
            value={form.serialNumber}
            onChange={(e) => patch('serialNumber', e.target.value)}
            placeholder="ESC-0101"
          />
          <Select
            label="Tipo"
            value={form.typeId}
            onChange={(e) => patch('typeId', e.target.value)}
          >
            <option value="">Selecione um tipo…</option>
            {containerTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => patch('status', e.target.value as ContainerStatus)}
          >
            <option value="AVAILABLE">Disponível</option>
            <option value="RENTED">Alugado</option>
            <option value="MAINTENANCE">Manutenção</option>
          </Select>
          <Input
            label="Valor base mensal (R$)"
            type="number"
            value={form.baseValue}
            onChange={(e) => patch('baseValue', Number(e.target.value))}
          />
          <Input
            label="Custo de aquisição (R$)"
            type="number"
            value={form.acquisitionCost}
            onChange={(e) => patch('acquisitionCost', Number(e.target.value))}
          />
          <Input
            label="Data de aquisição"
            type="date"
            value={form.acquisitionDate}
            onChange={(e) => patch('acquisitionDate', e.target.value)}
          />
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button onClick={handleSubmit} className="flex-1">
              {editing ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
