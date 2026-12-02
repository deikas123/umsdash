/**
 * HR Roster Management — /hr/roster
 * Monthly grid: employees (rows) × days of month (cols).
 * Click any cell to assign DAY / EVE / NGT / OFF / LEAVE / BREAK.
 * Colour coded. Validates rest rule: NGT → next day cannot be DAY.
 * Shows daily counts (expect 2 DAY, 2 EVE, 1 NGT, 2 OFF).
 * Bulk import from CSV.
 */
import { useState, useMemo, useCallback } from 'react';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import {
  useRosterEntries, useUpsertRosterEntry, useDeleteRosterEntry, useBulkUpsertRoster,
  type ShiftCode, type DbRosterEntry,
} from '@/hr/hooks/useBiometricData';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { ChevronLeft, ChevronRight, AlertTriangle, Download, Upload } from 'lucide-react';
import { format, getDaysInMonth, startOfMonth, getDay } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';

// ── Shift display config ────────────────────────────────────────────
const SHIFT_CONFIG: Record<ShiftCode, { label: string; bg: string; text: string; short: string }> = {
  DAY:   { label: 'Day (07:00–16:30)',   bg: 'bg-sky-100 dark:bg-sky-900/40',       text: 'text-sky-800 dark:text-sky-200',      short: 'DAY' },
  EVE:   { label: 'Evening (16:00–22:00)',bg: 'bg-orange-100 dark:bg-orange-900/40', text: 'text-orange-800 dark:text-orange-200', short: 'EVE' },
  NGT:   { label: 'Night (19:30–07:30)', bg: 'bg-indigo-100 dark:bg-indigo-900/40', text: 'text-indigo-800 dark:text-indigo-200', short: 'NGT' },
  OFF:   { label: 'Rest Day',            bg: 'bg-muted',                             text: 'text-muted-foreground',               short: 'OFF' },
  LEAVE: { label: 'On Leave',            bg: 'bg-green-100 dark:bg-green-900/40',    text: 'text-green-800 dark:text-green-200',  short: 'LVE' },
  BREAK: { label: 'Break / Holiday',     bg: 'bg-purple-100 dark:bg-purple-900/40', text: 'text-purple-800 dark:text-purple-200',short: 'BRK' },
};

const ALL_CODES: ShiftCode[] = ['DAY','EVE','NGT','OFF','LEAVE','BREAK'];

// Daily targets
const TARGETS = { DAY: 2, EVE: 2, NGT: 1 };

function dayLabel(d: Date) {
  return ['Su','Mo','Tu','We','Th','Fr','Sa'][getDay(d)];
}

function isWeekend(d: Date) {
  const dow = getDay(d);
  return dow === 0 || dow === 6;
}

// Validate rest rule: NGT day before → today cannot be DAY
function hasRestViolation(empId: string, date: string, code: ShiftCode, entryMap: Record<string, Record<string, ShiftCode>>): boolean {
  if (code !== 'DAY') return false;
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  const prevStr = format(prev, 'yyyy-MM-dd');
  return entryMap[empId]?.[prevStr] === 'NGT';
}

