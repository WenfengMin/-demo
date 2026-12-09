import React, { useState } from 'react';
import { Check, Minus, ShieldAlert, UserCheck, History } from 'lucide-react';
import {
  AuditLogEntry,
  PERMISSION_MATRIX_ROWS,
  ROLE_DEFINITIONS,
  UserProfile,
  UserRole,
} from '../types/auth';
import { TablePagination, useTablePagination } from './TablePagination';

interface RolePermissionsViewProps {
  currentUser: UserProfile;
  effectiveRole: UserRole;
  usersList: UserProfile[];
  auditLogs: AuditLogEntry[];
  onAssignUserRole: (targetUid: string, newRole: UserRole) => Promise<void>;
  onSwitchPreviewRole?: (role: UserRole) => void;
}

export const RolePermissionsView: React.FC<RolePermissionsViewProps> = ({
  currentUser,
  effectiveRole,
  usersList,
  auditLogs,
  onAssignUserRole,
  onSwitchPreviewRole,
}) => {
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isRealAdmin = currentUser.role === 'admin';
  const canViewAudit =
    effectiveRole === 'admin' || effectiveRole === 'legal_lead';

  const rolesOrder: UserRole[] = [
    'initiator',
    'legal_reviewer',
    'legal_lead',
    'admin',
  ];

  const matrixPagination = useTablePagination(PERMISSION_MATRIX_ROWS, 10);
  const usersPagination = useTablePagination(usersList, 10);
  const auditPagination = useTablePagination(auditLogs, 10);

  const handleRoleChange = async (uid: string, newRole: UserRole) => {
    setUpdatingUid(uid);
    setFeedback(null);
    try {
      await onAssignUserRole(uid, newRole);
      setFeedback(`已更新用户权限为「${ROLE_DEFINITIONS[newRole].shortLabel}」并写入审计日志`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '角色更新失败');
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden px-6 py-5 gap-4">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-slate-900 tracking-tight">
            角色权限体系与账号管理
          </h1>
          <p className="text-[13px] text-slate-500 mt-1">
            结合企业合同审核职责分离（SoD）规范设计的 4 级权限矩阵 · 当前账号：{currentUser.displayName}（实授：{ROLE_DEFINITIONS[currentUser.role].shortLabel}）
          </p>
        </div>

        {isRealAdmin && onSwitchPreviewRole && (
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-md px-3 py-1.5 text-[12.5px]">
            <span className="text-slate-500">管理员体验视角：</span>
            <select
              value={effectiveRole}
              onChange={(e) => onSwitchPreviewRole(e.target.value as UserRole)}
              className="font-medium text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              {rolesOrder.map((r) => (
                <option key={r} value={r}>
                  {ROLE_DEFINITIONS[r].shortLabel}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {feedback && (
        <div className="shrink-0 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5">
      {/* 4 Role Cards Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {rolesOrder.map((r) => {
          const def = ROLE_DEFINITIONS[r];
          const isCurrent = effectiveRole === r;
          return (
            <div
              key={r}
              className={`bg-white border rounded-md p-4 space-y-2 ${
                isCurrent ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-slate-900">
                  {def.shortLabel}
                </span>
                {isCurrent && (
                  <span className="text-[11.5px] font-medium text-emerald-700">
                    当前视角
                  </span>
                )}
              </div>
              <div className="text-[11.5px] text-slate-500">{def.typicalHolder}</div>
              <p className="text-[12.5px] text-slate-600 leading-relaxed pt-1">
                {def.summary}
              </p>
            </div>
          );
        })}
      </div>

      {/* Industry-Standard RBAC Permission Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-[15px] font-semibold text-slate-900">
            行业主流合同审核场景 · 权限矩阵明细
          </h2>
          <p className="text-[12px] text-slate-500 mt-0.5">
            权限由前端界面门控与服务端安全规则双重强制执行，防止越权查阅跨部门合同或篡改审批状态。
          </p>
        </div>

        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0] text-[12px] text-slate-600 font-medium">
              <tr>
                <th className="py-3 px-5">功能与数据权限项</th>
                {rolesOrder.map((r) => (
                  <th key={r} className="py-3 px-4 text-center whitespace-nowrap">
                    {ROLE_DEFINITIONS[r].shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {matrixPagination.pagedItems.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900">{row.label}</div>
                    <div className="text-[11.5px] text-slate-500 mt-0.5">
                      {row.description}
                    </div>
                  </td>
                  {rolesOrder.map((r) => {
                    const allowed = ROLE_DEFINITIONS[r].permissions[row.key];
                    return (
                      <td key={r} className="py-3 px-4 text-center">
                        {allowed ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-emerald-50 text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 h-6 text-slate-300">
                            <Minus className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={matrixPagination.totalItems}
          currentPage={matrixPagination.page}
          pageSize={matrixPagination.pageSize}
          onPageChange={matrixPagination.setPage}
          onPageSizeChange={matrixPagination.setPageSize}
        />
      </div>

      {/* Real User Accounts & Role Approval (Admin Only) */}
      <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-slate-700" />
            <h2 className="text-[15px] font-semibold text-slate-900">
              已注册成员与角色授权审批
            </h2>
          </div>
          {!isRealAdmin && (
            <span className="inline-flex items-center gap-1 text-[12px] text-slate-500">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>仅「系统管理员」可调整成员角色</span>
            </span>
          )}
        </div>

        {isRealAdmin ? (
          <>
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0] text-[12px] text-slate-500 font-medium">
                  <tr>
                    <th className="py-2.5 px-5">成员姓名</th>
                    <th className="py-2.5 px-4">所属部门</th>
                    <th className="py-2.5 px-4">申请目标角色</th>
                    <th className="py-2.5 px-4">当前状态</th>
                    <th className="py-2.5 px-5 text-right">授予角色</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {usersPagination.pagedItems.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-medium text-slate-900">
                        {u.displayName}
                        {u.uid === currentUser.uid && (
                          <span className="ml-1.5 text-[11.5px] text-slate-500">（本人）</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.department}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {ROLE_DEFINITIONS[u.requestedRole]?.shortLabel || u.requestedRole}
                      </td>
                      <td className="py-3 px-4">
                        {u.status === 'pending_upgrade' ? (
                          <span className="text-[12px] font-medium text-amber-700">
                            待管理员审批升级
                          </span>
                        ) : (
                          <span className="text-[12px] font-medium text-emerald-700">
                            已激活
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <select
                          disabled={updatingUid === u.uid}
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u.uid, e.target.value as UserRole)
                          }
                          className="px-2.5 py-1 text-[12.5px] bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-500 cursor-pointer"
                        >
                          {rolesOrder.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_DEFINITIONS[r].shortLabel}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {usersList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[13px] text-slate-500">
                        暂无其他已注册账号记录
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={usersPagination.totalItems}
              currentPage={usersPagination.page}
              pageSize={usersPagination.pageSize}
              onPageChange={usersPagination.setPage}
              onPageSizeChange={usersPagination.setPageSize}
            />
          </>
        ) : (
          <div className="p-5 text-[13px] text-slate-600">
            您当前的实授角色为「{ROLE_DEFINITIONS[currentUser.role].shortLabel}」，所在部门：{currentUser.department}。
            {currentUser.status === 'pending_upgrade' && (
              <span className="ml-2 text-amber-700 font-medium">
                （您申请升级为「{ROLE_DEFINITIONS[currentUser.requestedRole].shortLabel}」正等待管理员审批）
              </span>
            )}
          </div>
        )}
      </div>

      {/* Audit Logs (Visible to Legal Lead & Admin) */}
      {canViewAudit && (
        <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-700" />
            <h2 className="text-[15px] font-semibold text-slate-900">
              RBAC 权限与合同合规审计日志
            </h2>
          </div>
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
            {auditPagination.pagedItems.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex items-start justify-between gap-4 text-[12.5px]"
              >
                <div>
                  <span className="font-medium text-slate-900">{log.actorName}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="text-slate-500">
                    {ROLE_DEFINITIONS[log.actorRole]?.shortLabel || log.actorRole}
                  </span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-medium text-slate-800">{log.action}</span>
                  <div className="text-slate-500 mt-0.5">{log.detail}</div>
                </div>
                <span className="font-mono-tabular text-[11.5px] text-slate-400 shrink-0">
                  {log.createdAtLabel}
                </span>
              </div>
            ))}
            {auditLogs.length === 0 && (
              <div className="py-8 text-center text-[13px] text-slate-500">
                暂无新增审计事件记录
              </div>
            )}
          </div>
          <TablePagination
            totalItems={auditPagination.totalItems}
            currentPage={auditPagination.page}
            pageSize={auditPagination.pageSize}
            onPageChange={auditPagination.setPage}
            onPageSizeChange={auditPagination.setPageSize}
          />
        </div>
      )}
      </div>
    </div>
  );
};
