/**
 * Pantalla de Venta (POS): buscar o escanear productos, armar el carrito,
 * cobrar (efectivo con vuelto, transferencia, tarjeta o fiado), enviar el
 * ticket por WhatsApp y ver la caja del día.
 */
import { useMemo, useState } from 'react';
import Layout from '../components/Layout';
import BarcodeScanner from '../components/BarcodeScanner';
import {
  Search, ScanLine, Plus, Minus, Trash2, ShoppingCart, X, CheckCircle2,
  Banknote, Landmark, CreditCard, NotebookPen, Share2, Loader2, Package,
} from 'lucide-react';
import { useAppContext, localDay } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { cn, money } from '../lib/utils';
import type { PaymentMethod, Product, Sale, SaleItem } from '../types';

const METHODS: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: 'EFECTIVO',      label: 'Efectivo',      icon: Banknote },
  { id: 'TRANSFERENCIA', label: 'Transferencia', icon: Landmark },
  { id: 'TARJETA',       label: 'Tarjeta',       icon: CreditCard },
  { id: 'FIADO',         label: 'Fiado',         icon: NotebookPen },
];

/** Montos rápidos de billetes por encima del total. */
function quickCash(total: number) {
  const bills = [1, 5, 10, 20, 50, 100];
  const out = new Set<number>([Math.round(total * 100) / 100]);
  for (const b of bills) {
    const v = Math.ceil(total / b) * b;
    if (v > total) out.add(v);
    if (out.size >= 4) break;
  }
  return [...out];
}

function ticketText(sale: Sale, storeName: string) {
  const lines = [
    `*${storeName}*`,
    `Ticket #${sale.number} · ${new Date(sale.createdAt).toLocaleString('es')}`,
    '',
    ...sale.items.map(i => `${i.qty} x ${i.name}  ${money(i.price * i.qty)}`),
    '',
    `*Total: ${money(sale.total)}*`,
    `Pago: ${sale.paymentMethod.toLowerCase()}`,
  ];
  if (sale.cashReceived != null) lines.push(`Recibido: ${money(sale.cashReceived)} · Vuelto: ${money(sale.change ?? 0)}`);
  lines.push('', '¡Gracias por su compra!');
  return lines.join('\n');
}

