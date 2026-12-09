import React, { useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  serverTimestamp,
  writeBatch,
  collection,
} from 'firebase/firestore';
import { ShieldCheck, LogIn, Check, LogOut } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { ROLE_DEFINITIONS, UserProfile, UserRole } from '../types/auth';

interface AuthGateProps {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  loadingAuth: boolean;
  onProfileCreated: (profile: UserProfile) => void;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'minwenfeng88@gmail.com';

export const AuthGate: React.FC<AuthGateProps> = ({
  firebaseUser,
  userProfile,
  loadingAuth,
  onProfileCreated,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Registration onboarding state
  const [displayName, setDisplayName] = useState(
    firebaseUser?.displayName || ''
  );
  const [department, setDepartment] = useState('法务合规部');
  const [requestedRole, setRequestedRole] = useState<UserRole>(
    firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'legal_reviewer'
  );
  const [submittingReg, setSubmittingReg] = useState(false);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.displayName && !displayName) {
        setDisplayName(result.user.displayName);
      }
      if (result.user.email === BOOTSTRAPPED_ADMIN_EMAIL) {
        setRequestedRole('admin');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '登录失败，请重试';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSubmittingReg(true);
    setAuthError(null);

    const isBootstrappedAdmin = firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
    // Security invariant: only bootstrapped admin can self-assign elevated role on creation;
    // standard employees start with least-privilege 'initiator' while requestedRole awaits approval.
    const assignedRole: UserRole = isBootstrappedAdmin ? requestedRole : 'initiator';
    const initialStatus: UserProfile['status'] =
      isBootstrappedAdmin || requestedRole === 'initiator'
        ? 'active'
        : 'pending_upgrade';

    const cleanName = (displayName.trim() || firebaseUser.displayName || '企业成员').slice(0, 64);
    const cleanDept = (department.trim() || '业务部门').slice(0, 64);

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', firebaseUser.uid);
      const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
      const auditRef = doc(collection(db, 'audit_logs'));

      batch.set(userRef, {
        uid: firebaseUser.uid,
        displayName: cleanName,
        department: cleanDept,
        role: assignedRole,
        requestedRole,
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(privateRef, {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(auditRef, {
        actorUid: firebaseUser.uid,
        actorName: cleanName,
        actorRole: assignedRole,
        action: '账号注册与角色初始化',
        targetType: 'user',
        targetId: firebaseUser.uid,
        detail: isBootstrappedAdmin
          ? `初始管理员账号已激活（角色：${ROLE_DEFINITIONS[assignedRole].shortLabel}）`
          : `新成员注册完成（初始权限：业务发起人，申请角色：${ROLE_DEFINITIONS[requestedRole].shortLabel}）`,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      onProfileCreated({
        uid: firebaseUser.uid,
        displayName: cleanName,
        department: cleanDept,
        role: assignedRole,
        requestedRole,
        status: initialStatus,
        email: firebaseUser.email || undefined,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
      } catch (wrapped) {
        setAuthError(
          wrapped instanceof Error ? wrapped.message : '注册写入失败，请检查网络或权限'
        );
      }
    } finally {
      setSubmittingReg(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <div className="text-[13.5px] text-slate-500">正在校验账号与权限状态...</div>
      </div>
    );
  }

  // Case 1: Not signed in -> Login / Register Gate
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="max-w-[980px] w-full bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Enterprise Role & Security Overview */}
          <div className="lg:col-span-7 p-8 bg-[#0F172A] text-white flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded bg-white text-[#0F172A] flex items-center justify-center text-xs font-bold">
                  契
                </div>
                <span className="text-[16px] font-semibold tracking-tight">
                  契约明鉴 · 法务合同 AI 辅助审核工作台
                </span>
              </div>
              <h1 className="mt-6 text-[24px] font-semibold leading-snug text-wrap-balance">
                基于合同生命周期的精细化角色权限控制
              </h1>
              <p className="mt-2.5 text-[13px] text-slate-300 leading-relaxed">
                依据企业内控与职责分离原则，不同岗位登录后仅开放对应的数据可见域与操作授权。
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.values(ROLE_DEFINITIONS) as typeof ROLE_DEFINITIONS[UserRole][]).map(
                  (def) => (
                    <div
                      key={def.role}
                      className="p-3.5 rounded bg-white/5 border border-white/10 space-y-1"
                    >
                      <div className="text-[13px] font-semibold text-white">
                        {def.shortLabel}
                      </div>
                      <div className="text-[11.5px] text-slate-300 leading-relaxed">
                        {def.summary}
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center gap-2 text-[12px] text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>身份认证与最小权限校验由服务端安全规则强约束执行</span>
            </div>
          </div>

          {/* Right: Sign In / Sign Up Action */}
          <div className="lg:col-span-5 p-8 flex flex-col justify-center space-y-6">
            <div>
              <h2 className="text-[19px] font-semibold text-slate-900">
                账号登录与新成员注册
              </h2>
              <p className="mt-1.5 text-[13px] text-slate-500 leading-relaxed">
                使用企业账号一键登录；首次登录系统将自动引导您完成部门绑定与岗位角色申请。
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-[12.5px] text-red-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-[13.5px] font-medium rounded-md flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? '正在验证身份...' : '使用 Google 账号登录 / 注册'}</span>
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-2 text-[12px] text-slate-500">
              <div className="font-medium text-slate-700">注册与授权说明</div>
              <p className="leading-relaxed">
                为防止未授权越权访问合同机密，普通新成员注册后默认启用「业务发起人」基础权限，您可在注册表单勾选目标岗位（如法务审核人），由系统管理员在「角色与权限管理」中一键审批激活。
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Signed in with Google, but Firestore profile doesn't exist yet -> Registration Onboarding
  if (!userProfile) {
    const isAdminEmail = firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <form
          onSubmit={handleCompleteRegistration}
          className="max-w-xl w-full bg-white border border-slate-200 rounded-lg p-7 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-[18px] font-semibold text-slate-900">
                欢迎加入契约明鉴 · 完成账号注册
              </h2>
              <p className="text-[12.5px] text-slate-500 mt-1">
                已认证邮箱：{firebaseUser.email}
                {isAdminEmail ? '（已识别为初始系统管理员）' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>切换账号</span>
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-[12.5px] text-red-700">
              {authError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div>
              <label className="block text-[12px] font-medium text-slate-700 mb-1">
                姓名 / 称呼
              </label>
              <input
                required
                type="text"
                maxLength={64}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="如：沈明 / 潘功杰"
                className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-slate-700 mb-1">
                所属部门
              </label>
              <input
                required
                type="text"
                maxLength={64}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="如：法务合规部 / IT采购部"
                className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-slate-700 mb-2">
              {isAdminEmail
                ? '选择初始激活角色（管理员可直接激活并支持后续切换视角）'
                : '选择您的业务岗位（默认先授予业务发起人权限，高阶角色待管理员确认）'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.values(ROLE_DEFINITIONS) as typeof ROLE_DEFINITIONS[UserRole][]).map(
                (def) => {
                  const selected = requestedRole === def.role;
                  return (
                    <button
                      key={def.role}
                      type="button"
                      onClick={() => setRequestedRole(def.role)}
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        selected
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-semibold text-slate-900">
                          {def.shortLabel}
                        </span>
                        {selected && <Check className="w-4 h-4 text-slate-900" />}
                      </div>
                      <div className="text-[11.5px] text-slate-500 mt-1 leading-relaxed">
                        {def.typicalHolder}
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submittingReg}
              className="px-5 py-2.5 bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-[13px] font-medium rounded transition-colors cursor-pointer"
            >
              {submittingReg ? '正在创建账号...' : '完成注册并进入工作台'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return null;
};
