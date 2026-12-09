import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Link2,
  Check,
  Edit3,
  X,
  FileOutput,
  FileBarChart,
  Layers,
  RotateCcw,
  ArrowUpRight,
  Lock,
  CheckCircle2,
  BookOpen,
  PenLine,
  Trash2,
  Sparkles,
  Search,
  Plus,
} from 'lucide-react';
import {
  CONTRACT_CATEGORY_TREE,
  ContractCategoryL1,
  ContractChapter,
  ContractClause,
  ContractItem,
  ContractMaterialType,
  ContractTemplateSpec,
  OurPartySpec,
  ReferenceDocSpec,
  ReviewFinding,
  ReviewSchemeSpec,
  ReviewStatus,
  RISK_TAG_GROUPS,
  RiskTag,
  Severity,
} from '../types/contract';
import { ROLE_DEFINITIONS, UserProfile, UserRole } from '../types/auth';
import { NewContractModal } from './NewContractModal';
import { TablePagination, useTablePagination } from './TablePagination';

interface WorkbenchProps {
  contracts: ContractItem[];
  templates: ContractTemplateSpec[];
  ourParties: OurPartySpec[];
  schemes: ReviewSchemeSpec[];
  referenceDocs?: ReferenceDocSpec[];
  selectedContractId: string;
  viewMode: 'list' | 'detail';
  onChangeViewMode: (mode: 'list' | 'detail') => void;
  userProfile: UserProfile;
  effectiveRole: UserRole;
  onSelectContract: (id: string) => void;
  onAddContract: (contract: ContractItem) => void;
  onUpdateFinding: (
    contractId: string,
    findingId: string,
    updates: Partial<ReviewFinding>
  ) => void;
  onAddManualFinding: (
    contractId: string,
    finding: ReviewFinding,
    alsoPromoteToCandidate?: boolean
  ) => void;
  onDeleteManualFinding: (contractId: string, findingId: string) => void;
  onPromoteManualFindingToCandidate?: (
    contractTitle: string,
    finding: ReviewFinding
  ) => void;
  onRecordRejectionToRules: (
    contractTitle: string,
    finding: ReviewFinding,
    reason: string
  ) => void;
  onSupplementMaterial?: (contractId: string, materialType: ContractMaterialType) => void;
  onFinalSignOff: (contractId: string) => void;
  onGoToReport: (contractId: string) => void;
}

type OrderMode = 'sequential' | 'severity' | 'cross';
type QueueStatusFilter = '待办中' | '全部' | ReviewStatus;

