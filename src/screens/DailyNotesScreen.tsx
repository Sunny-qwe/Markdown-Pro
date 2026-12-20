import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  FilePlus2,
  FileText,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatWeekdayZh, getLocalDateKey } from '../engine/pkmEngine';
import { formatRelativeTime } from '../utils/format';

export const DailyNotesScreen: React.FC = () => {
  const { state, pop, openDoc, openOrCreateDailyNote } = useApp();
  const [view, setView] = useState<'calendar' | 'timeline'>('calendar');
  const [monthOffset, setMonthOffset] = useState(0);
  const [vaultFilter, setVaultFilter] = useState('all');

  const today = new Date();
  const todayKey = getLocalDateKey(today);

  const viewMonthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = viewMonthDate.getFullYear();
  const month = viewMonthDate.getMonth();
  const firstDayOfWeek = viewMonthDate.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dailyNoteByDate = useMemo(() => {
    const map = new Map<string, string>();
    state.docs.filter((d) => !d.deletedAt).forEach((d) => {
      if (d.dailyDate) map.set(d.dailyDate, d.id);
      const m = d.title.match(/^(\d{4}-\d{2}-\d{2})/);
      if (m) map.set(m[1], d.id);
    });
    return map;
  }, [state.docs]);

  const timelineGroups = useMemo(() => {
    const filtered = state.docs
      .filter((d) => !d.deletedAt && (vaultFilter === 'all' || d.vaultId === vaultFilter))
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const groups = new Map<string, typeof filtered>();
    for (const d of filtered) {
      const key = getLocalDateKey(new Date(d.updatedAt));
      const arr = groups.get(key) || [];
      arr.push(d);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [state.docs, vaultFilter]);

  return (
    <div className="mp-app-viewport">
      <div className="mp-nav-bar">
        <div className="mp-nav-side">
          <button type="button" className="mp-icon-btn" onClick={pop}>
            <ChevronLeft size={22} />
          </button>
        </div>
        <div className="mp-nav-title">每日笔记与时间线</div>
        <div className="mp-nav-side right">
          <button
            type="button"
            className="mp-icon-btn primary-circle"
            title="打开/创建今日笔记"
            onClick={() => openOrCreateDailyNote(new Date())}
          >
            <FilePlus2 size={16} />
          </button>
        </div>
      </div>

      <div className="mp-scroll no-tabs" style={{ paddingTop: 12 }}>
        <button
          type="button"
          className="mp-primary-cta"
          style={{ marginBottom: 14 }}
          onClick={() => openOrCreateDailyNote(new Date())}
        >
          <CalendarIcon size={17} />
          {dailyNoteByDate.has(todayKey)
            ? `打开今日笔记（${todayKey} ${formatWeekdayZh(today)}）`
            : `一键创建今日笔记（${todayKey} ${formatWeekdayZh(today)}）`}
        </button>

        <div className="mp-segmented" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`mp-seg-btn ${view === 'calendar' ? 'active-blue' : ''}`}
            onClick={() => setView('calendar')}
          >
            <CalendarIcon size={14} /> 日历视图
          </button>
          <button
            type="button"
            className={`mp-seg-btn ${view === 'timeline' ? 'active-blue' : ''}`}
            onClick={() => setView('timeline')}
          >
            <Clock size={14} /> 时间线
          </button>
        </div>

        {view === 'calendar' ? (
          <div className="mp-setting-group" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <button type="button" className="mp-icon-btn" onClick={() => setMonthOffset((o) => o - 1)}>
                <ChevronLeft size={18} />
              </button>
              <strong style={{ fontSize: 15 }}>
                {year} 年 {month + 1} 月
              </strong>
              <button type="button" className="mp-icon-btn" onClick={() => setMonthOffset((o) => o + 1)}>
                <ChevronRight size={18} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: 11.5, color: 'var(--mp-text-tertiary)', marginBottom: 6 }}>
              {['日', '一', '二', '三', '四', '五', '六'].map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
              {Array.from({ length: firstDayOfWeek }, (_, i) => (
                <div key={`pad-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dayNum = i + 1;
                const d = new Date(year, month, dayNum);
                const key = getLocalDateKey(d);
                const hasNote = dailyNoteByDate.has(key);
                const isToday = key === todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => openOrCreateDailyNote(d)}
                    style={{
                      height: 38,
                      borderRadius: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                      fontWeight: isToday || hasNote ? 700 : 500,
                      background: isToday
                        ? 'var(--mp-gradient-btn)'
                        : hasNote
                          ? '#edf2ff'
                          : 'transparent',
                      color: isToday
                        ? '#fff'
                        : hasNote
                          ? 'var(--mp-primary-deep)'
                          : 'var(--mp-text)',
                    }}
                  >
                    <span>{dayNum}</span>
                    {hasNote && (
                      <span
                        style={{
                          width: 4,
                          height: 4,
                          borderRadius: '50%',
                          background: isToday ? '#fff' : '#5b7cfa',
                          marginTop: 1,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 10, fontSize: 11.5, color: 'var(--mp-text-tertiary)', textAlign: 'center' }}>
              已按本地时区计算 · 蓝点标记已有每日笔记 · 点击任意日期打开或新建
            </div>
          </div>
        ) : (
          <>
            <div className="mp-pills">
              <button type="button" className={`mp-pill ${vaultFilter === 'all' ? 'active' : ''}`} onClick={() => setVaultFilter('all')}>
                全部空间
              </button>
              {state.vaults.filter((v) => !v.archived).map((v) => (
                <button key={v.id} type="button" className={`mp-pill ${vaultFilter === v.id ? 'active' : ''}`} onClick={() => setVaultFilter(v.id)}>
                  {v.name}
                </button>
              ))}
            </div>

            {timelineGroups.map(([dateKey, docs]) => (
              <div key={dateKey} style={{ marginBottom: 14 }}>
                <div className="mp-section-head">
                  <h3>{dateKey === todayKey ? `今天 · ${dateKey}` : dateKey}</h3>
                  <span style={{ fontSize: 11.5, color: 'var(--mp-text-tertiary)' }}>{docs.length} 篇</span>
                </div>
                <div className="mp-card-list">
                  {docs.map((doc) => (
                    <button key={doc.id} type="button" className="mp-row-card" onClick={() => openDoc(doc.id, 'edit')}>
                      <span className="mp-row-icon-box" style={{ background: '#edf2ff', color: '#4f6ef7' }}>
                        <FileText size={18} />
                      </span>
                      <div className="mp-row-main">
                        <div className="mp-row-title">{doc.title}</div>
                        <div className="mp-row-sub">
                          {formatRelativeTime(doc.updatedAt)} · {doc.wordCount} 字
                        </div>
                      </div>
                      <ChevronRight size={16} className="mp-row-chevron" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
