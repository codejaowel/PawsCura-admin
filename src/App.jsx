import React, { useState, useEffect } from 'react';
import {
  collection,
  collectionGroup,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  addDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db, auth } from './firebase';
import MapPicker from './MapPicker';
import UsersManager from './UsersManager';
import SubscriptionsManager from './SubscriptionsManager';
import PaymentsManager from './PaymentsManager';
import { isCustomerPayment } from './currency';
import DatePicker from './DatePicker';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  updateEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth';

// ── SVG Icon set ──────────────────────────────────────────────────────────────
const Icons = {
  Clinic: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
      <line x1="12" y1="5" x2="12" y2="9" />
      <line x1="10" y1="7" x2="14" y2="7" />
    </svg>
  ),
  Ads: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11l19-9-9 19-2-8-8-2z" />
    </svg>
  ),
  User: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Users: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  CreditCard: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
      <line x1="1" y1="10" x2="23" y2="10" />
    </svg>
  ),
  Receipt: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z" />
      <path d="M8 7h8" />
      <path d="M8 11h8" />
      <path d="M8 15h5" />
    </svg>
  ),
  Scan: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  ),
  Paw: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="4" r="2" />
      <circle cx="18" cy="8" r="2" />
      <circle cx="4" cy="8" r="2" />
      <circle cx="20" cy="14" r="2" />
      <path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
    </svg>
  ),
  Check: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  Edit: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Trash: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  ),
  Plus: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  Close: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Alert: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  Logout: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  Search: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  MapPin: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Phone: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.4 2 2 0 0 1 3.6 1.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.96a16 16 0 0 0 6 6l.96-.96a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
  Clock: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  Tag: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  ),
  ToggleOn: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="5" width="22" height="14" rx="7" ry="7" />
      <circle cx="16" cy="12" r="3" fill="currentColor" />
    </svg>
  ),
  ToggleOff: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="5" width="22" height="14" rx="7" ry="7" />
      <circle cx="8" cy="12" r="3" fill="currentColor" />
    </svg>
  ),
  Image: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  ),
  Link: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
};

// ── Constants ─────────────────────────────────────────────────────────────────
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'dlg5lkxmu';
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'PawsCura_ScanImg';

function getItemsPerPage() {
  return Math.max(6, Math.floor((window.innerHeight - 240) / 54) - 1);
}

