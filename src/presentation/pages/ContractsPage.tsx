import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { useApp } from '../context/AppContext';
import { Card, Badge, Button, Modal, Input, Select, Textarea } from '../components/ui';
import type { Contract, ContractItem } from '../../domain/entities/Contract';
import type { CreateContractInput } from '../../application/use-cases/ContractUseCases';
import { Plus, Search, FileText, X, CheckCircle, XCircle, Trash2 } from 'lucide-react';

const STATUS_CFG = {
  ACTIVE: { variant: 'blue' as const, label: 'Ativo' },
  COMPLETED: { variant: 'green' as const, label: 'Concluído' },
  CANCELLED: { variant: 'red' as const, label: 'Cancelado' },
};

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function ContractsPage() {
  const {
    contracts,
    clients,
    containers,
    containerTypes,
    createContract,
    updateContractStatus,
    deleteContract,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailContract, setDetailContract] = useState<Contract | null>(null);
  const [error, setError] = useState('');

  // New contract form state
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState<{
    clientId: string;
    startDate: string;
    expectedEndDate: string;
    notes: string;
    selectedContainers: string[];
    manualTotal: string;
  }>({
    clientId: '',
    startDate: today,
    expectedEndDate: '',
    notes: '',
    selectedContainers: [],
    manualTotal: '',
  });

  const filtered = useMemo(() => {
    return contracts.filter((c) => {
      const client = clients.find((cl) => cl.id === c.clientId);
      const matchSearch =
        !search ||
        c.id.includes(search) ||
        client?.name.toLowerCase().includes(search.toLowerCase());
      const matchStatus = !filterStatus || c.status === filterStatus;
      return matchSearch && matchStatus;
    });
  }, [contracts, clients, search, filterStatus]);

  // Available containers for the selected dates (for form)
  const availableForPeriod = useMemo(() => {
    if (!form.startDate || !form.expectedEndDate) return [];
    const start = new Date(form.startDate);
    const end = new Date(form.expectedEndDate);
    if (end <= start) return [];

    return containers.filter((c) => {
      if (c.status === 'MAINTENANCE') return false;
      const conflicting = contracts.some((ct) => {
        if (ct.status === 'CANCELLED') return false;
        if (!ct.items.some((i) => i.containerId === c.id)) return false;
        const ctStart = new Date(ct.startDate);
        const ctEnd = new Date(ct.expectedEndDate);
        return start < ctEnd && ctStart < end;
      });
      return !conflicting;
    });
  }, [form.startDate, form.expectedEndDate, containers, contracts]);

  const calculatedTotal = useMemo(() => {
    return form.selectedContainers.reduce((sum, id) => {
      const c = containers.find((c) => c.id === id);
      return sum + (c?.baseValue ?? 0);
    }, 0);
  }, [form.selectedContainers, containers]);

  function openCreate() {
    setForm({ clientId: '', startDate: today, expectedEndDate: '', notes: '', selectedContainers: [], manualTotal: '' });
    setError('');
    setModalOpen(true);
  }

  function toggleContainer(id: string) {
    setForm((prev) => ({
      ...prev,
      selectedContainers: prev.selectedContainers.includes(id)
        ? prev.selectedContainers.filter((c) => c !== id)
        : [...prev.selectedContainers, id],
    }));
  }

  function handleSubmit() {
    if (!form.clientId) { setError('Selecione um cliente'); return; }
    if (!form.expectedEndDate) { setError('Defina a data de término'); return; }
    if (form.selectedContainers.length === 0) { setError('Selecione ao menos um contêiner'); return; }

    const items: ContractItem[] = form.selectedContainers.map((id) => {
      const c = containers.find((c) => c.id === id)!;
      return { containerId: id, unitValue: c.baseValue };
    });

    const input: CreateContractInput = {
      clientId: form.clientId,
      items,
      startDate: form.startDate,
      expectedEndDate: form.expectedEndDate,
      notes: form.notes,
      totalValue: form.manualTotal ? Number(form.manualTotal) : undefined,
    };

    try {
      createContract(input);
      setModalOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function handleDelete(id: string) {
    try {
      deleteContract(id);
    } catch (e) {
      alert((e as Error).message);
    }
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
            placeholder="Buscar por cliente ou ID…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
        >
          <option value="">Todos os status</option>
          <option value="ACTIVE">Ativo</option>
          <option value="COMPLETED">Concluído</option>
          <option value="CANCELLED">Cancelado</option>
        </select>
        <Button onClick={openCreate}>
          <Plus size={16} /> Novo Contrato
        </Button>
      </Card>

      {/* List */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
          <FileText size={16} className="text-gray-400" />
          <span className="text-sm font-medium text-gray-700">{filtered.length} contratos</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Período</th>
                <th className="px-4 py-3 font-medium text-center">Contêineres</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const client = clients.find((cl) => cl.id === c.clientId);
                const cfg = STATUS_CFG[c.status];
                return (
                  <tr
                    key={c.id}
                    className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setDetailContract(c)}
                  >
                    <td className="px-4 py-3 font-mono text-gray-500 text-xs">{c.id}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{client?.name ?? '–'}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">
                      {format(new Date(c.startDate), 'dd/MM/yy')} →{' '}
                      {format(new Date(c.expectedEndDate), 'dd/MM/yy')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="gray">{c.items.length}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      {fmt(c.totalValue)}
                      {c.isManualTotal && (
                        <span className="ml-1 text-xs text-amber-500">manual</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={cfg.variant}>{cfg.label}</Badge>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {c.status === 'ACTIVE' && (
                          <>
                            <button
                              onClick={() => updateContractStatus(c.id, 'COMPLETED')}
                              className="p-1.5 rounded-lg hover:bg-green-50 text-gray-400 hover:text-green-600 cursor-pointer"
                              title="Concluir"
                            >
                              <CheckCircle size={14} />
                            </button>
                            <button
                              onClick={() => updateContractStatus(c.id, 'CANCELLED')}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 cursor-pointer"
                              title="Cancelar"
                            >
                              <XCircle size={14} />
                            </button>
                          </>
                        )}
                        {c.status !== 'ACTIVE' && (
                          <button
                            onClick={() => handleDelete(c.id)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                    Nenhum contrato encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Novo Contrato" width="max-w-2xl">
        <div className="space-y-5">
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <Select label="Cliente" value={form.clientId} onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}>
            <option value="">Selecione um cliente…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Data de início" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value, selectedContainers: [] }))} />
            <Input label="Data de término" type="date" value={form.expectedEndDate} onChange={(e) => setForm((f) => ({ ...f, expectedEndDate: e.target.value, selectedContainers: [] }))} />
          </div>

          {/* Container picker */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">
              Contêineres disponíveis para o período
              {availableForPeriod.length > 0 && (
                <span className="ml-2 text-xs font-normal text-gray-400">
                  ({availableForPeriod.length} disponíveis)
                </span>
              )}
            </p>
            {!form.startDate || !form.expectedEndDate ? (
              <p className="text-sm text-gray-400 italic">Selecione o período primeiro.</p>
            ) : availableForPeriod.length === 0 ? (
              <p className="text-sm text-amber-600">Nenhum contêiner disponível neste período.</p>
            ) : (
              <div className="border border-gray-200 rounded-lg overflow-hidden max-h-52 overflow-y-auto">
                {availableForPeriod.map((c) => {
                  const type = containerTypes.find((t) => t.id === c.typeId);
                  const selected = form.selectedContainers.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer border-b border-gray-50 last:border-0 transition-colors ${selected ? 'bg-violet-50' : 'hover:bg-gray-50'}`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleContainer(c.id)}
                        className="accent-violet-600"
                      />
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: type?.color ?? '#9ca3af' }} />
                      <span className="flex-1 font-mono text-sm text-gray-800">{c.serialNumber}</span>
                      <span className="text-xs text-gray-500">{type?.name}</span>
                      <span className="text-sm font-medium text-gray-700">
                        {c.baseValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected tags */}
          {form.selectedContainers.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.selectedContainers.map((id) => {
                const c = containers.find((c) => c.id === id);
                return (
                  <span key={id} className="inline-flex items-center gap-1 bg-violet-100 text-violet-700 text-xs px-2 py-1 rounded-full font-medium">
                    {c?.serialNumber}
                    <button onClick={() => toggleContainer(id)} className="hover:text-violet-900 cursor-pointer"><X size={11} /></button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Total */}
          <div className="flex items-end gap-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <p className="text-xs text-gray-500 mb-1">Total calculado</p>
              <p className="text-xl font-bold text-gray-900">{fmt(calculatedTotal)}</p>
            </div>
            <div className="flex-1">
              <Input
                label="Substituir total (opcional)"
                type="number"
                value={form.manualTotal}
                onChange={(e) => setForm((f) => ({ ...f, manualTotal: e.target.value }))}
                placeholder="Ex: 8500"
              />
            </div>
          </div>

          <Textarea
            label="Observações"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Detalhes do contrato, local de instalação…"
          />

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">Cancelar</Button>
            <Button onClick={handleSubmit} className="flex-1">Criar Contrato</Button>
          </div>
        </div>
      </Modal>

      {/* Detail Modal */}
      {detailContract && (
        <ContractDetailModal
          contract={detailContract}
          clients={clients}
          containers={containers}
          containerTypes={containerTypes}
          onClose={() => setDetailContract(null)}
        />
      )}
    </div>
  );
}

function ContractDetailModal({
  contract,
  clients,
  containers,
  containerTypes,
  onClose,
}: {
  contract: Contract;
  clients: ReturnType<typeof useApp>['clients'];
  containers: ReturnType<typeof useApp>['containers'];
  containerTypes: ReturnType<typeof useApp>['containerTypes'];
  onClose: () => void;
}) {
  const client = clients.find((c) => c.id === contract.clientId);
  const cfg = STATUS_CFG[contract.status];

  return (
    <Modal open={true} onClose={onClose} title={`Contrato ${contract.id}`} width="max-w-lg">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Badge variant={cfg.variant}>{cfg.label}</Badge>
          {contract.isManualTotal && <Badge variant="yellow">Total manual</Badge>}
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-500 text-xs">Cliente</p>
            <p className="font-semibold text-gray-900">{client?.name}</p>
          </div>
          <div>
            <p className="text-gray-500 text-xs">Total</p>
            <p className="font-bold text-gray-900 text-lg">{fmt(contract.totalValue)}</p>
          </div>
          <div>
            <p className="text-gray-500 text-xs">Início</p>
            <p className="font-medium">{format(new Date(contract.startDate), 'dd/MM/yyyy')}</p>
          </div>
          <div>
            <p className="text-gray-500 text-xs">Término previsto</p>
            <p className="font-medium">{format(new Date(contract.expectedEndDate), 'dd/MM/yyyy')}</p>
          </div>
        </div>

        {contract.notes && (
          <div className="bg-gray-50 rounded-lg px-4 py-3 text-sm text-gray-700">
            <p className="text-xs text-gray-400 mb-1">Observações</p>
            {contract.notes}
          </div>
        )}

        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">Contêineres ({contract.items.length})</p>
          <div className="space-y-1.5">
            {contract.items.map((item) => {
              const c = containers.find((c) => c.id === item.containerId);
              const type = containerTypes.find((t) => t.id === c?.typeId);
              return (
                <div key={item.containerId} className="flex items-center gap-3 px-3 py-2 bg-gray-50 rounded-lg text-sm">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: type?.color ?? '#9ca3af' }} />
                  <span className="flex-1 font-mono text-gray-800">{c?.serialNumber ?? item.containerId}</span>
                  <span className="text-xs text-gray-500">{type?.name}</span>
                  <span className="font-medium text-gray-700">{fmt(item.unitValue)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
