import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { computeLine } from '../lib/cartMath';
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  ShoppingBag, 
  PieChart, 
  CreditCard, 
  Banknote, 
  QrCode, 
  Building2,
  Award
} from 'lucide-react';

export const AnalyticsPage: React.FC = () => {
  const { transactions, storeProfile } = useStore();

  const completedTxs = useMemo(() => {
    return transactions.filter(t => t.status === 'completed');
  }, [transactions]);

  const totalRevenue = useMemo(() => {
    return completedTxs.reduce((sum, t) => sum + t.total, 0);
  }, [completedTxs]);

  const totalItemsSold = useMemo(() => {
    return completedTxs.reduce((sum, t) => sum + t.items.reduce((acc, i) => acc + i.quantity, 0), 0);
  }, [completedTxs]);

  const avgTicket = completedTxs.length > 0 ? totalRevenue / completedTxs.length : 0;
  const voidedCount = transactions.length - completedTxs.length;
  const voidRate = transactions.length > 0 ? (voidedCount / transactions.length) * 100 : 0;

  // Breakdown by payment method
  const paymentBreakdown = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {
      cash: { count: 0, total: 0 },
      card: { count: 0, total: 0 },
      qr: { count: 0, total: 0 },
      transfer: { count: 0, total: 0 },
    };

    completedTxs.forEach((t) => {
      if (map[t.paymentMethod]) {
        map[t.paymentMethod].count += 1;
        map[t.paymentMethod].total += t.total;
      }
    });

    return map;
  }, [completedTxs]);

  // Top selling products
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; quantity: number; revenue: number; category: string }> = {};

    completedTxs.forEach((t) => {
      t.items.forEach((item) => {
        if (!map[item.product.id]) {
          map[item.product.id] = {
            name: item.product.name,
            quantity: 0,
            revenue: 0,
            category: item.product.category,
          };
        }
        map[item.product.id].quantity += item.quantity;
        // Net of the line discount, before tax.
        map[item.product.id].revenue += computeLine(item, storeProfile.defaultTaxRate).net;
      });
    });

    return Object.values(map)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [completedTxs, storeProfile.defaultTaxRate]);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-y-auto bg-[#F8FAFC] p-4 md:p-6 space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-[#0284C7]" />
          Rendimiento Comercial & Métricas Clave
        </h2>
        <p className="text-xs md:text-sm text-slate-500 mt-0.5">
          Análisis de ingresos, métodos de cobro y rotación de catálogo
        </p>
      </div>

      {/* KPI Display Banners */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Ingresos Totales</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums mt-2">
            {storeProfile.currencySymbol}{totalRevenue.toFixed(2)}
          </div>
          <div className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Ventas cobradas, impuestos incluidos</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Ticket Promedio</span>
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-blue-900 tabular-nums mt-2">
            {storeProfile.currencySymbol}{avgTicket.toFixed(2)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Por transacción cerrada
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Unidades Vendidas</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-800 tabular-nums mt-2">
            {totalItemsSold} pz
          </div>
          <div className="text-xs text-slate-400 mt-1">
            En {completedTxs.length} pedidos
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Tasa de Anulación</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-800 tabular-nums mt-2">
            {voidRate.toFixed(1)}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {voidedCount} de {transactions.length} tickets anulados
          </div>
        </div>
      </div>

      {/* Grid: Payment breakdown & Top products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-sky-600" />
            Distribución por Método de Pago
          </h3>

          <div className="space-y-4">
            {[
              { id: 'cash', label: 'Efectivo', icon: Banknote, color: 'bg-emerald-500', data: paymentBreakdown.cash },
              { id: 'card', label: 'Tarjeta (Crédito / Débito)', icon: CreditCard, color: 'bg-sky-500', data: paymentBreakdown.card },
              { id: 'qr', label: 'QR Digital / Móvil', icon: QrCode, color: 'bg-purple-500', data: paymentBreakdown.qr },
              { id: 'transfer', label: 'Transferencia Bancaria', icon: Building2, color: 'bg-amber-500', data: paymentBreakdown.transfer },
            ].map((m) => {
              const Icon = m.icon;
              const pct = totalRevenue > 0 ? (m.data.total / totalRevenue) * 100 : 0;

              return (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-slate-500" />
                      {m.label} ({m.data.count} ops)
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {storeProfile.currencySymbol}{m.data.total.toFixed(2)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${m.color} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            Top 5 Productos Más Vendidos
          </h3>

          {topProducts.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Aún no hay suficientes ventas para generar el ranking.
            </div>
          ) : (
            <div className="space-y-3">
              {topProducts.map((p, idx) => (
                <div
                  key={p.name + idx}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {p.category}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-bold text-xs text-slate-900 tabular-nums">
                      {p.quantity} unidades
                    </div>
                    <div className="text-[10px] text-emerald-600 font-semibold tabular-nums">
                      {storeProfile.currencySymbol}{p.revenue.toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
