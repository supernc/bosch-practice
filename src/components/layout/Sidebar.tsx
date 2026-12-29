import { NavLink } from 'react-router-dom';
import {
  BookOpen,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  CircleX,
  Database,
  Files,
  Gauge,
  GraduationCap,
  Home,
  Library,
  Settings2,
  Shuffle,
  Star,
} from 'lucide-react';

const links = [
  ['/', '学习首页', Home],
  ['/embodied', '具身智能', Library],
  ['/practice', '领域练习', BookOpen],
  ['/practical', '实操验证', Files],
  ['/random', '随机练习', Shuffle],
  ['/exam', '随机自测', CalendarCheck2],
  ['/wrong', '错题本', CircleX],
  ['/favorites', '收藏夹', Star],
  ['/stats', '学习统计', Gauge],
  ['/data', '数据管理', Database],
  ['/settings', '学习设置', Settings2],
] as const;

export default function Sidebar({
  collapsed,
  onToggle,
  mobile = false,
}: {
  collapsed: boolean;
  onToggle: () => void;
  mobile?: boolean;
}) {
  return (
    <aside className={`side-nav ${mobile ? 'drawer' : collapsed ? 'mini' : ''}`}>
      <div className="nav-brand">
        <GraduationCap size={26} className="shrink-0 text-primary-light" />
        {!collapsed && (
          <div>
            <strong>博世业务学习</strong>
            <small>汽车与机器人</small>
          </div>
        )}
      </div>
      <nav aria-label="学习导航">
        {links.map(([path, label, Icon]) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            aria-label={label}
            title={label}
            onClick={mobile ? onToggle : undefined}
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            <Icon size={19} strokeWidth={1.8} />
            {!collapsed && label}
          </NavLink>
        ))}
      </nav>
      {!mobile && (
        <button
          className="collapse-nav"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? '展开导航' : '收起导航'}
        >
          {collapsed ? (
            <ChevronRight size={18} />
          ) : (
            <>
              <ChevronLeft size={18} />
              收起导航
            </>
          )}
        </button>
      )}
    </aside>
  );
}
