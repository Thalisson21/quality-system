import { useState, useMemo } from 'react';
import { format, differenceInDays } from 'date-fns';
import { useApp } from '../context/AppContext';
import { Card, Badge, Button } from '../components/ui';
import { Search, CheckCircle, Calendar, Container as ContainerIcon } from 'lucide-react';

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function AvailabilityPage() {
  const { searchAvailable, containerTypes, containers } = useApp();

  const today = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [filterType, setFilterType] = useState('');
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<ReturnType<typeof searchAvailable>>([]);

  function handleSearch() {
    if (!startDate || !endDate) return;
    const r = searchAvailable(new Date(startDate), new Date(endDate));
    setResults(r);
    setSearched(true);
  }

  const filtered = useMemo(() => {
    if (!filterType) return results;
    return results.filter((c) => c.typeId === filterType);
  }, [results, filterType]);

  // Group by type for summary
  const byType = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of filtered) {
      map[c.typeId] = (map[c.typeId] ?? 0) + 1;
    }
    return map;
  }, [filtered]);

  const days = startDate && endDate ? differenceInDays(new Date(endDate), new Date(startDate)) : 0;

  // "Will become available" containers — RENTED but will free before period ends
  const willBeAvailable = useMemo(() => {
    if (!startDate || !endDate || !searched) return [];
    const end = new Date(endDate);
    return containers.filter((c) => {
      if (c.status !== 'RENTED') return false;
      if (!c.expectedAvailableDate) return false;
      const freeDate = new Date(c.expectedAvailableDate);
      return freeDate < end;
    });
  }, [containers, startDate, endDate, searched]);

  return (
    <div className="space-y-6">
      {/* Search form */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Buscar disponibilidade</h2>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-36">
            <label className="block text-sm font-medium text-gray-700 mb-1">Data de início</label>
            <input
              type="date"
              value={startDate}
              min={today}
              onChange={(e) => { setStartDate(e.target.value); setSearched(false); }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <div className="flex-1 min-w-36">
            <label className="block text-sm font-medium text-gray-700 mb-1">Data de término</label>
            <input
              type="date"
              value={endDate}
              min={startDate || today}
              onChange={(e) => { setEndDate(e.target.value); setSearched(false); }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
            >
              <option value="">Todos os tipos</option>
              {containerTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <Button onClick={handleSearch} disabled={!startDate || !endDate}>
            <Search size={16} />
            Buscar
          </Button>
        </div>
        {days > 0 && (
          <p className="text-sm text-gray-500 mt-3">
            Período: <strong>{days} dias</strong> ·{' '}
            {format(new Date(startDate), 'dd/MM/yyyy')} até {format(new Date(endDate), 'dd/MM/yyyy')}
          </p>
        )}
      </Card>

      {searched && (
        <>
          {/* Summary by type */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {containerTypes.map((type) => {
              const count = byType[type.id] ?? 0;
              return (
                <div
                  key={type.id}
                  className={`p-4 cursor-pointer border-2 rounded-xl bg-white shadow-sm transition-colors ${filterType === type.id ? 'border-violet-400' : 'border-transparent'}`}
                  onClick={() => setFilterType(filterType === type.id ? '' : type.id)}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: type.color }} />
                    <span className="text-xs font-medium text-gray-600">{type.name}</span>
                  </div>
                  <p className="text-2xl font-bold" style={{ color: type.color }}>{count}</p>
                  <p className="text-xs text-gray-400">disponíveis</p>
                </div>
              );
            })}
          </div>

          {/* Available list */}
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
              <CheckCircle size={16} className="text-emerald-500" />
              <span className="text-sm font-semibold text-gray-900">
                {filtered.length} contêiner{filtered.length !== 1 ? 'es' : ''} disponível{filtered.length !== 1 ? 'is' : ''} para o período completo
              </span>
            </div>
            {filtered.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <ContainerIcon size={32} className="mx-auto text-gray-300 mb-3" />
                <p className="text-gray-500">Nenhum contêiner disponível para este período.</p>
                <p className="text-sm text-gray-400 mt-1">Tente ajustar as datas ou verificar contêineres que serão liberados.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 font-medium">Nº de Série</th>
                      <th className="px-4 py-3 font-medium">Tipo</th>
                      <th className="px-4 py-3 font-medium text-right">Valor mensal</th>
                      <th className="px-4 py-3 font-medium text-right">Total estimado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const type = containerTypes.find((t) => t.id === c.typeId);
                      const months = days / 30;
                      const estimated = c.baseValue * months;
                      return (
                        <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono font-medium text-gray-900">{c.serialNumber}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: type?.color ?? '#9ca3af' }} />
                              {type?.name ?? '–'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-700">{fmt(c.baseValue)}</td>
                          <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmt(estimated)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Will become available */}
          {willBeAvailable.length > 0 && (
            <Card className="overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
                <Calendar size={16} className="text-amber-500" />
                <span className="text-sm font-semibold text-gray-900">
                  {willBeAvailable.length} contêiner{willBeAvailable.length !== 1 ? 'es' : ''} ficará{willBeAvailable.length !== 1 ? 'ão' : ''} disponível durante o período
                </span>
                <Badge variant="yellow">Disponibilidade parcial</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 font-medium">Nº de Série</th>
                      <th className="px-4 py-3 font-medium">Tipo</th>
                      <th className="px-4 py-3 font-medium">Livre a partir de</th>
                      <th className="px-4 py-3 font-medium text-right">Valor mensal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {willBeAvailable.map((c) => {
                      const type = containerTypes.find((t) => t.id === c.typeId);
                      return (
                        <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono font-medium text-gray-900">{c.serialNumber}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: type?.color ?? '#9ca3af' }} />
                              {type?.name ?? '–'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="yellow">
                              {c.expectedAvailableDate
                                ? format(new Date(c.expectedAvailableDate), 'dd/MM/yyyy')
                                : '–'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-700">{fmt(c.baseValue)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
