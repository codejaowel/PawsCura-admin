import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseDateStr(str) {
  if (!str || typeof str !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const test = new Date(year, month - 1, day);
  if (test.getFullYear() !== year || test.getMonth() !== month - 1 || test.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function formatDateKey(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(str) {
  const parsed = parseDateStr(str);
  if (!parsed) return '';
  return `${SHORT_MONTHS[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}

function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function buildCalendarDays(viewYear, viewMonth) {
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
  const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
  const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
  const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
  const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;

  const cells = [];

  for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    cells.push({
      year: prevYear,
      month: prevMonth,
      day,
      key: formatDateKey(prevYear, prevMonth, day),
      outside: true,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      year: viewYear,
      month: viewMonth,
      day,
      key: formatDateKey(viewYear, viewMonth, day),
      outside: false,
    });
  }

  const remaining = 42 - cells.length;
  for (let day = 1; day <= remaining; day += 1) {
    cells.push({
      year: nextYear,
      month: nextMonth,
      day,
      key: formatDateKey(nextYear, nextMonth, day),
      outside: true,
    });
  }

  return cells;
}

export default function DatePicker({
  value = '',
  onChange,
  placeholder = 'Select date',
  error = false,
  minDate,
  rangeStart,
  rangeEnd,
  allowClear = true,
  disabled = false,
}) {
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const today = getTodayParts();
  const todayKey = formatDateKey(today.year, today.month, today.day);
  const parsedValue = parseDateStr(value);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsedValue?.year || today.year);
  const [viewMonth, setViewMonth] = useState(parsedValue?.month || today.month);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 292;
    const popoverHeight = popoverRef.current?.offsetHeight || 348;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < popoverHeight + 12 && rect.top > spaceBelow;

    const top = openAbove
      ? Math.max(12, rect.top - popoverHeight - 6)
      : Math.max(12, Math.min(window.innerHeight - popoverHeight - 12, rect.bottom + 6));
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));

    setCoords({ top, left });
  }, []);

  const handleOpenToggle = () => {
    if (disabled) return;
    if (!open) {
      const anchor = parseDateStr(value) || parseDateStr(minDate) || today;
      setViewYear(anchor.year);
      setViewMonth(anchor.month);
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return undefined;

    const rafId = requestAnimationFrame(updatePosition);

    const handleOutsideMouseDown = (e) => {
      if (triggerRef.current?.contains(e.target) || popoverRef.current?.contains(e.target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectKey = (dateKey) => {
    if (minDate && dateKey < minDate) return;
    onChange?.(dateKey);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setOpen(false);
  };

  const selectedYear = parsedValue?.year || today.year;
  const minYear = Math.min(today.year - 5, selectedYear - 2, viewYear);
  const maxYear = Math.max(today.year + 10, selectedYear + 2, viewYear);
  const yearOptions = [];
  for (let y = minYear; y <= maxYear; y += 1) {
    yearOptions.push(y);
  }

  const normalizedRangeStart = rangeStart && rangeEnd && rangeStart <= rangeEnd ? rangeStart : null;
  const normalizedRangeEnd = rangeStart && rangeEnd && rangeStart <= rangeEnd ? rangeEnd : null;
  const displayLabel = formatDisplayDate(value);
  const cells = buildCalendarDays(viewYear, viewMonth);
  const todayDisabled = Boolean(minDate && todayKey < minDate);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleOpenToggle}
        className={`form-control date-picker-trigger ${open ? 'is-open' : ''} ${error ? 'input-error' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="date-picker-trigger-main">
          <svg
            className="date-picker-icon"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span className={displayLabel ? 'date-picker-value' : 'date-picker-placeholder'}>
            {displayLabel || placeholder}
          </span>
        </span>

        <span className="date-picker-trigger-actions">
          {allowClear && displayLabel && !disabled && (
            <>
              <span
                role="button"
                tabIndex={0}
                className="date-picker-clear"
                title="Clear date"
                aria-label="Clear date"
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleClear(e);
                  }
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ display: 'block' }}
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </span>
              <span className="date-picker-divider" aria-hidden="true" />
            </>
          )}
          <svg
            className={`date-picker-chevron ${open ? 'is-open' : ''}`}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="date-picker-popover"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            role="dialog"
            aria-label="Choose date"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="date-picker-header">
              <button
                type="button"
                className="date-picker-nav-btn"
                onClick={handlePrevMonth}
                aria-label="Previous month"
              >
                ‹
              </button>

              <div className="date-picker-selects">
                <select
                  className="date-picker-select"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  aria-label="Select month"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx + 1}>{name}</option>
                  ))}
                </select>
                <select
                  className="date-picker-select date-picker-year-select"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  aria-label="Select year"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="date-picker-nav-btn"
                onClick={handleNextMonth}
                aria-label="Next month"
              >
                ›
              </button>
            </div>

            <div className="date-picker-body">
              <div className="date-picker-weekdays">
                {WEEKDAYS.map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>

              <div className="date-picker-grid">
                {cells.map((cell) => {
                  const isSelected = cell.key === value;
                  const isToday = cell.key === todayKey;
                  const isDisabled = Boolean(minDate && cell.key < minDate);
                  const isInRange = Boolean(
                    normalizedRangeStart &&
                    normalizedRangeEnd &&
                    cell.key > normalizedRangeStart &&
                    cell.key < normalizedRangeEnd
                  );

                  const cls = [
                    'date-picker-day',
                    cell.outside ? 'is-outside' : '',
                    isToday ? 'is-today' : '',
                    isInRange ? 'is-in-range' : '',
                    isSelected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={isDisabled}
                      className={cls}
                      onClick={() => handleSelectKey(cell.key)}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="date-picker-footer">
              <button
                type="button"
                className="date-picker-footer-btn"
                disabled={todayDisabled}
                onClick={() => handleSelectKey(todayKey)}
              >
                Today
              </button>
              {allowClear && value ? (
                <button
                  type="button"
                  className="date-picker-footer-btn is-muted"
                  onClick={handleClear}
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  className="date-picker-footer-btn is-muted"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
