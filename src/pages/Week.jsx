import { useState, useEffect, useRef } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, weekDays, addDays, DAY_SHORT, DAY_NAMES, dow, parse, gregLabel, hijriLabel, isWeekend, hm12, isoWeekLabel } from '../lib/dates.js';
import { useStore, Chips, toast } from '../components/ui.jsx';
import { TaskList, openTask, openNewTask } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

const FILTERS = [['all', 'الكل'], ['work', 'شغل'], ['personal', 'شخصي'], ['mine', 'حقتي'], ['other', 'مو حقتي']];
const pass = (f) => (t) => f === 'all' || (f === 'work' && t.area === 'work') || (f === 'personal' && t.area === 'personal') || (f === 'mine' && t.mine) || (f === 'other' && !t.mine);
const useWide = () => {
  const [w, setW] = useState(window.innerWidth >= 900);
  useEffect(() => { const on = () => setW(window.innerWidth >= 900); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return w;
};

export default function Week() {
  useStore();
  const wide = useWide();
  const [sel, setSel] = useState(today());
  const [filter, setFilter] = useState('all');
  const [over, setOver] = useState(null);
  const days = weekDays(sel);
  const touch = useRef(null);
  const f = pass(filter);

  const moveTo = (id, d) => {
    const t = M.tasks().find((x) => x.id === id);
    if (!t) return;
    if (M.isRecurring(t)) { toast('المهمة متكررة. عدل التكرار من داخلها'); return; }
    if (t.date === d) return;
    S.patch(M.F.tasks, id, { date: d, status: t.status === 'postponed' ? 'open' : t.status });
    toast(`انتقلت إلى ${DAY_NAMES[dow(d)]}`);
  };

  const head = (
    <>
      <div class="eyebrow"><span class="pill-date num">{isoWeekLabel(sel)}</span><span class="hijri num">{hijriLabel(days[0])}</span></div>
      <div class="row" style={{ marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>الأسبوع</h1>
        <div class="spacer" />
        <button class="icon-btn" onClick={() => setSel(addDays(sel, -7))} aria-label="الأسبوع اللي قبل"><Icon name="chevR" /></button>
        <button class="btn sm" onClick={() => setSel(today())}>اليوم</button>
        <button class="icon-btn" onClick={() => setSel(addDays(sel, 7))} aria-label="الأسبوع الجاي"><Icon name="chevL" /></button>
      </div>
      <div style={{ marginBottom: 14 }}><Chips value={filter} options={FILTERS} onChange={setFilter} /></div>
    </>
  );

  if (wide) {
    return (
      <div>
        {head}
        <div class="week-cols">
          {days.map((d) => {
            const list = M.tasksOn(d).filter(f);
            return (
              <div class={'week-col' + (over === d ? ' drop' : '') + (isWeekend(d) ? ' wknd' : '') + (d === today() ? ' today' : '')}
                onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); moveTo(e.dataTransfer.getData('text/plain'), d); }}>
                <h3><span>{DAY_NAMES[dow(d)]}</span><span class="num muted">{parse(d).getUTCDate()}</span></h3>
                {list.map((t) => {
                  const p = M.projectById(t.projectId);
                  return (
                    <div class={'mini-task' + (t._done ? ' done' : '')} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} onClick={() => openTask(t)}
                      style={{ borderInlineStart: `3px solid ${p ? p.color : 'var(--line)'}` }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {t.time && <div class="tm num">{hm12(t.time)}</div>}
                        <div style={{ overflowWrap: 'anywhere' }}>{t.title}</div>
                      </div>
                      {t.priority === 'urgent' && <span class="dot" style={{ background: 'var(--red)', marginTop: 4 }} />}
                    </div>
                  );
                })}
                <button class="btn ghost sm" style={{ width: '100%', color: 'var(--muted)' }} onClick={() => openNewTask({ date: d })}><Icon name="plus" size={15} /></button>
              </div>
            );
          })}
        </div>
        <p class="tiny muted" style={{ marginTop: 10 }}>اسحب أي مهمة لعمود ثاني عشان تنقلها لذاك اليوم.</p>
      </div>
    );
  }

  const list = M.tasksOn(sel).filter(f);
  const onStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onEnd = (e) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setSel(addDays(sel, dx < 0 ? 1 : -1)); // RTL: السحب لليسار = اليوم الجاي
  };
  return (
    <div class="swipe" onTouchStart={onStart} onTouchEnd={onEnd}>
      {head}
      <div class="week-strip">
        {days.map((d) => {
          const n = M.tasksOn(d, { includeDone: false }).filter(f).length;
          return (
            <button class={(d === sel ? 'on ' : '') + (d === today() ? 'today ' : '') + (isWeekend(d) ? 'wknd' : '')} onClick={() => setSel(d)}>
              <span>{DAY_SHORT[dow(d)]}</span><b class="num">{parse(d).getUTCDate()}</b>{n ? <span class="n" /> : <span style={{ height: 5 }} />}
            </button>
          );
        })}
      </div>
      <div class="row" style={{ marginBottom: 10 }}>
        <h2>{DAY_NAMES[dow(sel)]} <span class="muted small num">{gregLabel(sel)}</span></h2>
        <div class="spacer" />
        <button class="btn sm" onClick={() => openNewTask({ date: sel })}><Icon name="plus" size={16} />مهمة</button>
      </div>
      <div class="fade-in" key={sel}>
        <TaskList list={list} empty={isWeekend(sel) ? 'إجازة. ما عليك شي 🌿' : 'ما فيه مهام هاليوم'} />
      </div>
      <p class="tiny muted" style={{ marginTop: 12, textAlign: 'center' }}>اسحب يمين ويسار عشان تتنقل بين الأيام</p>
    </div>
  );
}
