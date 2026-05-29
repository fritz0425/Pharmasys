import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragOverlay } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend, LineChart, Line, XAxis, YAxis, CartesianGrid } from 'recharts';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import { useAppContext } from '../context/AppContext';
import { fetchSalesTrends } from '../api/transactions';
import { getExpirationAlerts, runExpirationCheck } from '../api/products';


const formatCurrency = (value) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 2
  }).format(Number(value || 0));

const formatCompactNumber = (value) =>
  new Intl.NumberFormat('en-PH', {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(Number(value || 0));

const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899'];

const SortableItem = ({ id, children }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: false });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="group relative">
      <div className="absolute -left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing z-10 bg-slate-100 rounded-full p-1.5 border border-slate-200 shadow-sm"
           {...attributes} {...listeners}>
        <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>
      {children}
    </div>
  );
};

function DashboardPage() {
  const {
    currentUser,
    inventory,
    inventoryStats,
    transactionItems,
    lastReceipt,
    mostSoldProducts,
    loadInventory
  } = useAppContext();

  const isAdmin = currentUser?.role === 'admin';

  const [salesRange, setSalesRange] = useState('daily');
  const [salesTrend, setSalesTrend] = useState([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [expirationAlerts, setExpirationAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [activeId, setActiveId] = useState(null);

  const defaultSectionOrder = useMemo(() => ['hero', 'inventory', 'sales', 'performance'], []);

  const [sectionOrder, setSectionOrder] = useState(() => {
    try {
      const saved = localStorage.getItem('dashboardSectionOrder');
      return saved ? JSON.parse(saved) : defaultSectionOrder;
    } catch {
      return defaultSectionOrder;
    }
  });

  useEffect(() => {
    localStorage.setItem('dashboardSectionOrder', JSON.stringify(sectionOrder));
  }, [sectionOrder]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = (event) => setActiveId(event.active.id);
  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setSectionOrder((items) => arrayMove(items, items.indexOf(active.id), items.indexOf(over.id)));
    }
    setActiveId(null);
  };

  useEffect(() => {
    loadInventory();
    const loadAlerts = async () => {
      setAlertsLoading(true);
      try {
        const alerts = await getExpirationAlerts();
        setExpirationAlerts(alerts);
      } catch {
        setExpirationAlerts([]);
      } finally {
        setAlertsLoading(false);
      }
    };
    loadAlerts();
    const refreshId = setInterval(() => {
      loadInventory();
      loadAlerts();
    }, 20000);
    return () => clearInterval(refreshId);
  }, [loadInventory]);

  useEffect(() => {
    let mounted = true;
    const loadTrend = async () => {
      setSalesLoading(true);
      try {
        const data = await fetchSalesTrends(salesRange);
        if (mounted) setSalesTrend(data?.trend || []);
      } catch {
        if (mounted) setSalesTrend([]);
      } finally {
        if (mounted) setSalesLoading(false);
      }
    };
    loadTrend();
    const chartRefresh = setInterval(loadTrend, 30000);
    return () => { mounted = false; clearInterval(chartRefresh); };
  }, [salesRange]);



  const distribution = useMemo(() => [
    { name: 'Healthy', value: inventory.filter(i => i.stock > 10).length, color: '#10b981' },
    { name: 'Low stock', value: inventory.filter(i => i.stock > 0 && i.stock <= 10).length, color: '#f59e0b' },
    { name: 'Out of stock', value: inventory.filter(i => i.stock === 0).length, color: '#ef4444' }
  ], [inventory]);

  const categoryDistribution = useMemo(() => {
    const cats = {};
    inventory.forEach(item => {
      const cat = item.category || 'Other';
      cats[cat] = (cats[cat] || 0) + 1;
    });

    const sorted = Object.entries(cats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const otherCount = Object.entries(cats)
      .slice(5)
      .reduce((sum, [, count]) => sum + count, 0);

    const result = sorted.map(([name, value], i) => ({
      name,
      value,
      color: COLORS[i % COLORS.length]
    }));

    if (otherCount > 0) {
      result.push({
        name: 'Other',
        value: otherCount,
        color: COLORS[sorted.length % COLORS.length]
      });
    }

    return result;
  }, [inventory]);

  const salesSummary = useMemo(() => ({
    totalAmount: salesTrend.reduce((sum, item) => sum + (item.totalAmount || 0), 0),
    totalTransactions: salesTrend.reduce((sum, item) => sum + (item.transactionCount || 0), 0),
    averageAmount: salesTrend.length ? salesTrend.reduce((sum, item) => sum + (item.totalAmount || 0), 0) / salesTrend.length : 0
  }), [salesTrend]);

  const topAlerts = useMemo(() =>
    inventory.filter(i => i.stock <= 10).sort((a, b) => a.stock - b.stock).slice(0, 4),
    [inventory]
  );

  const roleLabel = isAdmin ? 'Admin' : 'Staff';
  const quickActions = isAdmin
    ? [
        { label: 'Open Transactions', path: '/transactions', variant: 'primary' },
        { label: 'Manage Inventory', path: '/inventory', variant: 'secondary' }
      ]
    : [{ label: 'Open Transactions', path: '/transactions', variant: 'primary' }];

  const salesTabs = ['daily', 'monthly', 'yearly'];

  const renderSection = (sectionId) => {
    switch (sectionId) {
      case 'hero':
        return (
          <SortableItem id="hero">
            <div className="relative self-start overflow-hidden rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white shadow-xl p-4 sm:p-5">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.16),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.16),transparent_30%)]" />
              <div className="relative">
                <p className="text-[11px] uppercase tracking-[0.32em] text-cyan-300">Pharmacy Dashboard</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">Welcome back, {currentUser?.name}</h1>
                  <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-100">{roleLabel}</span>
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-5 text-slate-200">Live transaction activity, stock health, and revenue trends.</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {quickActions.map((action) => (
                    <Link
                      key={action.label}
                      className={`rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                        action.variant === 'primary'
                          ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                          : 'border border-white/15 text-white hover:bg-white/10'
                      }`}
                      to={action.path}
                    >
                      {action.label}
                    </Link>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <StatusBadge tone="success">{roleLabel} session active</StatusBadge>
                  <StatusBadge tone="info">{transactionItems.length} cart items</StatusBadge>
                  <StatusBadge tone="warning">{inventoryStats.lowStockCount} low-stock</StatusBadge>
                  {isAdmin && (
                    <button onClick={() => window.print()} className="sm:ml-auto rounded-full bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition print:hidden">
                      Print Report
                    </button>
                  )}
                </div>
              </div>
            </div>
          </SortableItem>
        );

      case 'inventory':
        return (
          <SortableItem id="inventory">
            <div className="self-start rounded-[2rem] border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Inventory distribution</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">Stock health breakdown</h2>
                </div>
                <p className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{inventory.length} products</p>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-700 mb-3">Stock health</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={distribution}
                        cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={5} dataKey="value"
                      >
                        {distribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-700 mb-3">Categories</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={categoryDistribution}
                        cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={5} dataKey="value"
                      >
                        {categoryDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend
                        verticalAlign="bottom"
                        height={40}
                        iconType="circle"
                        iconSize={8}
                        wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {topAlerts.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {topAlerts.map((item) => (
                    <div key={item.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-sm font-semibold text-slate-900">{item.name || item.product}</p>
                      <p className="mt-1 text-xl font-semibold text-slate-950">{item.stock}</p>
                      <p className="mt-1 text-xs text-slate-500">stock left</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SortableItem>
        );

      case 'sales':
        return (
          <SortableItem id="sales">
            <div className="self-start rounded-[2rem] border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Sales trend</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">Revenue analytics</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {salesTabs.map((option) => (
                    <button
                      key={option}
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                        salesRange === option
                          ? 'bg-slate-950 text-white shadow-lg shadow-slate-950/15'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                      onClick={() => setSalesRange(option)}
                      type="button"
                    >
                      {option.charAt(0).toUpperCase() + option.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <StatCard accent="cyan" label="Total revenue" value={formatCurrency(salesSummary.totalAmount)} />
                <StatCard accent="emerald" label="Transactions" value={`${salesSummary.totalTransactions}`} />
                <StatCard accent="amber" label="Average per sale" value={formatCurrency(salesSummary.averageAmount)} />
              </div>

              <div className="mt-3 rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-sm">
                {salesLoading ? (
                  <div className="flex h-48 items-center justify-center text-sm text-slate-500">Loading sales trend...</div>
                ) : salesTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={salesTrend}>
                      <defs>
                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => formatCompactNumber(value)}
                      />
                      <RechartsTooltip
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(value) => formatCurrency(value)}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalAmount"
                        stroke="#38bdf8"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#fff', strokeWidth: 2 }}
                        fill="url(#salesGradient)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-48 items-center justify-center text-sm text-slate-500">Complete transactions to see sales</div>
                )}
              </div>
            </div>
          </SortableItem>
        );

      case 'performance':
        return (
          <SortableItem id="performance">
            <div className="self-start rounded-[2rem] border border-slate-200 bg-gradient-to-br from-amber-500/10 to-slate-100 shadow-sm p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Expiration status</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">Product expirations</h2>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await runExpirationCheck();
                      const alerts = await getExpirationAlerts();
                      setExpirationAlerts(alerts);
                    } catch (e) {
                      console.error('Failed to check expirations:', e);
                    }
                  }}
                  className="rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 transition"
                >
                  Check Expirations
                </button>
              </div>

              <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
                {alertsLoading ? (
                  <div className="flex h-48 items-center justify-center text-sm text-slate-500">Loading expirations...</div>
                ) : expirationAlerts.length > 0 ? (
                  <div className="space-y-3 max-h-[250px] overflow-y-auto">
                    {expirationAlerts.map(alert => (
                      <div key={alert.id} className={`rounded-xl p-3 border ${
                        alert.alert_type === 'critical' 
                          ? 'bg-red-50 border-red-200' 
                          : 'bg-amber-50 border-amber-200'
                      }`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold text-slate-900">{alert.product_name}</p>
                            <p className="text-xs text-slate-600">Batch: {alert.batch_number || 'N/A'}</p>
                          </div>
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            alert.alert_type === 'critical' 
                              ? 'bg-red-600 text-white' 
                              : 'bg-amber-600 text-white'
                          }`}>
                            {alert.alert_type.charAt(0).toUpperCase() + alert.alert_type.slice(1)}
                          </span>
                        </div>
                        <div className="mt-2 flex justify-between items-center">
                          <p className="text-sm text-slate-700">
                            {alert.days_until_expiration} day{alert.days_until_expiration !== 1 ? 's' : ''} until expiration
                          </p>
                          <p className="text-xs text-slate-500">
                            Expires: {new Date(alert.expiration_date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-48 items-center justify-center text-sm text-slate-500">No products nearing expiration</div>
                )}
              </div>


            </div>
          </SortableItem>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={sectionOrder} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">{sectionOrder.map((sectionId) => <div key={sectionId}>{renderSection(sectionId)}</div>)}</div>
        </SortableContext>

        <DragOverlay>
          {activeId ? (
            <div className="opacity-90 scale-105 shadow-2xl rounded-[2rem]">
              <div className="bg-white border border-slate-300 p-6 rounded-[2rem]">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-cyan-500 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                  </svg>
                  <p className="font-semibold text-slate-700">
                    {activeId === 'hero' && 'Welcome'}
                    {activeId === 'inventory' && 'Inventory'}
                    {activeId === 'sales' && 'Sales trend'}
                    {activeId === 'performance' && 'Expirations'}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

export default DashboardPage;
