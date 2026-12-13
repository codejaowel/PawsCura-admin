import React, { useState, useEffect } from 'react';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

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

function toInputDate(value) {
  const d = toJsDate(value);
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysToInputDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toInputDate(d);
}

function getUserDisplayName(u) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  return u.username || full || (u.email ? u.email.split('@')[0] : 'Unnamed User');
}

function getEffectiveSubInfo(u, userSubs = []) {
  let startDate = toJsDate(u.subscriptionStartDate);
  let endDate = toJsDate(u.subscriptionEndDate);

  // Fallback to latest subscriptions doc if user doc lacks endDate/startDate
  if (!endDate && userSubs.length > 0) {
    let latestSub = null;
    for (const s of userSubs) {
      const sEnd = toJsDate(s.endDate);
      if (sEnd && (!latestSub || sEnd.getTime() > toJsDate(latestSub.endDate).getTime())) {
        latestSub = s;
      }
    }
    if (latestSub) {
      endDate = toJsDate(latestSub.endDate);
      if (!startDate) startDate = toJsDate(latestSub.startDate);
    }
  }

  const nowMs = Date.now();
  const isExpired = Boolean(endDate && endDate.getTime() <= nowMs);
  const persistedStatus = u.subscriptionStatus;

  if (isExpired && (u.isPremium || persistedStatus === 'active' || persistedStatus === 'cancelled')) {
    return { status: 'expired', isPremium: false, startDate, endDate, autoRenew: false };
  }
  if (persistedStatus === 'cancelled') {
    const hasAccess = Boolean(endDate && endDate.getTime() > nowMs);
    return { status: hasAccess ? 'cancelled' : 'expired', isPremium: hasAccess, startDate, endDate, autoRenew: false };
  }
  if (persistedStatus === 'expired') {
    return { status: 'expired', isPremium: false, startDate, endDate, autoRenew: false };
  }

  const activeFlag = Boolean(u.isPremium || persistedStatus === 'active');
  return {
    status: activeFlag ? 'active' : 'free',
    isPremium: activeFlag,
    startDate,
    endDate,
    autoRenew: activeFlag ? u.autoRenew !== false : false,
  };
}

const PREMIUM_PLAN_PRICE = 9.99;

const STATUS_BADGE = {
  active: { label: 'Active', cls: 'badge-safe' },
  cancelled: { label: 'Cancelled', cls: 'badge-moderate' },
  expired: { label: 'Expired', cls: 'badge-urgent' },
  free: { label: 'Free', cls: 'badge-neutral' },
};

