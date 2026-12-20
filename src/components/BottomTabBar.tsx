import React from 'react';
import { FileText, Star, Library, Search, User, LucideIcon } from 'lucide-react';
import { TabId } from '../types';

const TABS: Array<{ id: TabId; label: string; Icon: LucideIcon }> = [
  { id: 'files', label: '文件', Icon: FileText },
  { id: 'favorites', label: '收藏', Icon: Star },
  { id: 'vaults', label: '知识库', Icon: Library },
  { id: 'search', label: '搜索', Icon: Search },
  { id: 'settings', label: '我的', Icon: User },
];

export const BottomTabBar: React.FC<{ active: TabId; onSelect: (tab: TabId) => void }> = ({
  active,
  onSelect,
}) => (
  <nav className="mp-tab-bar" aria-label="主导航">
    {TABS.map(({ id, label, Icon }) => {
      const isActive = active === id;
      return (
        <button
          key={id}
          type="button"
          className={`mp-tab-item ${isActive ? 'active' : ''}`}
          onClick={() => onSelect(id)}
        >
          <Icon
            size={21}
            strokeWidth={isActive ? 2.3 : 1.9}
            fill={isActive && id === 'favorites' ? 'currentColor' : 'none'}
          />
          <span>{label}</span>
        </button>
      );
    })}
  </nav>
);
