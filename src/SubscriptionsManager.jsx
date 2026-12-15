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
import DatePicker from './DatePicker';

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

function getTodayDateKey() {
  return toInputDate(new Date());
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

function countByUserId(docs = [], predicate = null) {
  const counts = {};
  for (const item of docs) {
    if (!item?.userId) continue;
    if (predicate && !predicate(item)) continue;
    counts[item.userId] = (counts[item.userId] || 0) + 1;
  }
  return counts;
}

function getEffectiveSubInfo(u, userSubs = []) {
  const persistedStatus = u.subscriptionStatus;
  const hasPaidOrEndedState = Boolean(
    u.isPremium ||
    persistedStatus === 'active' ||
    persistedStatus === 'cancelled' ||
    persistedStatus === 'expired'
  );

  if (persistedStatus === 'free' || !hasPaidOrEndedState) {
    return { status: 'free', isPremium: false, startDate: null, endDate: null };
  }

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

  if (isExpired && (u.isPremium || persistedStatus === 'active' || persistedStatus === 'cancelled')) {
    return { status: 'expired', isPremium: false, startDate, endDate };
  }
  if (persistedStatus === 'cancelled') {
    const hasAccess = Boolean(endDate && endDate.getTime() > nowMs);
    return { status: hasAccess ? 'cancelled' : 'expired', isPremium: hasAccess, startDate, endDate };
  }
  if (persistedStatus === 'expired') {
    return { status: 'expired', isPremium: false, startDate, endDate };
  }

  const activeFlag = Boolean(u.isPremium || persistedStatus === 'active');
  return {
    status: activeFlag ? 'active' : 'free',
    isPremium: activeFlag,
    startDate,
    endDate,
  };
}

const STATUS_BADGE = {
  active: { label: 'Active', cls: 'badge-safe' },
  cancelled: { label: 'Cancelled', cls: 'badge-moderate' },
  expired: { label: 'Expired', cls: 'badge-urgent' },
  free: { label: 'Free', cls: 'badge-neutral' },
};

const COUNT_PILL_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '28px',
  padding: '3px 8px',
  borderRadius: 'var(--radius-full)',
  backgroundColor: 'var(--color-canvas)',
  border: '1px solid var(--color-border)',
  color: 'var(--color-text-primary)',
  fontSize: '12px',
  fontWeight: '700',
};