function Pagination({ currentPage, totalItems, pageSize, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="pagination-bar">
      <span className="pagination-info">
        Showing {start}–{end} of {totalItems}
      </span>
      {totalPages > 1 && (
        <div className="pagination-controls">
          <button
            type="button"
            className="pagination-btn"
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            Previous
          </button>
          <span className="pagination-page-indicator">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            className="pagination-btn"
            disabled={currentPage === totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

// ── Blank forms ───────────────────────────────────────────────────────────────
const BLANK_CLINIC = {
  name: '',
  address: '',
  phone: '',
  email: '',
  startDay: 'Monday',
  endDay: 'Friday',
  openTime: '08:00',
  closeTime: '17:00',
  closedDaysList: [],
  hasSecondarySchedule: false,
  secondaryStartDay: 'Saturday',
  secondaryEndDay: 'Saturday',
  secondaryOpenTime: '08:00',
  secondaryCloseTime: '12:00',
  latitude: '',
  longitude: '',
};

const BLANK_AD = {
  title: '',
  description: '',
  imageUrl: '',
  targetUrl: '',
  adType: 'rich_media',
  isActive: true,
  startDate: '',
  endDate: '',
};

// ── Utility ───────────────────────────────────────────────────────────────────
function isClinicOfflisted(data) {
  if (!data) return true;
  if (data.isOfflisted === true || data.isDeleted === true || data.isArchived === true) return true;
  if (data.isListed === false || data.isActive === false) return true;
  const st = String(data.status || '').trim().toLowerCase();
  return ['offlist', 'offlisted', 'unlisted', 'inactive', 'deleted', 'archived'].includes(st);
}

function isValidHttpUrl(val) {
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function fmt12(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function formatSingleSchedule(startDay, endDay, openTime, closeTime, closedDaysList = []) {
  if (!startDay) return '';
  let rangeStr = startDay === endDay ? startDay : `${startDay} to ${endDay}`;
  if ((startDay === 'Monday' || startDay === 'Mon') && (endDay === 'Sunday' || endDay === 'Sun')) {
    rangeStr = 'Monday to Sunday (Everyday)';
  }
  if (closedDaysList && closedDaysList.length > 0) {
    rangeStr += ` (Closed ${closedDaysList.join(', ')})`;
  }
  const timeStr = (openTime || closeTime) ? ` (${fmt12(openTime)} – ${fmt12(closeTime)})` : '';
  return rangeStr + timeStr;
}

function buildHoursString(data) {
  if (!data) return '';
  if (typeof data === 'string') {
    const [startDay, endDay, openTime, closeTime] = arguments;
    return formatSingleSchedule(startDay, endDay, openTime, closeTime);
  }
  const primary = formatSingleSchedule(data.startDay, data.endDay, data.openTime, data.closeTime, data.closedDaysList);
  if (data.hasSecondarySchedule) {
    const secondary = formatSingleSchedule(data.secondaryStartDay || 'Saturday', data.secondaryEndDay || 'Saturday', data.secondaryOpenTime, data.secondaryCloseTime);
    if (secondary) {
      return `${primary}, ${secondary}`;
    }
  }
  return primary;
}

function getOrderedDaysRange(startDay, endDay, closedDaysList = []) {
  const startIdx = WEEK_DAYS.indexOf(startDay);
  if (startIdx === -1) return [];
  const endIdx = WEEK_DAYS.indexOf(endDay || startDay);
  const effectiveEnd = endIdx === -1 ? startIdx : endIdx;
  const closedSet = new Set(Array.isArray(closedDaysList) ? closedDaysList : []);
  const days = [];
  let cur = startIdx;
  for (let steps = 0; steps < WEEK_DAYS.length; steps += 1) {
    const dayName = WEEK_DAYS[cur];
    if (!closedSet.has(dayName)) days.push(dayName);
    if (cur === effectiveEnd) break;
    cur = (cur + 1) % WEEK_DAYS.length;
  }
  return days;
}

function expandClinicScheduleRows(data = {}) {
  const byDay = new Map();
  const primaryDays = getOrderedDaysRange(
    data.startDay || 'Monday',
    data.endDay || 'Friday',
    data.closedDaysList || []
  );
  for (const day of primaryDays) {
    byDay.set(day, {
      day,
      openTime: data.openTime || '',
      closeTime: data.closeTime || '',
    });
  }
  if (data.hasSecondarySchedule && data.secondaryStartDay) {
    const secondaryDays = getOrderedDaysRange(
      data.secondaryStartDay,
      data.secondaryEndDay || data.secondaryStartDay,
      []
    );
    for (const day of secondaryDays) {
      byDay.set(day, {
        day,
        openTime: data.secondaryOpenTime || '',
        closeTime: data.secondaryCloseTime || '',
      });
    }
  }
  return Array.from(byDay.values());
}

async function deleteClinicSchedules(vetClinicId) {
  if (!vetClinicId) return;
  const q = query(collection(db, 'clinicSchedules'), where('vetClinicId', '==', vetClinicId));
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

async function syncClinicSchedules(vetClinicId, clinicData) {
  if (!vetClinicId) return;
  await deleteClinicSchedules(vetClinicId);
  const rows = expandClinicScheduleRows(clinicData);
  await Promise.all(
    rows.map((row) =>
      addDoc(collection(db, 'clinicSchedules'), {
        vetClinicId,
        day: row.day,
        openTime: row.openTime,
        closeTime: row.closeTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    )
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  // Auth
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Navigation
  const [activeTab, setActiveTab] = useState('clinics');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(getItemsPerPage);

  useEffect(() => {
    const onResize = () => setItemsPerPage(getItemsPerPage());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Firestore data
  const [clinics, setClinics] = useState([]);
  const [ads, setAds] = useState([]);
  const [users, setUsers] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [pets, setPets] = useState([]);
  const [healthRecords, setHealthRecords] = useState([]);
  const [chatSessions, setChatSessions] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);

  // Modal state
  const [clinicModal, setClinicModal] = useState({ open: false, mode: 'add', data: BLANK_CLINIC, id: null });
  const [adModal, setAdModal] = useState({ open: false, mode: 'add', data: BLANK_AD, id: null });
  const [adErrors, setAdErrors] = useState({});
  const [adImageUploading, setAdImageUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Admin Profile state
  const [profileForm, setProfileForm] = useState({
    displayName: '',
    photoURL: '',
    email: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: '', text: '' });

  // ── Auth listener (Strict Admin Role Enforced) ──
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        try {
          const userDocSnap = await getDoc(doc(db, 'users', u.uid));
          if (userDocSnap.exists()) {
            const role = userDocSnap.data()?.role;
            if (role !== 'admin') {
              await signOut(auth);
              setUser(null);
              setLoginError('Access restricted. This portal is exclusively for administrator accounts.');
              setAuthLoading(false);
              return;
            }
          }
        } catch (roleErr) {
          console.warn('Admin role verification check warning:', roleErr);
        }

        setUser(u);
        setProfileForm({
          displayName: u.displayName || '',
          photoURL: u.photoURL || '',
          email: u.email || '',
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // ── Firestore listeners (only when logged in) ──
  useEffect(() => {
    if (!user) return;

    const unsubClinics = onSnapshot(collection(db, 'vetClinics'), (snap) => {
      setClinics(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubAds = onSnapshot(collection(db, 'ads'), (snap) => {
      setAds(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubSubscriptions = onSnapshot(collection(db, 'subscriptions'), (snap) => {
      setSubscriptions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubPayments = onSnapshot(collection(db, 'payments'), (snap) => {
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubPets = onSnapshot(
      collection(db, 'pets'),
      (snap) => {
        setPets(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      },
      (err) => console.warn('pets listener warning:', err)
    );

    const unsubHealthRecords = onSnapshot(
      collection(db, 'healthRecords'),
      (snap) => {
        setHealthRecords(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      },
      (err) => console.warn('healthRecords listener warning:', err)
    );

    const unsubChatSessions = onSnapshot(
      collectionGroup(db, 'userSessions'),
      (snap) => {
        setChatSessions(
          snap.docs.map(d => ({
            id: d.id,
            ...d.data(),
            userId: d.data().userId || d.ref.path.split('/')[1],
          }))
        );
      },
      (err) => console.warn('chatSessions listener warning:', err)
    );

    const unsubChatMessages = onSnapshot(
      collectionGroup(db, 'messages'),
      (snap) => {
        setChatMessages(
          snap.docs.map(d => ({
            id: d.id,
            role: d.data().role,
            userId: d.data().userId || d.ref.path.split('/')[1],
          }))
        );
      },
      (err) => console.warn('chatMessages listener warning:', err)
    );

    return () => {
      unsubClinics();
      unsubAds();
      unsubUsers();
      unsubSubscriptions();
      unsubPayments();
      unsubPets();
      unsubHealthRecords();
      unsubChatSessions();
      unsubChatMessages();
    };
  }, [user]);

  // ── Login (Strict Admin Role Enforced) ──
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setLoginError('Please enter both email and password.');
      return;
    }
    setLoginLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword.trim());

      // Strict allowlist: Only 'admin' accounts can log into the web admin portal
      const userDocSnap = await getDoc(doc(db, 'users', cred.user.uid));
      if (userDocSnap.exists()) {
        const role = userDocSnap.data()?.role;
        if (role !== 'admin') {
          await signOut(auth);
          setLoginError('Access restricted. This portal is exclusively for administrator accounts.');
          return;
        }
      }
    } catch (err) {
      let msg = 'Authentication failed. Please check your credentials.';
      if (['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential'].includes(err.code)) {
        msg = 'Invalid email address or passcode.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Invalid email format.';
      }
      setLoginError(msg);
    } finally {
      setLoginLoading(false);
    }
  };

  // ── Admin Profile Update ──
  const openProfileTab = () => {
    if (auth.currentUser) {
      setProfileForm({
        displayName: auth.currentUser.displayName || '',
        photoURL: auth.currentUser.photoURL || '',
        email: auth.currentUser.email || '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    }
    setProfileMessage({ type: '', text: '' });
    setActiveTab('profile');
    setSearchQuery('');
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMessage({ type: '', text: '' });

    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const trimmedName = profileForm.displayName.trim();
    const trimmedPhoto = profileForm.photoURL.trim();
    const trimmedEmail = profileForm.email.trim();
    const emailChanged = trimmedEmail && trimmedEmail !== (currentUser.email || '');
    const passwordChanged = Boolean(profileForm.newPassword);
    const profileInfoChanged =
      trimmedName !== (currentUser.displayName || '') ||
      trimmedPhoto !== (currentUser.photoURL || '');

    if (!emailChanged && !passwordChanged && !profileInfoChanged) {
      setProfileMessage({ type: 'error', text: 'No changes detected to update.' });
      return;
    }

    if (!trimmedEmail) {
      setProfileMessage({ type: 'error', text: 'Email address cannot be empty.' });
      return;
    }

    if (passwordChanged) {
      if (profileForm.newPassword.length < 6) {
        setProfileMessage({ type: 'error', text: 'New passcode must be at least 6 characters.' });
        return;
      }
      if (profileForm.newPassword !== profileForm.confirmPassword) {
        setProfileMessage({ type: 'error', text: 'New passcode and confirmation do not match.' });
        return;
      }
    }

    if ((emailChanged || passwordChanged) && !profileForm.currentPassword) {
      setProfileMessage({
        type: 'error',
        text: 'Please enter your current passcode to update your email or passcode.'
      });
      return;
    }

    setProfileSaving(true);
    try {
      // Re-authenticate if sensitive fields (email or password) are being updated
      if (emailChanged || passwordChanged) {
        const credential = EmailAuthProvider.credential(currentUser.email, profileForm.currentPassword);
        await reauthenticateWithCredential(currentUser, credential);
      }

      if (profileInfoChanged) {
        await updateProfile(currentUser, {
          displayName: trimmedName,
          photoURL: trimmedPhoto,
        });
      }

      if (emailChanged) {
        await updateEmail(currentUser, trimmedEmail);
      }

      if (passwordChanged) {
        await updatePassword(currentUser, profileForm.newPassword);
      }

      // Sync React user state with updated Firebase Auth user properties
      setUser({
        ...currentUser,
        uid: currentUser.uid,
        displayName: currentUser.displayName,
        email: currentUser.email,
        photoURL: currentUser.photoURL,
      });

      setProfileForm(prev => ({
        ...prev,
        displayName: currentUser.displayName || '',
        photoURL: currentUser.photoURL || '',
        email: currentUser.email || '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      }));

      setProfileMessage({
        type: 'success',
        text: 'Admin profile updated successfully!'
      });
    } catch (err) {
      console.error(err);
      let msg = 'Failed to update profile. Please try again.';
      if (['auth/wrong-password', 'auth/invalid-credential'].includes(err.code)) {
        msg = 'Current passcode is incorrect.';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'That email address is already in use by another account.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'New passcode is too weak. Please use at least 6 characters.';
      } else if (err.code === 'auth/requires-recent-login') {
        msg = 'Please enter your current passcode to verify your identity.';
      }
      setProfileMessage({ type: 'error', text: msg });
    } finally {
      setProfileSaving(false);
    }
  };

  // ── Clinic CRUD ──
  const openAddClinic = () => setClinicModal({ open: true, mode: 'add', data: { ...BLANK_CLINIC }, id: null });
  const openEditClinic = (clinic) => {
    const closedDaysList = Array.isArray(clinic.closedDaysList) ? clinic.closedDaysList : [];
    const startDay = clinic.startDay || (Array.isArray(clinic.operatingDays) && clinic.operatingDays.length > 0 ? clinic.operatingDays[0] : 'Monday');
    const endDay = clinic.endDay || (Array.isArray(clinic.operatingDays) && clinic.operatingDays.length > 0 ? clinic.operatingDays[clinic.operatingDays.length - 1] : 'Friday');
    setClinicModal({
      open: true, mode: 'edit',
      data: { ...BLANK_CLINIC, ...clinic, closedDaysList, startDay, endDay },
      id: clinic.id
    });
  };
  const closeClinicModal = () => setClinicModal(m => ({ ...m, open: false }));

  const handleSaveClinic = async (e) => {
    e.preventDefault();
    if (!clinicModal.data.name.trim()) { alert('Clinic name is required.'); return; }
    setSaving(true);
    try {
      const currentlyOfflisted = clinicModal.mode === 'edit' ? isClinicOfflisted(clinicModal.data) : false;
      const payload = {
        name: clinicModal.data.name.trim(),
        address: clinicModal.data.address.trim(),
        phone: clinicModal.data.phone.trim(),
        email: clinicModal.data.email.trim(),
        startDay: clinicModal.data.startDay || 'Monday',
        endDay: clinicModal.data.endDay || 'Friday',
        openTime: clinicModal.data.openTime || '',
        closeTime: clinicModal.data.closeTime || '',
        closedDaysList: clinicModal.data.closedDaysList || [],
        hasSecondarySchedule: Boolean(clinicModal.data.hasSecondarySchedule),
        secondaryStartDay: clinicModal.data.secondaryStartDay || 'Saturday',
        secondaryEndDay: clinicModal.data.secondaryEndDay || 'Saturday',
        secondaryOpenTime: clinicModal.data.secondaryOpenTime || '',
        secondaryCloseTime: clinicModal.data.secondaryCloseTime || '',
        hours: buildHoursString(clinicModal.data),
        latitude: clinicModal.data.latitude ? parseFloat(clinicModal.data.latitude) : null,
        longitude: clinicModal.data.longitude ? parseFloat(clinicModal.data.longitude) : null,
        isOfflisted: currentlyOfflisted,
        isListed: !currentlyOfflisted,
        isActive: !currentlyOfflisted,
        status: currentlyOfflisted ? 'offlist' : 'active',
        userId: user?.uid || auth.currentUser?.uid || null,
        updatedAt: serverTimestamp(),
      };
      let savedClinicId = clinicModal.id;
      if (clinicModal.mode === 'add') {
        payload.createdAt = serverTimestamp();
        const createdRef = await addDoc(collection(db, 'vetClinics'), payload);
        savedClinicId = createdRef.id;
      } else {
        await updateDoc(doc(db, 'vetClinics', clinicModal.id), payload);
      }
      await syncClinicSchedules(savedClinicId, payload);
      closeClinicModal();
    } catch (err) {
      console.error(err);
      alert('Failed to save clinic. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleClinicOfflist = async (clinic) => {
    const nextOff = !isClinicOfflisted(clinic);
    try {
      await updateDoc(doc(db, 'vetClinics', clinic.id), {
        isOfflisted: nextOff,
        isListed: !nextOff,
        isActive: !nextOff,
        status: nextOff ? 'offlist' : 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error(err);
    }
  };

  // ── Ads CRUD ──
  const openAddAd = () => {
    setAdErrors({});
    setAdModal({ open: true, mode: 'add', data: { ...BLANK_AD }, id: null });
  };
  const openEditAd = (ad) => {
    setAdErrors({});
    setAdModal({
      open: true,
      mode: 'edit',
      data: {
        ...BLANK_AD,
        ...ad,
        title: ad.title || '',
        description: ad.description || '',
        imageUrl: ad.imageUrl || '',
        targetUrl: ad.targetUrl || '',
        adType: ad.adType || 'rich_media',
        startDate: ad.startDate || '',
        endDate: ad.endDate || '',
        isActive: ad.isActive ?? true,
      },
      id: ad.id,
    });
  };
  const closeAdModal = () => {
    setAdErrors({});
    setAdImageUploading(false);
    setAdModal(m => ({ ...m, open: false }));
  };

  const handleAdImageUpload = async (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      inputEl.value = '';
      setAdErrors(prev => ({ ...prev, imageUrl: 'Please select a valid image file (PNG, JPG, WEBP).' }));
      return;
    }

    setAdErrors(prev => ({ ...prev, imageUrl: '' }));
    setAdImageUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      formData.append('cloud_name', CLOUDINARY_CLOUD_NAME);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message || `Cloudinary HTTP ${res.status}`);
      }

      if (json.secure_url) {
        setAdModal(m => ({ ...m, data: { ...m.data, imageUrl: json.secure_url } }));
      } else {
        setAdErrors(prev => ({ ...prev, imageUrl: 'Image upload failed. Please try again.' }));
      }
    } catch (err) {
      console.error(err);
      setAdErrors(prev => ({ ...prev, imageUrl: err?.message || 'Failed to upload image to Cloudinary. Please try again.' }));
    } finally {
      inputEl.value = '';
      setAdImageUploading(false);
    }
  };

  const handleSaveAd = async (e) => {
    e.preventDefault();
    const errs = {};
    const trimmedTitle = (adModal.data.title || '').trim();
    const trimmedDescription = (adModal.data.description || '').trim();
    const trimmedImage = (adModal.data.imageUrl || '').trim();
    const trimmedTarget = (adModal.data.targetUrl || '').trim();

    if (!trimmedTitle) {
      errs.title = 'Advertisement title is required.';
    }
    if (adImageUploading) {
      errs.imageUrl = 'Please wait for the image upload to finish.';
    } else if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
      errs.imageUrl = 'Enter a valid image URL starting with http:// or https://.';
    }
    if (trimmedTarget && !isValidHttpUrl(trimmedTarget)) {
      errs.targetUrl = 'Enter a valid URL starting with http:// or https://.';
    }
    if (adModal.data.startDate && adModal.data.endDate && adModal.data.endDate < adModal.data.startDate) {
      errs.endDate = 'End date cannot be earlier than start date.';
    }

    if (Object.keys(errs).length > 0) {
      setAdErrors(errs);
      return;
    }

    setAdErrors({});
    setSaving(true);
    try {
      const payload = {
        title: trimmedTitle,
        description: trimmedDescription,
        imageUrl: trimmedImage,
        targetUrl: trimmedTarget,
        adType: adModal.data.adType || 'rich_media',
        isActive: Boolean(adModal.data.isActive),
        startDate: adModal.data.startDate || null,
        endDate: adModal.data.endDate || null,
        userId: user?.uid || auth.currentUser?.uid || null,
        updatedAt: serverTimestamp(),
      };
      if (adModal.mode === 'add') {
        payload.clicksCount = 0;
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'ads'), payload);
      } else {
        await updateDoc(doc(db, 'ads', adModal.id), payload);
      }
      closeAdModal();
    } catch (err) {
      console.error(err);
      setAdErrors({ form: err?.message ? `Failed to save advertisement: ${err.message}` : 'Failed to save advertisement. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAdActive = async (ad) => {
    const nextActive = !ad.isActive;
    try {
      await updateDoc(doc(db, 'ads', ad.id), {
        isActive: nextActive,
        status: nextActive ? 'active' : 'inactive',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error(err);
    }
  };

  // ── Filtered lists ──
  const filteredClinics = clinics
    .filter(c =>
      c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.address?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => (a.name || '').trim().localeCompare((b.name || '').trim(), undefined, { sensitivity: 'base' }));

  const filteredAds = ads
    .filter(a =>
      a.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.description?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => (a.title || '').trim().localeCompare((b.title || '').trim(), undefined, { sensitivity: 'base' }));

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

  const activeListLength = activeTab === 'clinics' ? filteredClinics.length : filteredAds.length;
  const maxPage = Math.max(1, Math.ceil(activeListLength / itemsPerPage));
  const safePage = Math.min(currentPage, maxPage);
  const paginatedClinics = filteredClinics.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);
  const paginatedAds = filteredAds.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  // ── Loading screen ──
  if (authLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: 'var(--color-canvas)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', border: '3px solid var(--color-border)', borderTopColor: 'var(--color-brand)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px auto' }} />
          <p style={{ fontWeight: '600', fontSize: '14px', color: 'var(--color-text-secondary)' }}>Loading Portal...</p>
        </div>
      </div>
    );
  }

  // ── Login screen ──
  if (!user) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: 'var(--color-canvas)', fontFamily: 'var(--font-sans)', padding: '16px' }}>
        <div style={{ width: '100%', maxWidth: '420px', backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)', padding: '44px 40px', boxSizing: 'border-box' }}>
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div className="login-logo-wrapper">
              <img src="/logo.png" alt="PawsCura Logo" className="login-logo-img" />
            </div>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '8px', fontWeight: '500' }}>Sign in to manage clinics and advertisements</p>
          </div>

          {loginError && (
            <div style={{ backgroundColor: 'var(--color-danger-bg)', border: '1px solid var(--color-danger)', borderRadius: 'var(--radius-sm)', padding: '12px', marginBottom: '20px', color: 'var(--color-danger)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icons.Alert />
              <span style={{ fontWeight: '500' }}>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-control" placeholder="admin@pawscura.com" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: '28px' }}>
              <label className="form-label">Passcode</label>
              <input type="password" className="form-control" placeholder="••••••••" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary" disabled={loginLoading}
              style={{ width: '100%', padding: '13px', fontSize: '14px', fontWeight: '700', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'linear-gradient(135deg, #794B35 0%, #D88D59 100%)', color: '#FFF8F1', border: 'none', borderRadius: 'var(--radius-md)' }}>
              {loginLoading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const adminDisplayName = user.displayName || 'Admin';
  const adminInitial = (user.displayName || user.email || 'A').charAt(0).toUpperCase();
  const memberCount = users.filter(u => u.role !== 'admin').length;
  const customerPaymentCount = payments.filter(isCustomerPayment).length;

  // ── Admin layout ──
  return (
    <div className="admin-container">
      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        <div className="brand-section">
          <div className="brand-logo-wrapper">
            <img src="/logo.png" alt="PawsCura Logo" className="brand-logo-img" />
          </div>
        </div>

        <ul className="nav-list">
          <li>
            <div
              className={`nav-item ${activeTab === 'clinics' ? 'active' : ''}`}
              onClick={() => { setActiveTab('clinics'); setSearchQuery(''); }}
            >
              <span className="nav-icon"><Icons.Clinic /></span>
              <span>Vet Clinics</span>
            </div>
          </li>
          <li>
            <div
              className={`nav-item ${activeTab === 'ads' ? 'active' : ''}`}
              onClick={() => { setActiveTab('ads'); setSearchQuery(''); }}
            >
              <span className="nav-icon"><Icons.Ads /></span>
              <span>Advertisements</span>
            </div>
          </li>
          <li>
            <div
              className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => { setActiveTab('users'); setSearchQuery(''); }}
            >
              <span className="nav-icon"><Icons.Users /></span>
              <span>User Accounts</span>
            </div>
          </li>
          <li>
            <div
              className={`nav-item ${activeTab === 'subscriptions' ? 'active' : ''}`}
              onClick={() => { setActiveTab('subscriptions'); setSearchQuery(''); }}
            >
              <span className="nav-icon"><Icons.CreditCard /></span>
              <span>Subscriptions</span>
            </div>
          </li>
          <li>
            <div
              className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`}
              onClick={() => { setActiveTab('payments'); setSearchQuery(''); }}
            >
              <span className="nav-icon"><Icons.Receipt /></span>
              <span>Payment History</span>
            </div>
          </li>
          <li>
            <div
              className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={openProfileTab}
            >
              <span className="nav-icon"><Icons.User /></span>
              <span>Admin Profile</span>
            </div>
          </li>
        </ul>

        <div className="sidebar-footer">
          <div
            className="admin-profile-card"
            onClick={openProfileTab}
            title="Click to update admin profile"
          >
            <div className="admin-avatar">
              {user.photoURL ? (
                <img src={user.photoURL} alt={adminDisplayName} />
              ) : (
                adminInitial
              )}
            </div>
            <div className="admin-profile-info">
              <span className="admin-profile-name">{adminDisplayName}</span>
              <span className="admin-profile-email">{user.email}</span>
            </div>
          </div>

          <div
            className="nav-item nav-item-logout"
            onClick={() => {
              if (window.confirm('Are you sure you want to sign out of the PawsCura Portal?')) {
                signOut(auth);
              }
            }}
          >
            <span className="nav-icon"><Icons.Logout /></span>
            <span>Sign Out</span>
          </div>
        </div>
      </aside>

      {/* ── WORKSPACE ── */}
      <main className="workspace">
        <header className="header-row">
          <div>
            <h2 className="header-title">
              {activeTab === 'clinics' && 'Veterinary Clinic Directory'}
              {activeTab === 'ads' && 'Advertisements Manager'}
              {activeTab === 'users' && 'User Accounts Manager'}
              {activeTab === 'subscriptions' && 'Subscription Management'}
              {activeTab === 'payments' && 'Payment History'}
              {activeTab === 'profile' && 'Admin Profile Settings'}
            </h2>
            <p className="header-subtitle">
              {activeTab === 'clinics' && `${filteredClinics.length} clinic${filteredClinics.length !== 1 ? 's' : ''} · ${clinics.filter(c => !isClinicOfflisted(c)).length} listed · ${clinics.filter(isClinicOfflisted).length} offlisted`}
              {activeTab === 'ads' && `${filteredAds.length} advertisement${filteredAds.length !== 1 ? 's' : ''} · ${ads.filter(a => a.isActive).length} active`}
              {activeTab === 'users' && `${memberCount} account${memberCount !== 1 ? 's' : ''} · ${users.filter(u => u.role !== 'admin' && u.isSuspended).length} suspended`}
              {activeTab === 'subscriptions' && `${memberCount} member${memberCount !== 1 ? 's' : ''} · ${pets.length} pets · ${healthRecords.length} scans`}
              {activeTab === 'payments' && `${customerPaymentCount} payment record${customerPaymentCount !== 1 ? 's' : ''}`}
              {activeTab === 'profile' && 'Update your admin display name, email address, and security passcode'}
            </p>
          </div>

          {activeTab !== 'profile' && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              {/* Search */}
              <div className="search-input-wrap">
                <span className="search-icon"><Icons.Search /></span>
                <input
                  type="text"
                  className="search-input"
                  placeholder={
                    activeTab === 'clinics'
                      ? 'Search clinics...'
                      : activeTab === 'ads'
                      ? 'Search advertisements...'
                      : activeTab === 'users'
                      ? 'Search users...'
                      : activeTab === 'subscriptions'
                      ? 'Search user subscriptions...'
                      : 'Search payments...'
                  }
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Add button */}
              {activeTab === 'clinics' && (
                <button
                  className="btn-primary"
                  onClick={openAddClinic}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap', padding: '10px 18px' }}
                >
                  <Icons.Plus /> Add Clinic
                </button>
              )}
              {activeTab === 'ads' && (
                <button
                  className="btn-primary"
                  onClick={openAddAd}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap', padding: '10px 18px' }}
                >
                  <Icons.Plus /> Add Advertisement
                </button>
              )}
            </div>
          )}
        </header>

        {/* ── VET CLINICS TAB ── */}
        {activeTab === 'clinics' && (
          <div className="panel" style={{ flex: 1 }}>
            {filteredClinics.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '80px 0', gap: '16px' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                    {searchQuery ? 'No clinics matched your search.' : 'No clinics yet.'}
                  </p>
                  <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    {searchQuery ? 'Try a different keyword.' : 'Click "Add Clinic" to add the first directory entry.'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: '22%' }}>Clinic Name</th>
                        <th style={{ width: '27%' }}>Address</th>
                        <th style={{ width: '15%' }}>Phone</th>
                        <th style={{ width: '19%' }}>Hours</th>
                        <th style={{ width: '130px', textAlign: 'center' }}>Status</th>
                        <th style={{ width: '100px', textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedClinics.map(clinic => {
                        const offlisted = isClinicOfflisted(clinic);
                        return (
                        <tr key={clinic.id}>
                          <td>
                            <div style={{ fontWeight: '700', color: 'var(--color-text-primary)', marginBottom: '3px' }}>{clinic.name}</div>
                            {clinic.email && <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{clinic.email}</div>}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '5px' }}>
                              <span style={{ marginTop: '2px', color: 'var(--color-text-muted)', flexShrink: 0 }}><Icons.MapPin /></span>
                              <span style={{ fontSize: '13px' }}>{clinic.address || '—'}</span>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <span style={{ color: 'var(--color-text-muted)' }}><Icons.Phone /></span>
                              <span>{clinic.phone || '—'}</span>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <span style={{ color: 'var(--color-text-muted)' }}><Icons.Clock /></span>
                              <span>{clinic.hours || '—'}</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', width: '130px' }}>
                            <button
                              type="button"
                              onClick={() => handleToggleClinicOfflist(clinic)}
                              title={offlisted ? 'Click to relist clinic' : 'Click to offlist clinic'}
                              style={{ border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '108px', padding: '6px 10px', borderRadius: 'var(--radius-sm)', color: offlisted ? 'var(--color-danger)' : 'var(--color-success)', fontWeight: 700, fontSize: '12px', backgroundColor: offlisted ? 'var(--color-danger-bg)' : 'var(--color-success-bg)' }}
                            >
                              {offlisted ? <><Icons.ToggleOff /> Offlisted</> : <><Icons.ToggleOn /> Listed</>}
                            </button>
                          </td>
                          <td>
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                onClick={() => openEditClinic(clinic)}
                                style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-overlay)', color: 'var(--color-text-primary)', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                              >
                                <Icons.Edit /> Edit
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
                  totalItems={filteredClinics.length}
                  pageSize={itemsPerPage}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </div>
        )}

        {/* ── ADS TAB ── */}
        {activeTab === 'ads' && (
          <div className="panel" style={{ flex: 1 }}>
            {filteredAds.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '80px 0', gap: '16px' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-brand-transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand)' }}>
                  <Icons.Ads />
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                    {searchQuery ? 'No advertisements matched your search.' : 'No advertisements yet.'}
                  </p>
                  <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    {searchQuery ? 'Try a different keyword.' : 'Click "Add Advertisement" to create the first promotion.'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: '29%' }}>Advertisement Details</th>
                        <th style={{ width: '11%' }}>Image URL</th>
                        <th style={{ width: '18%' }}>Target URL</th>
                        <th style={{ width: '18%' }}>Duration</th>
                        <th style={{ width: '130px', textAlign: 'center' }}>Status</th>
                        <th style={{ width: '100px', textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedAds.map(ad => (
                        <tr key={ad.id}>
                          <td>
                            <div style={{ fontWeight: '700', color: 'var(--color-text-primary)', marginBottom: '4px' }}>{ad.title}</div>
                            {ad.description && (
                              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {ad.description}
                              </div>
                            )}
                          </td>
                          <td>
                            {ad.imageUrl ? (
                              <a href={ad.imageUrl} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-brand)', fontSize: '12px', textDecoration: 'none', fontWeight: 600 }}>
                                <Icons.Image /> Preview
                              </a>
                            ) : <span style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>—</span>}
                          </td>
                          <td>
                            {ad.targetUrl ? (
                              <a href={ad.targetUrl} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-brand)', fontSize: '12px', textDecoration: 'none', fontWeight: 600, maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Icons.Link /> {ad.targetUrl.replace(/^https?:\/\//, '')}
                              </a>
                            ) : <span style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>—</span>}
                          </td>
                          <td>
                            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                              {ad.startDate || '—'} → {ad.endDate || '—'}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', width: '130px' }}>
                            <button
                              type="button"
                              onClick={() => handleToggleAdActive(ad)}
                              title={ad.isActive ? 'Click to deactivate' : 'Click to activate'}
                              style={{ border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '108px', padding: '6px 10px', borderRadius: 'var(--radius-sm)', color: ad.isActive ? 'var(--color-success)' : 'var(--color-text-muted)', fontWeight: 700, fontSize: '12px', backgroundColor: ad.isActive ? 'var(--color-success-bg)' : 'var(--color-overlay)' }}
                            >
                              {ad.isActive ? <><Icons.ToggleOn /> Active</> : <><Icons.ToggleOff /> Inactive</>}
                            </button>
                          </td>
                          <td>
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                onClick={() => openEditAd(ad)}
                                style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-overlay)', color: 'var(--color-text-primary)', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                              >
                                <Icons.Edit /> Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  currentPage={safePage}
                  totalItems={filteredAds.length}
                  pageSize={itemsPerPage}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </div>
        )}

        {/* ── USER ACCOUNTS TAB ── */}
        {activeTab === 'users' && (
          <UsersManager
            users={users}
            currentUserUid={user.uid}
            searchQuery={searchQuery}
            itemsPerPage={itemsPerPage}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
            Pagination={Pagination}
            Icons={Icons}
          />
        )}

        {/* ── SUBSCRIPTIONS TAB ── */}
        {activeTab === 'subscriptions' && (
          <SubscriptionsManager
            users={users}
            subscriptions={subscriptions}
            pets={pets}
            healthRecords={healthRecords}
            chatSessions={chatSessions}
            chatMessages={chatMessages}
            searchQuery={searchQuery}
            itemsPerPage={itemsPerPage}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
            Pagination={Pagination}
            Icons={Icons}
          />
        )}

        {/* ── PAYMENT HISTORY TAB ── */}
        {activeTab === 'payments' && (
          <PaymentsManager
            payments={payments}
            searchQuery={searchQuery}
            itemsPerPage={itemsPerPage}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
            Pagination={Pagination}
            Icons={Icons}
          />
        )}

        {/* ── ADMIN PROFILE TAB ── */}
        {activeTab === 'profile' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '24px', alignItems: 'start' }}>
            {/* Current Profile Overview Card */}
            <div className="panel" style={{ alignItems: 'center', textAlign: 'center', padding: '32px 24px' }}>
              <div style={{
                width: '88px',
                height: '88px',
                borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(135deg, #794B35 0%, #D88D59 100%)',
                color: '#FFF8F1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '32px',
                fontWeight: '800',
                marginBottom: '16px',
                boxShadow: 'var(--shadow-md)',
                overflow: 'hidden',
                border: '3px solid var(--color-border)'
              }}>
                {profileForm.photoURL || user.photoURL ? (
                  <img
                    src={profileForm.photoURL || user.photoURL}
                    alt={adminDisplayName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={e => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  adminInitial
                )}
              </div>

              <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                {adminDisplayName}
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontWeight: '500', marginBottom: '16px' }}>
                {user.email}
              </p>

              <span className="badge badge-moderate" style={{ padding: '6px 14px', fontSize: '11px' }}>
                Admin
              </span>

              <div className="detail-divider" style={{ width: '100%', margin: '24px 0 16px 0' }} />

              <div style={{ width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Account UID</div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-primary)', fontFamily: 'monospace', wordBreak: 'break-all', marginTop: '2px' }}>
                    {user.uid}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Portal Access</div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: '600', marginTop: '2px' }}>
                    Full Read & Write (Clinics, Ads)
                  </div>
                </div>
              </div>
            </div>

            {/* Update Profile Form Panel */}
            <div className="panel" style={{ padding: '32px' }}>
              <h3 className="panel-title" style={{ marginBottom: '6px', fontSize: '18px' }}>Update Profile Information</h3>
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '24px' }}>
                Modify your admin profile details or change your login credentials below.
              </p>

              {profileMessage.text && (
                <div style={{
                  backgroundColor: profileMessage.type === 'success' ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
                  border: `1px solid ${profileMessage.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)'}`,
                  borderRadius: 'var(--radius-sm)',
                  padding: '12px 16px',
                  marginBottom: '20px',
                  color: profileMessage.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontWeight: '600'
                }}>
                  {profileMessage.type === 'success' ? <Icons.Check /> : <Icons.Alert />}
                  <span>{profileMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleUpdateProfile}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Display Name</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. PawsCura Admin"
                      value={profileForm.displayName}
                      onChange={e => setProfileForm(f => ({ ...f, displayName: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="admin@pawscura.com"
                      required
                      value={profileForm.email}
                      onChange={e => setProfileForm(f => ({ ...f, email: e.target.value }))}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label className="form-label">
                      Profile Photo URL <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--color-text-muted)' }}>(optional)</span>
                    </label>
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://example.com/avatar.png"
                      value={profileForm.photoURL}
                      onChange={e => setProfileForm(f => ({ ...f, photoURL: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="detail-divider" style={{ margin: '24px 0' }} />

                <h4 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                  Security & Passcode
                </h4>
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '16px' }}>
                  Leave the new passcode fields blank if you do not wish to change your passcode. Your current passcode is required when changing your email or passcode.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">New Passcode</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="New passcode (min. 6 chars)"
                      value={profileForm.newPassword}
                      onChange={e => setProfileForm(f => ({ ...f, newPassword: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Confirm New Passcode</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Re-enter new passcode"
                      value={profileForm.confirmPassword}
                      onChange={e => setProfileForm(f => ({ ...f, confirmPassword: e.target.value }))}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label className="form-label">
                      Current Passcode <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--color-text-muted)' }}>(required to change email or passcode)</span>
                    </label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Enter your current passcode to verify changes"
                      value={profileForm.currentPassword}
                      onChange={e => setProfileForm(f => ({ ...f, currentPassword: e.target.value }))}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn-primary" disabled={profileSaving} style={{ minWidth: '150px' }}>
                    {profileSaving ? 'Updating...' : 'Save Profile Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* ══════════════════════════════════════════════════════════
          CLINIC MODAL — Add / Edit
      ══════════════════════════════════════════════════════════ */}
      {clinicModal.open && (
        <div className="modal-overlay" onClick={closeClinicModal}>
          <div className="modal-content" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeClinicModal}><Icons.Close /></button>
            <h3 className="modal-title">
              {clinicModal.mode === 'add' ? 'Add New Veterinary Clinic' : 'Edit Clinic Information'}
            </h3>

            <form onSubmit={handleSaveClinic}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Clinic Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. PetCare Animal Hospital"
                    required
                    value={clinicModal.data.name}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, name: e.target.value } }))}
                  />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Address</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. 123 Veterinary Lane, Manila"
                    value={clinicModal.data.address}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, address: e.target.value } }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="+63 123 123 1234"
                    value={clinicModal.data.phone}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, phone: e.target.value } }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="clinic@example.com"
                    value={clinicModal.data.email}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, email: e.target.value } }))}
                  />
                </div>

                {/* ── Primary Operating Schedule ── */}
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Operating Days</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Start Day</label>
                      <select
                        className="form-control"
                        value={clinicModal.data.startDay || 'Monday'}
                        onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, startDay: e.target.value } }))}
                      >
                        {WEEK_DAYS.map(day => <option key={day} value={day}>{day}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>End Day</label>
                      <select
                        className="form-control"
                        value={clinicModal.data.endDay || 'Friday'}
                        onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, endDay: e.target.value } }))}
                      >
                        {WEEK_DAYS.map(day => <option key={day} value={day}>{day}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Closed Days Selector */}
                  <div style={{ marginTop: '8px' }}>
                    <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Closed Days mid-week <span style={{ fontWeight: 400 }}>(e.g. Tuesday)</span></label>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {WEEK_DAYS.map(day => {
                        const isClosed = (clinicModal.data.closedDaysList || []).includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              const list = clinicModal.data.closedDaysList || [];
                              const next = isClosed ? list.filter(d => d !== day) : [...list, day];
                              setClinicModal(m => ({ ...m, data: { ...m.data, closedDaysList: next } }));
                            }}
                            style={{
                              padding: '6px 14px',
                              borderRadius: 'var(--radius-full)',
                              border: isClosed ? '2px solid var(--color-danger)' : '2px solid var(--color-border)',
                              backgroundColor: isClosed ? 'var(--color-danger)' : 'var(--color-canvas)',
                              color: isClosed ? '#ffffff' : 'var(--color-text-secondary)',
                              fontWeight: 600,
                              fontSize: '12px',
                              cursor: 'pointer',
                              fontFamily: 'var(--font-sans)',
                              transition: 'all 150ms ease',
                            }}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Open Time</label>
                  <input
                    type="time"
                    className="form-control"
                    value={clinicModal.data.openTime}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, openTime: e.target.value } }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Close Time</label>
                  <input
                    type="time"
                    className="form-control"
                    value={clinicModal.data.closeTime}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, closeTime: e.target.value } }))}
                  />
                </div>

                {/* ── Optional Secondary Schedule (e.g. Saturday / Weekend Hours) ── */}
                <div className="form-group" style={{ gridColumn: '1 / -1', marginTop: '4px' }}>
                  {!clinicModal.data.hasSecondarySchedule ? (
                    <button
                      type="button"
                      onClick={() => setClinicModal(m => ({ ...m, data: { ...m.data, hasSecondarySchedule: true } }))}
                      style={{
                        background: 'none',
                        border: '1px dashed var(--color-brand)',
                        color: 'var(--color-brand)',
                        padding: '8px 14px',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      + Add Weekend / Different Schedule (e.g., Sat 8am–12pm)
                    </button>
                  ) : (
                    <div style={{ padding: '14px', backgroundColor: 'var(--color-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand)', textTransform: 'uppercase' }}>Secondary / Weekend Schedule</span>
                        <button
                          type="button"
                          onClick={() => setClinicModal(m => ({ ...m, data: { ...m.data, hasSecondarySchedule: false } }))}
                          style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          ✕ Remove
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '10px' }}>
                        <div>
                          <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Start Day</label>
                          <select
                            className="form-control"
                            value={clinicModal.data.secondaryStartDay || 'Saturday'}
                            onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, secondaryStartDay: e.target.value } }))}
                          >
                            {WEEK_DAYS.map(day => <option key={day} value={day}>{day}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>End Day</label>
                          <select
                            className="form-control"
                            value={clinicModal.data.secondaryEndDay || 'Saturday'}
                            onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, secondaryEndDay: e.target.value } }))}
                          >
                            {WEEK_DAYS.map(day => <option key={day} value={day}>{day}</option>)}
                          </select>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div>
                          <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Open Time</label>
                          <input
                            type="time"
                            className="form-control"
                            value={clinicModal.data.secondaryOpenTime || '08:00'}
                            onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, secondaryOpenTime: e.target.value } }))}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Close Time</label>
                          <input
                            type="time"
                            className="form-control"
                            value={clinicModal.data.secondaryCloseTime || '12:00'}
                            onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, secondaryCloseTime: e.target.value } }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Hours preview */}
                {clinicModal.data.startDay && (
                  <div style={{ gridColumn: '1 / -1', padding: '10px 14px', backgroundColor: 'var(--color-brand-transparent)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border-strong)', fontSize: '13px', color: 'var(--color-brand)', fontWeight: 600 }}>
                    📅 {buildHoursString(clinicModal.data)}
                  </div>
                )}

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Pin Location on Map</label>
                  <MapPicker
                    latitude={clinicModal.data.latitude}
                    longitude={clinicModal.data.longitude}
                    onChange={(lat, lng) => setClinicModal(m => ({ ...m, data: { ...m.data, latitude: lat, longitude: lng } }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Latitude <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--color-text-muted)' }}>(optional)</span></label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    placeholder="e.g. 14.5995"
                    value={clinicModal.data.latitude}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, latitude: e.target.value } }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Longitude <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--color-text-muted)' }}>(optional)</span></label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    placeholder="e.g. 120.9842"
                    value={clinicModal.data.longitude}
                    onChange={e => setClinicModal(m => ({ ...m, data: { ...m.data, longitude: e.target.value } }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={closeClinicModal}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving} style={{ minWidth: '120px' }}>
                  {saving ? 'Saving...' : clinicModal.mode === 'add' ? 'Add Clinic' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          AD MODAL — Add / Edit
      ══════════════════════════════════════════════════════════ */}
      {adModal.open && (
        <div className="modal-overlay" onClick={closeAdModal}>
          <div className="modal-content" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeAdModal}><Icons.Close /></button>
            <h3 className="modal-title">
              {adModal.mode === 'add' ? 'Create New Advertisement' : 'Edit Advertisement'}
            </h3>

            <form onSubmit={handleSaveAd} noValidate>
              {adErrors.form && <div className="field-error" style={{ marginBottom: '12px' }}>{adErrors.form}</div>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Advertisement Title *</label>
                  <input
                    type="text"
                    className={`form-control ${adErrors.title ? 'input-error' : ''}`}
                    placeholder="e.g. Summer Pet Health Promo"
                    value={adModal.data.title}
                    onChange={e => {
                      setAdModal(m => ({ ...m, data: { ...m.data, title: e.target.value } }));
                      if (adErrors.title) setAdErrors(prev => ({ ...prev, title: '' }));
                    }}
                  />
                  {adErrors.title && <span className="field-error">{adErrors.title}</span>}
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Describe what the advertisement is about..."
                    style={{ resize: 'none', fontFamily: 'var(--font-sans)' }}
                    value={adModal.data.description}
                    onChange={e => setAdModal(m => ({ ...m, data: { ...m.data, description: e.target.value } }))}
                  />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Advertisement Image</label>
                  <label
                    className={`file-upload-box ${adErrors.imageUrl ? 'input-error' : ''}`}
                    tabIndex={0}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      disabled={adImageUploading}
                      onChange={handleAdImageUpload}
                      style={{ display: 'none' }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                      {adModal.data.imageUrl && !adImageUploading ? (
                        <img
                          src={adModal.data.imageUrl}
                          alt="Ad preview"
                          className="file-upload-thumb"
                        />
                      ) : (
                        <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-overlay)', color: 'var(--color-brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Icons.Image />
                        </div>
                      )}
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {adImageUploading
                            ? 'Uploading image to Cloudinary...'
                            : adModal.data.imageUrl
                            ? 'Image uploaded and ready'
                            : 'Select an image file to upload'}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                          {adImageUploading
                            ? 'Please wait a moment'
                            : adModal.data.imageUrl
                            ? 'Click to replace with a different image'
                            : 'Supports PNG, JPG, WEBP'}
                        </span>
                      </div>
                    </div>
                    <span className="file-upload-btn">
                      <Icons.Image />
                      {adImageUploading ? 'Uploading...' : adModal.data.imageUrl ? 'Change Image' : 'Choose Image'}
                    </span>
                  </label>
                  <input
                    type="url"
                    className={`form-control ${adErrors.imageUrl ? 'input-error' : ''}`}
                    style={{ marginTop: '8px' }}
                    placeholder="Or paste image URL (https://example.com/ad-banner.jpg)"
                    value={adModal.data.imageUrl}
                    onChange={e => {
                      setAdModal(m => ({ ...m, data: { ...m.data, imageUrl: e.target.value } }));
                      if (adErrors.imageUrl) setAdErrors(prev => ({ ...prev, imageUrl: '' }));
                    }}
                  />
                  {adErrors.imageUrl && <span className="field-error">{adErrors.imageUrl}</span>}
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Target URL <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--color-text-muted)' }}>(where it links to)</span></label>
                  <input
                    type="url"
                    className={`form-control ${adErrors.targetUrl ? 'input-error' : ''}`}
                    placeholder="https://example.com/promo"
                    value={adModal.data.targetUrl}
                    onChange={e => {
                      setAdModal(m => ({ ...m, data: { ...m.data, targetUrl: e.target.value } }));
                      if (adErrors.targetUrl) setAdErrors(prev => ({ ...prev, targetUrl: '' }));
                    }}
                  />
                  {adErrors.targetUrl && <span className="field-error">{adErrors.targetUrl}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Start Date</label>
                  <DatePicker
                    value={adModal.data.startDate}
                    placeholder="Select start date"
                    rangeStart={adModal.data.startDate}
                    rangeEnd={adModal.data.endDate}
                    allowClear
                    onChange={(val) => {
                      setAdModal(m => ({ ...m, data: { ...m.data, startDate: val } }));
                      if (adErrors.endDate) setAdErrors(prev => ({ ...prev, endDate: '' }));
                    }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">End Date</label>
                  <DatePicker
                    value={adModal.data.endDate}
                    placeholder="Select end date"
                    minDate={adModal.data.startDate || undefined}
                    rangeStart={adModal.data.startDate}
                    rangeEnd={adModal.data.endDate}
                    error={Boolean(adErrors.endDate)}
                    allowClear
                    onChange={(val) => {
                      setAdModal(m => ({ ...m, data: { ...m.data, endDate: val } }));
                      if (adErrors.endDate) setAdErrors(prev => ({ ...prev, endDate: '' }));
                    }}
                  />
                  {adErrors.endDate && <span className="field-error">{adErrors.endDate}</span>}
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Advertisement Type</label>
                  <select
                    className="form-control"
                    value={adModal.data.adType || 'rich_media'}
                    onChange={e => setAdModal(m => ({ ...m, data: { ...m.data, adType: e.target.value } }))}
                  >
                    <option value="rich_media">Rich Media (Banner + Spotlight Card)</option>
                    <option value="banner">Banner Only</option>
                  </select>
                </div>

                {/* Active toggle */}
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Active Status</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                    <label className="switch" style={{ flexShrink: 0 }}>
                      <input
                        type="checkbox"
                        checked={adModal.data.isActive}
                        onChange={e => setAdModal(m => ({ ...m, data: { ...m.data, isActive: e.target.checked } }))}
                      />
                      <span className="slider" />
                    </label>
                    <span style={{ fontSize: '13px', color: adModal.data.isActive ? 'var(--color-success)' : 'var(--color-text-muted)', fontWeight: 600 }}>
                      {adModal.data.isActive ? 'Advertisement is Active (visible in app)' : 'Advertisement is Inactive (hidden from app)'}
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary" onClick={closeAdModal}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving || adImageUploading} style={{ minWidth: '120px' }}>
                  {adImageUploading ? 'Uploading Image...' : saving ? 'Saving...' : adModal.mode === 'add' ? 'Create Advertisement' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
