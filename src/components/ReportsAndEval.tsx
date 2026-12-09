import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Printer,
  FileOutput,
  Send,
  CheckCircle2,
  ClipboardCheck,
  FileBarChart,
  Table2,
  Download,
  RotateCcw,
  Search,
  ArrowUpRight,
} from 'lucide-react';
import { ContractCategory, ContractItem, ReviewStatus } from '../types/contract';
import { PILOT_BENCHMARK_DATA } from '../data/mockContracts';
import { ROLE_DEFINITIONS, UserProfile, UserRole } from '../types/auth';
import { TablePagination, useTablePagination } from './TablePagination';

interface ReportsAndEvalProps {
  contracts: ContractItem[];
  selectedContractId: string;
  userProfile: UserProfile;
  effectiveRole: UserRole;
  onSelectContract: (id: string) => void;
  onFinalSignOff: (contractId: string) => void;
  onBackToWorkbench: (id: string) => void;
}

export const ReportsAndEval: React.FC<ReportsAndEvalProps> = ({
  contracts,
  selectedContractId,
  userProfile,
  effectiveRole,
  onSelectContract,
  onFinalSignOff,
  onBackToWorkbench,
}) => {
  const perms = ROLE_DEFINITIONS[effectiveRole].permissions;

  const visibleContracts = useMemo(() => {
    if (perms.viewAllDepartments) return contracts;
    return contracts.filter((c) => c.ownerId === userProfile.uid);
  }, [contracts, perms.viewAllDepartments, userProfile.uid]);

  const [subTab, setSubTab] = useState<'report' | 'ledger' | 'benchmark'>('report');
  const [submittedFlow, setSubmittedFlow] = useState(false);

  // Ledger filter states
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerCategory, setLedgerCategory] = useState<'all' | ContractCategory>('all');
  const [ledgerStatus, setLedgerStatus] = useState<'all' | ReviewStatus>('已完成');
  const [ledgerTextSource, setLedgerTextSource] = useState<'all' | 'counterparty' | 'company_template'>('all');
  const [ledgerRiskFilter, setLedgerRiskFilter] = useState<'all' | 'has_high' | 'has_cross' | 'has_pending'>('all');
  const [ledgerDateFrom, setLedgerDateFrom] = useState('');
  const [ledgerDateTo, setLedgerDateTo] = useState('');

  const contract =
    visibleContracts.find((c) => c.id === selectedContractId) ||
    visibleContracts[0];

  const stats = useMemo(() => {
    if (!contract) {
      return {
        total: 0,
        high: 0,
        med: 0,
        low: 0,
        accepted: 0,
        edited: 0,
        rejected: 0,
        pending: 0,
        crossCount: 0,
      };
    }
    const findings = contract.findings;
    return {
      total: findings.length,
      high: findings.filter((f) => f.severity === '高风险').length,
      med: findings.filter((f) => f.severity === '中风险').length,
      low: findings.filter((f) => f.severity === '低风险').length,
      accepted: findings.filter((f) => f.disposition === '已采纳').length,
      edited: findings.filter((f) => f.disposition === '调整后采纳').length,
      rejected: findings.filter((f) => f.disposition === '不采纳').length,
      pending: findings.filter((f) => f.disposition === '待处置').length,
      crossCount: findings.filter((f) => f.isCrossClause).length,
    };
  }, [contract]);

  const handleExportSummary = () => {
    if (!contract || !perms.exportRedline) return;
    const content = [
      `法务合同审核报告 · ${contract.title} (${contract.contractNo})`,
      `相对方：${contract.counterparty}`,
      `规则集版本：${contract.ruleSetVersion}`,
      `终审状态：${contract.status}${contract.finalApprovedBy ? `（批准人：${contract.finalApprovedBy}）` : ''}`,
      `AI 初审耗时：${contract.aiDurationMin} min | 人工复核耗时：${
        contract.humanDurationMin ?? '进行中'
      } min`,
      `风险分布：高风险 ${stats.high} / 中风险 ${stats.med} / 低风险 ${stats.low}（含跨条款关联 ${stats.crossCount} 处）`,
      `处置统计：采纳 ${stats.accepted} · 调整后采纳 ${stats.edited} · 不采纳 ${stats.rejected} · 待处置 ${stats.pending}`,
      '',
      '--- 逐条审查意见汇总 ---',
      ...contract.findings.map(
        (f, i) =>
          `${i + 1}. [${f.severity}] ${f.clauseRef} - ${f.title} (${f.disposition})\n   依据：${f.ruleId} ${f.ruleName}\n   建议：${f.editedSuggestion || f.suggestedText}`
      ),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${contract.contractNo}_法务审核报告.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ledgerRows = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return visibleContracts
      .map((c) => {
        const totalFindings = c.findings.length;
        const highCount = c.findings.filter((f) => f.severity === '高风险').length;
        const medCount = c.findings.filter((f) => f.severity === '中风险').length;
        const lowCount = c.findings.filter((f) => f.severity === '低风险').length;
        const crossCount = c.findings.filter((f) => f.isCrossClause).length;
        const deviationCount = c.findings.filter((f) => f.isTemplateDeviation).length;
        const manualCount = c.findings.filter((f) => f.source === 'manual').length;
        const acceptedCount = c.findings.filter(
          (f) => f.disposition === '已采纳' || f.disposition === '调整后采纳'
        ).length;
        const rejectedCount = c.findings.filter((f) => f.disposition === '不采纳').length;
        const pendingCount = c.findings.filter((f) => f.disposition === '待处置').length;
        const disposedCount = totalFindings - pendingCount;
        const acceptRate =
          disposedCount > 0 ? Math.round((acceptedCount / disposedCount) * 100) : null;
        return {
          contract: c,
          totalFindings,
          highCount,
          medCount,
          lowCount,
          crossCount,
          deviationCount,
          manualCount,
          acceptedCount,
          rejectedCount,
          pendingCount,
          disposedCount,
          acceptRate,
        };
      })
      .filter((row) => {
        const c = row.contract;
        if (q) {
          const hay = [
            c.contractNo,
            c.title,
            c.counterparty,
            c.submitter,
            c.department || '',
            c.templateCode || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (ledgerCategory !== 'all' && c.category !== ledgerCategory) return false;
        if (ledgerStatus !== 'all' && c.status !== ledgerStatus) return false;
        if (ledgerTextSource !== 'all') {
          const src = c.textSource || 'counterparty';
          if (src !== ledgerTextSource) return false;
        }
        if (ledgerRiskFilter === 'has_high' && row.highCount === 0) return false;
        if (ledgerRiskFilter === 'has_cross' && row.crossCount === 0) return false;
        if (ledgerRiskFilter === 'has_pending' && row.pendingCount === 0) return false;
        const dateStr = c.submittedAt.slice(0, 10);
        if (ledgerDateFrom && dateStr < ledgerDateFrom) return false;
        if (ledgerDateTo && dateStr > ledgerDateTo) return false;
        return true;
      })
      .sort((a, b) => b.contract.submittedAt.localeCompare(a.contract.submittedAt));
  }, [
    visibleContracts,
    ledgerSearch,
    ledgerCategory,
    ledgerStatus,
    ledgerTextSource,
    ledgerRiskFilter,
    ledgerDateFrom,
    ledgerDateTo,
  ]);

  const ledgerSummary = useMemo(() => {
    const count = ledgerRows.length;
    const completedCount = ledgerRows.filter((r) => r.contract.status === '已完成').length;
    const totalHigh = ledgerRows.reduce((sum, r) => sum + r.highCount, 0);
    const totalAccepted = ledgerRows.reduce((sum, r) => sum + r.acceptedCount, 0);
    const totalDisposed = ledgerRows.reduce((sum, r) => sum + r.disposedCount, 0);
    const avgAcceptRate =
      totalDisposed > 0 ? `${Math.round((totalAccepted / totalDisposed) * 100)}%` : '--';
    const avgDurationMin =
      count > 0
        ? (
            ledgerRows.reduce(
              (sum, r) => sum + r.contract.aiDurationMin + (r.contract.humanDurationMin ?? 0),
              0
            ) / count
          ).toFixed(1)
        : '0.0';
    return { count, completedCount, totalHigh, avgAcceptRate, avgDurationMin };
  }, [ledgerRows]);

  const reportFindingsPagination = useTablePagination(contract?.findings || [], 5);
  const ledgerPagination = useTablePagination(ledgerRows, 10);
  const benchmarkPagination = useTablePagination(PILOT_BENCHMARK_DATA.metrics, 10);

  const globalAnalytics = useMemo(() => {
    const totalContracts = visibleContracts.length;
    const completedContracts = visibleContracts.filter((c) => c.status === '已完成').length;
    const activeContracts = totalContracts - completedContracts;

    const allFindings = visibleContracts.flatMap((c) => c.findings);
    const totalFindings = allFindings.length;
    const disposed = allFindings.filter((f) => f.disposition !== '待处置');
    const acceptedOrEdited = disposed.filter(
      (f) => f.disposition === '已采纳' || f.disposition === '调整后采纳'
    ).length;
    const acceptRate =
      disposed.length > 0 ? Math.round((acceptedOrEdited / disposed.length) * 100) : 0;
    const manualCount = allFindings.filter((f) => f.source === 'manual').length;
    const manualRate =
      totalFindings > 0 ? ((manualCount / totalFindings) * 100).toFixed(1) : '0.0';

    const withDuration = visibleContracts.filter((c) => c.aiDurationMin > 0);
    const avgTotalMin =
      withDuration.length > 0
        ? (
            withDuration.reduce(
              (sum, c) => sum + c.aiDurationMin + (c.humanDurationMin ?? 0),
              0
            ) / withDuration.length
          ).toFixed(1)
        : '0.0';

    // Category breakdown
    const catMap = new Map<
      string,
      { label: string; contracts: number; findings: number; high: number }
    >();
    visibleContracts.forEach((c) => {
      const label = c.categoryLevel1 || c.category;
      const cur = catMap.get(label) || { label, contracts: 0, findings: 0, high: 0 };
      cur.contracts += 1;
      cur.findings += c.findings.length;
      cur.high += c.findings.filter((f) => f.severity === '高风险').length;
      catMap.set(label, cur);
    });
    const categoryStats = Array.from(catMap.values()).sort(
      (a, b) => b.contracts - a.contracts || b.high - a.high
    );

    // Top triggered rules
    const ruleMap = new Map<
      string,
      { ruleId: string; ruleName: string; hits: number; accepted: number; disposed: number }
    >();
    allFindings
      .filter((f) => f.ruleId !== 'MANUAL')
      .forEach((f) => {
        const cur = ruleMap.get(f.ruleId) || {
          ruleId: f.ruleId,
          ruleName: f.ruleName,
          hits: 0,
          accepted: 0,
          disposed: 0,
        };
        cur.hits += 1;
        if (f.disposition !== '待处置') {
          cur.disposed += 1;
          if (f.disposition === '已采纳' || f.disposition === '调整后采纳') {
            cur.accepted += 1;
          }
        }
        ruleMap.set(f.ruleId, cur);
      });
    const topRules = Array.from(ruleMap.values())
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 6);

    return {
      totalContracts,
      completedContracts,
      activeContracts,
      totalFindings,
      acceptRate,
      manualCount,
      manualRate,
      avgTotalMin,
      categoryStats,
      topRules,
    };
  }, [visibleContracts]);

  const hasActiveFilters =
    ledgerSearch.trim() !== '' ||
    ledgerCategory !== 'all' ||
    ledgerStatus !== '已完成' ||
    ledgerTextSource !== 'all' ||
    ledgerRiskFilter !== 'all' ||
    ledgerDateFrom !== '' ||
    ledgerDateTo !== '';

  const resetLedgerFilters = () => {
    setLedgerSearch('');
    setLedgerCategory('all');
    setLedgerStatus('已完成');
    setLedgerTextSource('all');
    setLedgerRiskFilter('all');
    setLedgerDateFrom('');
    setLedgerDateTo('');
  };

  const handleExportLedgerXlsx = () => {
    if (ledgerRows.length === 0) return;

    const ledgerSheetRows = ledgerRows.map((r) => {
      const c = r.contract;
      return {
        合同编号: c.contractNo,
        合同名称: c.title,
        相对方: c.counterparty,
        一级分类: c.categoryLevel1 || '-',
        二级分类: c.categoryLevel2 || c.category,
        我方角色: c.ourRole || '-',
        审查方案: c.schemeId || c.ruleSetVersion,
        合同类型: c.category,
        文本来源:
          c.textSource === 'company_template'
            ? `标准模板(${c.templateCode || '已绑定'})`
            : '对方文本来稿',
        合同金额: c.skeleton?.contractAmount || '-',
        发起部门: c.department || '-',
        提交人: c.submitter,
        提交时间: c.submittedAt,
        审核状态: c.status,
        终审结论: c.finalDecision || (c.status === '已完成' ? '批准签署' : '待终审'),
        终审批准人: c.finalApprovedBy || '-',
        规则集版本: c.ruleSetVersion,
        建议总数: r.totalFindings,
        高风险数: r.highCount,
        中风险数: r.medCount,
        低风险数: r.lowCount,
        待核实数: c.findings.filter((f) => f.resultStatus === '待核实').length,
        跨条款冲突数: r.crossCount,
        模板偏离数: r.deviationCount,
        人工补录数: r.manualCount,
        '已采纳/调整': r.acceptedCount,
        不采纳: r.rejectedCount,
        待处置: r.pendingCount,
        意见采纳率: r.acceptRate !== null ? `${r.acceptRate}%` : '-',
        'AI初审耗时(min)': c.aiDurationMin,
        '人工复核耗时(min)': c.humanDurationMin ?? '进行中',
      };
    });

    const findingSheetRows = ledgerRows.flatMap((r) => {
      const c = r.contract;
      return c.findings.map((f) => ({
        合同编号: c.contractNo,
        合同名称: c.title,
        相对方: c.counterparty,
        条款号: f.clauseRef,
        所属章节: f.chapterTitle,
        意见来源: f.source === 'manual' ? '人工补录' : 'AI检出',
        风险标题: f.title,
        风险等级: f.severity,
        风险标签: f.riskTag,
        是否跨条款: f.isCrossClause ? '是' : '否',
        是否模板偏离: f.isTemplateDeviation ? '是' : '否',
        命中规则ID: f.ruleId,
        命中规则名称: f.ruleName,
        审核Skill: f.skillName,
        法务处置状态: f.disposition,
        最终修订建议: f.editedSuggestion || f.suggestedText,
        不采纳说明: f.rejectionReason || '-',
        处置时间: f.dispositionTime || '-',
      }));
    });

    const wb = XLSX.utils.book_new();
    const wsLedger = XLSX.utils.json_to_sheet(ledgerSheetRows);
    wsLedger['!cols'] = [
      { wch: 16 },
      { wch: 28 },
      { wch: 24 },
      { wch: 12 },
      { wch: 18 },
      { wch: 16 },
      { wch: 14 },
      { wch: 10 },
      { wch: 18 },
      { wch: 12 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
      { wch: 12 },
      { wch: 16 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, wsLedger, '历史审核台账');

    const wsFindings = XLSX.utils.json_to_sheet(
      findingSheetRows.length > 0
        ? findingSheetRows
        : [{ 提示: '当前筛选条件下暂无风险条款记录' }]
    );
    wsFindings['!cols'] = [
      { wch: 16 },
      { wch: 26 },
      { wch: 22 },
      { wch: 12 },
      { wch: 18 },
      { wch: 11 },
      { wch: 28 },
      { wch: 10 },
      { wch: 14 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
      { wch: 24 },
      { wch: 18 },
      { wch: 12 },
      { wch: 42 },
      { wch: 24 },
      { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, wsFindings, '风险条款处置明细');

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `契约明鉴_历史审核台账_${today}.xlsx`);
  };

  const statusBadgeClass = (status: ReviewStatus) => {
    switch (status) {
      case '已完成':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case '待终审放行':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case '待人工复核':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case '需业务补充':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden px-6 py-5 gap-4 print:h-auto print:overflow-visible">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-[22px] font-semibold text-slate-900 tracking-tight">
            {perms.viewBenchmark ? '报告、台账与试点评测基准' : '审核报告与历史台账'}
          </h1>
          <p className="text-[13px] text-slate-500 mt-1">
            {perms.viewBenchmark
              ? '单篇合规留痕报告、历史审核记录多维台账导出及 20 份标注合同 Go/No-Go 试点验收'
              : '查看您发起合同的审核报告、检索历史审核记录并一键导出 Excel 台账'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md text-[13px]">
          <button
            type="button"
            onClick={() => setSubTab('report')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'report'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileBarChart className="w-3.5 h-3.5" />
            <span>单篇审核报告</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'ledger'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>历史审核台账</span>
            <span className="font-mono-tabular text-[11.5px] text-slate-400">
              {visibleContracts.length}
            </span>
          </button>
          {perms.viewBenchmark && (
            <button
              type="button"
              onClick={() => setSubTab('benchmark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'benchmark'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>全局效能与试点评测</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'report' && (
        contract ? (
          <div className="flex-1 min-h-0 flex flex-col gap-4 print:block print:space-y-5">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-md px-5 py-3 no-print">
              <div className="flex items-center gap-3">
                <span className="text-[12.5px] text-slate-500">选择合同：</span>
                <select
                  value={contract.id}
                  onChange={(e) => {
                    onSelectContract(e.target.value);
                    setSubmittedFlow(false);
                  }}
                  className="text-[13px] font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 focus:outline-none"
                >
                  {visibleContracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.contractNo})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onBackToWorkbench(contract.id)}
                  className="text-[12.5px] text-slate-600 hover:text-slate-900 underline decoration-slate-300 cursor-pointer"
                >
                  前往工作台查看原文
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>打印 / 存 PDF</span>
                </button>
                {perms.exportRedline && (
                  <button
                    type="button"
                    onClick={handleExportSummary}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <FileOutput className="w-3.5 h-3.5" />
                    <span>导出报告文本</span>
                  </button>
                )}
                {perms.finalSignOff && contract.status !== '已完成' && (
                  <button
                    type="button"
                    onClick={() => onFinalSignOff(contract.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>法务主管终审放行</span>
                  </button>
                )}
                {perms.reviewDispositions && (
                  <button
                    type="button"
                    onClick={() => setSubmittedFlow(true)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium rounded cursor-pointer transition-colors ${
                      submittedFlow
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0F172A] hover:bg-slate-800 text-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submittedFlow ? '已同步飞书审批流' : '回传飞书审批流'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Report Body */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5 print:overflow-visible print:pr-0">
              {/* Executive Summary */}
              <div className="bg-white border border-slate-200 rounded-md p-6">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="max-w-2xl space-y-2">
                  <div className="text-[12px] text-slate-500 font-mono-tabular">
                    {contract.contractNo} · {contract.counterparty} · {contract.ruleSetVersion}
                    {contract.finalApprovedBy ? ` · 终审签批：${contract.finalApprovedBy}` : ''}
                  </div>
                  <h2 className="text-[20px] font-semibold text-slate-900">
                    {contract.status === '已完成'
                      ? '终审已完成：可按修订对照稿对外签署'
                      : stats.high > 0
                      ? '建议修改核心风险条款后签署'
                      : '条款基本合规，可按建议微调后签署'}
                  </h2>
                  <p className="text-[13px] text-slate-600 leading-relaxed">
                    共检出 {stats.total} 项风险建议（含 {stats.high} 项高风险、{stats.crossCount} 处跨条款逻辑冲突）。
                    当前法务已处置 {stats.accepted + stats.edited + stats.rejected} 项（采纳 {stats.accepted}、调整 {stats.edited}、不采纳 {stats.rejected}），尚余 {stats.pending} 项待确认。
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-5 text-center border-t sm:border-t-0 sm:border-l border-slate-100 pt-4 sm:pt-0 sm:pl-6 shrink-0">
                  <div>
                    <div className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                      {stats.total}
                    </div>
                    <div className="text-[12px] text-slate-500">建议总数</div>
                  </div>
                  <div>
                    <div className="text-[22px] font-semibold text-red-600 font-mono-tabular">
                      {stats.high}
                    </div>
                    <div className="text-[12px] text-slate-500">高风险</div>
                  </div>
                  <div>
                    <div className="text-[22px] font-semibold text-emerald-700 font-mono-tabular">
                      {stats.accepted + stats.edited}
                    </div>
                    <div className="text-[12px] text-slate-500">已采纳/调整</div>
                  </div>
                  <div>
                    <div className="text-[22px] font-semibold text-slate-700 font-mono-tabular">
                      {stats.rejected}
                    </div>
                    <div className="text-[12px] text-slate-500">不采纳</div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column Distribution & Feishu Bitable Sync */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
                <h3 className="text-[14px] font-semibold text-slate-900">
                  风险分布与耗时效率
                </h3>
                <div className="space-y-2.5 text-[12.5px]">
                  {[
                    { label: '高风险（红线条款）', val: stats.high, color: 'bg-red-600' },
                    { label: '中风险（履约失衡）', val: stats.med, color: 'bg-amber-500' },
                    { label: '低风险（措辞优化）', val: stats.low, color: 'bg-slate-400' },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center gap-3">
                      <span className="w-36 text-slate-600 shrink-0">{row.label}</span>
                      <div className="flex-1 h-2 bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full ${row.color}`}
                          style={{
                            width: `${stats.total ? (row.val / stats.total) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="w-6 text-right font-mono-tabular text-slate-800 font-medium">
                        {row.val}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-[12.5px]">
                  <div>
                    <div className="text-slate-500">AI 模块化初审耗时</div>
                    <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                      {contract.aiDurationMin} 分钟（{contract.toolCalls} 次调用）
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">法务复核耗时</div>
                    <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                      {contract.humanDurationMin ? `${contract.humanDurationMin} 分钟` : '复核进行中'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-slate-900">
                    飞书多维表格台账同步映射
                  </h3>
                  <span className="text-[12px] text-emerald-700 font-medium">
                    自动写入就绪
                  </span>
                </div>
                <p className="text-[12px] text-slate-500">
                  工作台处置结果自动回写为结构化台账记录，无需法务手工复制粘贴：
                </p>
                <div className="border border-slate-200 rounded overflow-hidden text-[12px] flex flex-col">
                  <div className="max-h-56 overflow-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                        <tr>
                          <th className="py-1.5 px-3">条款</th>
                          <th className="py-1.5 px-3">风险等级</th>
                          <th className="py-1.5 px-3">AI 置信度</th>
                          <th className="py-1.5 px-3">法务处置</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportFindingsPagination.pagedItems.map((f) => (
                          <tr key={f.id}>
                            <td className="py-1.5 px-3 font-mono-tabular text-slate-800">
                              {f.clauseRef}
                            </td>
                            <td className="py-1.5 px-3 text-slate-600">{f.severity}</td>
                            <td className="py-1.5 px-3 text-slate-600">{f.confidence}</td>
                            <td className="py-1.5 px-3 font-medium text-slate-900">
                              {f.disposition}
                            </td>
                          </tr>
                        ))}
                        {contract.findings.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-4 text-center text-slate-400">
                              暂无风险条款记录
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="no-print">
                    <TablePagination
                      totalItems={reportFindingsPagination.totalItems}
                      currentPage={reportFindingsPagination.page}
                      pageSize={reportFindingsPagination.pageSize}
                      onPageChange={reportFindingsPagination.setPage}
                      onPageSizeChange={reportFindingsPagination.setPageSize}
                      pageSizeOptions={[5, 10, 20]}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Audit Trail */}
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h3 className="text-[14px] font-semibold text-slate-900">
                全链路审核与人工留痕轨迹
              </h3>
              <div className="space-y-3">
                {contract.auditTrail.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 text-[13px]"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-slate-900">
                        <span className="text-slate-500 mr-2">[{item.actor}]</span>
                        {item.action}
                      </div>
                      <div className="text-[12.5px] text-slate-600">{item.detail}</div>
                    </div>
                    <div className="font-mono-tabular text-[12px] text-slate-400 shrink-0">
                      {item.time}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-[13px] text-slate-500">
            您名下暂无合同审核报告，请先在「合同审核」发起合同审查。
          </div>
        )
      )}

      {subTab === 'ledger' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          {/* Fixed Summary KPI Strip + Multi-Condition Filter Bar */}
          <div className="shrink-0 space-y-3">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-md px-4 py-3">
              <div className="text-[11.5px] text-slate-500">当前筛选合同数</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-[20px] font-semibold text-slate-900 font-mono-tabular">
                  {ledgerSummary.count}
                </span>
                <span className="text-[11.5px] text-slate-400 font-mono-tabular">
                  / {visibleContracts.length} 份
                </span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md px-4 py-3">
              <div className="text-[11.5px] text-slate-500">已完成终审</div>
              <div className="mt-1 text-[20px] font-semibold text-emerald-700 font-mono-tabular">
                {ledgerSummary.completedCount}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md px-4 py-3">
              <div className="text-[11.5px] text-slate-500">累计高风险提示</div>
              <div className="mt-1 text-[20px] font-semibold text-red-600 font-mono-tabular">
                {ledgerSummary.totalHigh}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md px-4 py-3">
              <div className="text-[11.5px] text-slate-500">平均意见采纳率</div>
              <div className="mt-1 text-[20px] font-semibold text-slate-900 font-mono-tabular">
                {ledgerSummary.avgAcceptRate}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md px-4 py-3">
              <div className="text-[11.5px] text-slate-500">平均单份总耗时</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] font-semibold text-slate-900 font-mono-tabular">
                  {ledgerSummary.avgDurationMin}
                </span>
                <span className="text-[11.5px] text-slate-400">min</span>
              </div>
            </div>
          </div>

          {/* Multi-Condition Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded text-[12px] shrink-0">
                  <button
                    type="button"
                    onClick={() => setLedgerStatus('已完成')}
                    className={`px-2.5 py-1 rounded font-medium cursor-pointer whitespace-nowrap ${
                      ledgerStatus === '已完成'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    已归档终审 ({visibleContracts.filter((c) => c.status === '已完成').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerStatus('all')}
                    className={`px-2.5 py-1 rounded font-medium cursor-pointer whitespace-nowrap ${
                      ledgerStatus === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    全部记录 ({visibleContracts.length})
                  </button>
                </div>

                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="搜索合同编号、合同名称、相对方、发起人或部门..."
                    className="w-full pl-8 pr-3 py-1.5 text-[12.5px] text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetLedgerFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重置筛选</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={ledgerRows.length === 0}
                  onClick={handleExportLedgerXlsx}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>一键导出 .xlsx（{ledgerRows.length} 份）</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-1">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">合同类型</span>
                <select
                  value={ledgerCategory}
                  onChange={(e) => setLedgerCategory(e.target.value as 'all' | ContractCategory)}
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none cursor-pointer"
                >
                  <option value="all">全部类型</option>
                  <option value="采购类">采购类</option>
                  <option value="销售类">销售类</option>
                  <option value="服务类">服务类</option>
                  <option value="保密协议">保密协议</option>
                  <option value="数据合规">数据合规</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">审核状态</span>
                <select
                  value={ledgerStatus}
                  onChange={(e) => setLedgerStatus(e.target.value as 'all' | ReviewStatus)}
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none cursor-pointer"
                >
                  <option value="all">全部状态</option>
                  <option value="待人工复核">待人工复核</option>
                  <option value="待终审放行">待终审放行</option>
                  <option value="已完成">已完成</option>
                  <option value="审查中">审查中</option>
                  <option value="需业务补充">需业务补充</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">文本来源</span>
                <select
                  value={ledgerTextSource}
                  onChange={(e) =>
                    setLedgerTextSource(
                      e.target.value as 'all' | 'counterparty' | 'company_template'
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none cursor-pointer"
                >
                  <option value="all">全部来源</option>
                  <option value="counterparty">对方文本来稿</option>
                  <option value="company_template">基于我方标准模板</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">风险筛查</span>
                <select
                  value={ledgerRiskFilter}
                  onChange={(e) =>
                    setLedgerRiskFilter(
                      e.target.value as 'all' | 'has_high' | 'has_cross' | 'has_pending'
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none cursor-pointer"
                >
                  <option value="all">不限风险特征</option>
                  <option value="has_high">仅看含高风险合同</option>
                  <option value="has_cross">仅看含跨条款冲突</option>
                  <option value="has_pending">尚有待处置条款</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">提交日期起</span>
                <input
                  type="date"
                  value={ledgerDateFrom}
                  onChange={(e) => setLedgerDateFrom(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none font-mono-tabular"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">提交日期止</span>
                <input
                  type="date"
                  value={ledgerDateTo}
                  onChange={(e) => setLedgerDateTo(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[12.5px] text-slate-800 bg-white border border-slate-200 rounded focus:outline-none font-mono-tabular"
                />
              </label>
            </div>
          </div>
          </div>

          {/* Ledger Data Table (Scrollable Body + Sticky Header + Pagination) */}
          <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0] text-[11.5px] text-slate-500 font-medium">
                  <tr>
                    <th className="py-2.5 px-4 whitespace-nowrap">合同编号 / 提交时间</th>
                    <th className="py-2.5 px-4">合同名称 / 相对方</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">类型 / 发起部门</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">状态 / 终审签批</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">风险与处置统计</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">耗时 (AI+人)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[12.5px]">
                  {ledgerPagination.pagedItems.length > 0 ? (
                    ledgerPagination.pagedItems.map((row) => {
                      const c = row.contract;
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-mono-tabular font-medium text-slate-900">
                              {c.contractNo}
                            </div>
                            <div className="font-mono-tabular text-[11.5px] text-slate-400 mt-0.5">
                              {c.submittedAt}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top min-w-[240px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-slate-900">{c.title}</span>
                              {c.textSource === 'company_template' && (
                                <span className="px-1.5 py-0.5 text-[10.5px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                                  基于模板 {c.templateCode || ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-slate-500 mt-0.5">
                              {c.counterparty}
                              {c.skeleton?.contractAmount ? ` · ${c.skeleton.contractAmount}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top whitespace-nowrap">
                            <div className="text-slate-800 font-medium">
                              {c.categoryLevel2 || c.category}
                            </div>
                            <div className="text-[11.5px] text-slate-500 mt-0.5">
                              {c.ourRole ? `我方：${c.ourRole}` : c.department || '业务部'}
                              {c.schemeId ? ` · ${c.schemeId}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded ${statusBadgeClass(
                                c.status
                              )}`}
                            >
                              {c.status}
                            </span>
                            <div className="text-[11.5px] text-slate-500 mt-1">
                              {c.finalApprovedBy
                                ? `批准：${c.finalApprovedBy}`
                                : c.finalDecision || '待终审确认'}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-mono-tabular">
                              <span className="text-slate-800 font-medium">
                                共 {row.totalFindings}
                              </span>
                              <span className="text-slate-300">|</span>
                              <span
                                className={
                                  row.highCount > 0
                                    ? 'text-red-600 font-semibold'
                                    : 'text-slate-400'
                                }
                              >
                                高 {row.highCount}
                              </span>
                              {row.crossCount > 0 && (
                                <>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-indigo-700">跨条款 {row.crossCount}</span>
                                </>
                              )}
                              {row.manualCount > 0 && (
                                <>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-indigo-700">人工补录 {row.manualCount}</span>
                                </>
                              )}
                            </div>
                            <div className="text-[11.5px] text-slate-500 font-mono-tabular mt-0.5">
                              采纳率 {row.acceptRate !== null ? `${row.acceptRate}%` : '--'} · 待处置{' '}
                              {row.pendingCount}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top text-right whitespace-nowrap font-mono-tabular">
                            <div className="text-slate-800">
                              {c.aiDurationMin} + {c.humanDurationMin ?? '--'} min
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {c.ruleSetVersion}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectContract(c.id);
                                  setSubmittedFlow(false);
                                  setSubTab('report');
                                }}
                                className="px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                              >
                                查看报告
                              </button>
                              <button
                                type="button"
                                onClick={() => onBackToWorkbench(c.id)}
                                className="inline-flex items-center gap-0.5 px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded cursor-pointer"
                              >
                                <span>工作台</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 px-4 text-center text-[13px] text-slate-500">
                        暂无符合当前筛选条件的审核记录
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={resetLedgerFilters}
                            className="ml-2 text-slate-900 underline decoration-slate-300 cursor-pointer"
                          >
                            清除筛选条件
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={ledgerPagination.totalItems}
              currentPage={ledgerPagination.page}
              pageSize={ledgerPagination.pageSize}
              onPageChange={ledgerPagination.setPage}
              onPageSizeChange={ledgerPagination.setPageSize}
              extraLeft={
                <span className="text-[11.5px] text-slate-500">
                  导出 .xlsx 将包含「历史审核台账」与「风险条款处置明细」（匹配 {ledgerRows.length} / {visibleContracts.length} 份）
                </span>
              }
            />
          </div>
        </div>
      )}

      {subTab === 'benchmark' && perms.viewBenchmark && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5">
          {/* Global Management Analytics Overview */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="px-5 py-4">
              <div className="text-[12px] text-slate-500">累计纳入审核合同</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                  {globalAnalytics.totalContracts}
                </span>
                <span className="text-[12px] text-slate-500">
                  份（已归档 {globalAnalytics.completedContracts} / 在办 {globalAnalytics.activeContracts}）
                </span>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[12px] text-slate-500">AI 意见综合采纳率</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-emerald-700 font-mono-tabular">
                  {globalAnalytics.acceptRate}%
                </span>
                <span className="text-[12px] text-slate-500">
                  采纳及调整后采纳占比
                </span>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[12px] text-slate-500">人工补录占比（漏审监控）</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                  {globalAnalytics.manualRate}%
                </span>
                <span className="text-[12px] text-slate-500">
                  共 {globalAnalytics.manualCount} / {globalAnalytics.totalFindings} 条
                </span>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[12px] text-slate-500">人机协同平均耗时</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-slate-900 font-mono-tabular">
                  {globalAnalytics.avgTotalMin}
                </span>
                <span className="text-[12px] text-emerald-700 font-medium">
                  分钟（纯人工约 120m）
                </span>
              </div>
            </div>
          </div>

          {/* 2-Column Category & Top Rules Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-semibold text-slate-900">
                  合同分类与高风险集中度
                </h3>
                <span className="text-[12px] text-slate-500">按一级业务分类汇总</span>
              </div>
              <div className="space-y-3 text-[12.5px]">
                {globalAnalytics.categoryStats.map((cat) => {
                  const pct = globalAnalytics.totalContracts
                    ? Math.round((cat.contracts / globalAnalytics.totalContracts) * 100)
                    : 0;
                  return (
                    <div key={cat.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800 truncate">
                          {cat.label}
                        </span>
                        <div className="flex items-center gap-2 font-mono-tabular text-[12px] shrink-0">
                          <span className="text-slate-700 font-medium">{cat.contracts} 份</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">{cat.findings} 条意见</span>
                          <span className="text-slate-300">·</span>
                          <span className={cat.high > 0 ? 'text-red-600 font-semibold' : 'text-slate-400'}>
                            {cat.high} 高风险
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
                        <div
                          className="h-full bg-slate-800"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-semibold text-slate-900">
                  高频命中审查规则 Top 6
                </h3>
                <span className="text-[12px] text-slate-500">实时统计规则触发与采纳</span>
              </div>
              <div className="space-y-2.5 text-[12.5px]">
                {globalAnalytics.topRules.map((r) => {
                  const maxHits = globalAnalytics.topRules[0]?.hits || 1;
                  const barPct = Math.round((r.hits / maxHits) * 100);
                  const rateText =
                    r.disposed > 0 ? `${Math.round((r.accepted / r.disposed) * 100)}%` : '--';
                  return (
                    <div key={r.ruleId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                            {r.ruleId}
                          </span>
                          <span className="text-slate-700 truncate">{r.ruleName}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono-tabular text-[12px] shrink-0">
                          <span className="text-slate-900 font-medium">{r.hits} 次</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-emerald-700">采纳 {rateText}</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
                        <div
                          className="h-full bg-emerald-600"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900">
                试点 Go / No-Go 验收结论：全部 6 项核心指标达标
              </h2>
              <p className="text-[12.5px] text-slate-500 mt-1">
                评估样本：{PILOT_BENCHMARK_DATA.sampleSize} 份历史已审合同（{PILOT_BENCHMARK_DATA.contractType}）
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>准予进入 P1 法务全组试用</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0] text-[12px] text-slate-500 font-medium">
                  <tr>
                    <th className="py-3 px-5">评估维度</th>
                    <th className="py-3 px-4">改造前 / 纯人工基线</th>
                    <th className="py-3 px-4">试点准入门槛</th>
                    <th className="py-3 px-4 text-right">当前实测</th>
                    <th className="py-3 px-4">判定</th>
                    <th className="py-3 px-5">归因与说明</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {benchmarkPagination.pagedItems.map((m) => (
                    <tr key={m.label} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {m.label}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-[12.5px]">
                        {m.baseline}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">
                        {m.target}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {m.actual}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium text-[12.5px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{m.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-[12.5px] text-slate-600">
                        {m.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={benchmarkPagination.totalItems}
              currentPage={benchmarkPagination.page}
              pageSize={benchmarkPagination.pageSize}
              onPageChange={benchmarkPagination.setPage}
              onPageSizeChange={benchmarkPagination.setPageSize}
            />
          </div>
        </div>
      )}
    </div>
  );
};