export default function SubscriptionsManager({
  users,
  subscriptions,
  pets = [],
  healthRecords = [],
  chatSessions = [],
  chatMessages = [],
  searchQuery,
  itemsPerPage,
  currentPage,
  setCurrentPage,
  Pagination,
  Icons,
}) {
  const [statusFilter, setStatusFilter] = useState('all');

  const [manageModal, setManageModal] = useState({
    open: false,
    user: null,
    currentStatus: 'free',
    status: 'active',
    endDate: addDaysToInputDate(30),
  });
  const [modalErrors, setModalErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, setCurrentPage]);

  // Group subscription docs by userId
  const subsByUser = {};
  for (const s of subscriptions) {
    if (!s.userId) continue;
    if (!subsByUser[s.userId]) subsByUser[s.userId] = [];
    subsByUser[s.userId].push(s);
  }

  // Per-user counts for features upgraded by Premium
  const scansByUser = countByUserId(healthRecords);
  const petsByUser = countByUserId(pets);
  const chatsByUser = countByUserId(chatSessions);
  const chatMsgsByUser = countByUserId(chatMessages, (m) => m.role === 'user');
  const todayKey = getTodayDateKey();

  const enrichedUsers = users
    .filter((u) => u.role !== 'admin')
    .map((u) => {
      const todayScans = u.scanUsageDate === todayKey ? Number(u.scanUsageCount || 0) : 0;
      return {
        ...u,
        subInfo: getEffectiveSubInfo(u, subsByUser[u.id] || []),
        featureCounts: {
          scans: scansByUser[u.id] || 0,
          todayScans,
          pets: petsByUser[u.id] || 0,
          chatSessions: chatsByUser[u.id] || 0,
          chatMessages: chatMsgsByUser[u.id] || 0,
        },
      };
    });

  const activeCount = enrichedUsers.filter((u) => u.subInfo.status === 'active').length;
  const freeCount = enrichedUsers.filter((u) => u.subInfo.status === 'free').length;
  const endedCount = enrichedUsers.filter((u) => u.subInfo.status === 'cancelled' || u.subInfo.status === 'expired').length;
  const totalScansCount = enrichedUsers.reduce((sum, u) => sum + u.featureCounts.scans, 0);
  const totalPetsCount = enrichedUsers.reduce((sum, u) => sum + u.featureCounts.pets, 0);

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
    .sort((a, b) => getUserDisplayName(a).localeCompare(getUserDisplayName(b), undefined, { sensitivity: 'base' }));

  const pageSize = Math.max(4, itemsPerPage - 2);
  const maxPage = Math.max(1, Math.ceil(filteredSubUsers.length / pageSize));
  const safePage = Math.min(currentPage, maxPage);
  const paginatedUsers = filteredSubUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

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
      const nextIsPremium = nextStatus === 'active' || nextStatus === 'cancelled';

      const userRef = doc(db, 'users', uid);
      const userPayload = {
        isPremium: nextIsPremium,
        subscriptionStatus: nextStatus,
        ...(nextStatus !== 'active' ? { autoRenew: false } : {}),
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

      if (nextStatus === 'active') {
        if (latestSubRef) {
          await updateDoc(latestSubRef, {
            status: 'active',
            endDate: endDateObj,
            updatedAt: serverTimestamp(),
          });
        } else {
          await addDoc(collection(db, 'subscriptions'), {
            userId: uid,
            planType: 'premium',
            status: 'active',
            autoRenew: false,
            startDate: serverTimestamp(),
            endDate: endDateObj,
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
      }

      setManageModal((m) => ({ ...m, open: false, user: null }));
    } catch (err) {
      console.error(err);
      setModalErrors({ form: 'Failed to update subscription. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const modalUser = manageModal.user;
  const modalIsPremium = Boolean(modalUser?.subInfo?.isPremium);
  const modalBadge = STATUS_BADGE[modalUser?.subInfo?.status] || STATUS_BADGE.free;
  const modalFc = modalUser?.featureCounts || { scans: 0, todayScans: 0, pets: 0, chatSessions: 0, chatMessages: 0 };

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
          <div className="stat-icon-wrap stat-icon-primary"><Icons.Scan /></div>
          <div className="stat-info">
            <span className="stat-value">{totalScansCount}</span>
            <span className="stat-label">AI Scans</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrap stat-icon-success"><Icons.Paw /></div>
          <div className="stat-info">
            <span className="stat-value">{totalPetsCount}</span>
            <span className="stat-label">Pets Registered</span>
          </div>
        </div>
      </div>

      {/* ── MAIN PANEL ── */}
      <div className="panel" style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div className="filter-tabs" style={{ marginBottom: 0 }}>
            {[
              { id: 'all', label: `All (${enrichedUsers.length})` },
              { id: 'active', label: `Active (${activeCount})` },
              { id: 'cancelled', label: 'Cancelled' },
              { id: 'expired', label: 'Expired' },
              { id: 'free', label: `Free (${freeCount})` },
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

        {filteredSubUsers.length === 0 ? (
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
                    <th style={{ width: '28%' }}>User</th>
                    <th style={{ width: '13%' }}>Plan Status</th>
                    <th style={{ width: '10%', textAlign: 'center' }}>Scans</th>
                    <th style={{ width: '10%', textAlign: 'center' }}>Pets</th>
                    <th style={{ width: '10%', textAlign: 'center' }}>Chats</th>
                    <th style={{ width: '16%' }}>End Date</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((u) => {
                    const badge = STATUS_BADGE[u.subInfo.status] || STATUS_BADGE.free;
                    const fc = u.featureCounts;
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
                        <td style={{ textAlign: 'center' }}>
                          <span
                            style={COUNT_PILL_STYLE}
                            title={`${fc.scans} total scans · ${fc.todayScans} today (Free: 1/day, Premium: Unlimited)`}
                          >
                            {fc.scans}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            style={COUNT_PILL_STYLE}
                            title={`${fc.pets} pets registered (Free: 1, Premium: Unlimited)`}
                          >
                            {fc.pets}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            style={COUNT_PILL_STYLE}
                            title={`${fc.chatSessions} chat sessions · ${fc.chatMessages} user messages (Free: 5 msgs/no history, Premium: Unlimited)`}
                          >
                            {fc.chatSessions}
                          </span>
                        </td>
                        <td>{u.subInfo.status === 'free' ? '—' : formatDateShort(u.subInfo.endDate)}</td>
                        <td>
                          <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <button
                              type="button"
                              onClick={() => openManageModal(u)}
                              style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-overlay)', color: 'var(--color-text-primary)', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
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
        )}
      </div>

      {/* ── MANAGE SUBSCRIPTION MODAL ── */}
      {manageModal.open && modalUser && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <button className="modal-close" onClick={closeManageModal} disabled={saving}><Icons.Close /></button>
            <h3 className="modal-title">Manage User Subscription</h3>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '12px 14px', backgroundColor: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', marginBottom: '12px' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {getUserDisplayName(modalUser)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {modalUser.email || modalUser.id}
                </div>
              </div>
              <span className={`badge ${modalBadge.cls}`} style={{ flexShrink: 0 }}>{modalBadge.label}</span>
            </div>

            <div style={{ marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {modalIsPremium ? 'Premium Feature Usage' : 'Free Feature Usage'}
                </span>
                <span style={{ fontSize: '11px', fontWeight: '700', color: modalIsPremium ? 'var(--color-brand)' : 'var(--color-text-muted)' }}>
                  {modalIsPremium ? 'Unlimited Access' : 'Tier Limits'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                <div style={{ padding: '10px 12px', backgroundColor: 'var(--color-canvas)', border: `1px solid ${modalIsPremium ? 'var(--color-border-strong)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)' }}>AI Scans</div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-text-primary)', margin: '2px 0' }}>
                    {modalIsPremium ? modalFc.scans : `${modalFc.todayScans}/1`}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {modalIsPremium ? 'Unlimited scans' : `Daily limit · ${modalFc.scans} total`}
                  </div>
                </div>
                <div style={{ padding: '10px 12px', backgroundColor: 'var(--color-canvas)', border: `1px solid ${modalIsPremium ? 'var(--color-border-strong)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)' }}>Pets Registered</div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-text-primary)', margin: '2px 0' }}>
                    {modalIsPremium ? modalFc.pets : `${modalFc.pets}/1`}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {modalIsPremium ? 'Unlimited pets' : 'Max 1 pet profile'}
                  </div>
                </div>
                <div style={{ padding: '10px 12px', backgroundColor: 'var(--color-canvas)', border: `1px solid ${modalIsPremium ? 'var(--color-border-strong)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)' }}>Vet Chats</div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-text-primary)', margin: '2px 0' }}>
                    {modalIsPremium ? modalFc.chatSessions : `${modalFc.chatMessages}/5`}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {modalIsPremium ? `Unlimited · ${modalFc.chatMessages} msgs` : 'Max 5 msgs · No history'}
                  </div>
                </div>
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
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label className="form-label">Expiration Date *</label>
                  <DatePicker
                    value={manageModal.endDate}
                    placeholder="Select expiration date"
                    minDate={addDaysToInputDate(1)}
                    error={Boolean(modalErrors.endDate)}
                    allowClear={false}
                    onChange={(val) => {
                      setManageModal((m) => ({ ...m, endDate: val }));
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