export default function SubscriptionsManager({
  users,
  subscriptions,
  payments,
  searchQuery,
  itemsPerPage,
  currentPage,
  setCurrentPage,
  Pagination,
  Icons,
}) {
  const [subView, setSubView] = useState('users'); // 'users' | 'payments'
  const [statusFilter, setStatusFilter] = useState('all');

  const [manageModal, setManageModal] = useState({
    open: false,
    user: null,
    currentStatus: 'free',
    status: 'active',
    endDate: addDaysToInputDate(30),
    autoRenew: false,
  });
  const [modalErrors, setModalErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
  }, [subView, statusFilter, setCurrentPage]);

  // Group subscription docs by userId
  const subsByUser = {};
  for (const s of subscriptions) {
    if (!s.userId) continue;
    if (!subsByUser[s.userId]) subsByUser[s.userId] = [];
    subsByUser[s.userId].push(s);
  }

  const enrichedUsers = users
    .filter((u) => u.role !== 'admin')
    .map((u) => ({
      ...u,
      subInfo: getEffectiveSubInfo(u, subsByUser[u.id] || []),
    }));

  const activeCount = enrichedUsers.filter((u) => u.subInfo.status === 'active').length;
  const freeCount = enrichedUsers.filter((u) => u.subInfo.status === 'free').length;
  const endedCount = enrichedUsers.filter((u) => u.subInfo.status === 'cancelled' || u.subInfo.status === 'expired').length;
  const totalRevenue = payments.reduce((sum, p) => {
    if ((p.status === 'Success' || p.status === 'Admin Granted') && Number(p.amount) > 0) {
      return sum + Number(p.amount);
    }
    return sum;
  }, 0);

  const now = new Date();
  const currentMonthLabel = now.toLocaleDateString('en-US', { month: 'short' });
  const monthlyRevenue = payments.reduce((sum, p) => {
    if ((p.status === 'Success' || p.status === 'Admin Granted') && Number(p.amount) > 0) {
      const d = toJsDate(p.date);
      if (d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        return sum + Number(p.amount);
      }
    }
    return sum;
  }, 0);

  const q = searchQuery.trim().toLowerCase();

  const filteredSubUsers = enrichedUsers
    .filter((u) => {
      if (q) {
        const name = getUserDisplayName(u).toLowerCase();
        const email = (u.email || '').toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !u.id.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (statusFilter !== 'all') {
        return u.subInfo.status === statusFilter;
      }
      return true;
    })
    .sort((a, b) => {
      const rank = { active: 0, cancelled: 1, expired: 2, free: 3 };
      const diff = (rank[a.subInfo.status] ?? 4) - (rank[b.subInfo.status] ?? 4);
      return diff !== 0 ? diff : getUserDisplayName(a).localeCompare(getUserDisplayName(b));
    });

  const getDisplayPlanName = (p) => {
    const isCancelled = (p.status || '').toLowerCase().includes('cancel');
    if (isCancelled && (!p.planName || p.planName === 'Free')) return 'Premium';
    return p.planName || '—';
  };

  const getDisplayAmount = (p) => {
    const amt = Number(p.amount || 0);
    if (amt > 0) return amt;
    if (getDisplayPlanName(p) === 'Premium') return PREMIUM_PLAN_PRICE;
    return amt;
  };

  const sortedPayments = [...payments]
    .filter((p) => {
      if (!q) return true;
      return (
        (p.userEmail || '').toLowerCase().includes(q) ||
        getDisplayPlanName(p).toLowerCase().includes(q) ||
        (p.status || '').toLowerCase().includes(q) ||
        (p.method || '').toLowerCase().includes(q) ||
        (p.userId || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const ta = toJsDate(a.date)?.getTime() || 0;
      const tb = toJsDate(b.date)?.getTime() || 0;
      return tb - ta;
    });

  const pageSize = Math.max(4, itemsPerPage - 2);
  const activeTotal = subView === 'users' ? filteredSubUsers.length : sortedPayments.length;
  const maxPage = Math.max(1, Math.ceil(activeTotal / pageSize));
  const safePage = Math.min(currentPage, maxPage);
  const paginatedUsers = filteredSubUsers.slice((safePage - 1) * pageSize, safePage * pageSize);
  const paginatedPayments = sortedPayments.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openManageModal = (u) => {
    setModalErrors({});
    const currentStatus = u.subInfo.status;
    const defaultEnd = u.subInfo.endDate && u.subInfo.endDate.getTime() > Date.now()
      ? toInputDate(u.subInfo.endDate)
      : addDaysToInputDate(30);

    setManageModal({
      open: true,
      user: u,
      currentStatus,
      status: currentStatus === 'free' ? 'active' : currentStatus,
      endDate: defaultEnd,
      autoRenew: Boolean(u.subInfo.autoRenew),
    });
  };

  const closeManageModal = () => {
    if (saving) return;
    setModalErrors({});
    setManageModal((m) => ({ ...m, open: false, user: null }));
  };

  const handleSaveSubscription = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const targetUser = manageModal.user;
    if (!targetUser) return;

    const needsEndDate = manageModal.status === 'active' || manageModal.status === 'cancelled';
    const errs = {};

    let endDateObj = null;
    if (needsEndDate) {
      if (!manageModal.endDate) {
        errs.endDate = 'Expiration date is required.';
      } else {
        endDateObj = new Date(`${manageModal.endDate}T23:59:59`);
        if (Number.isNaN(endDateObj.getTime()) || endDateObj.getTime() <= Date.now()) {
          errs.endDate = 'Expiration date must be in the future.';
        }
      }
    }

    if (Object.keys(errs).length > 0) {
      setModalErrors(errs);
      requestAnimationFrame(() => {
        const firstInvalid = formEl?.querySelector('.input-error');
        if (firstInvalid) {
          firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstInvalid.focus({ preventScroll: true });
        }
      });
      return;
    }

    setModalErrors({});
    setSaving(true);
    try {
      const uid = targetUser.id;
      const nextStatus = manageModal.status;
      const nextAutoRenew = nextStatus === 'active' ? Boolean(manageModal.autoRenew) : false;
      const nextIsPremium = nextStatus === 'active' || nextStatus === 'cancelled';

      const userRef = doc(db, 'users', uid);
      const userPayload = {
        isPremium: nextIsPremium,
        subscriptionStatus: nextStatus,
        autoRenew: nextAutoRenew,
        updatedAt: serverTimestamp(),
      };

      if (nextStatus === 'active') {
        if (!targetUser.subInfo.startDate || targetUser.subInfo.status === 'free' || targetUser.subInfo.status === 'expired') {
          userPayload.subscriptionStartDate = serverTimestamp();
        }
        userPayload.subscriptionEndDate = endDateObj;
      } else if (nextStatus === 'cancelled') {
        userPayload.subscriptionEndDate = endDateObj;
      } else if (nextStatus === 'expired') {
        userPayload.subscriptionEndDate = new Date();
      } else if (nextStatus === 'free') {
        userPayload.subscriptionEndDate = null;
      }

      await setDoc(userRef, userPayload, { merge: true });

      const subSnap = await getDocs(query(collection(db, 'subscriptions'), where('userId', '==', uid)));
      let latestSubRef = null;
      let latestSubEndMs = -1;
      for (const sDoc of subSnap.docs) {
        const sData = sDoc.data();
        const sEndMs = toJsDate(sData.endDate)?.getTime() || 0;
        if (!latestSubRef || sEndMs > latestSubEndMs) {
          latestSubRef = sDoc.ref;
          latestSubEndMs = sEndMs;
        }
      }

      let subIdForPayment = latestSubRef?.id || 'admin_override';

      if (nextStatus === 'active') {
        if (latestSubRef) {
          await updateDoc(latestSubRef, {
            status: 'active',
            autoRenew: nextAutoRenew,
            endDate: endDateObj,
            updatedAt: serverTimestamp(),
          });
        } else {
          const createdSub = await addDoc(collection(db, 'subscriptions'), {
            userId: uid,
            planType: 'premium',
            status: 'active',
            autoRenew: nextAutoRenew,
            startDate: serverTimestamp(),
            endDate: endDateObj,
          });
          subIdForPayment = createdSub.id;
        }

        if (manageModal.currentStatus === 'free' || manageModal.currentStatus === 'expired') {
          await addDoc(collection(db, 'payments'), {
            userId: uid,
            subscriptionId: subIdForPayment,
            amount: PREMIUM_PLAN_PRICE,
            status: 'Admin Granted',
            method: 'Admin Allocation',
            planName: 'Premium',
            userEmail: targetUser.email || '',
            date: serverTimestamp(),
          });
        }
      } else {
        for (const sDoc of subSnap.docs) {
          const sStatus = sDoc.data().status;
          if (sStatus === 'active' || (nextStatus !== 'cancelled' && sStatus === 'cancelled')) {
            await updateDoc(sDoc.ref, {
              status: nextStatus === 'free' ? 'cancelled' : nextStatus,
              autoRenew: false,
              ...(nextStatus === 'cancelled' && endDateObj ? { endDate: endDateObj, cancelledAt: serverTimestamp() } : { updatedAt: serverTimestamp() }),
            });
          }
        }

        if (manageModal.currentStatus === 'active') {
          await addDoc(collection(db, 'payments'), {
            userId: uid,
            subscriptionId: subIdForPayment,
            amount: PREMIUM_PLAN_PRICE,
            status: 'Admin Cancelled',
            method: 'Admin Allocation',
            planName: 'Premium',
            userEmail: targetUser.email || '',
            date: serverTimestamp(),
          });
        }
      }

      setManageModal((m) => ({ ...m, open: false, user: null }));
    } catch (err) {
      console.error(err);
      setModalErrors({ form: 'Failed to update subscription. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* ── SUMMARY CARDS ── */}
      <div className="stats-grid stats-grid-compact">
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-success"><Icons.Check /></div>
          <div className="stat-info">
            <span className="stat-value">{activeCount}</span>
            <span className="stat-label">Active Premium</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-primary"><Icons.Users /></div>
          <div className="stat-info">
            <span className="stat-value">{freeCount}</span>
            <span className="stat-label">Free Tier</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-warning"><Icons.Clock /></div>
          <div className="stat-info">
            <span className="stat-value">{endedCount}</span>
            <span className="stat-label">Cancelled / Expired</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-success"><Icons.CreditCard /></div>
          <div className="stat-info">
            <span className="stat-value">${monthlyRevenue.toFixed(2)}</span>
            <span className="stat-label">Monthly Revenue ({currentMonthLabel})</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-primary"><Icons.CreditCard /></div>
          <div className="stat-info">
            <span className="stat-value">${totalRevenue.toFixed(2)}</span>
            <span className="stat-label">Total Revenue</span>
          </div>
        </div>
      </div>

      {/* ── MAIN PANEL ── */}
      <div className="panel" style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div className="filter-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`filter-tab ${subView === 'users' ? 'active' : ''}`}
              onClick={() => setSubView('users')}
            >
              User Subscriptions ({enrichedUsers.length})
            </button>
            <button
              type="button"
              className={`filter-tab ${subView === 'payments' ? 'active' : ''}`}
              onClick={() => setSubView('payments')}
            >
              Payment History ({payments.length})
            </button>
          </div>

          {subView === 'users' && (
            <div className="filter-tabs" style={{ marginBottom: 0 }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'cancelled', label: 'Cancelled' },
                { id: 'expired', label: 'Expired' },
                { id: 'free', label: 'Free' },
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
          )}
        </div>

        {subView === 'users' ? (
          filteredSubUsers.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '60px 0', gap: '14px' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
                <Icons.CreditCard />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                  {searchQuery ? 'No matching user subscriptions.' : 'No users in this status.'}
                </p>
                <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                  {searchQuery ? 'Try another name or email.' : 'Select another filter tab to view users.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: '26%' }}>User</th>
                      <th style={{ width: '14%' }}>Plan Status</th>
                      <th style={{ width: '15%' }}>Start Date</th>
                      <th style={{ width: '15%' }}>End Date</th>
                      <th style={{ width: '12%', textAlign: 'center' }}>Auto-Renew</th>
                      <th style={{ width: '160px', textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedUsers.map((u) => {
                      const badge = STATUS_BADGE[u.subInfo.status] || STATUS_BADGE.free;
                      return (
                        <tr key={u.id}>
                          <td>
                            <div style={{ fontWeight: '700', color: 'var(--color-text-primary)', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {getUserDisplayName(u)}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {u.email || '—'}
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${badge.cls}`}>{badge.label}</span>
                          </td>
                          <td>{formatDateShort(u.subInfo.startDate)}</td>
                          <td>{formatDateShort(u.subInfo.endDate)}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: u.subInfo.autoRenew ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                              {u.subInfo.autoRenew ? 'On' : 'Off'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                onClick={() => openManageModal(u)}
                                style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 14px', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-overlay)', color: 'var(--color-text-primary)', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                              >
                                <Icons.Edit /> Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={safePage}
                totalItems={filteredSubUsers.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
              />
            </>
          )
        ) : sortedPayments.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '60px 0', gap: '14px' }}>
            <div style={{ width: '60px', height: '60px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
              <Icons.CreditCard />
            </div>
            <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)' }}>
              {searchQuery ? 'No payments matched your search.' : 'No payment records yet.'}
            </p>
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
                    const isPositive = p.status === 'Success' || p.status === 'Admin Granted';
                    const isCancelled = (p.status || '').toLowerCase().includes('cancel');
                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: '600', color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.userEmail || p.userId || '—'}
                          </div>
                          {p.cardholderName && p.cardholderName !== 'N/A' && (
                            <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{p.cardholderName}</div>
                          )}
                        </td>
                        <td style={{ fontWeight: 700 }}>{getDisplayPlanName(p)}</td>
                        <td style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
                          ${getDisplayAmount(p).toFixed(2)}
                        </td>
                        <td>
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
              totalItems={sortedPayments.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>

      {/* ── MANAGE SUBSCRIPTION MODAL ── */}
      {manageModal.open && manageModal.user && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <button className="modal-close" onClick={closeManageModal} disabled={saving}><Icons.Close /></button>
            <h3 className="modal-title">Manage User Subscription</h3>

            <div style={{ padding: '12px 14px', backgroundColor: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', marginBottom: '18px' }}>
              <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-text-primary)' }}>
                {getUserDisplayName(manageModal.user)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                {manageModal.user.email || manageModal.user.id}
              </div>
            </div>

            <form onSubmit={handleSaveSubscription} noValidate>
              {modalErrors.form && <div className="field-error" style={{ marginBottom: '12px' }}>{modalErrors.form}</div>}

              <div className="form-group">
                <label className="form-label">Subscription Status *</label>
                <select
                  className="form-control"
                  value={manageModal.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setManageModal((m) => ({
                      ...m,
                      status: nextStatus,
                      autoRenew: nextStatus === 'active' ? m.autoRenew : false,
                    }));
                    if (modalErrors.endDate) setModalErrors((prev) => ({ ...prev, endDate: '' }));
                  }}
                >
                  <option value="active">Active (Premium Access)</option>
                  <option value="cancelled">Cancelled (Retains Access Until End Date)</option>
                  <option value="expired">Expired (Free Tier)</option>
                  <option value="free">Free (Revoke Premium)</option>
                </select>
              </div>

              {(manageModal.status === 'active' || manageModal.status === 'cancelled') && (
                <>
                  <div className="form-group" style={{ marginTop: '12px' }}>
                    <label className="form-label">Expiration Date *</label>
                    <input
                      type="date"
                      className={`form-control ${modalErrors.endDate ? 'input-error' : ''}`}
                      value={manageModal.endDate}
                      onChange={(e) => {
                        setManageModal((m) => ({ ...m, endDate: e.target.value }));
                        if (modalErrors.endDate) setModalErrors((prev) => ({ ...prev, endDate: '' }));
                      }}
                    />
                    {modalErrors.endDate && <span className="field-error">{modalErrors.endDate}</span>}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                      {[
                        { label: '+30 Days', days: 30 },
                        { label: '+90 Days', days: 90 },
                        { label: '+1 Year', days: 365 },
                      ].map((preset) => (
                        <button
                          key={preset.days}
                          type="button"
                          onClick={() => {
                            setManageModal((m) => ({ ...m, endDate: addDaysToInputDate(preset.days) }));
                            if (modalErrors.endDate) setModalErrors((prev) => ({ ...prev, endDate: '' }));
                          }}
                          style={{ padding: '4px 10px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border-strong)', backgroundColor: 'var(--color-canvas)', color: 'var(--color-text-secondary)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {manageModal.status === 'active' && (
                    <div className="form-group" style={{ marginTop: '14px' }}>
                      <label className="form-label">Auto-Renewal</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                        <label className="switch" style={{ flexShrink: 0 }}>
                          <input
                            type="checkbox"
                            checked={manageModal.autoRenew}
                            onChange={(e) => setManageModal((m) => ({ ...m, autoRenew: e.target.checked }))}
                          />
                          <span className="slider" />
                        </label>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: manageModal.autoRenew ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                          {manageModal.autoRenew ? 'Auto-renew enabled' : 'Auto-renew disabled'}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={closeManageModal} disabled={saving}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving} style={{ minWidth: '140px' }}>
                  {saving ? 'Updating...' : 'Save Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
