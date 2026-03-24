import { useMemo, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { Card, Badge } from '../components/ui';
import {
  Container,
  CheckCircle,
  Wrench,
  TrendingUp,
  DollarSign,
  Users,
  FileText,
  ArrowUpRight,
} from 'lucide-react';

function fmt(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export function DashboardPage() {
  const { containers, contracts, clients, containerTypes } = useApp();

  const stats = useMemo(() => {
    const available = containers.filter((c) => c.status === 'AVAILABLE').length;
    const rented = containers.filter((c) => c.status === 'RENTED').length;
    const maintenance = containers.filter((c) => c.status === 'MAINTENANCE').length;
    const total = containers.length;

    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');
    const expectedRevenue = activeContracts.reduce((s, c) => s + c.totalValue, 0);

    // Revenue by client
    const revenueByClient: Record<string, number> = {};
    for (const c of activeContracts) {
      revenueByClient[c.clientId] = (revenueByClient[c.clientId] ?? 0) + c.totalValue;
    }
    const topClients = Object.entries(revenueByClient)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([clientId, revenue]) => ({
        client: clients.find((c) => c.id === clientId),
        revenue,
      }));

    // CAPEX / ROI per type
    const capexByType = containerTypes.map((type) => {
      const typeContainers = containers.filter((c) => c.typeId === type.id);
      const totalCost = typeContainers.reduce((s, c) => s + c.acquisitionCost, 0);
      const monthlyRevenue = typeContainers
        .filter((c) => c.status === 'RENTED')
        .reduce((s, c) => s + c.baseValue, 0);
      // Rough total revenue: sum from all completed+active contracts
      const totalRevenue = contracts
        .filter((ct) => ct.status !== 'CANCELLED')
        .flatMap((ct) => ct.items)
        .filter((item) => typeContainers.some((c) => c.id === item.containerId))
        .reduce((s, item) => s + item.unitValue, 0);
      const roi = totalCost > 0 ? (totalRevenue / totalCost) * 100 : 0;
      return { type, count: typeContainers.length, totalCost, monthlyRevenue, totalRevenue, roi };
    });

    return { available, rented, maintenance, total, expectedRevenue, topClients, capexByType, activeContracts: activeContracts.length };
  }, [containers, contracts, clients, containerTypes]);

  const utilizationPct = stats.total > 0 ? Math.round((stats.rented / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total de Contêineres"
          value={stats.total}
          icon={<Container size={20} className="text-violet-600" />}
          bg="bg-violet-50"
          sub={`${utilizationPct}% ocupados`}
        />
        <StatCard
          label="Disponíveis"
          value={stats.available}
          icon={<CheckCircle size={20} className="text-emerald-600" />}
          bg="bg-emerald-50"
          sub="prontos para locação"
        />
        <StatCard
          label="Alugados"
          value={stats.rented}
          icon={<TrendingUp size={20} className="text-blue-600" />}
          bg="bg-blue-50"
          sub={`${stats.activeContracts} contratos ativos`}
        />
        <StatCard
          label="Em Manutenção"
          value={stats.maintenance}
          icon={<Wrench size={20} className="text-amber-600" />}
          bg="bg-amber-50"
          sub="indisponíveis"
        />
      </div>

      {/* Revenue + Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-6 lg:col-span-1">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 bg-green-50 rounded-lg flex items-center justify-center">
              <DollarSign size={18} className="text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Receita Prevista (contratos ativos)</p>
              <p className="text-2xl font-bold text-gray-900">{fmt(stats.expectedRevenue)}</p>
            </div>
          </div>
          <div className="space-y-2 mt-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Taxa de ocupação</span>
              <span className="font-semibold text-gray-900">{utilizationPct}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5">
              <div
                className="bg-violet-500 h-2.5 rounded-full transition-all"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 pt-4 border-t border-gray-100">
            <MiniStat label="Disponível" count={stats.available} color="text-emerald-600" />
            <MiniStat label="Alugado" count={stats.rented} color="text-blue-600" />
            <MiniStat label="Manutenção" count={stats.maintenance} color="text-amber-600" />
          </div>
        </Card>

        {/* Top clients */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Users size={16} className="text-gray-400" />
            <h3 className="font-semibold text-gray-900">Clientes mais rentáveis</h3>
          </div>
          <div className="space-y-3">
            {stats.topClients.length === 0 && (
              <p className="text-sm text-gray-400">Nenhum contrato ativo.</p>
            )}
            {stats.topClients.map(({ client, revenue }, idx) => {
              const maxRevenue = stats.topClients[0]?.revenue ?? 1;
              const pct = (revenue / maxRevenue) * 100;
              return (
                <div key={client?.id ?? idx}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-gray-700 font-medium truncate pr-2">
                      {idx + 1}. {client?.name ?? 'Desconhecido'}
                    </span>
                    <span className="text-sm font-bold text-gray-900 shrink-0">{fmt(revenue)}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5">
                    <div
                      className="bg-violet-500 h-1.5 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* CAPEX / ROI table */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <FileText size={16} className="text-gray-400" />
          <h3 className="font-semibold text-gray-900">CAPEX & ROI por Tipo de Contêiner</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100">
                <th className="pb-3 font-medium">Tipo</th>
                <th className="pb-3 font-medium text-center">Qtd</th>
                <th className="pb-3 font-medium text-right">Custo Total</th>
                <th className="pb-3 font-medium text-right">Receita Total</th>
                <th className="pb-3 font-medium text-right">Receita/mês (atual)</th>
                <th className="pb-3 font-medium text-right">ROI</th>
              </tr>
            </thead>
            <tbody>
              {stats.capexByType.map(({ type, count, totalCost, totalRevenue, monthlyRevenue, roi }) => (
                <tr key={type.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: type.color }}
                      />
                      {type.name}
                    </div>
                  </td>
                  <td className="py-3 text-center text-gray-600">{count}</td>
                  <td className="py-3 text-right text-gray-600">{fmt(totalCost)}</td>
                  <td className="py-3 text-right text-gray-600">{fmt(totalRevenue)}</td>
                  <td className="py-3 text-right text-gray-600">{fmt(monthlyRevenue)}</td>
                  <td className="py-3 text-right">
                    <Badge variant={roi >= 100 ? 'green' : roi >= 50 ? 'yellow' : 'red'}>
                      {roi.toFixed(0)}%
                      {roi >= 100 && <ArrowUpRight size={11} className="ml-0.5" />}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function StatCard({
  label, value, icon, bg, sub,
}: {
  label: string; value: number; icon: ReactNode; bg: string; sub: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>{icon}</div>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      <p className="text-sm font-medium text-gray-700 mt-0.5">{label}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </Card>
  );
}

function MiniStat({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="text-center">
      <p className={`text-xl font-bold ${color}`}>{count}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