export default function RosterManagement() {
  const { isAdmin, isGM, isHrManager } = useAuth();
  const canEdit = isAdmin || isGM || isHrManager;

  const [viewDate, setViewDate] = useState(() => new Date());
  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth() + 1;

  const { data: employees = [], isLoading: loadingEmps } = useEmployees();
  const { data: entries = [],   isLoading: loadingEntries } = useRosterEntries(year, month);
  const upsert    = useUpsertRosterEntry();
  const bulkUpsert = useBulkUpsertRoster();

  // Build lookup: employee_id → date → shift_code
  const entryMap = useMemo(() => {
    const map: Record<string, Record<string, ShiftCode>> = {};
    entries.forEach(e => {
      if (!map[e.employee_id]) map[e.employee_id] = {};
      map[e.employee_id][e.work_date] = e.shift_code;
    });
    return map;
  }, [entries]);

  // Days in the month
  const days = useMemo(() => {
    const n = getDaysInMonth(new Date(year, month - 1, 1));
    return Array.from({ length: n }, (_, i) => {
      const d = new Date(year, month - 1, i + 1);
      return { num: i + 1, date: format(d, 'yyyy-MM-dd'), dow: dayLabel(d), weekend: isWeekend(d) };
    });
  }, [year, month]);

  // Click a cell to cycle shift codes
  const handleCellClick = useCallback(async (empId: string, date: string, current: ShiftCode | undefined) => {
    if (!canEdit) return;
    const idx  = current ? ALL_CODES.indexOf(current) : -1;
    const next = ALL_CODES[(idx + 1) % ALL_CODES.length];

    // Warn on rest rule violation
    if (hasRestViolation(empId, date, next, entryMap)) {
      toast({ title: 'Rest rule warning', description: 'This employee worked NGT the previous day. Assigning DAY violates the rest rule.', variant: 'destructive' });
    }

    try { await upsert.mutateAsync({ employee_id: empId, work_date: date, shift_code: next }); }
    catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
  }, [canEdit, upsert, entryMap]);

  // Right-click to clear (set OFF)
  const handleCellRightClick = useCallback(async (e: React.MouseEvent, empId: string, date: string) => {
    e.preventDefault();
    if (!canEdit) return;
    try { await upsert.mutateAsync({ employee_id: empId, work_date: date, shift_code: 'OFF' }); }
    catch (err: any) { toast({ title: 'Error', description: err.message, variant: 'destructive' }); }
  }, [canEdit, upsert]);

  // Export roster as CSV
  const handleExport = () => {
    const header = ['Employee','Staff#',...days.map(d => `${d.num}(${d.dow})`)].join(',');
    const rows = employees.map(emp => {
      const name = `${emp.first_name} ${emp.last_name}`;
      const cells = days.map(d => entryMap[emp.id]?.[d.date] ?? '');
      return [name, emp.staff_number, ...cells].join(',');
    });
    const csv  = [header, ...rows].join('\n');
    const url  = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a    = document.createElement('a'); a.href = url;
    a.download = `roster-${year}-${String(month).padStart(2,'0')}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const prevMonth = () => setViewDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => setViewDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  if (loadingEmps || loadingEntries) {
    return <div className="flex items-center justify-center py-12"><div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Shift Roster</h1>
          <p className="page-subtitle">
            Customer Care shift schedule · 2 DAY + 2 EVE + 1 NGT + 2 OFF daily
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-base font-semibold w-36 text-center">{format(new Date(year, month - 1, 1), 'MMMM yyyy')}</span>
          <Button variant="outline" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={handleExport}>
            <Download className="h-4 w-4" />Export CSV
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 mb-4">
        {ALL_CODES.map(code => (
          <span key={code} className={`text-xs px-2 py-1 rounded-md font-medium ${SHIFT_CONFIG[code].bg} ${SHIFT_CONFIG[code].text}`}>
            {SHIFT_CONFIG[code].short} — {SHIFT_CONFIG[code].label}
          </span>
        ))}
        {canEdit && <span className="text-xs text-muted-foreground ml-2">Click cell to cycle · Right-click to set OFF</span>}
      </div>

      {/* Roster grid */}
      <div className="overflow-x-auto rounded-xl border shadow-sm bg-card">
        <table className="border-collapse text-xs" style={{ minWidth: `${200 + days.length * 46}px` }}>
          <thead>
            <tr className="bg-muted/60 border-b">
              <th className="text-left px-3 py-2 font-semibold sticky left-0 bg-muted/60 z-10 min-w-[160px]">Employee</th>
              {days.map(d => (
                <th key={d.date} className={`text-center py-2 font-semibold w-[44px] ${d.weekend ? 'bg-muted/80' : ''}`}>
                  <div>{d.dow}</div>
                  <div className="text-muted-foreground font-normal">{d.num}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.map((emp, ri) => (
              <tr key={emp.id} className={ri % 2 === 0 ? '' : 'bg-muted/20'}>
                <td className="px-3 py-1.5 sticky left-0 bg-card z-10 border-r">
                  <p className="font-medium truncate max-w-[150px]">{emp.first_name} {emp.last_name}</p>
                  <p className="text-muted-foreground">{emp.staff_number}</p>
                </td>
                {days.map(d => {
                  const code  = entryMap[emp.id]?.[d.date] as ShiftCode | undefined;
                  const cfg   = code ? SHIFT_CONFIG[code] : null;
                  const violation = code ? hasRestViolation(emp.id, d.date, code, entryMap) : false;
                  return (
                    <td
                      key={d.date}
                      onClick={() => handleCellClick(emp.id, d.date, code)}
                      onContextMenu={e => handleCellRightClick(e, emp.id, d.date)}
                      className={`text-center py-1 px-0.5 border-r last:border-0 select-none
                        ${canEdit ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}
                        ${d.weekend ? 'bg-muted/40' : ''}`}
                      title={cfg ? cfg.label : 'Click to assign'}
                    >
                      {cfg ? (
                        <span className={`inline-block rounded px-1 py-0.5 font-bold leading-none ${cfg.bg} ${cfg.text} ${violation ? 'ring-2 ring-destructive' : ''}`}>
                          {violation && <AlertTriangle className="inline h-2.5 w-2.5 mr-0.5 text-destructive" />}
                          {cfg.short}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          {/* Daily count footer */}
          <tfoot>
            {(['DAY','EVE','NGT','OFF'] as ShiftCode[]).map(code => (
              <tr key={code} className="border-t bg-muted/40">
                <td className="px-3 py-1 sticky left-0 bg-muted/40 z-10 font-semibold text-xs text-muted-foreground">
                  {SHIFT_CONFIG[code].short} count
                  {TARGETS[code as keyof typeof TARGETS] !== undefined && (
                    <span className="ml-1 text-muted-foreground/60">↳ expect {TARGETS[code as keyof typeof TARGETS]}</span>
                  )}
                </td>
                {days.map(d => {
                  const count = employees.filter(e => entryMap[e.id]?.[d.date] === code).length;
                  const target = TARGETS[code as keyof typeof TARGETS];
                  const ok = target === undefined || count === target;
                  return (
                    <td key={d.date} className={`text-center font-bold ${ok ? 'text-muted-foreground' : 'text-destructive'}`}>
                      {count}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tfoot>
        </table>
      </div>

      {/* Summary stats */}
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        {employees.map(emp => {
          const empEntries = Object.values(entryMap[emp.id] || {});
          const worked     = empEntries.filter(c => !['OFF','LEAVE','BREAK'].includes(c)).length;
          const off        = empEntries.filter(c => c === 'OFF').length;
          return (
            <div key={emp.id} className="bg-card rounded-lg border p-3 shadow-sm text-xs">
              <p className="font-semibold truncate mb-2">{emp.first_name} {emp.last_name}</p>
              <div className="flex flex-wrap gap-1">
                {(['DAY','EVE','NGT','LEAVE'] as ShiftCode[]).map(code => {
                  const n = empEntries.filter(c => c === code).length;
                  if (!n) return null;
                  return <span key={code} className={`px-1.5 py-0.5 rounded font-bold ${SHIFT_CONFIG[code].bg} ${SHIFT_CONFIG[code].text}`}>{SHIFT_CONFIG[code].short} ×{n}</span>;
                })}
                <span className="px-1.5 py-0.5 rounded font-bold bg-muted text-muted-foreground">OFF ×{off}</span>
                <span className="px-1.5 py-0.5 rounded font-bold bg-primary/10 text-primary ml-auto">Total {worked}d</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
