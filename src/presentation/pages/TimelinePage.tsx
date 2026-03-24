import {
  useMemo,
  useRef,
  useState,
  useEffect,
  useCallback,
  type KeyboardEvent,
} from 'react';
import {
  addDays,
  format,
  differenceInDays,
  startOfDay,
  isToday,
  getWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useApp } from '../context/AppContext';
import type { Contract } from '../../domain/entities/Contract';
import type { Client } from '../../domain/entities/Client';
import type { Container } from '../../domain/entities/Container';
import type { ContainerType } from '../../domain/entities/ContainerType';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronUp,
  CalendarCheck,
  Filter,
} from 'lucide-react';

// ─── Zoom configuration ────────────────────────────────────────────────────
interface ZoomLevel {
  dayW: number;      // px per day
  days: number;      // total window days
  header: 'month' | 'week' | 'day' | 'day-named';
  label: string;
}

const ZOOM_LEVELS: ZoomLevel[] = [
  { dayW: 12, days: 180, header: 'month',     label: '6M' },
  { dayW: 20, days: 120, header: 'week',      label: '4M' },
  { dayW: 32, days: 90,  header: 'day',       label: '3M' },
  { dayW: 52, days: 60,  header: 'day',       label: '2M' },
  { dayW: 80, days: 35,  header: 'day-named', label: '5S' },
];

const LABEL_W  = 180;
const ROW_H    = 48;
const GROUP_H  = 36;
const HEADER_H = 60; // month row + day/week row

// ─── Colour helpers ────────────────────────────────────────────────────────
const CONTRACT_STYLE = {
  ACTIVE:    { bg: '#7c3aed', stripe: '#6d28d9', text: '#fff', border: '#5b21b6' },
  COMPLETED: { bg: '#6b7280', stripe: '#4b5563', text: '#fff', border: '#374151' },
};