export const Workbench: React.FC<WorkbenchProps> = ({
  contracts,
  templates,
  ourParties,
  schemes,
  referenceDocs = [],
  selectedContractId,
  viewMode,
  onChangeViewMode,
  userProfile,
  effectiveRole,
  onSelectContract,
  onAddContract,
  onUpdateFinding,
  onAddManualFinding,
  onDeleteManualFinding,
  onPromoteManualFindingToCandidate,
  onRecordRejectionToRules,
  onSupplementMaterial,
  onFinalSignOff,
  onGoToReport,
}) => {
  const perms = ROLE_DEFINITIONS[effectiveRole].permissions;

  const visibleContracts = useMemo(() => {
    if (perms.viewAllDepartments) return contracts;
    return contracts.filter((c) => c.ownerId === userProfile.uid);
  }, [contracts, perms.viewAllDepartments, userProfile.uid]);

  const contract =
    visibleContracts.find((c) => c.id === selectedContractId) ||
    visibleContracts[0];

  // List view filter & modal states
  const [showNewModal, setShowNewModal] = useState(false);
  const [listSearch, setListSearch] = useState('');
  const [listStatusFilter, setListStatusFilter] = useState<QueueStatusFilter>('待办中');
  const [listL1Filter, setListL1Filter] = useState<'全部' | ContractCategoryL1>('全部');
  const [listSchemeFilter, setListSchemeFilter] = useState<string>('全部');
  const [listOnlyHighRisk, setListOnlyHighRisk] = useState(false);
  const [listOnlyVerify, setListOnlyVerify] = useState(false);

  const [orderMode, setOrderMode] = useState<OrderMode>('sequential');
  const [statusFilter, setStatusFilter] = useState<'全部' | '待处置' | '待核实' | '高风险' | '人工补录'>('全部');
  const [activeMaterialFilter, setActiveMaterialFilter] = useState<string>('全部');
  const [skeletonExpanded, setSkeletonExpanded] = useState(true);
  const [activeClauseId, setActiveClauseId] = useState<string | null>(
    contract?.findings[0]?.clauseId || null
  );
  const [linkedFlashClauseId, setLinkedFlashClauseId] = useState<string | null>(null);
  const [showPipelineDrawer, setShowPipelineDrawer] = useState(false);

  const [editingFindingId, setEditingFindingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [rejectingFindingId, setRejectingFindingId] = useState<string | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [previewRefDoc, setPreviewRefDoc] = useState<ReferenceDocSpec | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Manual revision modal states (when AI misses an issue)
  const [manualTarget, setManualTarget] = useState<{
    chapter: ContractChapter;
    clause: ContractClause;
  } | null>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualQuote, setManualQuote] = useState('');
  const [manualSuggested, setManualSuggested] = useState('');
  const [manualSeverity, setManualSeverity] = useState<Severity>('中风险');
  const [manualRiskTag, setManualRiskTag] = useState<RiskTag>('违约责任');
  const [manualRationale, setManualRationale] = useState('');
  const [manualAlsoPromote, setManualAlsoPromote] = useState(false);
  const [promotedFindingIds, setPromotedFindingIds] = useState<Record<string, boolean>>({});

  const clauseRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const scrollToClause = (clauseId: string, isCrossTarget = false) => {
    setActiveClauseId(clauseId);
    if (isCrossTarget) {
      setLinkedFlashClauseId(clauseId);
      setTimeout(() => setLinkedFlashClauseId(null), 2200);
    }
    const el = clauseRefs.current[clauseId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const findingsByClause = useMemo(() => {
    const map: Record<string, ReviewFinding[]> = {};
    if (!contract) return map;
    for (const f of contract.findings) {
      if (!map[f.clauseId]) map[f.clauseId] = [];
      map[f.clauseId].push(f);
    }
    return map;
  }, [contract]);

  const clauseOrderIndex = useMemo(() => {
    const idxMap: Record<string, number> = {};
    if (!contract) return idxMap;
    let idx = 0;
    contract.chapters.forEach((ch) => {
      ch.clauses.forEach((cl) => {
        idxMap[cl.id] = idx++;
      });
    });
    return idxMap;
  }, [contract]);

  const severityWeight: Record<Severity, number> = {
    高风险: 0,
    中风险: 1,
    低风险: 2,
  };

  const displayedFindings = useMemo(() => {
    if (!contract) return [];
    let list = [...contract.findings];

    if (orderMode === 'cross') {
      list = list.filter((f) => f.isCrossClause);
    }

    if (statusFilter === '待处置') {
      list = list.filter((f) => f.disposition === '待处置');
    } else if (statusFilter === '待核实') {
      list = list.filter((f) => f.resultStatus === '待核实');
    } else if (statusFilter === '高风险') {
      list = list.filter((f) => f.severity === '高风险');
    } else if (statusFilter === '人工补录') {
      list = list.filter((f) => f.source === 'manual');
    }

    if (orderMode === 'sequential') {
      list.sort(
        (a, b) =>
          (clauseOrderIndex[a.clauseId] ?? 999) -
          (clauseOrderIndex[b.clauseId] ?? 999)
      );
    } else if (orderMode === 'severity') {
      list.sort((a, b) => severityWeight[a.severity] - severityWeight[b.severity]);
    }
    return list;
  }, [contract, orderMode, statusFilter, clauseOrderIndex]);

  useEffect(() => {
    setActiveClauseId(contract?.findings[0]?.clauseId || null);
    setEditingFindingId(null);
    setRejectingFindingId(null);
    setActiveMaterialFilter('全部');
    setStatusFilter('全部');
    setShowPipelineDrawer(false);
    setManualTarget(null);
  }, [contract?.id]);

  const listSchemes = useMemo(() => {
    const codes = Array.from(
      new Set(visibleContracts.map((c) => c.schemeId || c.ruleSetVersion).filter(Boolean))
    );
    return codes;
  }, [visibleContracts]);

  const filteredListContracts = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return visibleContracts.filter((c) => {
      if (q) {
        const hit =
          c.title.toLowerCase().includes(q) ||
          c.contractNo.toLowerCase().includes(q) ||
          c.counterparty.toLowerCase().includes(q) ||
          (c.categoryLevel2 || c.category).toLowerCase().includes(q) ||
          (c.ourPartyName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (listStatusFilter === '待办中') {
        if (c.status === '已完成') return false;
      } else if (listStatusFilter !== '全部' && c.status !== listStatusFilter) {
        return false;
      }
      if (listL1Filter !== '全部' && c.categoryLevel1 !== listL1Filter) {
        return false;
      }
      if (listSchemeFilter !== '全部') {
        const key = c.schemeId || c.ruleSetVersion;
        if (key !== listSchemeFilter) return false;
      }
      if (
        listOnlyHighRisk &&
        !c.findings.some((f) => f.severity === '高风险' && f.disposition === '待处置')
      ) {
        return false;
      }
      if (listOnlyVerify && !c.findings.some((f) => f.resultStatus === '待核实')) {
        return false;
      }
      return true;
    });
  }, [
    visibleContracts,
    listSearch,
    listStatusFilter,
    listL1Filter,
    listSchemeFilter,
    listOnlyHighRisk,
    listOnlyVerify,
  ]);

  const listPagination = useTablePagination(filteredListContracts, 10);

  const listMetrics = useMemo(() => {
    const total = visibleContracts.length;
    const pendingReview = visibleContracts.filter((c) => c.status !== '已完成').length;
    const activeContracts = visibleContracts.filter((c) => c.status !== '已完成');
    const totalHigh = activeContracts.reduce(
      (sum, c) => sum + c.findings.filter((f) => f.severity === '高风险' && f.disposition === '待处置').length,
      0
    );
    const totalVerify = visibleContracts.reduce(
      (sum, c) => sum + c.findings.filter((f) => f.resultStatus === '待核实').length,
      0
    );
    const completed = visibleContracts.filter((c) => c.humanDurationMin !== null);
    const avgHumanMin =
      completed.length > 0
        ? Math.round(
            completed.reduce(
              (acc, c) => acc + c.aiDurationMin + (c.humanDurationMin || 0),
              0
            ) / completed.length
          )
        : 40;
    return { total, pendingReview, totalHigh, totalVerify, avgHumanMin };
  }, [visibleContracts]);

  const handleOpenDetail = (contractId: string) => {
    onSelectContract(contractId);
    onChangeViewMode('detail');
  };

  if (!contract || visibleContracts.length === 0) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="max-w-md bg-white border border-slate-200 rounded-md p-6 text-center space-y-3">
          <div className="text-[15px] font-semibold text-slate-900">
            您当前尚无可查阅的个人合同
          </div>
          <p className="text-[13px] text-slate-500">
            依据「业务发起人」数据隔离策略，仅可查阅本人发起的合同审核任务。请先新建合同发起 AI 初审。
          </p>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="px-4 py-2 bg-[#0F172A] text-white text-[13px] font-medium rounded cursor-pointer"
          >
            新建合同审核
          </button>
        </div>
        {showNewModal && (
          <NewContractModal
            templates={templates}
            ourParties={ourParties}
            schemes={schemes}
            userProfile={userProfile}
            onClose={() => setShowNewModal(false)}
            onCreated={(created) => {
              onAddContract(created);
              setShowNewModal(false);
              handleOpenDetail(created.id);
            }}
          />
        )}
      </div>
    );
  }

  if (viewMode === 'list') {
    const statusOptions: QueueStatusFilter[] = [
      '待办中',
      '待人工复核',
      '需业务补充',
      '待终审放行',
      '已完成',
      '全部',
    ];

    const getStatusOptionCount = (st: QueueStatusFilter) => {
      if (st === '全部') return visibleContracts.length;
      if (st === '待办中') return visibleContracts.filter((c) => c.status !== '已完成').length;
      return visibleContracts.filter((c) => c.status === st).length;
    };

    return (
      <div className="h-full flex flex-col overflow-hidden px-6 py-5 gap-4">
        {/* Fixed Top Header + KPI + Filters */}
        <div className="shrink-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[22px] font-semibold text-slate-900 tracking-tight">
                {perms.viewAllDepartments ? '合同审核队列与工作台' : '我的合同审核'}
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">
                两级业务分类 · 我方主体与角色识别确认 · 点击任意合同行进入三栏原文对照与条款处置
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F172A] hover:bg-slate-800 text-white text-[13px] font-medium rounded-md transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>新建合同审核</span>
            </button>
          </div>

        {/* Actionable KPI Strip (Clickable to filter queue) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <button
            type="button"
            onClick={() => {
              setListStatusFilter('待办中');
              setListOnlyHighRisk(false);
              setListOnlyVerify(false);
            }}
            className={`px-5 py-3.5 text-left transition-colors cursor-pointer ${
              listStatusFilter === '待办中' && !listOnlyHighRisk && !listOnlyVerify
                ? 'bg-slate-50/90'
                : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between text-[12px] text-slate-500">
              <span>在办待审合同</span>
              {listStatusFilter === '待办中' && !listOnlyHighRisk && !listOnlyVerify && (
                <span className="text-[11px] font-medium text-slate-900">当前筛选</span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                {listMetrics.pendingReview}
              </span>
              <span className="text-[12px] text-slate-500">份进行中（共 {listMetrics.total} 份）</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setListOnlyHighRisk((prev) => !prev);
              setListOnlyVerify(false);
            }}
            className={`px-5 py-3.5 text-left transition-colors cursor-pointer ${
              listOnlyHighRisk ? 'bg-red-50/50' : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between text-[12px] text-slate-500">
              <span>高风险未处置</span>
              <span className={`text-[11px] font-medium ${listOnlyHighRisk ? 'text-red-700' : 'text-slate-400'}`}>
                {listOnlyHighRisk ? '已筛选高风险' : '点击筛选'}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold text-red-600 font-mono-tabular">
                {listMetrics.totalHigh}
              </span>
              <span className="text-[12px] text-slate-500">处高风险待处置</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setListOnlyVerify((prev) => !prev);
              setListOnlyHighRisk(false);
            }}
            className={`px-5 py-3.5 text-left transition-colors cursor-pointer ${
              listOnlyVerify ? 'bg-amber-50/60' : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between text-[12px] text-slate-500">
              <span>缺件 / 存疑待核实</span>
              <span className={`text-[11px] font-medium ${listOnlyVerify ? 'text-amber-800' : 'text-slate-400'}`}>
                {listOnlyVerify ? '已筛选待核实' : '点击筛选'}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold text-amber-700 font-mono-tabular">
                {listMetrics.totalVerify}
              </span>
              <span className="text-[12px] text-slate-500">项需补核确认</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setListStatusFilter('全部');
              setListOnlyHighRisk(false);
              setListOnlyVerify(false);
            }}
            className={`px-5 py-3.5 text-left transition-colors cursor-pointer ${
              listStatusFilter === '全部' && !listOnlyHighRisk && !listOnlyVerify
                ? 'bg-slate-50/90'
                : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between text-[12px] text-slate-500">
              <span>单份平均耗时（AI+人）</span>
              <span className="text-[11px] text-slate-400">查看全部</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                {listMetrics.avgHumanMin}
              </span>
              <span className="text-[12px] text-emerald-700 font-medium">分钟（纯人工约 120m）</span>
            </div>
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="搜索合同名称、编号、相对方或分类..."
                className="pl-8 pr-3 py-1.5 w-64 text-[13px] bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md text-[12px]">
              {statusOptions.map((st) => {
                const count = getStatusOptionCount(st);
                const active = listStatusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setListStatusFilter(st)}
                    className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={listL1Filter}
              onChange={(e) => setListL1Filter(e.target.value as '全部' | ContractCategoryL1)}
              className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="全部">全部分类（6 大一级）</option>
              {CONTRACT_CATEGORY_TREE.map((g) => (
                <option key={g.level1} value={g.level1}>
                  {g.level1}
                </option>
              ))}
            </select>

            <select
              value={listSchemeFilter}
              onChange={(e) => setListSchemeFilter(e.target.value)}
              className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="全部">全部审查方案</option>
              {listSchemes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>
        </div>

        {/* Unified Contract Queue Table (Scrollable Body + Sticky Thead + Pagination) */}
        <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                <tr className="text-[12px] text-slate-500 font-medium">
                  <th className="py-3 px-4">合同名称与编号</th>
                  <th className="py-3 px-3">分类与我方角色</th>
                  <th className="py-3 px-3">处置进度与风险分布</th>
                  <th className="py-3 px-3">当前环节 · AI 耗时</th>
                  <th className="py-3 px-4 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-[13px]">
                {listPagination.pagedItems.map((c) => {
                  const total = c.findings.length;
                  const disposed = c.findings.filter((f) => f.disposition !== '待处置').length;
                  const remaining = total - disposed;
                  const high = c.findings.filter((f) => f.severity === '高风险').length;
                  const verify = c.findings.filter((f) => f.resultStatus === '待核实').length;
                  const manual = c.findings.filter((f) => f.source === 'manual').length;
                  const progressPct = total > 0 ? Math.round((disposed / total) * 100) : 100;
                  const isDone = c.status === '已完成';
                  const isCurrent = c.id === contract.id;

                  return (
                    <tr
                      key={c.id}
                      onClick={() => handleOpenDetail(c.id)}
                      className={`hover:bg-slate-50/90 transition-colors cursor-pointer ${
                        isCurrent ? 'bg-slate-50/40' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {c.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
                          <span className="font-mono-tabular text-slate-700">
                            {c.contractNo}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{c.counterparty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {c.schemeId ? `${c.schemeId} ${c.schemeVersion || ''}` : c.ruleSetVersion}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {c.materials ? `${c.materials.length} 份材料 / ` : ''}
                            {c.pages} 页
                          </span>
                        </div>
                        {c.missingMaterials && c.missingMaterials.length > 0 && (
                          <div className="mt-1 text-[11.5px] text-red-600 font-medium">
                            缺件：{c.missingMaterials.join('、')}（需补充核验）
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="font-medium text-slate-900">
                          {c.categoryLevel2 || c.category}
                        </div>
                        <div className="mt-1 text-[12px] text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span>我方：{c.ourRole || '待确认'}</span>
                          {c.ourContractLabel && (
                            <>
                              <span aria-hidden="true">/</span>
                              <span>{c.ourContractLabel}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top min-w-[230px]">
                        <div className="flex items-center justify-between gap-3 text-[12px]">
                          <span className="font-mono-tabular font-medium text-slate-800">
                            {remaining > 0 ? `剩余 ${remaining} 条待处` : `${disposed}/${total} 已完成`}
                          </span>
                          <div className="flex items-center gap-2 font-mono-tabular">
                            {high > 0 && (
                              <span className="text-red-600 font-semibold">{high} 高风险</span>
                            )}
                            {verify > 0 && (
                              <span className="text-amber-700 font-medium">{verify} 待核实</span>
                            )}
                            {manual > 0 && (
                              <span className="text-indigo-700">{manual} 补录</span>
                            )}
                          </div>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              isDone ? 'bg-emerald-600' : 'bg-slate-800'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <div
                          className={`text-[12.5px] font-semibold ${
                            isDone
                              ? 'text-emerald-700'
                              : c.status === '需业务补充'
                              ? 'text-red-600'
                              : c.status === '待终审放行'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {c.status}
                        </div>
                        <div className="mt-1 text-[11.5px] text-slate-500 font-mono-tabular">
                          AI {c.aiDurationMin}m · {c.submittedAt}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetail(c.id);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-[12.5px] font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-900 hover:text-white hover:border-slate-900 rounded transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>{perms.reviewDispositions && !isDone ? '进入审核' : '查看详情'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredListContracts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center space-y-2">
                      <div className="text-[13.5px] text-slate-600">
                        当前筛选条件下暂无匹配合同
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setListSearch('');
                          setListStatusFilter('全部');
                          setListL1Filter('全部');
                          setListSchemeFilter('全部');
                          setListOnlyHighRisk(false);
                          setListOnlyVerify(false);
                        }}
                        className="px-3 py-1.5 text-[12px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                      >
                        查看全部合同记录
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            totalItems={listPagination.totalItems}
            currentPage={listPagination.page}
            pageSize={listPagination.pageSize}
            onPageChange={listPagination.setPage}
            onPageSizeChange={listPagination.setPageSize}
          />
        </div>

        {showNewModal && (
          <NewContractModal
            templates={templates}
            ourParties={ourParties}
            schemes={schemes}
            userProfile={userProfile}
            onClose={() => setShowNewModal(false)}
            onCreated={(created) => {
              onAddContract(created);
              setShowNewModal(false);
              handleOpenDetail(created.id);
            }}
          />
        )}
      </div>
    );
  }

  const isTerminalLocked = contract.status === '已完成';
  const canEditDispositions = perms.reviewDispositions && !isTerminalLocked;

  const totalFindings = contract.findings.length;
  const disposedCount = contract.findings.filter(
    (f) => f.disposition !== '待处置'
  ).length;
  const highCount = contract.findings.filter((f) => f.severity === '高风险').length;
  const verifyCount = contract.findings.filter((f) => f.resultStatus === '待核实').length;
  const crossCount = contract.findings.filter((f) => f.isCrossClause).length;
  const manualCount = contract.findings.filter((f) => f.source === 'manual').length;

  const handleAccept = (f: ReviewFinding) => {
    if (!canEditDispositions) return;
    onUpdateFinding(contract.id, f.id, {
      disposition: '已采纳',
      dispositionTime: '刚刚',
    });
    setEditingFindingId(null);
    setRejectingFindingId(null);
    scrollToClause(f.clauseId);
    showToast(`已采纳「${f.clauseRef}」修改建议，正文已同步修订预览`);
  };

  const handleOpenEdit = (f: ReviewFinding) => {
    if (!canEditDispositions) return;
    setEditingFindingId(f.id);
    setRejectingFindingId(null);
    setEditDraft(f.editedSuggestion || f.suggestedText);
  };

  const handleSaveEdit = (f: ReviewFinding) => {
    if (!canEditDispositions || !editDraft.trim()) return;
    onUpdateFinding(contract.id, f.id, {
      disposition: '调整后采纳',
      editedSuggestion: editDraft.trim(),
      dispositionTime: '刚刚',
    });
    setEditingFindingId(null);
    scrollToClause(f.clauseId);
    showToast(`已保存「${f.clauseRef}」自定义修订文本`);
  };

  const handleConfirmReject = (f: ReviewFinding, reason: string) => {
    if (!canEditDispositions) return;
    const finalReason = reason.trim() || '法务人工复核判定无需修改';
    onUpdateFinding(contract.id, f.id, {
      disposition: '不采纳',
      rejectionReason: finalReason,
      dispositionTime: '刚刚',
    });
    onRecordRejectionToRules(contract.title, f, finalReason);
    setRejectingFindingId(null);
    setRejectReasonInput('');
    showToast('已标记不采纳，理由已归集至「规则库」待确认候选规则');
  };

  const handleResetDisposition = (f: ReviewFinding) => {
    if (!canEditDispositions) return;
    onUpdateFinding(contract.id, f.id, {
      disposition: '待处置',
      rejectionReason: undefined,
      dispositionTime: undefined,
    });
  };

  const openManualModal = (chapter: ContractChapter, clause: ContractClause) => {
    if (!canEditDispositions) return;
    const rawSelection = window.getSelection()?.toString().trim() || '';
    const prefillQuote =
      rawSelection.length >= 2 && clause.text.includes(rawSelection)
        ? rawSelection
        : clause.text;
    setManualTarget({ chapter, clause });
    setManualTitle('');
    setManualQuote(prefillQuote);
    setManualSuggested('');
    setManualSeverity('中风险');
    setManualRiskTag('违约责任');
    setManualRationale('');
    setManualAlsoPromote(false);
  };

  const handleSaveManualFinding = () => {
    if (!manualTarget || !canEditDispositions) return;
    const quote = manualQuote.trim();
    const suggested = manualSuggested.trim();
    if (!quote || !suggested) return;

    const { chapter, clause } = manualTarget;
    const newFinding: ReviewFinding = {
      id: `manual-${Date.now()}`,
      clauseId: clause.id,
      clauseRef: `${clause.number} ${chapter.title}`,
      chapterTitle: chapter.title,
      title: manualTitle.trim() || `人工补充修订（${clause.number}）`,
      severity: manualSeverity,
      riskTag: manualRiskTag,
      confidence: '高',
      source: 'manual',
      createdBy: userProfile.displayName,
      ruleId: 'MANUAL',
      ruleName: '法务人工复核补充',
      skillName: '人工复核补录',
      rationale:
        manualRationale.trim() ||
        'AI 初审未覆盖该条款细节，经法务人工复核后补充修订意见。',
      originalQuote: quote,
      suggestedText: suggested,
      editedSuggestion: suggested,
      disposition: '调整后采纳',
      dispositionTime: '刚刚',
    };

    onAddManualFinding(contract.id, newFinding, manualAlsoPromote);
    if (manualAlsoPromote) {
      setPromotedFindingIds((prev) => ({ ...prev, [newFinding.id]: true }));
    }
    setManualTarget(null);
    scrollToClause(clause.id);
    showToast(
      manualAlsoPromote
        ? `已添加「${clause.number}」人工修订，并同步沉淀至候选规则库`
        : `已添加「${clause.number}」人工修订，正文已同步红线预览`
    );
  };

  const handleDeleteManual = (f: ReviewFinding) => {
    if (!canEditDispositions || f.source !== 'manual') return;
    onDeleteManualFinding(contract.id, f.id);
    showToast(`已移除「${f.clauseRef}」人工补录修订`);
  };

  const handleExportRedline = () => {
    if (!perms.exportRedline) return;
    const lines: string[] = [
      `【修订稿预览】${contract.title} (${contract.contractNo})`,
      `相对方：${contract.counterparty}`,
      `规则集：${contract.ruleSetVersion}`,
      `处置进度：${disposedCount}/${totalFindings}${manualCount > 0 ? `（含人工补录 ${manualCount} 条）` : ''}`,
      '------------------------------------------------------------',
      '',
    ];
    contract.chapters.forEach((ch) => {
      lines.push(`${ch.numberLabel} ${ch.title}`);
      ch.clauses.forEach((cl) => {
        const acceptedList = (findingsByClause[cl.id] || []).filter(
          (f) => f.disposition === '已采纳' || f.disposition === '调整后采纳'
        );
        if (acceptedList.length > 0) {
          let updatedText = cl.text;
          const extraNotes: string[] = [];
          acceptedList.forEach((accepted) => {
            const finalSug = accepted.editedSuggestion || accepted.suggestedText;
            const tag = accepted.source === 'manual' ? '[人工补录]' : '[AI建议]';
            if (updatedText.includes(accepted.originalQuote)) {
              updatedText = updatedText.replace(
                accepted.originalQuote,
                `${tag}[删除: ${accepted.originalQuote}] [替换为: ${finalSug}]`
              );
            } else {
              extraNotes.push(`${tag}[修订建议: ${finalSug}]`);
            }
          });
          lines.push(
            `  ${cl.number} ${updatedText}${extraNotes.length ? ' ' + extraNotes.join(' ') : ''}`
          );
        } else {
          lines.push(`  ${cl.number} ${cl.text}`);
        }
      });
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${contract.contractNo}_${contract.title}_修订对照稿.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出带修订痕迹的合同对照文本');
  };

  const renderClauseText = (clauseId: string, fullText: string) => {
    const clauseFindings = findingsByClause[clauseId] || [];
    const activeRedlines = clauseFindings.filter(
      (f) =>
        (f.disposition === '已采纳' || f.disposition === '调整后采纳') &&
        f.originalQuote &&
        fullText.includes(f.originalQuote)
    );

    if (activeRedlines.length > 0) {
      // Build non-overlapping segments from earliest occurrence (manual/latest takes precedence on conflict)
      const candidates = activeRedlines
        .map((f) => {
          const start = fullText.indexOf(f.originalQuote);
          return {
            finding: f,
            start,
            end: start + f.originalQuote.length,
          };
        })
        .filter((r) => r.start >= 0)
        .sort((a, b) => a.start - b.start || b.end - a.end);

      const nonOverlapping: typeof candidates = [];
      let cursor = 0;
      for (const item of candidates) {
        if (item.start >= cursor) {
          nonOverlapping.push(item);
          cursor = item.end;
        }
      }

      if (nonOverlapping.length > 0) {
        const nodes: React.ReactNode[] = [];
        let pos = 0;
        nonOverlapping.forEach((seg, idx) => {
          if (seg.start > pos) {
            nodes.push(<span key={`txt-${idx}`}>{fullText.slice(pos, seg.start)}</span>);
          }
          const replacement =
            seg.finding.editedSuggestion || seg.finding.suggestedText;
          nodes.push(
            <span key={`redline-${seg.finding.id}`}>
              <del className="bg-red-50 text-red-700 line-through decoration-red-500 px-0.5 rounded-xs">
                {seg.finding.originalQuote}
              </del>
              <ins className="bg-emerald-50 text-emerald-800 no-underline border-b-2 border-emerald-500 px-1 py-0.5 mx-0.5 rounded-xs font-medium">
                {replacement}
              </ins>
            </span>
          );
          pos = seg.end;
        });
        if (pos < fullText.length) {
          nodes.push(<span key="txt-tail">{fullText.slice(pos)}</span>);
        }
        return <span>{nodes}</span>;
      }
    }

    const pendingFinding = clauseFindings[0];
    if (pendingFinding && fullText.includes(pendingFinding.originalQuote)) {
      const idx = fullText.indexOf(pendingFinding.originalQuote);
      const before = fullText.slice(0, idx);
      const after = fullText.slice(idx + pendingFinding.originalQuote.length);
      const highlightClass =
        pendingFinding.severity === '高风险'
          ? 'bg-red-50/90 border-b border-red-400/70 text-slate-900'
          : 'bg-amber-50/90 border-b border-amber-400/70 text-slate-900';

      return (
        <span>
          {before}
          <span className={`${highlightClass} px-0.5 rounded-xs`}>
            {pendingFinding.originalQuote}
          </span>
          {after}
        </span>
      );
    }

    return <span>{fullText}</span>;
  };

  return (
    <div className="h-full flex flex-col bg-[#F7F8FA] overflow-hidden relative">
      {/* Top Contextual Header */}
      <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onChangeViewMode('list')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            title="返回工作台合同列表"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回列表</span>
          </button>

          <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-[14.5px] font-semibold text-slate-900 truncate max-w-[340px]">
              {contract.title}
            </h2>
            <span className="text-[12px] font-mono-tabular text-slate-500 shrink-0">
              {contract.contractNo}
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-[12.5px] text-slate-500 whitespace-nowrap">
            {contract.schemeId && (
              <>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {contract.schemeId} {contract.schemeVersion || ''}
                </span>
                <span>·</span>
              </>
            )}
            {contract.ourRole && (
              <>
                <span className="text-slate-800 font-medium">
                  我方：{contract.ourRole}
                  {contract.ourContractLabel ? `（${contract.ourContractLabel}）` : ''}
                </span>
                <span>·</span>
              </>
            )}
            <span>{contract.pages} 页</span>
            <span>·</span>
            <span className="font-mono-tabular text-slate-800 font-medium">
              {disposedCount}/{totalFindings} 已处置
            </span>
            {verifyCount > 0 && (
              <>
                <span>·</span>
                <span className="text-amber-700 font-medium">{verifyCount} 待核实</span>
              </>
            )}
            {highCount > 0 && (
              <>
                <span>·</span>
                <span className="text-red-600 font-medium">{highCount} 高风险</span>
              </>
            )}
            {isTerminalLocked && (
              <>
                <span>·</span>
                <span className="text-emerald-700 font-medium">
                  已终审放行{contract.finalApprovedBy ? `（${contract.finalApprovedBy}）` : ''}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPipelineDrawer(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-slate-500" />
            <span>查看审查链路</span>
          </button>

          <button
            type="button"
            onClick={() => onGoToReport(contract.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileBarChart className="w-3.5 h-3.5 text-slate-500" />
            <span>审核报告</span>
          </button>

          {perms.exportRedline && (
            <button
              type="button"
              onClick={handleExportRedline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileOutput className="w-3.5 h-3.5 text-slate-500" />
              <span>导出修订稿</span>
            </button>
          )}

          {perms.finalSignOff && !isTerminalLocked && (
            <button
              type="button"
              onClick={() => {
                onFinalSignOff(contract.id);
                showToast('已完成法务主管终审放行，合同结论已锁定');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>终审放行</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 3-Column Review Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Column 1: Front-to-Back Chapter Outline */}
        <div className="hidden lg:flex w-[228px] shrink-0 bg-white border-r border-slate-200 flex-col overflow-y-auto">
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="text-[12px] font-semibold text-slate-800">
              合同顺读大纲（从前到后）
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              点击章节定位原文与对应意见
            </div>
          </div>
          <div className="p-2 space-y-0.5">
            {contract.chapters.map((ch) => {
              const chFindings = contract.findings.filter((f) =>
                ch.clauses.some((cl) => cl.id === f.clauseId)
              );
              const hasHigh = chFindings.some((f) => f.severity === '高风险');
              const hasCross = chFindings.some((f) => f.isCrossClause);
              const firstClauseId = ch.clauses[0]?.id;
              const isChapterActive = ch.clauses.some(
                (cl) => cl.id === activeClauseId
              );

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => firstClauseId && scrollToClause(firstClauseId)}
                  className={`w-full text-left px-2.5 py-2 rounded transition-colors cursor-pointer ${
                    isChapterActive
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12.5px] font-medium truncate">
                      {ch.numberLabel} {ch.title}
                    </span>
                    {chFindings.length > 0 && (
                      <span
                        className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                          hasHigh ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {chFindings.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="truncate">{ch.skillModule}</span>
                    {hasCross && (
                      <span className="text-slate-500 shrink-0 ml-1">跨条款</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2: Contract Document Paper */}
        <div className="flex-1 overflow-y-auto px-6 py-5 bg-[#F3F4F6]">
          <div className="max-w-[740px] mx-auto space-y-4">
            {/* Collapsible Global Context Skeleton Card */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <button
                type="button"
                onClick={() => setSkeletonExpanded(!skeletonExpanded)}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div>
                  <span className="text-[13px] font-semibold text-slate-900">
                    全局合同骨架摘要（已注入所有专精 Skill 共享上下文）
                  </span>
                  <span className="text-[12px] text-slate-500 ml-2.5">
                    解决切片丢失前后语境问题
                  </span>
                </div>
                {skeletonExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {skeletonExpanded && (
                <div className="px-5 pb-4 pt-1 border-t border-slate-100 text-[12.5px] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2">
                    <div>
                      <span className="text-slate-400">甲方：</span>
                      <span className="text-slate-800 font-medium">
                        {contract.skeleton.partyA}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">乙方：</span>
                      <span className="text-slate-800 font-medium">
                        {contract.skeleton.partyB}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">合同金额：</span>
                      <span className="text-slate-900 font-semibold">
                        {contract.skeleton.contractAmount}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">履行期限：</span>
                      <span className="text-slate-800">{contract.skeleton.term}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-slate-500 mb-1">核心术语与跨条款锚点定义：</div>
                    <div className="space-y-1">
                      {contract.skeleton.keyDefinitions.map((def) => (
                        <div key={def.term} className="text-slate-700">
                          <span className="font-medium text-slate-900">
                            {def.term}：
                          </span>
                          <span>{def.definition}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Contract Full Document Paper */}
            <div className="bg-white border border-slate-200 rounded-md px-8 py-9 shadow-xs">
              <div className="text-center pb-6 border-b border-slate-200">
                <div className="text-[11px] text-slate-400 tracking-wide mb-2">
                  内网审核工作稿 · 仅供法务复核与红线修订
                </div>
                <h2 className="text-[22px] font-semibold text-slate-900 tracking-tight">
                  {contract.title}
                </h2>
                <div className="mt-2 text-[12px] text-slate-500 font-mono-tabular">
                  {contract.contractNo} · 共 {contract.pages} 页 · 签订地：
                  {contract.skeleton.signingLocation}
                </div>
              </div>

              {/* Multi-Material Switcher & Missing Material Supplement Banner */}
              {(contract.materials && contract.materials.length > 1) ||
              (contract.missingMaterials && contract.missingMaterials.length > 0) ? (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  {contract.materials && contract.materials.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                      <span className="text-slate-400 mr-1">材料切换：</span>
                      <button
                        type="button"
                        onClick={() => setActiveMaterialFilter('全部')}
                        className={`px-2.5 py-1 rounded border cursor-pointer ${
                          activeMaterialFilter === '全部'
                            ? 'bg-slate-900 text-white border-slate-900 font-medium'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        全部 ({contract.materials.length})
                      </button>
                      {contract.materials.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setActiveMaterialFilter(m.type)}
                          className={`px-2.5 py-1 rounded border cursor-pointer ${
                            activeMaterialFilter === m.type
                              ? 'bg-slate-900 text-white border-slate-900 font-medium'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {m.type}
                        </button>
                      ))}
                    </div>
                  )}

                  {contract.missingMaterials && contract.missingMaterials.length > 0 && (
                    <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-900">
                      <span>
                        当前缺少「{contract.missingMaterials.join('、')}」，部分跨文件核验规则暂标为「待核实」。
                      </span>
                      {onSupplementMaterial && canEditDispositions && (
                        <button
                          type="button"
                          onClick={() => {
                            onSupplementMaterial(contract.id, contract.missingMaterials![0]);
                            showToast(`已补传「${contract.missingMaterials![0]}」并重新比对一致`);
                          }}
                          className="px-2.5 py-1 bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded font-medium cursor-pointer shrink-0"
                        >
                          模拟补传《{contract.missingMaterials[0]}》并重检
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              <div className="mt-7 space-y-7">
                {contract.chapters
                  .filter(
                    (ch) =>
                      activeMaterialFilter === '全部' ||
                      (ch.materialName || '主协议').includes(activeMaterialFilter)
                  )
                  .map((chapter) => (
                  <section key={chapter.id} className="space-y-3">
                    <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                      <h3 className="text-[15.5px] font-semibold text-slate-900">
                        {chapter.numberLabel} {chapter.title}
                      </h3>
                      <span className="text-[11.5px] text-slate-400">
                        {chapter.materialName ? `${chapter.materialName} · ` : ''}
                        {chapter.skillModule}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {chapter.clauses.map((clause) => {
                        const clFindings = findingsByClause[clause.id] || [];
                        const isSelected = activeClauseId === clause.id;
                        const isFlashed = linkedFlashClauseId === clause.id;
                        const hasAccepted = clFindings.some(
                          (f) =>
                            f.disposition === '已采纳' ||
                            f.disposition === '调整后采纳'
                        );

                        return (
                          <div
                            key={clause.id}
                            ref={(el) => {
                              clauseRefs.current[clause.id] = el;
                            }}
                            onClick={() => setActiveClauseId(clause.id)}
                            className={`group p-3 rounded transition-colors cursor-pointer leading-[1.75] text-[14px] ${
                              isFlashed
                                ? 'bg-blue-50 ring-1 ring-blue-400'
                                : isSelected
                                ? 'bg-slate-50 ring-1 ring-slate-300'
                                : 'hover:bg-slate-50/70'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="font-mono-tabular text-[13px] font-semibold text-slate-500 shrink-0 mt-0.5">
                                {clause.number}
                              </span>
                              <div className="flex-1 text-slate-800">
                                {renderClauseText(clause.id, clause.text)}
                                {(clFindings.length > 0 || canEditDispositions) && (
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                                    <div className="flex items-center gap-3">
                                      {clFindings.length > 0 && (
                                        <span
                                          className={`font-medium ${
                                            hasAccepted
                                              ? 'text-emerald-700'
                                              : clFindings[0].severity === '高风险'
                                              ? 'text-red-600'
                                              : 'text-amber-700'
                                          }`}
                                        >
                                          {hasAccepted
                                            ? `已同步修订文本（${clFindings.filter((f) => f.disposition === '已采纳' || f.disposition === '调整后采纳').length} 处）`
                                            : `${clFindings[0].severity} · ${clFindings[0].ruleId}`}
                                        </span>
                                      )}
                                      {clFindings.some((f) => f.source === 'manual') && (
                                        <span className="px-1.5 py-0.5 text-[10.5px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                                          含人工补录
                                        </span>
                                      )}
                                      {clFindings[0]?.isCrossClause && (
                                        <span className="text-slate-500 flex items-center gap-1">
                                          <Link2 className="w-3 h-3" />
                                          <span>含跨条款联动提示</span>
                                        </span>
                                      )}
                                    </div>
                                    {canEditDispositions && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openManualModal(chapter, clause);
                                        }}
                                        title="可先用鼠标划选条款中局部句子，再点击此处补充修订"
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-opacity cursor-pointer ${
                                          isSelected
                                            ? 'opacity-100'
                                            : 'opacity-0 group-hover:opacity-100'
                                        }`}
                                      >
                                        <PenLine className="w-3 h-3" />
                                        <span>人工补充修订</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Column 3: Right Risk Findings & Cross-Clause Panel */}
        <div className="w-[430px] shrink-0 bg-white border-l border-slate-200 flex flex-col min-h-0">
          <div className="px-4 pt-3.5 pb-3 border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <div className="text-[14px] font-semibold text-slate-900">
                审核意见与跨条款校验
              </div>
              <div className="text-[12px] text-slate-500 font-mono-tabular">
                AI {contract.aiDurationMin}m · {contract.toolCalls} 次调用
              </div>
            </div>

            {!canEditDispositions && (
              <div className="px-3 py-2 rounded bg-slate-100 border border-slate-200 flex items-center gap-2 text-[12px] text-slate-600">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>
                  {isTerminalLocked
                    ? '该合同已完成终审放行，处置意见已锁定归档。'
                    : `当前视角为「${ROLE_DEFINITIONS[effectiveRole].shortLabel}」，仅「法务审核人 / 法务主管」可执行条款处置。`}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded text-[12px]">
              <button
                type="button"
                onClick={() => setOrderMode('sequential')}
                className={`flex-1 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  orderMode === 'sequential'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                从前到后顺读
              </button>
              <button
                type="button"
                onClick={() => setOrderMode('severity')}
                className={`flex-1 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  orderMode === 'severity'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                按风险高低
              </button>
              <button
                type="button"
                onClick={() => setOrderMode('cross')}
                className={`flex-1 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  orderMode === 'cross'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                跨条款关联 ({crossCount})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {(['全部', '待处置', '待核实', '高风险', '人工补录'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'border-slate-900 bg-slate-900 text-white font-medium'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {st === '人工补录'
                    ? `人工补录 (${manualCount})`
                    : st === '待核实'
                    ? `待核实 (${verifyCount})`
                    : st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAFAFB]">
            {displayedFindings.map((f, index) => {
              const isCardSelected = activeClauseId === f.clauseId;
              const isEditing = editingFindingId === f.id;
              const isRejecting = rejectingFindingId === f.id;
              const isDisposed = f.disposition !== '待处置';

              return (
                <div
                  key={f.id}
                  onClick={() => scrollToClause(f.clauseId)}
                  className={`bg-white border rounded-md p-4 transition-colors cursor-pointer ${
                    isCardSelected
                      ? 'border-slate-900 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <div className="flex items-center gap-1.5 text-slate-500 min-w-0">
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span className="font-medium text-slate-800 truncate">
                        {f.clauseRef}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold shrink-0 ${
                          f.severity === '高风险'
                            ? 'text-red-600'
                            : f.severity === '中风险'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {f.severity}
                      </span>
                      <span>·</span>
                      <span className="px-1.5 py-0.5 text-[11px] bg-slate-100 text-slate-700 border border-slate-200 rounded shrink-0">
                        {f.riskTag}
                      </span>
                      {f.source === 'manual' && (
                        <span className="px-1.5 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded shrink-0">
                          人工补录
                        </span>
                      )}
                      {f.isTemplateDeviation && (
                        <span className="px-1.5 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded shrink-0">
                          对方修改
                        </span>
                      )}
                      {f.source !== 'manual' && (
                        <span className="shrink-0">置信度 {f.confidence}</span>
                      )}
                    </div>

                    {isDisposed && (
                      <span
                        className={`text-[11.5px] font-semibold shrink-0 ${
                          f.disposition === '不采纳'
                            ? 'text-slate-500'
                            : 'text-emerald-700'
                        }`}
                      >
                        {f.disposition}
                      </span>
                    )}
                  </div>

                  {f.resultStatus === '待核实' && (
                    <div className="mt-2 px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-[11.5px] text-amber-900">
                      <span className="font-semibold">状态：待核实 · </span>
                      <span>{f.missingMaterialHint || '缺少关联材料或主体证据，待补充确认。'}</span>
                    </div>
                  )}

                  <h4 className="mt-2 text-[14px] font-semibold text-slate-900 leading-snug">
                    {f.title}
                  </h4>
                  <p className="mt-1.5 text-[12.5px] text-slate-600 leading-relaxed">
                    {f.rationale}
                  </p>

                  {f.crossLinks && f.crossLinks.length > 0 && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 p-2.5 rounded bg-slate-50 border border-slate-200/80 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-800">
                        <Link2 className="w-3.5 h-3.5 text-slate-600" />
                        <span>跨条款逻辑关联校验</span>
                      </div>
                      {f.crossLinks.map((link) => (
                        <div key={link.targetClauseId} className="text-[12px]">
                          <button
                            type="button"
                            onClick={() => scrollToClause(link.targetClauseId, true)}
                            className="inline-flex items-center gap-1 font-medium text-slate-900 underline decoration-slate-300 hover:decoration-slate-900 cursor-pointer"
                          >
                            <span>
                              跳转对照 {link.targetClauseRef}（{link.targetTitle}）
                            </span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                          <p className="text-slate-600 mt-0.5 leading-relaxed">
                            {link.relationNote}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 border border-slate-200 rounded overflow-hidden text-[12px]">
                    <div className="px-3 py-2 bg-red-50/40 border-b border-slate-200/80 flex gap-2">
                      <span className="text-red-700 font-medium shrink-0">原文</span>
                      <span className="text-slate-600 line-through">
                        {f.originalQuote}
                      </span>
                    </div>
                    <div className="px-3 py-2 bg-emerald-50/40 flex gap-2">
                      <span className="text-emerald-700 font-medium shrink-0">建议</span>
                      <span className="text-slate-800">
                        {f.editedSuggestion || f.suggestedText}
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const linkedDoc = referenceDocs.find((d) =>
                      d.linkedRuleIds.includes(f.ruleId)
                    );
                    return (
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
                        <span className="truncate">
                          依据 <span className="font-mono-tabular font-medium text-slate-700">{f.ruleId}</span> · {f.ruleName}
                        </span>
                        {linkedDoc && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewRefDoc(linkedDoc);
                            }}
                            className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950 underline decoration-slate-300 hover:decoration-slate-800 shrink-0 cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>查看制度原文</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {isEditing && canEditDispositions && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 pt-3 border-t border-slate-100 space-y-2"
                    >
                      <label className="block text-[12px] font-medium text-slate-700">
                        人工调整修改建议文本：
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full p-2.5 text-[12.5px] border border-slate-300 rounded focus:outline-none focus:border-slate-700"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingFindingId(null)}
                          className="px-3 py-1 text-[12px] text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(f)}
                          className="px-3 py-1 text-[12px] font-medium text-white bg-[#0F172A] hover:bg-slate-800 rounded cursor-pointer"
                        >
                          保存并同步正文
                        </button>
                      </div>
                    </div>
                  )}

                  {isRejecting && canEditDispositions && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 pt-3 border-t border-slate-100 space-y-2"
                    >
                      <div className="text-[12px] font-medium text-slate-700">
                        选择或填写不采纳理由（将沉淀为规则优化依据）：
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          '商务让步已获批',
                          '行业通用惯例',
                          '上下文误判',
                          '非本合同关注重点',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleConfirmReject(f, preset)}
                            className="px-2.5 py-1 text-[11.5px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={rejectReasonInput}
                          onChange={(e) => setRejectReasonInput(e.target.value)}
                          placeholder="或输入其他具体理由..."
                          className="flex-1 px-2.5 py-1 text-[12px] border border-slate-200 rounded focus:outline-none focus:border-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleConfirmReject(f, rejectReasonInput)}
                          className="px-3 py-1 text-[12px] font-medium text-white bg-slate-800 rounded cursor-pointer"
                        >
                          确认
                        </button>
                      </div>
                    </div>
                  )}

                  {canEditDispositions && !isEditing && !isRejecting && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2"
                    >
                      {!isDisposed ? (
                        <div className="grid grid-cols-3 gap-2 w-full">
                          <button
                            type="button"
                            onClick={() => handleAccept(f)}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[12px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>采纳</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(f)}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[12px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>调整</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingFindingId(f.id)}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[12px] font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>不采纳</span>
                          </button>
                        </div>
                      ) : f.source === 'manual' ? (
                        <div className="flex items-center justify-between w-full text-[12px] gap-2">
                          <span className="text-slate-500 truncate">
                            {f.createdBy ? `${f.createdBy} · ` : ''}已写入红线预览
                          </span>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(f)}
                              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>修改</span>
                            </button>
                            {onPromoteManualFindingToCandidate && !promotedFindingIds[f.id] && (
                              <button
                                type="button"
                                onClick={() => {
                                  onPromoteManualFindingToCandidate(contract.title, f);
                                  setPromotedFindingIds((prev) => ({
                                    ...prev,
                                    [f.id]: true,
                                  }));
                                  showToast('已将该漏审补录提交至「规则库」待确认候选规则');
                                }}
                                className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>沉淀规则</span>
                              </button>
                            )}
                            {promotedFindingIds[f.id] && (
                              <span className="text-emerald-700">已沉淀</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteManual(f)}
                              className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>删除</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between w-full text-[12px]">
                          <span className="text-slate-500 truncate">
                            {f.disposition === '不采纳'
                              ? `理由：${f.rejectionReason}`
                              : `已写入修订预览 · ${f.dispositionTime || '已确认'}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleResetDisposition(f)}
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 shrink-0 ml-2 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>重设</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {displayedFindings.length === 0 && (
              <div className="py-12 text-center text-[13px] text-slate-500">
                当前筛选条件下暂无风险意见
              </div>
            )}
          </div>
        </div>
      </div>

      {/* On-Demand Execution Pipeline Drawer */}
      {showPipelineDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end">
          <div className="w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  模块化审查链路详情 · {contract.contractNo}
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  仅按需查看，不占用法务日常工作台导航。展示“全局骨架 + 专精 Skill + 跨条款校验”执行过程。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPipelineDrawer(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">AI 初审耗时</div>
                  <div className="text-[18px] font-semibold text-slate-900 font-mono-tabular mt-0.5">
                    {contract.aiDurationMin} min
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">工具调用次数</div>
                  <div className="text-[18px] font-semibold text-slate-900 font-mono-tabular mt-0.5">
                    {contract.toolCalls} 次
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <div className="text-[11px] text-slate-500">总 Token 消耗</div>
                  <div className="text-[18px] font-semibold text-slate-900 font-mono-tabular mt-0.5">
                    {contract.tokenCostWan} 万
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {contract.executionStages.map((stage) => (
                  <div
                    key={stage.id}
                    className="p-4 border border-slate-200 rounded-md space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-slate-900">
                        {stage.stageName}
                      </span>
                      <span className="text-[12px] font-mono-tabular text-emerald-700 font-medium">
                        {stage.status} · {stage.durationSec}s · {stage.tokenUsed}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-slate-600 leading-relaxed">
                      {stage.description}
                    </p>
                    <div className="pt-2 border-t border-slate-100 text-[12px] text-slate-500 grid grid-cols-1 gap-1">
                      <div>输入范围：{stage.inputScope}</div>
                      <div className="text-slate-700">阶段产出：{stage.outputSummary}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Reference Document Traceability Modal */}
      {previewRefDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 text-[11px] font-mono-tabular bg-slate-100 text-slate-700 border border-slate-200 rounded">
                    {previewRefDoc.docNo}
                  </span>
                  <h3 className="text-[15px] font-semibold text-slate-900">
                    {previewRefDoc.title}
                  </h3>
                </div>
                <p className="text-[12px] text-slate-500 mt-1">
                  只读制度原件（不直接送入模型上下文，仅供法务溯源核验） · {previewRefDoc.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRefDoc(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px]">
              <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[12px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>发布部门：{previewRefDoc.department}</span>
                <span>文档类型：{previewRefDoc.docType}</span>
                <span>生效日期：{previewRefDoc.effectiveDate}</span>
                <span className="font-mono-tabular text-slate-500">
                  {previewRefDoc.version}
                </span>
              </div>
              <div className="p-4 border border-slate-200 rounded bg-white text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">
                {previewRefDoc.excerpt}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewRefDoc(null)}
                  className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white hover:bg-slate-800 rounded cursor-pointer"
                >
                  关闭预览
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Clause Revision Modal (AI Miss Fallback) */}
      {manualTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-md max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[15.5px] font-semibold text-slate-900">
                  人工补充条款修订 · {manualTarget.clause.number} {manualTarget.chapter.title}
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  底稿原文保持只读留痕，此处补充将生成标准红线删除/替换记录并同步至 Word 修订导出
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-[12.5px]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-slate-700">
                    拟修订原文锚点（从当前条款精确截取）
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualQuote(manualTarget.clause.text)}
                    className="text-[11.5px] text-slate-500 hover:text-slate-900 underline decoration-slate-300 cursor-pointer"
                  >
                    恢复整条原文
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={manualQuote}
                  onChange={(e) => setManualQuote(e.target.value)}
                  className="w-full p-2.5 text-[12.5px] bg-red-50/30 border border-slate-300 rounded focus:outline-none focus:border-slate-700 leading-relaxed"
                />
                {manualQuote.trim() &&
                  !manualTarget.clause.text.includes(manualQuote.trim()) && (
                    <div className="text-[11.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                      提示：当前输入内容与该条款原文不完全一致，虽可保存批注卡片，但无法在正文自动渲染删除线定位（建议直接复制或划选原句）。
                    </div>
                  )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-slate-700">
                    修订后文本（将写入绿色下划线修订与 Word 导出）
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualSuggested(manualQuote)}
                    className="text-[11.5px] text-indigo-700 hover:text-indigo-900 underline decoration-indigo-300 cursor-pointer"
                  >
                    复制上方原文在此微调
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={manualSuggested}
                  onChange={(e) => setManualSuggested(e.target.value)}
                  placeholder="请输入修改或增补后的规范条款表述..."
                  className="w-full p-2.5 text-[12.5px] bg-emerald-50/25 border border-slate-300 rounded focus:outline-none focus:border-slate-700 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">风险等级</span>
                  <select
                    value={manualSeverity}
                    onChange={(e) => setManualSeverity(e.target.value as Severity)}
                    className="w-full px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none"
                  >
                    <option value="高风险">高风险</option>
                    <option value="中风险">中风险</option>
                    <option value="低风险">低风险</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">风险类型标签（15 类）</span>
                  <select
                    value={manualRiskTag}
                    onChange={(e) => setManualRiskTag(e.target.value as RiskTag)}
                    className="w-full px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none"
                  >
                    {RISK_TAG_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.tags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">漏审风险标题</span>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder={`例如：补充 ${manualTarget.clause.number} 违约金封顶或争议管辖约定`}
                  className="w-full px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none focus:border-slate-700"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">修订理由 / 合规依据（写入批注）</span>
                <textarea
                  rows={2}
                  value={manualRationale}
                  onChange={(e) => setManualRationale(e.target.value)}
                  placeholder="说明为何需要修改，供业务发起人与终审主管复核查验..."
                  className="w-full p-2.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none focus:border-slate-700"
                />
              </label>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={manualAlsoPromote}
                  onChange={(e) => setManualAlsoPromote(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-0"
                />
                <span className="text-[12px] text-slate-700">
                  同步沉淀为「规则库」待确认候选规则（用于后续补充 AI 漏审盲区）
                </span>
              </label>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualTarget(null)}
                className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={!manualQuote.trim() || !manualSuggested.trim()}
                onClick={handleSaveManualFinding}
                className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded cursor-pointer"
              >
                确认补充并生成红线
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-5 right-6 z-50 bg-[#0F172A] text-white text-[13px] px-4 py-2.5 rounded-md shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
