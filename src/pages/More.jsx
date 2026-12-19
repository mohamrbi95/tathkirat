import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { useStore } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

const ITEMS = [
  ['missing', 'الناقص', 'review', 'عبّ اللي فاتك بسرعة'],
  ['tasks', 'المهام', 'tasks', 'كل المهام بفلاتر'],
  ['followups', 'المتابعات', 'followups', 'اللي تنتظره من غيرك'],
  ['goals', 'الأهداف', 'goals', 'هدف أكبر ليومك'],
  ['weights', 'الأوزان', 'scale', 'وزنك كل اثنين'],
  ['metrics', 'المؤشرات', 'metrics', 'الأرقام والعادات'],
  ['learning', 'التعلم', 'learning', 'قنواتك وقوائمك'],
  ['notebook', 'دفتر التعلم', 'notebook', 'وش فهمت'],
  ['notes', 'الملاحظات', 'notes', 'بدل ورق الجوال'],
  ['capture', 'التقاط سريع', 'capture', 'فكرة بثانية'],
  ['inbox', 'الوارد', 'inbox', 'فرز الخميس'],
  ['review', 'المراجعة', 'review', 'تقييم الأسبوع'],
  ['settings', 'الإعدادات', 'settings', 'المفتاح والربط'],
];

export default function More() {
  useStore();
  const badges = {
    inbox: S.items(M.F.inbox).filter((x) => x.status === 'new').length,
    followups: M.staleFollowups().length,
    missing: M.missingCount(),
  };
  return (
    <div>
      <h1>المزيد</h1>
      <div class="tiles">
        {ITEMS.map(([k, title, icon, desc]) => (
          <a class="tile" href={'#/' + k}>
            <div class="row"><span class="ic"><Icon name={icon} size={20} /></span><span class="spacer" />{badges[k] > 0 && <span class="tag hl num">{badges[k]}</span>}</div>
            <b>{title}</b><span>{desc}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