function alphaHex(hex: string, alpha: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ─── Types ─────────────────────────────────────────────────────────────────
interface Block {
  contract: Contract;
  client:   Client | undefined;
  left:     number;
  width:    number;
  style:    { bg: string; stripe: string; text: string; border: string };
  clampedLeft:  boolean;
  clampedRight: boolean;
  unitValue: number;
}

interface DetailPane {
  contract:  Contract;
  client:    Client | undefined;
  container: Container;
  type:      ContainerType | undefined;
  unitValue: number;
}

// ─── Main component ────────────────────────────────────────────────────────
export function TimelinePage() {
  const { containers, contracts, clients, containerTypes } = useApp();

  const [zoomIdx,      setZoomIdx]      = useState(2);
  const [windowStart,  setWindowStart]  = useState(() => addDays(startOfDay(new Date()), -14));
  const [collapsed,    setCollapsed]    = useState<Record<string, boolean>>({});
  const [filterTypeId, setFilterTypeId] = useState('');
  const [showOnlyActive, setShowOnlyActive] = useState(false);
  const [detail,       setDetail]       = useState<DetailPane | null>(null);
  const [showFilters,  setShowFilters]  = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => startOfDay(new Date()), []);
  const zoom  = ZOOM_LEVELS[zoomIdx];
  const { dayW, days: totalDays } = zoom;
  const windowEnd = useMemo(() => addDays(windowStart, totalDays), [windowStart, totalDays]);

  // ── Auto-scroll to today on mount ────────────────────────────────────────
  useEffect(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      const todayX = differenceInDays(today, windowStart) * dayW;
      const target = todayX - el.clientWidth / 2 + LABEL_W;
      el.scrollLeft = Math.max(0, target);
    });
  // Only on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Re-scroll to today when zoom changes ─────────────────────────────────
  const prevZoomRef = useRef(zoomIdx);
  useEffect(() => {
    if (prevZoomRef.current === zoomIdx) return;
    prevZoomRef.current = zoomIdx;
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      const todayX = differenceInDays(today, windowStart) * dayW;
      const target = todayX - el.clientWidth / 2 + LABEL_W;
      el.scrollLeft = Math.max(0, target);
    });
  }, [zoomIdx, today, windowStart, dayW]);

  // ── Keyboard navigation ───────────────────────────────────────────────────
  const handleKey = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft')  shiftWindow(-7);
    if (e.key === 'ArrowRight') shiftWindow(7);
    if (e.key === '+' || e.key === '=') setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1));
    if (e.key === '-')                  setZoomIdx((z) => Math.max(0, z - 1));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Days array ────────────────────────────────────────────────────────────
  const days = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDays(windowStart, i)),
    [windowStart, totalDays],
  );

  // ── Visible containers, grouped by type ──────────────────────────────────
  const groups = useMemo(() => {
    const base = containers
      .filter((c) => c.status !== 'MAINTENANCE')
      .filter((c) => !filterTypeId || c.typeId === filterTypeId);

    return containerTypes
      .map((type) => ({
        type,
        items: base
          .filter((c) => c.typeId === type.id)
          .sort((a, b) => a.serialNumber.localeCompare(b.serialNumber)),
      }))
      .filter((g) => g.items.length > 0);
  }, [containers, containerTypes, filterTypeId]);

  // ── Build blocks per container ────────────────────────────────────────────
  const blocksByContainer = useMemo(() => {
    const map: Record<string, Block[]> = {};

    for (const g of groups) {
      for (const c of g.items) map[c.id] = [];
    }

    for (const contract of contracts) {
      if (contract.status === 'CANCELLED') continue;
      if (showOnlyActive && contract.status !== 'ACTIVE') continue;

      const cStart = startOfDay(new Date(contract.startDate));
      const cEnd   = startOfDay(new Date(contract.expectedEndDate));
      if (cEnd < windowStart || cStart > windowEnd) continue;

      const client = clients.find((c) => c.id === contract.clientId);
      const style  = CONTRACT_STYLE[contract.status as keyof typeof CONTRACT_STYLE]
        ?? CONTRACT_STYLE.ACTIVE;

      const clampedStart = cStart < windowStart ? windowStart : cStart;
      const clampedEnd   = cEnd   > windowEnd   ? windowEnd   : cEnd;

      const leftDays  = differenceInDays(clampedStart, windowStart);
      const widthDays = differenceInDays(clampedEnd, clampedStart);
      if (widthDays <= 0) continue;

      for (const item of contract.items) {
        if (!map[item.containerId]) continue;
        map[item.containerId].push({
          contract,
          client,
          left:         leftDays  * dayW,
          width:        widthDays * dayW,
          style,
          clampedLeft:  cStart < windowStart,
          clampedRight: cEnd   > windowEnd,
          unitValue:    item.unitValue,
        });
      }
    }
    return map;
  }, [groups, contracts, clients, windowStart, windowEnd, dayW, showOnlyActive]);

  // ── Utilisation per container (% of window days rented) ──────────────────
  const utilByContainer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, blocks] of Object.entries(blocksByContainer)) {
      const rentedDays = blocks.reduce((s, b) => s + b.width / dayW, 0);
      map[id] = Math.min(1, rentedDays / totalDays);
    }
    return map;
  }, [blocksByContainer, dayW, totalDays]);

  // ── Today needle position ─────────────────────────────────────────────────
  const todayX = differenceInDays(today, windowStart) * dayW;
  const todayInView = todayX >= 0 && todayX <= totalDays * dayW;

  function shiftWindow(d: number) {
    setWindowStart((prev) => addDays(prev, d));
  }

  function goToToday() {
    setWindowStart(addDays(today, -Math.floor(totalDays * 0.15)));
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      const todayX2 = differenceInDays(today, addDays(today, -Math.floor(totalDays * 0.15))) * dayW;
      el.scrollLeft = todayX2 - el.clientWidth / 2 + LABEL_W;
    });
  }

  function toggleGroup(typeId: string) {
    setCollapsed((prev) => ({ ...prev, [typeId]: !prev[typeId] }));
  }

  function openDetail(block: Block, container: Container) {
    const type = containerTypes.find((t) => t.id === container.typeId);
    setDetail({ contract: block.contract, client: block.client, container, type, unitValue: block.unitValue });
  }

  // ── Month segments for the header ─────────────────────────────────────────
  const monthSegments = useMemo(() => {
    const segs: { label: string; left: number; width: number }[] = [];
    let cur = '', start = 0;
    days.forEach((day, i) => {
      const m = format(day, 'MMMM yyyy', { locale: ptBR });
      if (m !== cur) {
        if (cur) segs.push({ label: cur, left: start * dayW, width: (i - start) * dayW });
        cur = m; start = i;
      }
    });
    if (cur) segs.push({ label: cur, left: start * dayW, width: (days.length - start) * dayW });
    return segs;
  }, [days, dayW]);

  // ── Week segments ─────────────────────────────────────────────────────────
  const weekSegments = useMemo(() => {
    if (zoom.header !== 'week') return [];
    const segs: { label: string; left: number }[] = [];
    let lastWeek = -1;
    days.forEach((day, i) => {
      const w = getWeek(day, { weekStartsOn: 1 });
      if (w !== lastWeek) {
        segs.push({ label: `S${w}`, left: i * dayW });
        lastWeek = w;
      }
    });
    return segs;
  }, [days, dayW, zoom.header]);

  const totalWidth = LABEL_W + totalDays * dayW;

  return (
    <div
      className="flex gap-4 h-full"
      onKeyDown={handleKey}
      tabIndex={0}
      style={{ height: 'calc(100vh - 112px)', outline: 'none' }}
    >
      {/* ── Main panel ─────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-hidden">

        {/* Toolbar */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 flex flex-wrap items-center gap-3 shrink-0">

          {/* Navigation */}
          <div className="flex items-center gap-1">
            <NavBtn onClick={() => shiftWindow(-totalDays)}><ChevronsLeft size={14} /></NavBtn>
            <NavBtn onClick={() => shiftWindow(-7)}><ChevronLeft size={14} /></NavBtn>
            <button
              onClick={goToToday}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <CalendarCheck size={13} />
              Hoje
            </button>
            <NavBtn onClick={() => shiftWindow(7)}><ChevronRight size={14} /></NavBtn>
            <NavBtn onClick={() => shiftWindow(totalDays)}><ChevronsRight size={14} /></NavBtn>
          </div>

          {/* Period label */}
          <span className="text-sm text-gray-600 font-medium hidden sm:block">
            {format(windowStart, "dd 'de' MMM", { locale: ptBR })}
            {' – '}
            {format(windowEnd, "dd 'de' MMM yyyy", { locale: ptBR })}
          </span>

          {/* Zoom */}
          <div className="flex items-center gap-1 ml-auto">
            {ZOOM_LEVELS.map((z, i) => (
              <button
                key={i}
                onClick={() => setZoomIdx(i)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  i === zoomIdx
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                {z.label}
              </button>
            ))}
            <div className="w-px h-5 bg-gray-200 mx-1" />
            <NavBtn onClick={() => setZoomIdx((z) => Math.max(0, z - 1))} disabled={zoomIdx === 0}>
              <ZoomOut size={14} />
            </NavBtn>
            <NavBtn onClick={() => setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1))} disabled={zoomIdx === ZOOM_LEVELS.length - 1}>
              <ZoomIn size={14} />
            </NavBtn>
          </div>

          {/* Filters toggle */}
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              showFilters || filterTypeId || showOnlyActive
                ? 'border-violet-300 bg-violet-50 text-violet-700'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Filter size={13} />
            Filtros
            {(filterTypeId || showOnlyActive) && (
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            )}
          </button>
        </div>

        {/* Filter bar */}
        {showFilters && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 flex flex-wrap gap-4 items-center shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500">Tipo:</span>
              <select
                value={filterTypeId}
                onChange={(e) => setFilterTypeId(e.target.value)}
                className="text-sm rounded-lg border border-gray-200 px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-violet-400"
              >
                <option value="">Todos</option>
                {containerTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
              <input
                type="checkbox"
                checked={showOnlyActive}
                onChange={(e) => setShowOnlyActive(e.target.checked)}
                className="accent-violet-600"
              />
              Somente contratos ativos
            </label>
            {/* Legend */}
            <div className="ml-auto flex items-center gap-4">
              <LegendItem color={CONTRACT_STYLE.ACTIVE.bg}    label="Ativo" />
              <LegendItem color={CONTRACT_STYLE.COMPLETED.bg} label="Concluído" />
              <LegendItem color="#f3f4f6" label="Disponível" border />
            </div>
          </div>
        )}

        {/* Timeline grid */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex-1 overflow-hidden relative">
          <div
            ref={scrollRef}
            className="overflow-auto timeline-scroll w-full h-full"
          >
            <div style={{ width: totalWidth, position: 'relative', minHeight: '100%' }}>

              {/* ── Sticky header ───────────────────────────────────────── */}
              <div style={{
                position: 'sticky', top: 0, zIndex: 20,
                height: HEADER_H, display: 'flex',
                backgroundColor: '#fff',
                borderBottom: '2px solid #e5e7eb',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              }}>
                {/* Corner cell */}
                <div style={{
                  width: LABEL_W, minWidth: LABEL_W,
                  borderRight: '1px solid #e5e7eb',
                  display: 'flex', alignItems: 'center',
                  padding: '0 14px',
                  position: 'sticky', left: 0,
                  backgroundColor: '#fff', zIndex: 25,
                }}>
                  <div>
                    <p style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Contêiner
                    </p>
                    <p style={{ fontSize: 10, color: '#9ca3af', marginTop: 2 }}>
                      {groups.reduce((s, g) => s + g.items.length, 0)} unidades
                    </p>
                  </div>
                </div>

                {/* Time header */}
                <div style={{ position: 'relative', flex: 1 }}>
                  {/* Month row */}
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 28, backgroundColor: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                    {monthSegments.map((seg, i) => (
                      <div key={i} style={{
                        position: 'absolute', left: seg.left, width: seg.width,
                        height: '100%', overflow: 'hidden',
                        borderLeft: i > 0 ? '1px solid #d1d5db' : 'none',
                        display: 'flex', alignItems: 'center', paddingLeft: 10,
                      }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#374151', textTransform: 'capitalize', whiteSpace: 'nowrap' }}>
                          {seg.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Day / week row */}
                  <div style={{ position: 'absolute', top: 28, left: 0, right: 0, height: 32, display: 'flex' }}>
                    {zoom.header === 'week' ? (
                      weekSegments.map((seg, i) => (
                        <div key={i} style={{
                          position: 'absolute', left: seg.left,
                          height: '100%', display: 'flex', alignItems: 'center', paddingLeft: 6,
                          borderLeft: '1px solid #e5e7eb',
                        }}>
                          <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 500 }}>{seg.label}</span>
                        </div>
                      ))
                    ) : zoom.header === 'month' ? null : (
                      days.map((day, i) => {
                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                        const isMonStart = day.getDate() === 1;
                        const _isToday = isToday(day);
                        return (
                          <div key={i} style={{
                            width: dayW, minWidth: dayW, flexShrink: 0,
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center',
                            borderLeft: isMonStart ? '2px solid #d1d5db' : '1px solid #f3f4f6',
                            backgroundColor: _isToday ? '#ede9fe' : isWeekend ? '#f9fafb' : 'transparent',
                          }}>
                            {zoom.header === 'day-named' && dayW >= 60 && (
                              <span style={{ fontSize: 9, color: isWeekend ? '#d1d5db' : '#9ca3af', fontWeight: 500, lineHeight: 1.2, textTransform: 'uppercase' }}>
                                {format(day, 'eee', { locale: ptBR }).slice(0, 3)}
                              </span>
                            )}
                            <span style={{
                              fontSize: 11,
                              fontWeight: _isToday ? 800 : isWeekend ? 400 : 500,
                              color: _isToday ? '#6d28d9' : isWeekend ? '#cbd5e1' : '#6b7280',
                            }}>
                              {format(day, 'd')}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Today needle top marker */}
                  {todayInView && (
                    <div style={{
                      position: 'absolute', left: todayX, top: 0,
                      width: 2, height: HEADER_H,
                      backgroundColor: '#7c3aed',
                      zIndex: 15, pointerEvents: 'none',
                    }}>
                      <div style={{
                        position: 'absolute', top: 4, left: '50%', transform: 'translateX(-50%)',
                        backgroundColor: '#7c3aed', color: '#fff',
                        fontSize: 9, fontWeight: 700, borderRadius: 4,
                        padding: '1px 5px', whiteSpace: 'nowrap',
                      }}>
                        HOJE
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Rows by group ─────────────────────────────────────────── */}
              {groups.map((group) => {
                const isCollapsed = !!collapsed[group.type.id];
                const typeColor   = group.type.color;

                return (
                  <div key={group.type.id}>
                    {/* Group header */}
                    <div
                      onClick={() => toggleGroup(group.type.id)}
                      style={{
                        display: 'flex', height: GROUP_H,
                        backgroundColor: '#f8f7ff',
                        borderBottom: '1px solid #e5e7eb',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      {/* Group label (sticky) */}
                      <div style={{
                        width: LABEL_W, minWidth: LABEL_W,
                        borderRight: '1px solid #e5e7eb',
                        display: 'flex', alignItems: 'center',
                        padding: '0 12px', gap: 8,
                        position: 'sticky', left: 0,
                        backgroundColor: '#f8f7ff', zIndex: 8,
                      }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: typeColor, display: 'inline-block', flexShrink: 0 }} />
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {group.type.name}
                        </span>
                        <span style={{ fontSize: 10, color: '#9ca3af', marginRight: 4 }}>{group.items.length}</span>
                        {isCollapsed
                          ? <ChevronDown size={13} style={{ color: '#9ca3af', flexShrink: 0 }} />
                          : <ChevronUp   size={13} style={{ color: '#9ca3af', flexShrink: 0 }} />}
                      </div>
                      {/* Group background track */}
                      <div style={{ flex: 1, position: 'relative' }}>
                        {/* Month separator lines carried through */}
                        {monthSegments.slice(1).map((seg, i) => (
                          <div key={i} style={{ position: 'absolute', left: seg.left, top: 0, bottom: 0, width: 1, backgroundColor: '#e5e7eb', pointerEvents: 'none' }} />
                        ))}
                        {todayInView && (
                          <div style={{ position: 'absolute', left: todayX, top: 0, bottom: 0, width: 2, backgroundColor: '#7c3aed', opacity: 0.3, pointerEvents: 'none' }} />
                        )}
                      </div>
                    </div>

                    {/* Container rows */}
                    {!isCollapsed && group.items.map((container, rowIdx) => {
                      const blocks   = blocksByContainer[container.id] ?? [];
                      const utilPct  = utilByContainer[container.id] ?? 0;
                      const isEven   = rowIdx % 2 === 0;
                      const rowBg    = isEven ? '#fff' : '#fafafa';

                      return (
                        <div key={container.id} style={{
                          display: 'flex', height: ROW_H,
                          borderBottom: '1px solid #f3f4f6',
                          backgroundColor: rowBg,
                        }}>
                          {/* Row label (sticky) */}
                          <div style={{
                            width: LABEL_W, minWidth: LABEL_W,
                            borderRight: '1px solid #e5e7eb',
                            display: 'flex', alignItems: 'center',
                            padding: '0 12px', gap: 8,
                            position: 'sticky', left: 0,
                            backgroundColor: rowBg, zIndex: 5,
                          }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: 12, fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {container.serialNumber}
                              </p>
                              {/* Utilisation bar */}
                              <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                                <div style={{ flex: 1, height: 3, backgroundColor: '#f3f4f6', borderRadius: 2, overflow: 'hidden' }}>
                                  <div style={{ width: `${utilPct * 100}%`, height: '100%', backgroundColor: typeColor, borderRadius: 2, opacity: 0.8 }} />
                                </div>
                                <span style={{ fontSize: 9, color: '#9ca3af', flexShrink: 0 }}>
                                  {Math.round(utilPct * 100)}%
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Track */}
                          <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
                            {/* Week separator lines */}
                            {days.map((day, i) => {
                              const isMon = day.getDay() === 1;
                              const isMos = day.getDate() === 1;
                              if (!isMon && !isMos) return null;
                              return (
                                <div key={i} style={{
                                  position: 'absolute', left: i * dayW, top: 0, bottom: 0,
                                  width: isMos ? 2 : 1,
                                  backgroundColor: isMos ? '#d1d5db' : '#f3f4f6',
                                  pointerEvents: 'none',
                                }} />
                              );
                            })}

                            {/* Weekend tint — rendered as a full-width background using CSS gradient */}
                            <WeekendTint days={days} dayW={dayW} />

                            {/* Contract blocks */}
                            {blocks.map((block, bi) => (
                              <GanttBlock
                                key={bi}
                                block={block}
                                dayW={dayW}
                                typeColor={typeColor}
                                onClick={() => openDetail(block, container)}
                              />
                            ))}

                            {/* Today line through rows */}
                            {todayInView && (
                              <div style={{
                                position: 'absolute', left: todayX, top: 0, bottom: 0,
                                width: 2, backgroundColor: '#7c3aed',
                                zIndex: 4, pointerEvents: 'none',
                              }} />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Empty state */}
              {groups.length === 0 && (
                <div style={{ padding: '64px 24px', textAlign: 'center' }}>
                  <p style={{ color: '#9ca3af', fontSize: 14 }}>Nenhum contêiner para exibir.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-xs text-gray-400 text-center shrink-0">
          {groups.reduce((s, g) => s + g.items.length, 0)} contêineres · {totalDays} dias visíveis ·{' '}
          Use ← → para navegar, + / - para zoom · contêineres em manutenção ocultados
        </p>
      </div>

      {/* ── Detail panel ───────────────────────────────────────────────────── */}
      {detail && (
        <DetailPanel detail={detail} onClose={() => setDetail(null)} />
      )}
    </div>
  );
}

// ─── WeekendTint ───────────────────────────────────────────────────────────
// Renders weekend columns as a single SVG to avoid hundreds of DOM nodes
function WeekendTint({ days, dayW }: { days: Date[]; dayW: number }) {
  const segments = useMemo(() => {
    const segs: { x: number; w: number }[] = [];
    let inWeekend = false;
    let start = 0;
    days.forEach((day, i) => {
      const isWE = day.getDay() === 0 || day.getDay() === 6;
      if (isWE && !inWeekend) { start = i; inWeekend = true; }
      if (!isWE && inWeekend) { segs.push({ x: start * dayW, w: (i - start) * dayW }); inWeekend = false; }
    });
    if (inWeekend) segs.push({ x: start * dayW, w: (days.length - start) * dayW });
    return segs;
  }, [days, dayW]);

  const totalW = days.length * dayW;
  return (
    <svg
      style={{ position: 'absolute', top: 0, left: 0, width: totalW, height: '100%', pointerEvents: 'none' }}
      width={totalW}
      height="100%"
    >
      {segments.map((seg, i) => (
        <rect key={i} x={seg.x} y={0} width={seg.w} height="100%" fill="rgba(0,0,0,0.025)" />
      ))}
    </svg>
  );
}

// ─── GanttBlock ────────────────────────────────────────────────────────────
interface GanttBlockProps {
  block: Block;
  dayW: number;
  typeColor: string;
  onClick: () => void;
}

function GanttBlock({ block, dayW, typeColor: _typeColor, onClick }: GanttBlockProps) {
  const [hovered, setHovered] = useState(false);
  const { left, width, style, clampedLeft, clampedRight, contract, client, unitValue } = block;
  const PAD = 3;
  const bLeft  = left  + PAD;
  const bWidth = Math.max(width - PAD * 2, 4);
  const bTop   = 8;
  const bHeight = ROW_H - 16;

  const durationDays = differenceInDays(
    new Date(contract.expectedEndDate),
    new Date(contract.startDate),
  );

  return (
    <>
      {/* The block */}
      <div
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          position: 'absolute',
          left: bLeft,
          width: bWidth,
          top: bTop,
          height: bHeight,
          borderRadius: clampedLeft ? '0 6px 6px 0' : clampedRight ? '6px 0 0 6px' : 6,
          backgroundColor: style.bg,
          cursor: 'pointer',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          boxShadow: hovered ? '0 2px 8px rgba(0,0,0,0.25)' : '0 1px 3px rgba(0,0,0,0.15)',
          transform: hovered ? 'scaleY(1.06)' : 'scaleY(1)',
          transition: 'box-shadow 0.12s, transform 0.12s',
          paddingLeft: clampedLeft ? 4 : 8,
          paddingRight: 4,
        }}
      >
        {/* Diagonal stripe on completed */}
        {contract.status === 'COMPLETED' && (
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'repeating-linear-gradient(-45deg, transparent, transparent 6px, rgba(255,255,255,0.08) 6px, rgba(255,255,255,0.08) 12px)',
          }} />
        )}

        {/* Clamp arrow left */}
        {clampedLeft && (
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)', marginRight: 3, flexShrink: 0 }}>◀</div>
        )}

        {/* Label */}
        {bWidth > dayW * 3 && (
          <span style={{
            fontSize: 10, fontWeight: 600, color: style.text,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            flex: 1, position: 'relative',
          }}>
            {client?.name ?? '?'}
          </span>
        )}

        {/* Clamp arrow right */}
        {clampedRight && (
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)', marginLeft: 3, flexShrink: 0 }}>▶</div>
        )}
      </div>

      {/* Tooltip */}
      {hovered && (
        <BlockTooltip
          clientName={client?.name ?? '—'}
          notes={contract.notes}
          startDate={contract.startDate}
          endDate={contract.expectedEndDate}
          durationDays={durationDays}
          unitValue={unitValue}
          status={contract.status}
          left={bLeft}
          blockWidth={bWidth}
        />
      )}
    </>
  );
}

// ─── BlockTooltip ──────────────────────────────────────────────────────────
function BlockTooltip({
  clientName, notes, startDate, endDate, durationDays, unitValue, status, left, blockWidth,
}: {
  clientName: string; notes: string; startDate: string; endDate: string;
  durationDays: number; unitValue: number; status: string; left: number; blockWidth: number;
}) {
  const months = durationDays / 30;
  const estimated = unitValue * months;

  return (
    <div style={{
      position: 'absolute',
      left: left + blockWidth / 2,
      bottom: ROW_H - 6,
      transform: 'translateX(-50%)',
      zIndex: 50,
      pointerEvents: 'none',
      minWidth: 220,
      maxWidth: 300,
    }}>
      <div style={{
        backgroundColor: '#1e1b4b',
        color: '#fff',
        borderRadius: 10,
        padding: '10px 14px',
        fontSize: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {/* Client */}
        <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {clientName}
        </p>

        {/* Status pill */}
        <span style={{
          display: 'inline-block',
          backgroundColor: status === 'ACTIVE' ? '#7c3aed' : '#4b5563',
          color: '#fff',
          fontSize: 10,
          fontWeight: 600,
          borderRadius: 4,
          padding: '1px 7px',
          marginBottom: 8,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}>
          {status === 'ACTIVE' ? 'Ativo' : 'Concluído'}
        </span>

        {/* Dates */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, color: '#a5b4fc' }}>
          <span>{format(new Date(startDate), 'dd/MM/yy')}</span>
          <span>→</span>
          <span>{format(new Date(endDate), 'dd/MM/yy')}</span>
        </div>

        {/* Duration + value */}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 6 }}>
          <span style={{ color: '#c4b5fd' }}>{durationDays} dias</span>
          <span style={{ fontWeight: 700, color: '#a7f3d0' }}>
            ~{estimated.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
          </span>
        </div>

        {/* Notes */}
        {notes && (
          <p style={{ marginTop: 6, fontSize: 11, color: '#94a3b8', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
            {notes}
          </p>
        )}
      </div>
      {/* Caret */}
      <div style={{
        width: 0, height: 0,
        borderLeft: '6px solid transparent',
        borderRight: '6px solid transparent',
        borderTop: '6px solid #1e1b4b',
        margin: '0 auto',
      }} />
    </div>
  );
}

// ─── Detail panel ──────────────────────────────────────────────────────────
function DetailPanel({ detail, onClose }: { detail: DetailPane; onClose: () => void }) {
  const { contract, client, container, type, unitValue } = detail;
  const durationDays = differenceInDays(
    new Date(contract.expectedEndDate),
    new Date(contract.startDate),
  );
  const months = durationDays / 30;
  const estimated = unitValue * months;

  const statusLabel = contract.status === 'ACTIVE' ? 'Ativo' : contract.status === 'COMPLETED' ? 'Concluído' : 'Cancelado';
  const statusColor = contract.status === 'ACTIVE' ? '#7c3aed' : contract.status === 'COMPLETED' ? '#6b7280' : '#ef4444';

  return (
    <div style={{
      width: 300, flexShrink: 0,
      backgroundColor: '#fff',
      borderRadius: 12, border: '1px solid #e5e7eb',
      boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ fontSize: 11, color: '#9ca3af', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
            Contrato
          </p>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', fontFamily: 'monospace' }}>{contract.id.slice(0, 13)}…</p>
        </div>
        <button onClick={onClose} style={{ color: '#9ca3af', cursor: 'pointer', background: 'none', border: 'none', padding: 4, borderRadius: 8 }}>
          <X size={16} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px 20px' }}>
        {/* Status */}
        <div style={{ marginTop: 16, marginBottom: 16 }}>
          <span style={{
            backgroundColor: alphaHex(statusColor, 0.1),
            color: statusColor,
            fontSize: 11, fontWeight: 700,
            borderRadius: 6, padding: '3px 10px',
            textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            {statusLabel}
          </span>
        </div>

        {/* Container */}
        <Section label="Contêiner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: type?.color ?? '#9ca3af', display: 'inline-block', flexShrink: 0 }} />
            <span style={{ fontWeight: 700, fontSize: 14, fontFamily: 'monospace', color: '#111827' }}>{container.serialNumber}</span>
          </div>
          <p style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{type?.name}</p>
        </Section>

        {/* Client */}
        <Section label="Cliente">
          <p style={{ fontWeight: 600, fontSize: 14, color: '#111827' }}>{client?.name ?? '—'}</p>
          {client?.document && <p style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{client.documentType}: {client.document}</p>}
          {client?.phone && <p style={{ fontSize: 12, color: '#6b7280' }}>{client.phone}</p>}
        </Section>

        {/* Period */}
        <Section label="Período">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: 11, color: '#9ca3af' }}>Início</p>
              <p style={{ fontWeight: 600, color: '#111827' }}>{format(new Date(contract.startDate), 'dd/MM/yyyy')}</p>
            </div>
            <div style={{ color: '#d1d5db', fontSize: 18 }}>→</div>
            <div>
              <p style={{ fontSize: 11, color: '#9ca3af', textAlign: 'right' }}>Término</p>
              <p style={{ fontWeight: 600, color: '#111827' }}>{format(new Date(contract.expectedEndDate), 'dd/MM/yyyy')}</p>
            </div>
          </div>
          <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 8 }}>
            Duração: <strong style={{ color: '#374151' }}>{durationDays} dias</strong> ({(months).toFixed(1)} meses)
          </p>
        </Section>

        {/* Value */}
        <Section label="Valor">
          <p style={{ fontSize: 11, color: '#9ca3af' }}>Valor mensal (unidade)</p>
          <p style={{ fontWeight: 700, fontSize: 18, color: '#111827' }}>
            {unitValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <div style={{ marginTop: 8, padding: '8px 12px', backgroundColor: '#f5f3ff', borderRadius: 8 }}>
            <p style={{ fontSize: 11, color: '#7c3aed' }}>Receita estimada</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#6d28d9' }}>
              {estimated.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
        </Section>

        {/* Notes */}
        {contract.notes && (
          <Section label="Observações">
            <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{contract.notes}</p>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 20 }}>
      <p style={{ fontSize: 10, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
        {label}
      </p>
      {children}
    </div>
  );
}

// ─── Small helpers ─────────────────────────────────────────────────────────
function NavBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 cursor-pointer transition-colors"
    >
      {children}
    </button>
  );
}

function LegendItem({ color, label, border }: { color: string; label: string; border?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-gray-600">
      <span style={{
        width: 14, height: 10, borderRadius: 3,
        backgroundColor: color,
        display: 'inline-block',
        border: border ? '1px solid #e5e7eb' : 'none',
      }} />
      {label}
    </div>
  );
}
