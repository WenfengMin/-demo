import React from 'react';
import {
  Scale,
  BookOpen,
  BarChart3,
  ShieldCheck,
  KeyRound,
  LogOut,
  Palette,
} from 'lucide-react';
import { ROLE_DEFINITIONS, UserProfile, UserRole } from '../types/auth';

export type ActiveTab = 'workbench' | 'rules' | 'reports' | 'rbac';
export type UiThemePreset = 'default' | 'scheme-a' | 'scheme-b' | 'scheme-c';

export const UI_THEME_OPTIONS: {
  id: UiThemePreset;
  shortLabel: string;
  label: string;
  sidebarSwatch: string;
  canvasSwatch: string;
  primarySwatch: string;
}[] = [
  {
    id: 'default',
    shortLabel: '原版',
    label: '当前 · 极简灰白',
    sidebarSwatch: '#FFFFFF',
    canvasSwatch: '#F7F8FA',
    primarySwatch: '#0F172A',
  },
  {
    id: 'scheme-a',
    shortLabel: '方案A',
    label: '方案A · 深海藏青+契约蓝',
    sidebarSwatch: '#0F1E33',
    canvasSwatch: '#EEF3F8',
    primarySwatch: '#1D4ED8',
  },
  {
    id: 'scheme-b',
    shortLabel: '方案B',
    label: '方案B · 暖象牙纸+靛紫',
    sidebarSwatch: '#EFECE4',
    canvasSwatch: '#F5F2EB',
    primarySwatch: '#4338CA',
  },
  {
    id: 'scheme-c',
    shortLabel: '方案C',
    label: '方案C · 柔雾灰蓝+深靛',
    sidebarSwatch: '#EBF0F7',
    canvasSwatch: '#F2F5FA',
    primarySwatch: '#1E3A8A',
  },
];

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  pendingCount: number;
  ruleCount: number;
  candidateCount: number;
  userProfile: UserProfile;
  effectiveRole: UserRole;
  onSwitchPreviewRole: (role: UserRole) => void;
  uiTheme: UiThemePreset;
  onChangeUiTheme: (theme: UiThemePreset) => void;
  onSignOut: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  pendingCount,
  ruleCount,
  candidateCount,
  userProfile,
  effectiveRole,
  onSwitchPreviewRole,
  uiTheme,
  onChangeUiTheme,
  onSignOut,
}) => {
  const roleDef = ROLE_DEFINITIONS[effectiveRole];
  const isRealAdmin = userProfile.role === 'admin';
  const isDarkSidebar = uiTheme === 'scheme-a';

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
    visible: boolean;
  }[] = [
    {
      id: 'workbench',
      label: effectiveRole === 'initiator' ? '我的合同审核' : '合同审核',
      icon: <Scale className="w-4 h-4" />,
      count: pendingCount,
      visible: true,
    },
    {
      id: 'rules',
      label: '配置中心与规则',
      icon: <BookOpen className="w-4 h-4" />,
      count: ruleCount,
      visible: effectiveRole !== 'initiator',
    },
    {
      id: 'reports',
      label: effectiveRole === 'initiator' ? '审核报告与台账' : '报告与台账',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'rbac',
      label: isRealAdmin ? '角色与权限管理' : '我的权限说明',
      icon: <KeyRound className="w-4 h-4" />,
      visible: true,
    },
  ];

  const asideThemeClass =
    uiTheme === 'scheme-a'
      ? 'bg-[#0F1E33] border-r border-[#1B314E] text-slate-200'
      : uiTheme === 'scheme-b'
      ? 'bg-[#EFECE4] border-r border-[#DFDBD0] text-stone-800'
      : uiTheme === 'scheme-c'
      ? 'bg-[#EBF0F7] border-r border-[#D6E0EC] text-slate-800'
      : 'bg-white border-r border-slate-200 text-slate-900';

  const headerBorderClass =
    uiTheme === 'scheme-a'
      ? 'border-[#1B314E]'
      : uiTheme === 'scheme-b'
      ? 'border-[#DFDBD0]'
      : uiTheme === 'scheme-c'
      ? 'border-[#D6E0EC]'
      : 'border-slate-200';

  const logoBadgeClass =
    uiTheme === 'scheme-a'
      ? 'bg-[#2563EB] text-white'
      : uiTheme === 'scheme-b'
      ? 'bg-[#1C1917] text-[#FAF8F4]'
      : uiTheme === 'scheme-c'
      ? 'bg-[#1E3A8A] text-white'
      : 'bg-[#0F172A] text-white';

  const getNavButtonClass = (isActive: boolean) => {
    if (uiTheme === 'scheme-a') {
      return isActive
        ? 'bg-[#1B3559] text-white font-medium border-l-[3px] border-[#60A5FA]'
        : 'text-slate-300 hover:bg-[#162B47] hover:text-white font-normal border-l-[3px] border-transparent';
    }
    if (uiTheme === 'scheme-b') {
      return isActive
        ? 'bg-[#FFFEFA] text-stone-900 font-semibold shadow-xs border border-[#DFDBD0] border-l-[3px] border-l-[#4338CA]'
        : 'text-stone-600 hover:bg-[#E5E0D5] hover:text-stone-900 font-normal';
    }
    if (uiTheme === 'scheme-c') {
      return isActive
        ? 'bg-white text-[#1E3A8A] font-semibold shadow-xs border border-[#D6E0EC] border-l-[3px] border-l-[#1E3A8A]'
        : 'text-slate-600 hover:bg-[#E0E7F1] hover:text-slate-900 font-normal';
    }
    return isActive
      ? 'bg-slate-900 text-white font-medium'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-normal';
  };

  const getNavIconClass = (isActive: boolean) => {
    if (uiTheme === 'scheme-a') {
      return isActive ? 'text-[#93C5FD]' : 'text-slate-400';
    }
    if (uiTheme === 'scheme-b') {
      return isActive ? 'text-[#4338CA]' : 'text-stone-500';
    }
    if (uiTheme === 'scheme-c') {
      return isActive ? 'text-[#1E3A8A]' : 'text-slate-500';
    }
    return isActive ? 'text-white' : 'text-slate-400';
  };

  const activeThemeMeta =
    UI_THEME_OPTIONS.find((opt) => opt.id === uiTheme) || UI_THEME_OPTIONS[0];

  return (
    <aside
      className={`w-[248px] shrink-0 flex flex-col justify-between select-none transition-colors duration-200 ${asideThemeClass}`}
    >
      <div className="min-h-0 overflow-y-auto">
        {/* Brand */}
        <div className={`h-14 px-5 flex items-center gap-2.5 border-b ${headerBorderClass}`}>
          <div
            className={`w-7 h-7 rounded flex items-center justify-center text-xs font-semibold tracking-tight shrink-0 ${logoBadgeClass}`}
          >
            契
          </div>
          <span
            className={`text-[15px] font-semibold tracking-tight whitespace-nowrap ${
              isDarkSidebar ? 'text-white' : 'text-slate-900'
            }`}
          >
            契约明鉴工作台
          </span>
        </div>

        {/* Navigation */}
        <div className="px-3 pt-5 pb-2">
          <div
            className={`px-2.5 pb-2 text-[11px] font-medium tracking-wide ${
              isDarkSidebar ? 'text-slate-400' : 'text-slate-400'
            }`}
          >
            工作区 · {roleDef.shortLabel}
          </div>
          <nav className="space-y-0.5">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-[13.5px] transition-colors cursor-pointer whitespace-nowrap ${getNavButtonClass(
                      isActive
                    )}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={getNavIconClass(isActive)}>{item.icon}</span>
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`font-mono-tabular text-xs ${
                          isActive
                            ? isDarkSidebar
                              ? 'text-[#93C5FD]'
                              : uiTheme === 'default'
                              ? 'text-slate-300'
                              : 'text-slate-600'
                            : isDarkSidebar
                            ? 'text-slate-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>
        </div>

        {/* Admin Preview Switcher */}
        {isRealAdmin && (
          <div
            className={`mx-3 mt-4 p-3 rounded-md border space-y-1.5 ${
              isDarkSidebar
                ? 'bg-[#142640] border-[#223B5E]'
                : uiTheme === 'scheme-b'
                ? 'bg-[#FAF8F3] border-[#DFDBD0]'
                : uiTheme === 'scheme-c'
                ? 'bg-white/80 border-[#D6E0EC]'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <div
              className={`text-[11px] font-semibold ${
                isDarkSidebar ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              管理员体验视角切换
            </div>
            <select
              value={effectiveRole}
              onChange={(e) => onSwitchPreviewRole(e.target.value as UserRole)}
              className={`w-full px-2 py-1.5 text-[12px] font-medium border rounded focus:outline-none cursor-pointer ${
                isDarkSidebar
                  ? 'text-white bg-[#0F1E33] border-[#2A476E]'
                  : 'text-slate-900 bg-white border-slate-200'
              }`}
            >
              <option value="admin">IT / 系统管理员（当前实授）</option>
              <option value="legal_lead">法务主管（终审 / 规则发布）</option>
              <option value="legal_reviewer">法务审核人（复核专员）</option>
              <option value="initiator">业务发起人（合同承办）</option>
            </select>
            <div
              className={`text-[11px] leading-snug ${
                isDarkSidebar ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              可随时切换查看不同角色的界面门控与数据隔离效果
            </div>
          </div>
        )}

        {!isRealAdmin && userProfile.status === 'pending_upgrade' && (
          <div className="mx-3 mt-4 p-3 rounded-md bg-amber-50/90 border border-amber-200 text-[11.5px] text-amber-900 leading-relaxed">
            您申请升级为「{ROLE_DEFINITIONS[userProfile.requestedRole].shortLabel}」正等待管理员审批，当前暂按「业务发起人」授权运行。
          </div>
        )}

        {candidateCount > 0 && effectiveRole !== 'initiator' && (
          <div
            className={`mx-3 mt-3 px-3 py-1.5 text-[11.5px] ${
              isDarkSidebar ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            待确认候选规则：{candidateCount} 条
          </div>
        )}
      </div>

      {/* Bottom Theme Preview + Compliance & User Block */}
      <div className={`p-3.5 border-t space-y-3 ${headerBorderClass}`}>
        {/* Interactive Theme Switcher */}
        <div
          className={`p-2.5 rounded-md border space-y-2 ${
            isDarkSidebar
              ? 'bg-[#142640] border-[#223B5E]'
              : uiTheme === 'scheme-b'
              ? 'bg-[#FAF8F3] border-[#DFDBD0]'
              : uiTheme === 'scheme-c'
              ? 'bg-white/80 border-[#D6E0EC]'
              : 'bg-slate-50 border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                isDarkSidebar ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>主题配色预览</span>
            </span>
            <span
              className={`text-[10.5px] truncate ${
                isDarkSidebar ? 'text-[#93C5FD]' : 'text-slate-500'
              }`}
            >
              {activeThemeMeta.shortLabel}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {UI_THEME_OPTIONS.map((opt) => {
              const selected = uiTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => onChangeUiTheme(opt.id)}
                  className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded border text-[10.5px] transition-all cursor-pointer ${
                    selected
                      ? isDarkSidebar
                        ? 'bg-[#1E3A5F] border-[#60A5FA] text-white font-semibold'
                        : 'bg-white border-slate-800 text-slate-900 font-semibold shadow-xs'
                      : isDarkSidebar
                      ? 'bg-[#0F1E33]/70 border-[#223B5E] text-slate-300 hover:border-slate-400'
                      : 'bg-white/70 border-slate-200 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  <span className="inline-flex items-center rounded-sm overflow-hidden border border-black/15">
                    <span
                      className="w-2.5 h-2.5"
                      style={{ backgroundColor: opt.sidebarSwatch }}
                    />
                    <span
                      className="w-2.5 h-2.5"
                      style={{ backgroundColor: opt.primarySwatch }}
                    />
                  </span>
                  <span>{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <div
            className={`text-[10.5px] leading-tight truncate ${
              isDarkSidebar ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {activeThemeMeta.label}
          </div>
        </div>

        <div
          className={`flex items-start gap-2 text-xs ${
            isDarkSidebar ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          <ShieldCheck
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              isDarkSidebar ? 'text-emerald-400' : 'text-emerald-700'
            }`}
          />
          <div>
            <div
              className={`font-medium ${
                isDarkSidebar ? 'text-slate-100' : 'text-slate-800'
              }`}
            >
              RBAC 权限隔离已启用
            </div>
            <div
              className={`text-[11px] mt-0.5 ${
                isDarkSidebar ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              前后端安全规则双重校验
            </div>
          </div>
        </div>

        <div
          className={`pt-2.5 border-t flex items-center justify-between gap-2 ${
            isDarkSidebar ? 'border-[#1B314E]' : headerBorderClass
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded flex items-center justify-center text-xs font-semibold shrink-0 ${
                isDarkSidebar
                  ? 'bg-[#1D3557] text-slate-100'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {userProfile.displayName.slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div
                className={`text-[13px] font-medium truncate ${
                  isDarkSidebar ? 'text-white' : 'text-slate-900'
                }`}
              >
                {userProfile.displayName}
              </div>
              <div
                className={`text-[11px] truncate ${
                  isDarkSidebar ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {userProfile.department} · {roleDef.shortLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            title="退出登录"
            onClick={onSignOut}
            className={`p-1.5 rounded transition-colors cursor-pointer shrink-0 ${
              isDarkSidebar
                ? 'text-slate-400 hover:text-white hover:bg-[#1A2E4B]'
                : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
            }`}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
