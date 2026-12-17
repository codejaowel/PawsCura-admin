import React, { useState } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

function toJsDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getEffectiveIsPremium(u) {
  const endDate = toJsDate(u.subscriptionEndDate);
  const nowMs = Date.now();
  const isExpired = Boolean(endDate && endDate.getTime() <= nowMs);
  if (isExpired) return false;
  if (u.subscriptionStatus === 'expired') return false;
  if (u.subscriptionStatus === 'cancelled') {
    return Boolean(endDate && endDate.getTime() > nowMs);
  }
  return Boolean(u.isPremium || u.subscriptionStatus === 'active');
}

function getDisplayName(u) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  return u.username || full || (u.email ? u.email.split('@')[0] : 'Unnamed User');
}

function formatLastActive(u) {
  const d = toJsDate(u.lastActiveAt || u.lastActive || u.lastLoginAt);
  if (!d) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function UsersManager({
  users,
  currentUserUid,
  searchQuery,
  itemsPerPage,
  currentPage,
  setCurrentPage,
  Pagination,
  Icons,
}) {
  const [statusModal, setStatusModal] = useState({ open: false, user: null });
  const [statusError, setStatusError] = useState('');
  const [toggling, setToggling] = useState(false);

  const filteredUsers = users
    .filter((u) => u.role !== 'admin')
    .filter((u) => {
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const name = getDisplayName(u).toLowerCase();
        const email = (u.email || '').toLowerCase();
        const uid = (u.id || '').toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !uid.includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b), undefined, { sensitivity: 'base' }));

  const pageSize = itemsPerPage;
  const maxPage = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, maxPage);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openStatusModal = (u) => {
    setStatusError('');
    setStatusModal({ open: true, user: u });
  };

  const closeStatusModal = () => {
    if (toggling) return;
    setStatusError('');
    setStatusModal({ open: false, user: null });
  };

  const confirmToggleStatus = async () => {
    if (!statusModal.user) return;
    setToggling(true);
    setStatusError('');
    try {
      await updateDoc(doc(db, 'users', statusModal.user.id), {
        isSuspended: !statusModal.user.isSuspended,
        updatedAt: serverTimestamp(),
      });
      setStatusModal({ open: false, user: null });
    } catch (err) {
      console.error(err);
      setStatusError('Failed to update account status. Please try again.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <>
      <div className="panel" style={{ flex: 1 }}>
        {filteredUsers.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '80px 0', gap: '16px' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
              <Icons.Users />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                {searchQuery ? 'No users matched your search.' : 'No user accounts yet.'}
              </p>
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                {searchQuery ? 'Try searching by name, email, or UID.' : 'Registered mobile app users will appear here automatically.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '34%' }}>User</th>
                    <th style={{ width: '14%' }}>Plan</th>
                    <th style={{ width: '14%' }}>Status</th>
                    <th style={{ width: '18%' }}>Last Active</th>
                    <th style={{ width: '160px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((u) => {
                    const isSelf = u.id === currentUserUid;
                    const isPremium = getEffectiveIsPremium(u);
                    return (
                      <tr key={u.id}>
                        <td>
                          <div style={{ fontWeight: '700', color: 'var(--color-text-primary)', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {getDisplayName(u)}
                            </span>
                            {isSelf && (
                              <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--color-brand)', backgroundColor: 'var(--color-brand-light)', padding: '1px 6px', borderRadius: 'var(--radius-full)' }}>
                                YOU
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {u.email || '—'}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${isPremium ? 'badge-safe' : 'badge-neutral'}`}>
                            {isPremium ? 'Premium' : 'Free'}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${u.isSuspended ? 'badge-urgent' : 'badge-safe'}`}>
                            {u.isSuspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td style={{ fontSize: '13px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                          {formatLastActive(u)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                            <button
                              type="button"
                              disabled={isSelf}
                              title={isSelf ? 'You cannot suspend your own account' : u.isSuspended ? 'Reactivate account' : 'Suspend account'}
                              className={u.isSuspended ? 'btn-enable-account' : 'btn-disable-account'}
                              style={isSelf ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                              onClick={() => openStatusModal(u)}
                            >
                              {u.isSuspended ? 'Reactivate' : 'Suspend'}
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
              totalItems={filteredUsers.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>

      {/* ── SUSPEND / REACTIVATE CONFIRMATION MODAL ── */}
      {statusModal.open && statusModal.user && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '440px', textAlign: 'center', padding: '32px 28px' }}>
            <button className="modal-close" onClick={closeStatusModal} disabled={toggling}><Icons.Close /></button>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: statusModal.user.isSuspended ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
              color: statusModal.user.isSuspended ? 'var(--color-success)' : 'var(--color-danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              border: `1px solid ${statusModal.user.isSuspended ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.2)'}`,
            }}>
              {statusModal.user.isSuspended ? <Icons.Check /> : <Icons.Alert />}
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-text-primary)', marginBottom: '8px' }}>
              {statusModal.user.isSuspended ? 'Reactivate User Account?' : 'Suspend User Account?'}
            </h3>

            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: '1.5', marginBottom: '20px' }}>
              {statusModal.user.isSuspended
                ? <>Allow <strong style={{ color: 'var(--color-text-primary)' }}>{getDisplayName(statusModal.user)}</strong> to sign in and use the PawsCura app again?</>
                : <>Suspending <strong style={{ color: 'var(--color-text-primary)' }}>{getDisplayName(statusModal.user)}</strong> will immediately sign them out and block access to the PawsCura app.</>}
            </p>
            {statusError && <div className="field-error" style={{ marginBottom: '16px' }}>{statusError}</div>}

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={closeStatusModal}
                disabled={toggling}
                style={{ flex: 1, padding: '11px', fontWeight: '600' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={confirmToggleStatus}
                disabled={toggling}
                style={{
                  flex: 1,
                  padding: '11px',
                  fontWeight: '700',
                  backgroundColor: statusModal.user.isSuspended ? 'var(--color-success)' : 'var(--color-danger)',
                }}
              >
                {toggling
                  ? 'Updating...'
                  : statusModal.user.isSuspended
                  ? 'Yes, Reactivate'
                  : 'Yes, Suspend'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
