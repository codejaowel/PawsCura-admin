import React, { useState, useEffect } from 'react';
import { PREMIUM_PLAN_PRICE_PHP, toPhpAmount, formatPhp, isCustomerPayment } from './currency';

function toJsDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateShort(value) {
  const d = toJsDate(value);
  if (!d) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getDisplayPlanName(p) {
  const isCancelled = (p.status || '').toLowerCase().includes('cancel');
  if (isCancelled && (!p.planName || p.planName === 'Free')) return 'Premium';
  return p.planName || '—';
}

function getDisplayAmount(p) {
  const amt = Number(p.amount || 0);
  if (amt > 0) return toPhpAmount(amt, p.currency);
  if (getDisplayPlanName(p) === 'Premium') return PREMIUM_PLAN_PRICE_PHP;
  return 0;
}

function isPaidTransaction(p) {
  return p.status === 'Success' && Number(p.amount) > 0;
}

function isCancelledTransaction(p) {
  return (p.status || '').toLowerCase().includes('cancel');
}

export default function PaymentsManager({
  payments,
  searchQuery,
  itemsPerPage,
  currentPage,
  setCurrentPage,
  Pagination,
  Icons,
}) {
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, setCurrentPage]);

  const now = new Date();
  const currentMonthLabel = now.toLocaleDateString('en-US', { month: 'short' });

  const customerPayments = payments.filter(isCustomerPayment);

  const monthlyRevenue = customerPayments.reduce((sum, p) => {
    if (isPaidTransaction(p)) {
      const d = toJsDate(p.date);
      if (d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        return sum + toPhpAmount(p.amount, p.currency);
      }
    }
    return sum;
  }, 0);

  const totalRevenue = customerPayments.reduce((sum, p) => {
    if (isPaidTransaction(p)) {
      return sum + toPhpAmount(p.amount, p.currency);
    }
    return sum;
  }, 0);

  const paidCount = customerPayments.filter(isPaidTransaction).length;
  const cancelledCount = customerPayments.filter(isCancelledTransaction).length;

  const q = searchQuery.trim().toLowerCase();

  const filteredPayments = [...customerPayments]
    .filter((p) => {
      if (q) {
        const matchesSearch =
          (p.userEmail || '').toLowerCase().includes(q) ||
          getDisplayPlanName(p).toLowerCase().includes(q) ||
          (p.status || '').toLowerCase().includes(q) ||
          (p.method || '').toLowerCase().includes(q) ||
          (p.cardholderName || '').toLowerCase().includes(q) ||
          (p.userId || '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (statusFilter === 'paid') return isPaidTransaction(p);
      if (statusFilter === 'cancelled') return isCancelledTransaction(p);
      return true;
    })
    .sort((a, b) => {
      const labelA = (a.userEmail || a.userId || '').trim();
      const labelB = (b.userEmail || b.userId || '').trim();
      const nameDiff = labelA.localeCompare(labelB, undefined, { sensitivity: 'base' });
      if (nameDiff !== 0) return nameDiff;
      const ta = toJsDate(a.date)?.getTime() || 0;
      const tb = toJsDate(b.date)?.getTime() || 0;
      return tb - ta;
    });

  const pageSize = Math.max(4, itemsPerPage - 2);
  const maxPage = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const safePage = Math.min(currentPage, maxPage);
  const paginatedPayments = filteredPayments.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <>
      {/* ── SUMMARY CARDS ── */}
      <div className="stats-grid stats-grid-compact">
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-success"><Icons.Receipt /></div>
          <div className="stat-info">
            <span className="stat-value">{formatPhp(monthlyRevenue)}</span>
            <span className="stat-label">Monthly Revenue ({currentMonthLabel})</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-primary"><Icons.Receipt /></div>
          <div className="stat-info">
            <span className="stat-value">{formatPhp(totalRevenue)}</span>
            <span className="stat-label">Total Revenue</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-success"><Icons.Check /></div>
          <div className="stat-info">
            <span className="stat-value">{paidCount}</span>
            <span className="stat-label">Paid Transactions</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-warning"><Icons.Clock /></div>
          <div className="stat-info">
            <span className="stat-value">{cancelledCount}</span>
            <span className="stat-label">Cancellations</span>
          </div>
        </div>
      </div>

      {/* ── MAIN PANEL ── */}
      <div className="panel" style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div className="filter-tabs" style={{ marginBottom: 0 }}>
            {[
              { id: 'all', label: `All (${customerPayments.length})` },
              { id: 'paid', label: `Paid (${paidCount})` },
              { id: 'cancelled', label: `Cancelled (${cancelledCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-tab ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '60px 0', gap: '14px' }}>
            <div style={{ width: '60px', height: '60px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
              <Icons.Receipt />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                {searchQuery ? 'No payments matched your search.' : 'No payment records in this view.'}
              </p>
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                {searchQuery ? 'Try another email, plan, method, or UID.' : 'Select another filter tab or wait for new transactions.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '26%' }}>User Email</th>
                    <th style={{ width: '12%' }}>Plan</th>
                    <th style={{ width: '12%' }}>Amount</th>
                    <th style={{ width: '16%' }}>Method</th>
                    <th style={{ width: '16%' }}>Status</th>
                    <th style={{ width: '18%' }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPayments.map((p) => {
                    const isPositive = isPaidTransaction(p);
                    const isCancelled = isCancelledTransaction(p);
                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: '600', color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.userEmail || p.userId || '—'}
                          </div>
                          {p.cardholderName && p.cardholderName !== 'N/A' && (
                            <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {p.cardholderName}
                            </div>
                          )}
                        </td>
                        <td style={{ fontWeight: 700 }}>{getDisplayPlanName(p)}</td>
                        <td style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
                          {formatPhp(getDisplayAmount(p))}
                        </td>
                        <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.method || '—'}
                          {p.cardLast4 ? ` •••• ${p.cardLast4}` : ''}
                        </td>
                        <td>
                          <span className={`badge ${isPositive ? 'badge-safe' : isCancelled ? 'badge-urgent' : 'badge-neutral'}`}>
                            {p.status || '—'}
                          </span>
                        </td>
                        <td>{formatDateShort(p.date)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={safePage}
              totalItems={filteredPayments.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>
    </>
  );
}
