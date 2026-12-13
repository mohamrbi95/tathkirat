// بيانات تجريبية للنسخة المحلية فقط (البيانات الحقيقية في مستودع البيانات الخاص)
import * as S from './store.js';
import { F } from './model.js';
import { today, addDays } from './dates.js';
import { demoProjects, seedHabits, seedMetrics, seedSettings, seedRecurring } from './seed.js';

function demoTasks() {
  const t = today();
  const mk = (id, title, date, time, area, projectId, priority = 'normal') => ({
    id, title, date, time, area, projectId, priority, mine: true, person: '', status: 'open', repeat: { type: 'none' },
    subtasks: [], note: '', alarm: false, inCalendar: false, completedAt: null, completions: [], source: 'site',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  return [
    mk('d1', 'اجتماع الفريق الأسبوعي', t, '10:00', 'work', 'p-work', 'important'),
    mk('d2', 'مراجعة العرض قبل الإرسال', t, '13:30', 'work', 'p-work', 'urgent'),
    mk('d3', 'مذاكرة الفصل الثالث', t, '21:00', 'personal', 'p-study'),
    mk('d4', 'تجديد الاشتراك', addDays(t, -2), '18:00', 'personal', 'p-personal'),
    mk('d5', 'تجهيز تقرير الشهر', addDays(t, 1), '10:00', 'work', 'p-work'),
  ];
}

export function seedLocalAll() {
  const files = {
    [F.projects]: demoProjects, [F.habits]: seedHabits, [F.metrics]: seedMetrics, [F.settings]: seedSettings,
    [F.tasks]: [...demoTasks(), ...seedRecurring.map((r) => ({ ...r, projectId: 'p-work' }))],
    [F.followups]: [], [F.goals]: [], [F.inbox]: [], [F.notes]: [], [F.learning]: [], [F.reviews]: [],
  };
  for (const [p, list] of Object.entries(files)) if (!S.has(p) || !S.items(p).length) S.seedLocal(p, list);
}