export default function Sell() {
  const { products, sales, registerSale, findProductByBarcode } = useAppContext();
  const { store, appUser } = useAuth();
  const isOwner = appUser?.role === 'owner';

  const [tab, setTab]             = useState<'vender' | 'caja'>('vender');
  const [search, setSearch]       = useState('');
  const [cart, setCart]           = useState<SaleItem[]>([]);
  const [scanning, setScanning]   = useState(false);
  const [notice, setNotice]       = useState('');
  const [checkout, setCheckout]   = useState(false);
  const [method, setMethod]       = useState<PaymentMethod>('EFECTIVO');
  const [cash, setCash]           = useState('');
  const [customer, setCustomer]   = useState('');
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');
  const [doneSale, setDoneSale]   = useState<Sale | null>(null);

  const total = useMemo(() => cart.reduce((a, i) => a + i.price * i.qty, 0), [cart]);
  const units = cart.reduce((a, i) => a + i.qty, 0);
  const cashNum = parseFloat(cash);
  const change = method === 'EFECTIVO' && cashNum >= total ? cashNum - total : 0;

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? products.filter(p =>
          p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.barcode?.includes(q))
      : [...products].sort((a, b) => (b.unitsSold ?? 0) - (a.unitsSold ?? 0));
    return list.slice(0, 30);
  }, [products, search]);

  function flash(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(''), 2500);
  }

  function addToCart(p: Product) {
    const inCart = cart.find(i => i.productId === p.id)?.qty ?? 0;
    if (inCart + 1 > p.stock) flash(`Ojo: solo hay ${p.stock} de ${p.name} en inventario.`);
    setCart(prev => {
      const existing = prev.find(i => i.productId === p.id);
      if (existing) return prev.map(i => i.productId === p.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { productId: p.id, name: p.name, price: p.price, cost: p.cost ?? 0, qty: 1 }];
    });
  }

  function changeQty(id: string, delta: number) {
    setCart(prev => prev
      .map(i => i.productId === id ? { ...i, qty: i.qty + delta } : i)
      .filter(i => i.qty > 0));
  }

  function handleScan(code: string) {
    setScanning(false);
    const p = findProductByBarcode(code);
    if (p) { addToCart(p); flash(`${p.name} agregado.`); }
    else flash(`No hay producto con el código ${code}.`);
  }

  function handleSearchEnter() {
    // Lector de código de barras USB/Bluetooth: escribe el código y presiona Enter.
    const p = findProductByBarcode(search.trim());
    if (p) { addToCart(p); setSearch(''); }
    else if (results.length === 1) { addToCart(results[0]); setSearch(''); }
  }

  function openCheckout() {
    setMethod('EFECTIVO');
    setCash('');
    setCustomer('');
    setError('');
    setCheckout(true);
  }

  async function confirmSale() {
    setError('');
    if (method === 'EFECTIVO' && cash && cashNum < total) { setError('El efectivo recibido es menor que el total.'); return; }
    if (method === 'FIADO' && !customer.trim()) { setError('Escribe a quién se le fía.'); return; }
    setSaving(true);
    try {
      const sale = await registerSale({
        items: cart,
        paymentMethod: method,
        cashReceived: method === 'EFECTIVO' && cash ? cashNum : undefined,
        customerName: customer.trim() || undefined,
      });
      setDoneSale(sale);
      setCart([]);
      setCheckout(false);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'No se pudo guardar la venta. Revisa tu conexión.');
    } finally {
      setSaving(false);
    }
  }

  function shareTicket(sale: Sale) {
    const url = `https://wa.me/?text=${encodeURIComponent(ticketText(sale, store?.name ?? 'Mi negocio'))}`;
    window.open(url, '_blank', 'noopener');
  }

  // ── Caja del día ──────────────────────────────────────────────────────────
  const today = localDay();
  const todaySales = sales.filter(s => s.day === today);
  const byMethod = METHODS.map(m => ({
    ...m,
    amount: todaySales.filter(s => s.paymentMethod === m.id).reduce((a, s) => a + s.total, 0),
  }));
  const todayTotal  = todaySales.reduce((a, s) => a + s.total, 0);
  const todayProfit = todaySales.reduce((a, s) => a + s.profit, 0);

  return (
    <Layout title="Vender">
      {/* Tabs */}
      <div className="flex rounded-xl overflow-hidden border border-outline-variant/30 mb-4">
        {(['vender', 'caja'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={cn('flex-1 py-2.5 text-sm font-bold transition-colors',
              tab === t ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')}>
            {t === 'vender' ? 'Nueva venta' : 'Caja de hoy'}
          </button>
        ))}
      </div>

      {tab === 'vender' && (
        <div className={cn('space-y-4', cart.length > 0 && 'pb-56')}>
          {/* Buscar / escanear */}
          <div className="flex gap-2">
            <div className="flex-1 bg-surface-container-highest rounded-xl px-4 flex items-center gap-3 h-12">
              <Search className="w-5 h-5 text-outline" />
              <input
                aria-label="Buscar producto"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearchEnter()}
                placeholder="Buscar por nombre o código"
                className="bg-transparent border-none p-0 text-sm w-full outline-none text-on-surface placeholder:text-outline"
              />
            </div>
            <button onClick={() => setScanning(true)} aria-label="Escanear código de barras"
              className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-white flex-shrink-0 active:scale-95">
              <ScanLine className="w-5 h-5" />
            </button>
          </div>

          {notice && (
            <div role="status" className="bg-primary-fixed/50 text-on-surface text-xs font-semibold px-3 py-2 rounded-lg">{notice}</div>
          )}

          {doneSale && (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                Venta #{doneSale.number} guardada · {money(doneSale.total)}
              </div>
              {doneSale.change != null && doneSale.change > 0 && (
                <p className="text-2xl font-extrabold text-on-surface">Vuelto: {money(doneSale.change)}</p>
              )}
              <div className="flex gap-2">
                <button onClick={() => shareTicket(doneSale)}
                  className="flex-1 h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2">
                  <Share2 className="w-4 h-4" /> Enviar ticket por WhatsApp
                </button>
                <button onClick={() => setDoneSale(null)} aria-label="Cerrar aviso"
                  className="w-11 h-11 rounded-xl bg-surface-container flex items-center justify-center">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Productos */}
          {products.length === 0 ? (
            <div className="text-center py-10 bg-surface-container-lowest rounded-2xl">
              <Package className="w-10 h-10 text-outline-variant mx-auto mb-2" />
              <p className="text-sm font-bold text-on-surface">Aún no hay productos</p>
              <p className="text-xs text-on-surface-variant mt-1">
                {isOwner ? 'Agrégalos desde Inventario para empezar a vender.' : 'Pide al dueño que agregue productos.'}
              </p>
            </div>
          ) : results.length === 0 ? (
            <p className="text-center text-sm text-on-surface-variant py-6">Ningún producto coincide con “{search}”.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {results.map(p => (
                <button key={p.id} onClick={() => addToCart(p)}
                  className="text-left bg-surface-container-lowest rounded-2xl p-3 shadow-sm active:scale-[0.97] transition-transform">
                  <p className="font-bold text-sm text-on-surface line-clamp-2">{p.name}</p>
                  <p className="text-primary font-extrabold mt-1">{money(p.price)}</p>
                  <p className={cn('text-[11px] mt-0.5', p.stock <= 0 ? 'text-error font-bold' : 'text-on-surface-variant')}>
                    {p.stock <= 0 ? 'Sin stock' : `Quedan ${p.stock}`}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Carrito fijo abajo */}
      {tab === 'vender' && cart.length > 0 && !checkout && (
        <div className="fixed bottom-20 left-0 w-full z-40 px-4">
          <div className="max-w-lg mx-auto bg-surface-container-lowest rounded-2xl shadow-xl border border-outline-variant/20 p-4 space-y-3">
            <div className="max-h-36 overflow-y-auto space-y-2">
              {cart.map(i => (
                <div key={i.productId} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">{i.name}</p>
                    <p className="text-[11px] text-on-surface-variant">{money(i.price)} c/u</p>
                  </div>
                  <button onClick={() => changeQty(i.productId, -1)} aria-label={`Quitar uno de ${i.name}`}
                    className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">
                    {i.qty === 1 ? <Trash2 className="w-4 h-4 text-error" /> : <Minus className="w-4 h-4" />}
                  </button>
                  <span className="w-6 text-center font-bold text-sm">{i.qty}</span>
                  <button onClick={() => changeQty(i.productId, 1)} aria-label={`Agregar uno de ${i.name}`}
                    className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="w-20 text-right font-bold text-sm">{money(i.price * i.qty)}</span>
                </div>
              ))}
            </div>
            <button onClick={openCheckout}
              className="w-full h-14 bg-primary text-on-primary font-bold rounded-xl flex items-center justify-center gap-2 active:scale-[0.98]">
              <ShoppingCart className="w-5 h-5" />
              Cobrar {money(total)} · {units} {units === 1 ? 'artículo' : 'artículos'}
            </button>
          </div>
        </div>
      )}

      {/* Hoja de cobro */}
      {checkout && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end" role="dialog" aria-modal="true" aria-labelledby="cobro-title">
          <div className="w-full max-w-lg mx-auto bg-surface rounded-t-3xl p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 id="cobro-title" className="text-xl font-extrabold text-on-surface">Cobrar {money(total)}</h2>
              <button onClick={() => setCheckout(false)} aria-label="Volver al carrito"><X className="w-6 h-6 text-on-surface-variant" /></button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {METHODS.map(m => {
                const Icon = m.icon;
                return (
                  <button key={m.id} onClick={() => setMethod(m.id)}
                    className={cn('h-14 rounded-xl font-bold text-sm flex items-center justify-center gap-2',
                      method === m.id ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')}>
                    <Icon className="w-5 h-5" /> {m.label}
                  </button>
                );
              })}
            </div>

            {method === 'EFECTIVO' && (
              <div className="space-y-2">
                <label htmlFor="cash" className="block text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  ¿Con cuánto paga?
                </label>
                <input id="cash" type="number" inputMode="decimal" min="0" step="0.01" value={cash}
                  onChange={e => setCash(e.target.value)} placeholder={total.toFixed(2)}
                  className="w-full h-14 px-4 rounded-xl bg-surface-container-highest outline-none text-xl font-bold text-on-surface focus:ring-2 focus:ring-primary/40" />
                <div className="flex gap-2 flex-wrap">
                  {quickCash(total).map(v => (
                    <button key={v} onClick={() => setCash(v.toFixed(2))}
                      className="px-3 h-9 rounded-lg bg-surface-container text-sm font-bold text-on-surface">
                      {v === Math.round(total * 100) / 100 ? 'Exacto' : money(v)}
                    </button>
                  ))}
                </div>
                {cash && cashNum >= total && (
                  <p className="text-2xl font-extrabold text-emerald-600">Vuelto: {money(change)}</p>
                )}
              </div>
            )}

            {(method === 'FIADO' || method === 'TRANSFERENCIA') && (
              <div className="space-y-1">
                <label htmlFor="customer" className="block text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Cliente {method === 'FIADO' ? '(obligatorio)' : '(opcional)'}
                </label>
                <input id="customer" value={customer} onChange={e => setCustomer(e.target.value)}
                  placeholder="Nombre del cliente"
                  className="w-full h-12 px-4 rounded-xl bg-surface-container-highest outline-none text-sm text-on-surface focus:ring-2 focus:ring-primary/40" />
              </div>
            )}

            {error && <p role="alert" className="text-sm text-error font-semibold">{error}</p>}

            <button onClick={confirmSale} disabled={saving}
              className="w-full h-14 bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              Confirmar venta
            </button>
          </div>
        </div>
      )}

      {/* Caja de hoy */}
      {tab === 'caja' && (
        <div className="space-y-4">
          <section className="bg-gradient-to-br from-primary to-primary-container p-6 rounded-2xl text-on-primary">
            <p className="text-xs uppercase tracking-widest opacity-80">Vendido hoy</p>
            <p className="text-4xl font-extrabold tracking-tight">{money(todayTotal)}</p>
            <p className="text-sm opacity-90 mt-1">
              {todaySales.length} {todaySales.length === 1 ? 'venta' : 'ventas'}
              {isOwner && <> · Ganancia {money(todayProfit)}</>}
            </p>
          </section>

          <section className="grid grid-cols-2 gap-2">
            {byMethod.map(m => {
              const Icon = m.icon;
              return (
                <div key={m.id} className="bg-surface-container-low rounded-2xl p-4">
                  <Icon className="w-5 h-5 text-primary mb-1" />
                  <p className="text-[11px] text-on-surface-variant font-semibold">{m.label}</p>
                  <p className="text-lg font-bold text-on-surface">{money(m.amount)}</p>
                </div>
              );
            })}
          </section>
          <p className="text-xs text-on-surface-variant px-1">
            Al cerrar, el efectivo en caja debe ser {money(byMethod[0].amount)} más el fondo con el que abriste.
          </p>

          <div className="space-y-2">
            <h3 className="font-bold text-on-surface-variant text-sm px-1">Ventas de hoy</h3>
            {todaySales.length === 0 ? (
              <p className="text-center text-sm text-on-surface-variant py-6 bg-surface-container-lowest rounded-2xl">
                Todavía no hay ventas hoy.
              </p>
            ) : todaySales.map(s => (
              <div key={s.id} className="bg-surface-container-lowest rounded-2xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-on-surface">#{s.number} · {money(s.total)}</p>
                  <p className="text-[11px] text-on-surface-variant">
                    {new Date(s.createdAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                    {' · '}{s.paymentMethod.toLowerCase()}
                    {s.customerName && ` · ${s.customerName}`}
                    {s.createdByName && ` · ${s.createdByName}`}
                  </p>
                </div>
                <button onClick={() => shareTicket(s)} aria-label={`Enviar ticket ${s.number} por WhatsApp`}
                  className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center">
                  <Share2 className="w-4 h-4 text-primary" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {scanning && <BarcodeScanner onScan={handleScan} onClose={() => setScanning(false)} />}
    </Layout>
  );
}
