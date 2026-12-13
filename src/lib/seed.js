// البيانات الجاهزة من أول يوم (تنكتب في مستودع البيانات أول مرة)
const T0 = '2026-12-13T00:00:00.000Z';
const base = (o) => ({ createdAt: T0, updatedAt: T0, ...o });

export const PROJECT_COLORS = ['#3D5AFE', '#FA5D29', '#12A150', '#8E44EF', '#E0A100', '#0098C7', '#D6336C', '#5C6B7A', '#7A5C3E', '#2B9E8F'];

// مشاريع تجريبية للنسخة المحلية فقط (المشاريع الحقيقية في مستودع البيانات الخاص)
export const demoProjects = [
  base({ id: "p-work", name: "الشغل", color: "#3D5AFE", area: "work", keywords: ["شغل", "اجتماع"], notes: "", archived: false }),
  base({ id: "p-study", name: "الدراسة", color: "#E0A100", area: "personal", keywords: ["دراسة", "دراسه", "مذاكرة"], notes: "", archived: false }),
  base({ id: "p-personal", name: "الشخصي", color: "#5C6B7A", area: "personal", keywords: ["شخصي"], notes: "", archived: false }),
];

// العادات: kind = bool | number | time | choice
export const seedHabits = [
  base({ id: 'h-gym', name: 'النادي', kind: 'bool', target: true, direction: 'up', unit: '', days: [0, 1, 2, 3, 4, 5, 6], style: 'plant', fixed: true, order: 1 }),
  base({ id: 'h-sleep', name: 'وقت النوم', kind: 'time', mode: 'early', target: '23:30', tolerance: 0, days: [0, 1, 2, 3, 4, 5, 6], style: 'moon', fixed: true, order: 2 }),
  base({ id: 'h-wake', name: 'وقت الصحيان', kind: 'time', mode: 'steady', target: '06:00', tolerance: 30, days: [0, 1, 2, 3, 4, 5, 6], style: 'moon', fixed: true, order: 3 }),
  base({ id: 'h-phone', name: 'استخدام الجوال', kind: 'number', unit: 'ساعة', direction: 'down', target: 3, days: [0, 1, 2, 3, 4, 5, 6], style: 'journey', fixed: true, order: 4 }),
  base({ id: 'h-food', name: 'الأكل', kind: 'choice', options: ['صحي', 'متوسط', 'غير صحي'], good: ['صحي'], days: [0, 1, 2, 3, 4, 5, 6], style: 'plant', fixed: true, order: 5 }),
  base({ id: 'h-study', name: 'الدراسة', kind: 'number', unit: 'دقيقة', direction: 'up', target: 30, days: [0, 1, 2, 3, 4, 5, 6], style: 'journey', fixed: true, order: 6 }),
];

export const seedMetrics = [
  base({ id: 'm-weight', name: 'الوزن', unit: 'كجم', frequency: 'weekly', direction: 'down', target: null, fixed: true }),
];

export const seedSettings = [
  base({ id: 'main', name: '', workEmail: "", personalEmail: "", googleClientId: '', lat: 24.7136, lng: 46.6753, workDefaultTime: '10:00', followupDays: 3 }),
];

// المهام المتكررة
export const seedRecurring = [
  base({ id: 't-weekly-sales', title: 'تقرير المبيعات الأسبوعي', date: '2026-12-17', time: '10:00', area: 'work', projectId: null, priority: 'important', mine: true, person: '', status: 'open', repeat: { type: 'weekly', days: [4] }, subtasks: [], note: '', alarm: true, inCalendar: false, completedAt: null, completions: [], source: 'site' }),
];

// تحويل ملف المهام القديم للشكل الجديد
export function convertOldTasks(old, projects, classify) {
  return (old.tasks || []).map((t) => {
    const proj = classify(t.t, projects) || (t.area === 'personal' ? 'p-personal' : null);
    return {
      id: t.id,
      title: t.t,
      date: t.d || null,
      time: t.tm || null,
      area: t.area === 'work' ? 'work' : 'personal',
      projectId: proj,
      priority: 'normal',
      mine: t.mine !== false,
      person: t.who || '',
      status: t.st === 'done' ? 'done' : t.st === 'postponed' ? 'postponed' : 'open',
      repeat: { type: 'none' },
      subtasks: [],
      note: t.note || '',
      alarm: !!t.alarm,
      inCalendar: false,
      completedAt: null,
      completions: [],
      source: t.src === 'chat' ? 'chat' : 'site',
      createdAt: t.created || T0,
      updatedAt: t.created || T0,
    };
  });
}
