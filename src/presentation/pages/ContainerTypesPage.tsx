import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Card, Button, Modal, Input } from '../components/ui';
import { Plus, Pencil, Trash2, Settings } from 'lucide-react';
import type { ContainerType } from '../../domain/entities/ContainerType';

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#0ea5e9', '#6b7280',
];

const EMPTY: Omit<ContainerType, 'id'> = { name: '', color: COLORS[0] };

export function ContainerTypesPage() {
  const { containerTypes, containers, createContainerType, updateContainerType, deleteContainerType } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContainerType | null>(null);
  const [form, setForm] = useState<Omit<ContainerType, 'id'>>(EMPTY);
  const [error, setError] = useState('');

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY });
    setError('');
    setModalOpen(true);
  }

  function openEdit(t: ContainerType) {
    setEditing(t);
    setForm({ name: t.name, color: t.color });
    setError('');
    setModalOpen(true);
  }

  function handleSubmit() {
    if (!form.name.trim()) { setError('Nome é obrigatório'); return; }
    try {
      if (editing) updateContainerType(editing.id, form);
      else createContainerType(form);
      setModalOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function handleDelete(id: string) {
    const hasContainers = containers.some((c) => c.typeId === id);
    if (hasContainers) { alert('Este tipo possui contêineres vinculados.'); return; }
    if (!confirm('Deseja excluir este tipo?')) return;
    deleteContainerType(id);
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Settings size={16} className="text-gray-400" />
          <span className="text-sm font-medium text-gray-700">{containerTypes.length} tipos cadastrados</span>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} /> Novo Tipo
        </Button>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {containerTypes.map((t) => {
          const count = containers.filter((c) => c.typeId === t.id).length;
          return (
            <Card key={t.id} className="p-5 flex items-center gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-lg font-bold shrink-0"
                style={{ backgroundColor: t.color }}
              >
                {t.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900">{t.name}</p>
                <p className="text-sm text-gray-500">{count} contêiner{count !== 1 ? 'es' : ''}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 cursor-pointer">
                  <Pencil size={14} />
                </button>
                <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 cursor-pointer">
                  <Trash2 size={14} />
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Tipo' : 'Novo Tipo'}>
        <div className="space-y-4">
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <Input label="Nome" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ex: Escritório" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Cor</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className="w-8 h-8 rounded-full border-2 transition-transform cursor-pointer"
                  style={{
                    backgroundColor: c,
                    borderColor: form.color === c ? '#1f2937' : 'transparent',
                    transform: form.color === c ? 'scale(1.2)' : 'scale(1)',
                  }}
                />
              ))}
            </div>
          </div>
          {/* Preview */}
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
              style={{ backgroundColor: form.color }}
            >
              {form.name.charAt(0) || '?'}
            </div>
            <span className="font-medium text-gray-700">{form.name || 'Prévia'}</span>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">Cancelar</Button>
            <Button onClick={handleSubmit} className="flex-1">{editing ? 'Salvar' : 'Criar'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
