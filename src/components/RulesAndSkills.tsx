import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Check,
  X,
  Plus,
  Lock,
  FileText,
  BookOpen,
  Building2,
  FolderCode,
  FileCode2,
  Eye,
  Upload,
  Package,
  GitBranch,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  Tags,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  CLAUSE_SEMANTIC_TAGS,
  CONTRACT_CATEGORY_TREE,
  CandidateRule,
  ContractCategory,
  ContractCategoryL1,
  ContractMaterialType,
  ContractPartyRole,
  ContractTemplateSpec,
  KnowledgeDocSpec,
  ModularSkillSpec,
  OurPartySpec,
  ReferenceDocSpec,
  ReviewRule,
  ReviewSchemeSpec,
  RISK_TAG_GROUPS,
  RiskTag,
  RuleBasisType,
  RuleExecutionMode,
  RulePackageSpec,
  RulePublishStatus,
  RuleTriggerTiming,
  Severity,
  getSchemeCategories,
  getSchemeRoles,
  matchSchemeByCategoryAndRole,
} from '../types/contract';
import { ROLE_DEFINITIONS, UserRole } from '../types/auth';
import { TablePagination, useTablePagination } from './TablePagination';

interface RulesAndSkillsProps {
  rules: ReviewRule[];
  candidates: CandidateRule[];
  skills: ModularSkillSpec[];
  templates: ContractTemplateSpec[];
  referenceDocs: ReferenceDocSpec[];
  ourParties: OurPartySpec[];
  rulePackages: RulePackageSpec[];
  schemes: ReviewSchemeSpec[];
  knowledgeDocs: KnowledgeDocSpec[];
  effectiveRole: UserRole;
  onToggleRule: (ruleId: string) => void;
  onAddRule: (rule: ReviewRule) => void;
  onUpdateRule: (rule: ReviewRule) => void;
  onBatchImportRules: (rules: ReviewRule[]) => void;
  onAcceptCandidate: (candidateId: string) => void;
  onDismissCandidate: (candidateId: string) => void;
  onToggleSkill: (skillId: string) => void;
  onAddTemplate: (tpl: ContractTemplateSpec) => void;
  onAddReferenceDoc: (doc: ReferenceDocSpec) => void;
  onSaveKnowledgeDoc: (doc: KnowledgeDocSpec) => void;
  onSaveOurParty: (party: OurPartySpec) => void;
  onSaveRulePackage: (pkg: RulePackageSpec, selectedRuleIds?: string[]) => void;
  onSaveScheme: (scheme: ReviewSchemeSpec) => void;
}

type ConfigTab = 'rules' | 'packages' | 'schemes' | 'parties' | 'knowledge' | 'skills';

const ALL_MATERIAL_TYPES: ContractMaterialType[] = [
  '主协议',
  '授权委托书',
  '计费结算附件',
  '补充协议',
  '终止协议',
];

export const RulesAndSkills: React.FC<RulesAndSkillsProps> = ({
  rules,
  candidates,
  skills,
  templates,
  referenceDocs,
  ourParties,
  rulePackages,
  schemes,
  knowledgeDocs,
  effectiveRole,
  onToggleRule,
  onAddRule,
  onUpdateRule,
  onBatchImportRules,
  onAcceptCandidate,
  onDismissCandidate,
  onToggleSkill,
  onAddTemplate,
  onAddReferenceDoc,
  onSaveKnowledgeDoc,
  onSaveOurParty,
  onSaveRulePackage,
  onSaveScheme,
}) => {
  const perms = ROLE_DEFINITIONS[effectiveRole].permissions;

  const [subTab, setSubTab] = useState<ConfigTab>('rules');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  // ---------------- Tab 1: Rules Filters & Modals ----------------
  const [ruleSearch, setRuleSearch] = useState('');
  const [pkgFilter, setPkgFilter] = useState<string>('全部');
  const [execFilter, setExecFilter] = useState<'全部' | RuleExecutionMode>('全部');
  const [statusFilter, setStatusFilter] = useState<'全部' | RulePublishStatus>('全部');

  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleIdInput, setRuleIdInput] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [rulePkg, setRulePkg] = useState(rulePackages[0]?.code || 'PKG-COMMON');
  const [ruleTiming, setRuleTiming] = useState<RuleTriggerTiming>('适用方案内每次都检查');
  const [ruleMatter, setRuleMatter] = useState('涉及代收款');
  const [ruleExecMode, setRuleExecMode] = useState<RuleExecutionMode>('LLM');
  const [ruleCompareMats, setRuleCompareMats] = useState<ContractMaterialType[]>(['主协议']);
  const [ruleTagGroup, setRuleTagGroup] = useState(RISK_TAG_GROUPS[0].group);
  const [ruleRiskTag, setRuleRiskTag] = useState<RiskTag>('主体授权');
  const [ruleSeverity, setRuleSeverity] = useState<Severity>('高风险');
  const [ruleBasisType, setRuleBasisType] = useState<RuleBasisType>('公司制度');
  const [ruleBasis, setRuleBasis] = useState('');
  const [ruleKnowledgeRef, setRuleKnowledgeRef] = useState('ip-recovery.md#代收款与授权一致性');
  const [ruleStandardText, setRuleStandardText] = useState('');
  const [ruleSkillModule, setRuleSkillModule] = useState('骨架提取 Skill');
  const [rulePubStatus, setRulePubStatus] = useState<RulePublishStatus>('已发布');

  // Excel Rule Import Simulator Modal
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [excelPreviewRows, setExcelPreviewRows] = useState<
    {
      rule: ReviewRule;
      valid: boolean;
      validationMsg: string;
    }[]
  >([]);

  // ---------------- Tab 2: Packages ----------------
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [pkgForm, setPkgForm] = useState<RulePackageSpec>({
    id: '',
    code: '',
    name: '',
    applicableScene: '',
    description: '',
    version: 'V1.0',
    status: '已发布',
    owner: '林静',
  });
  const [pkgSelectedRuleIds, setPkgSelectedRuleIds] = useState<string[]>([]);

  // ---------------- Tab 3: Schemes (Single Source of Truth) ----------------
  const [schemeScopeFilter, setSchemeScopeFilter] = useState<'all' | 'live' | 'planned'>('all');
  const [simL1, setSimL1] = useState<ContractCategoryL1>('法律事务与争议处理');
  const [simL2, setSimL2] = useState<string>('知识产权维权委托代理');
  const [simRole, setSimRole] = useState<ContractPartyRole>('委托方');
  const [editingScheme, setEditingScheme] = useState<ReviewSchemeSpec | null>(null);
  const [isCreatingScheme, setIsCreatingScheme] = useState(false);

  // ---------------- Tab 4: Our Parties ----------------
  const [partySearch, setPartySearch] = useState('');
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [partyForm, setPartyForm] = useState<{
    id: string;
    companyName: string;
    creditCode: string;
    aliasesText: string;
    groupName: string;
    status: '已核实' | '待核实';
  }>({
    id: '',
    companyName: '',
    creditCode: '',
    aliasesText: '',
    groupName: '星野零售集团',
    status: '已核实',
  });

  // ---------------- Tab 5: Knowledge & Templates & Reference Docs ----------------
  const [knowledgeSubTab, setKnowledgeSubTab] = useState<'markdown' | 'tags' | 'templates' | 'docs'>('markdown');
  const [selectedKnowledgeId, setSelectedKnowledgeId] = useState(knowledgeDocs[0]?.id || 'kd-ip-recovery');
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplL1, setTplL1] = useState<ContractCategoryL1>(CONTRACT_CATEGORY_TREE[0].level1);
  const [tplL2, setTplL2] = useState<string>(CONTRACT_CATEGORY_TREE[0].children[0].name);
  const [tplRole, setTplRole] = useState<string>(CONTRACT_CATEGORY_TREE[0].children[0].candidateRoles[0]);
  const [tplVersion, setTplVersion] = useState('v1.0');
  const [tplFileName, setTplFileName] = useState('');
  const [tplFileSizeLabel, setTplFileSizeLabel] = useState('');
  const [tplClauseCount, setTplClauseCount] = useState<number>(24);
  const [tplSummary, setTplSummary] = useState('');
  const [tplBaseline, setTplBaseline] = useState('');
  const [tplContentPreview, setTplContentPreview] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<ContractTemplateSpec | null>(null);

  const [showRefDocModal, setShowRefDocModal] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refNo, setRefNo] = useState('');
  const [refType, setRefType] = useState<'公司制度' | '法律法规' | '标准范本参考'>('公司制度');
  const [refDept, setRefDept] = useState('法务合规部');
  const [refEffectiveDate, setRefEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [refFileName, setRefFileName] = useState('');
  const [refFileSizeLabel, setRefFileSizeLabel] = useState('');
  const [refExcerpt, setRefExcerpt] = useState('');
  const [refFullPreview, setRefFullPreview] = useState('');
  const [previewRefDoc, setPreviewRefDoc] = useState<ReferenceDocSpec | null>(null);

  // Markdown Knowledge Doc Upload Modal
  const [showKnowledgeModal, setShowKnowledgeModal] = useState(false);
  const [editingKnowledgeId, setEditingKnowledgeId] = useState<string | null>(null);
  const [kdFileName, setKdFileName] = useState('');
  const [kdTitle, setKdTitle] = useState('');
  const [kdScope, setKdScope] = useState('');
  const [kdVersion, setKdVersion] = useState('v1.0');
  const [kdMaintainer, setKdMaintainer] = useState('法务主管');
  const [kdRawMarkdown, setKdRawMarkdown] = useState('');

  // ---------------- Tab 6: Skills ----------------
  const [activeSkillDrawer, setActiveSkillDrawer] = useState<ModularSkillSpec | null>(null);

  // Derived data
  const pendingCandidates = candidates.filter((c) => c.status === '待确认');

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    return rules.filter((r) => {
      if (q) {
        const hay = `${r.id} ${r.name} ${r.basis} ${r.knowledgeRef || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (pkgFilter !== '全部' && !(r.rulePackage || '').startsWith(pkgFilter)) return false;
      if (execFilter !== '全部' && (r.executionMode || 'LLM') !== execFilter) return false;
      if (statusFilter !== '全部') {
        const st: RulePublishStatus = r.publishStatus || (r.enabled ? '已发布' : '停用');
        if (st !== statusFilter) return false;
      }
      return true;
    });
  }, [rules, ruleSearch, pkgFilter, execFilter, statusFilter]);

  const filteredParties = useMemo(() => {
    const q = partySearch.trim().toLowerCase();
    if (!q) return ourParties;
    return ourParties.filter(
      (p) =>
        p.companyName.toLowerCase().includes(q) ||
        p.creditCode.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [ourParties, partySearch]);

  const rulesPagination = useTablePagination(filteredRules, 10);
  const partiesPagination = useTablePagination(filteredParties, 10);

  const filteredSchemes = useMemo(() => {
    if (schemeScopeFilter === 'live') {
      return schemes.filter((s) => s.status.includes('一期试点'));
    }
    if (schemeScopeFilter === 'planned') {
      return schemes.filter((s) => !s.status.includes('一期试点'));
    }
    return schemes;
  }, [schemes, schemeScopeFilter]);

  // 4-stage Penetration Simulator result: Category x Role -> Scheme -> RulePackages -> Rules
  const simL1Spec =
    CONTRACT_CATEGORY_TREE.find((c) => c.level1 === simL1) || CONTRACT_CATEGORY_TREE[0];
  const simL2Spec =
    simL1Spec.children.find((c) => c.name === simL2) || simL1Spec.children[0];
  const simMatchedScheme = useMemo(
    () => matchSchemeByCategoryAndRole(schemes, simL1, simL2Spec.name, simRole),
    [schemes, simL1, simL2Spec.name, simRole]
  );
  const simEffectivePkgCodes = useMemo(
    () => (simMatchedScheme ? simMatchedScheme.rulePackageCodes : ['PKG-COMMON']),
    [simMatchedScheme]
  );
  const simLoadedPackages = useMemo(
    () => rulePackages.filter((p) => simEffectivePkgCodes.includes(p.code)),
    [rulePackages, simEffectivePkgCodes]
  );
  const simEffectiveRules = useMemo(
    () =>
      rules.filter((r) => {
        const pub = r.publishStatus || (r.enabled ? '已发布' : '停用');
        if (pub === '停用') return false;
        const pkgCode = (r.rulePackage || 'PKG-COMMON').split(' ')[0];
        return simEffectivePkgCodes.includes(pkgCode);
      }),
    [rules, simEffectivePkgCodes]
  );

  // Rule modal handlers
  const openCreateRuleModal = () => {
    setEditingRuleId(null);
    setRuleIdInput(`IP${String(rules.length + 10).padStart(2, '0')}`);
    setRuleName('');
    setRulePkg('PKG-IP-AUTH');
    setRuleTiming('适用方案内每次都检查');
    setRuleMatter('涉及代收款');
    setRuleExecMode('LLM');
    setRuleCompareMats(['主协议', '授权委托书']);
    setRuleTagGroup(RISK_TAG_GROUPS[0].group);
    setRuleRiskTag('主体授权');
    setRuleSeverity('高风险');
    setRuleBasisType('公司制度');
    setRuleBasis('');
    setRuleKnowledgeRef('ip-recovery.md#代收款与授权一致性');
    setRuleStandardText('');
    setRuleSkillModule('骨架提取 Skill');
    setRulePubStatus('已发布');
    setShowRuleModal(true);
  };

  const openEditRuleModal = (r: ReviewRule) => {
    setEditingRuleId(r.id);
    setRuleIdInput(r.id);
    setRuleName(r.name);
    setRulePkg((r.rulePackage || 'PKG-COMMON').split(' ')[0]);
    setRuleTiming(r.triggerTiming || '适用方案内每次都检查');
    setRuleMatter(r.triggerMatter || '涉及代收款');
    setRuleExecMode(r.executionMode || 'LLM');
    setRuleCompareMats(r.compareMaterials || ['主协议']);
    const grp =
      RISK_TAG_GROUPS.find((g) => g.tags.includes(r.riskTag))?.group || RISK_TAG_GROUPS[0].group;
    setRuleTagGroup(grp);
    setRuleRiskTag(r.riskTag);
    setRuleSeverity(r.severity);
    setRuleBasisType(r.basisType || '公司制度');
    setRuleBasis(r.basis);
    setRuleKnowledgeRef(r.knowledgeRef || '');
    setRuleStandardText(r.standardText);
    setRuleSkillModule(r.skillModule);
    setRulePubStatus(r.publishStatus || (r.enabled ? '已发布' : '停用'));
    setShowRuleModal(true);
  };

  const handleSaveRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.publishRules || !ruleName.trim() || !ruleStandardText.trim()) return;
    const pkgMeta = rulePackages.find((p) => p.code === rulePkg);
    const payload: ReviewRule = {
      id: (editingRuleId || ruleIdInput || `R-${Date.now().toString().slice(-3)}`).trim(),
      name: ruleName.trim(),
      category: rulePkg.startsWith('PKG-IP') ? '服务类' : '采购类',
      rulePackage: pkgMeta ? `${pkgMeta.code} · ${pkgMeta.name.replace('审查规则包', '')}` : rulePkg,
      triggerTiming: ruleTiming,
      triggerMatter: ruleTiming === '合同涉及指定事项时检查' ? ruleMatter : undefined,
      executionMode: ruleExecMode,
      compareMaterials: ruleCompareMats.length > 0 ? ruleCompareMats : ['主协议'],
      riskTag: ruleRiskTag,
      severity: ruleSeverity,
      hitCount30d: editingRuleId
        ? rules.find((r) => r.id === editingRuleId)?.hitCount30d ?? 0
        : 0,
      acceptRate: editingRuleId
        ? rules.find((r) => r.id === editingRuleId)?.acceptRate ?? 100
        : 100,
      version: editingRuleId ? 'v1.1' : 'v1.0',
      enabled: rulePubStatus === '已发布',
      publishStatus: rulePubStatus,
      basisType: ruleBasisType,
      basis: ruleBasis.trim() || '集团法务审查基线配置',
      knowledgeRef: ruleKnowledgeRef.trim() || undefined,
      standardText: ruleStandardText.trim(),
      skillModule: ruleSkillModule,
      owner: '法务主管',
    };
    if (editingRuleId) {
      onUpdateRule(payload);
      showToast(`已更新规则 ${payload.id}`);
    } else {
      onAddRule(payload);
      showToast(`已新增并配置规则 ${payload.id}`);
    }
    setShowRuleModal(false);
  };

  // Excel batch import simulator
  const loadDemoExcelBatch = () => {
    const demoRows: { rule: ReviewRule; valid: boolean; validationMsg: string }[] = [
      {
        valid: true,
        validationMsg: '校验通过：规则包 PKG-IP-AUTH 与知识章节锚点有效',
        rule: {
          id: 'IP09',
          name: '公证费与取证费用事前封顶审批规则',
          category: '服务类',
          rulePackage: 'PKG-IP-FEE · 维权委托 · 计费与回款',
          triggerTiming: '合同涉及指定事项时检查',
          triggerMatter: '涉及垫付取证费',
          executionMode: '代码',
          compareMaterials: ['主协议', '计费结算附件'],
          riskTag: '价款与支付',
          severity: '中风险',
          hitCount30d: 0,
          acceptRate: 100,
          version: 'v1.0',
          enabled: true,
          publishStatus: '已发布',
          basisType: '公司制度',
          basis: '集团法务维权费用报销管理办法',
          knowledgeRef: 'ip-recovery.md#费用透明',
          standardText: '单案垫付取证与公证费超过 3,000 元须提前取得我方书面审批，否则不予报销。',
          skillModule: '商务与付款 Skill',
          owner: '林静',
        },
      },
      {
        valid: true,
        validationMsg: '校验通过：新增草稿态规则，导入后可一键发布',
        rule: {
          id: 'IP10',
          name: '品牌商标维权文书用印与对外口径报备规则',
          category: '服务类',
          rulePackage: 'PKG-IP-AUTH · 维权委托 · 授权与取证',
          triggerTiming: '适用方案内每次都检查',
          executionMode: 'LLM',
          compareMaterials: ['主协议', '授权委托书'],
          riskTag: '知识产权与保密',
          severity: '中风险',
          hitCount30d: 0,
          acceptRate: 100,
          version: 'v1.0',
          enabled: false,
          publishStatus: '草稿',
          basisType: '谈判偏好',
          basis: '品牌公关与法务协同口径',
          knowledgeRef: 'ip-recovery.md#和解底线',
          standardText: '受托方对外发送律师函或发布行政投诉文书前须将文书模板报委托方备案。',
          skillModule: '数据合规与 IP Skill',
          owner: '林静',
        },
      },
    ];
    setExcelPreviewRows(demoRows);
  };

  const [excelSourceLabel, setExcelSourceLabel] = useState(
    '当前预加载 P01 增补演示批次（2 条规则校验就绪）'
  );
  const excelPagination = useTablePagination(excelPreviewRows, 10);

  const handleDownloadExcelTemplate = () => {
    const validPkgCodes = rulePackages.map((p) => p.code);
    const sampleAnchors = knowledgeDocs
      .flatMap((kd) =>
        kd.chapters.map(
          (ch) => `${kd.filePath.replace('config/review-knowledge/', '')}#${ch.anchor}`
        )
      )
      .slice(0, 6)
      .join('；');

    const templateRows = [
      {
        '规则ID': 'IP09',
        '规则名称': '公证费与取证费用事前封顶审批规则',
        '规则包编码': validPkgCodes.includes('PKG-IP-FEE') ? 'PKG-IP-FEE' : validPkgCodes[0] || 'PKG-COMMON',
        '风险等级': '中风险',
        '风险类型标签': '价款与支付',
        '触发时机': '合同涉及指定事项时检查',
        '触发条件事项': '涉及垫付取证费',
        '执行方式': '代码',
        '对比材料范围': '主协议、计费结算附件',
        '依据类型': '公司制度',
        '依据说明': '集团法务维权费用报销管理办法',
        '知识引用锚点': 'ip-recovery.md#费用透明',
        '核心审查标准': '单案垫付取证与公证费超过 3,000 元须提前取得我方书面审批，否则不予报销。',
        '发布状态': '已发布',
      },
      {
        '规则ID': 'IP10',
        '规则名称': '品牌商标维权文书用印与对外口径报备规则',
        '规则包编码': validPkgCodes.includes('PKG-IP-AUTH') ? 'PKG-IP-AUTH' : validPkgCodes[0] || 'PKG-COMMON',
        '风险等级': '中风险',
        '风险类型标签': '知识产权与保密',
        '触发时机': '适用方案内每次都检查',
        '触发条件事项': '',
        '执行方式': 'LLM',
        '对比材料范围': '主协议、授权委托书',
        '依据类型': '谈判偏好',
        '依据说明': '品牌公关与法务协同口径',
        '知识引用锚点': 'ip-recovery.md#和解底线',
        '核心审查标准': '受托方对外发送律师函或发布行政投诉文书前须将文书模板报委托方备案。',
        '发布状态': '草稿',
      },
    ];

    const fieldGuideRows = [
      {
        '列名': '规则ID',
        '是否必填': '必填',
        '字段类型': '字符串（唯一）',
        '允许取值 / 格式示例': '如：IP09、G07（不可与现有规则或表内其他行重复）',
        '说明': '规则全局唯一编号',
      },
      {
        '列名': '规则名称',
        '是否必填': '必填',
        '字段类型': '字符串',
        '允许取值 / 格式示例': '如：公证费与取证费用事前封顶审批规则',
        '说明': '规则简明标题',
      },
      {
        '列名': '规则包编码',
        '是否必填': '必填',
        '字段类型': '枚举编码',
        '允许取值 / 格式示例': validPkgCodes.join(' / ') || 'PKG-COMMON',
        '说明': '必须填写系统中已存在的规则包编码',
      },
      {
        '列名': '风险等级',
        '是否必填': '必填',
        '字段类型': '枚举',
        '允许取值 / 格式示例': '高风险 / 中风险 / 低风险',
        '说明': '决定审查批注的风险严重级别',
      },
      {
        '列名': '风险类型标签',
        '是否必填': '必填',
        '字段类型': '15类风险标签枚举',
        '允许取值 / 格式示例': RISK_TAG_GROUPS.flatMap((g) => g.tags).join(' / '),
        '说明': '用于风险归类与统计口径聚合',
      },
      {
        '列名': '核心审查标准',
        '是否必填': '必填',
        '字段类型': '长文本',
        '允许取值 / 格式示例': '完整描述审查红线、对比逻辑与改写要求',
        '说明': 'AI 执行推理与给出修订建议的依据文本',
      },
      {
        '列名': '触发时机',
        '是否必填': '选填（默认：适用方案内每次都检查）',
        '字段类型': '枚举',
        '允许取值 / 格式示例': '适用方案内每次都检查 / 合同涉及指定事项时检查',
        '说明': '控制规则按方案全量跑还是按事项条件触发',
      },
      {
        '列名': '触发条件事项',
        '是否必填': '条件选填',
        '字段类型': '字符串',
        '允许取值 / 格式示例': '如：涉及代收款 / 涉及垫付取证费',
        '说明': '仅当触发时机为「合同涉及指定事项时检查」时填写',
      },
      {
        '列名': '执行方式',
        '是否必填': '选填（默认：LLM）',
        '字段类型': '枚举',
        '允许取值 / 格式示例': '代码 / LLM / 混合',
        '说明': 'AI 推理或确定性规则引擎执行方式',
      },
      {
        '列名': '对比材料范围',
        '是否必填': '选填（默认：主协议）',
        '字段类型': '多选（顿号或逗号分隔）',
        '允许取值 / 格式示例': ALL_MATERIAL_TYPES.join('、'),
        '说明': '跨文件核验时指定参与对比的材料类型',
      },
      {
        '列名': '依据类型',
        '是否必填': '选填（默认：公司制度）',
        '字段类型': '枚举',
        '允许取值 / 格式示例': '法规 / 公司制度 / 谈判偏好',
        '说明': '规则依据来源分类',
      },
      {
        '列名': '依据说明',
        '是否必填': '选填',
        '字段类型': '字符串',
        '允许取值 / 格式示例': '如：《IP 维权代理授权风控指引》第 2 条',
        '说明': '用于法务复核展示的制度出处',
      },
      {
        '列名': '知识引用锚点',
        '是否必填': '选填',
        '字段类型': '文件名#锚点',
        '允许取值 / 格式示例': sampleAnchors || 'ip-recovery.md#代收款与授权一致性',
        '说明': '关联 Markdown 规则知识文档的具体章节',
      },
      {
        '列名': '发布状态',
        '是否必填': '选填（默认：已发布）',
        '字段类型': '枚举',
        '允许取值 / 格式示例': '已发布 / 草稿 / 停用',
        '说明': '建议未评审完成的新规则先填「草稿」',
      },
    ];

    const wb = XLSX.utils.book_new();
    const wsTemplate = XLSX.utils.json_to_sheet(templateRows);
    wsTemplate['!cols'] = [
      { wch: 12 },
      { wch: 32 },
      { wch: 16 },
      { wch: 12 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 10 },
      { wch: 24 },
      { wch: 12 },
      { wch: 28 },
      { wch: 28 },
      { wch: 48 },
      { wch: 10 },
    ];
    const wsGuide = XLSX.utils.json_to_sheet(fieldGuideRows);
    wsGuide['!cols'] = [
      { wch: 16 },
      { wch: 26 },
      { wch: 20 },
      { wch: 48 },
      { wch: 34 },
    ];
    XLSX.utils.book_append_sheet(wb, wsTemplate, '规则导入模板');
    XLSX.utils.book_append_sheet(wb, wsGuide, '填写说明与枚举字典');
    XLSX.writeFile(wb, '审查规则批量导入模板.xlsx');
    showToast('已下载《审查规则批量导入模板.xlsx》（含示例数据与填写字典）');
  };

  const handleUploadExcelFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws);
        if (rows.length === 0) {
          showToast('上传的 Excel 首张工作表为空，请下载模板按格式填写后重试');
          return;
        }
        const validTags = new Set<string>(RISK_TAG_GROUPS.flatMap((g) => g.tags));
        const validAnchorRefs = new Set<string>(
          knowledgeDocs.flatMap((kd) =>
            kd.chapters.map(
              (ch) => `${kd.filePath.replace('config/review-knowledge/', '')}#${ch.anchor}`
            )
          )
        );
        const seenBatchIds = new Set<string>();

        const parsed = rows.slice(0, 50).map((row, i) => {
          const id = String(row['规则ID'] || row['rule_id'] || '').trim();
          const name = String(row['规则名称'] || row['name'] || '').trim();
          const rawPkg = String(
            row['规则包编码'] || row['规则包'] || row['rule_package'] || 'PKG-COMMON'
          ).trim();
          const pkgCode = rawPkg.split(/\s+/)[0];
          const pkgMeta = rulePackages.find((p) => p.code === pkgCode);

          const rawSev = String(row['风险等级'] || row['严重等级'] || '中风险').trim();
          const sevValid = ['高风险', '中风险', '低风险'].includes(rawSev);
          const sev = (sevValid ? rawSev : '中风险') as Severity;

          const rawTag = String(row['风险类型标签'] || '合规审查').trim();
          const riskTag = (validTags.has(rawTag) ? rawTag : '合规审查') as RiskTag;

          const rawTiming = String(row['触发时机'] || '适用方案内每次都检查').trim();
          const triggerTiming = (
            rawTiming === '合同涉及指定事项时检查'
              ? '合同涉及指定事项时检查'
              : '适用方案内每次都检查'
          ) as RuleTriggerTiming;
          const triggerMatter = String(row['触发条件事项'] || '').trim();

          const rawExec = String(row['执行方式'] || 'LLM').trim();
          const executionMode = (
            ['代码', 'LLM', '混合'].includes(rawExec) ? rawExec : 'LLM'
          ) as RuleExecutionMode;

          const rawMats = String(row['对比材料范围'] || '主协议')
            .split(/[、,，]/)
            .map((s) => s.trim())
            .filter((s): s is ContractMaterialType =>
              ALL_MATERIAL_TYPES.includes(s as ContractMaterialType)
            );
          const compareMaterials: ContractMaterialType[] =
            rawMats.length > 0 ? rawMats : ['主协议'];

          const rawBasisType = String(row['依据类型'] || '公司制度').trim();
          const basisType = (
            ['法规', '公司制度', '谈判偏好'].includes(rawBasisType) ? rawBasisType : '公司制度'
          ) as RuleBasisType;

          const rawStatus = String(row['发布状态'] || '已发布').trim();
          const publishStatus = (
            ['已发布', '草稿', '停用'].includes(rawStatus) ? rawStatus : '已发布'
          ) as RulePublishStatus;

          const standardText = String(
            row['核心审查标准'] || row['审查标准'] || row['standard_text'] || ''
          ).trim();
          const knowledgeRef = String(row['知识引用锚点'] || row['知识引用'] || '').trim();

          const errors: string[] = [];
          const warnings: string[] = [];
          if (!id) errors.push('缺少必填项「规则ID」');
          if (!name) errors.push('缺少必填项「规则名称」');
          if (!standardText) errors.push('缺少必填项「核心审查标准」');
          if (id && rules.some((r) => r.id === id)) errors.push(`规则 ID ${id} 已存在于规则库`);
          if (id && seenBatchIds.has(id)) errors.push(`表内存在重复规则 ID ${id}`);
          if (!pkgMeta) errors.push(`规则包编码「${pkgCode}」不存在`);
          if (!sevValid) errors.push(`风险等级「${rawSev}」非法（仅支持高/中/低风险）`);
          if (knowledgeRef && !validAnchorRefs.has(knowledgeRef)) {
            warnings.push(`锚点「${knowledgeRef}」未在知识库匹配`);
          }
          if (id) seenBatchIds.add(id);

          return {
            valid: errors.length === 0,
            validationMsg:
              errors.length > 0
                ? `校验失败：${errors.join('；')}`
                : warnings.length > 0
                ? `校验通过（提示：${warnings.join('；')}）`
                : '字段与规则包校验通过',
            rule: {
              id: id || `IMP-${i + 1}`,
              name: name || `未命名规则 ${i + 1}`,
              category: (pkgCode.startsWith('PKG-IP') ? '服务类' : '采购类') as ContractCategory,
              rulePackage: pkgMeta
                ? `${pkgMeta.code} · ${pkgMeta.name.replace('审查规则包', '')}`
                : pkgCode,
              triggerTiming,
              triggerMatter:
                triggerTiming === '合同涉及指定事项时检查' ? triggerMatter || undefined : undefined,
              executionMode,
              compareMaterials,
              riskTag,
              severity: sev,
              hitCount30d: 0,
              acceptRate: 100,
              version: 'v1.0',
              enabled: publishStatus === '已发布',
              publishStatus,
              basisType,
              basis: String(row['依据说明'] || row['依据'] || 'Excel 批量导入'),
              knowledgeRef: knowledgeRef || undefined,
              standardText: standardText || name,
              skillModule: '骨架提取 Skill',
              owner: '法务导入',
            },
          };
        });
        setExcelPreviewRows(parsed);
        const passCnt = parsed.filter((r) => r.valid).length;
        setExcelSourceLabel(
          `已解析《${file.name}》共 ${parsed.length} 条（通过 ${passCnt} 条 / 失败 ${parsed.length - passCnt} 条）`
        );
      } catch {
        showToast('Excel 解析失败，请先下载标准模板确认格式后重新上传');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleConfirmExcelImport = () => {
    const validRules = excelPreviewRows.filter((r) => r.valid).map((r) => r.rule);
    if (validRules.length === 0) return;
    onBatchImportRules(validRules);
    setShowExcelModal(false);
    setExcelPreviewRows([]);
    showToast(`已通过校验并批量导入 ${validRules.length} 条规则`);
  };

  const jumpToKnowledgeRef = (refStr?: string) => {
    if (!refStr) return;
    const filePart = refStr.split('#')[0];
    const matchDoc = knowledgeDocs.find((d) => d.filePath.includes(filePart));
    if (matchDoc) {
      setSelectedKnowledgeId(matchDoc.id);
      setKnowledgeSubTab('markdown');
      setSubTab('knowledge');
    }
  };

  const activeKnowledgeDoc =
    knowledgeDocs.find((d) => d.id === selectedKnowledgeId) || knowledgeDocs[0];

  const parseMarkdownChapters = (rawMd: string) => {
    const lines = rawMd.split(/\r?\n/);
    let docH1Title = '';
    const chapters: { anchor: string; title: string; content: string }[] = [];
    let currentHeading = '';
    let currentAnchor = '';
    let buffer: string[] = [];

    const makeAnchor = (heading: string) => {
      const explicit = heading.match(/\{#([^}]+)\}\s*$/);
      if (explicit) {
        return {
          cleanTitle: heading.replace(/\{#[^}]+\}\s*$/, '').trim(),
          anchor: explicit[1].trim(),
        };
      }
      const cleanTitle = heading.replace(/^\d+(\.\d+)*[\s.、]*/, '').trim() || heading.trim();
      const anchor = cleanTitle
        .replace(/[`*_~()（）【】[\]：:，,。！？?!]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 48);
      return { cleanTitle: heading.trim(), anchor: anchor || `section-${chapters.length + 1}` };
    };

    const flushChapter = () => {
      const body = buffer.join('\n').trim();
      if (currentHeading) {
        chapters.push({
          anchor: currentAnchor,
          title: currentHeading,
          content: body || '（该章节暂无正文描述）',
        });
      }
      buffer = [];
    };

    for (const line of lines) {
      const h1Match = line.match(/^#\s+(.+)/);
      const h2Match = line.match(/^#{2,3}\s+(.+)/);
      if (h1Match && !docH1Title) {
        docH1Title = h1Match[1].trim();
        continue;
      }
      if (h2Match) {
        flushChapter();
        const { cleanTitle, anchor } = makeAnchor(h2Match[1]);
        currentHeading = cleanTitle;
        currentAnchor = anchor;
      } else {
        buffer.push(line);
      }
    }
    flushChapter();

    if (chapters.length === 0 && rawMd.trim()) {
      chapters.push({
        anchor: '正文规范',
        title: '正文规范',
        content: rawMd.trim(),
      });
    }

    return { docH1Title, chapters };
  };

  const parsedKdPreview = useMemo(
    () => parseMarkdownChapters(kdRawMarkdown),
    [kdRawMarkdown]
  );

  const openUploadKnowledgeModal = (existing?: KnowledgeDocSpec) => {
    if (existing) {
      setEditingKnowledgeId(existing.id);
      setKdFileName(existing.filePath.replace('config/review-knowledge/', ''));
      setKdTitle(existing.title);
      setKdScope(existing.scope);
      setKdVersion(existing.version);
      setKdMaintainer(existing.maintainer);
      setKdRawMarkdown(
        `# ${existing.title}\n\n` +
          existing.chapters.map((c) => `## ${c.title} {#${c.anchor}}\n${c.content}`).join('\n\n')
      );
    } else {
      setEditingKnowledgeId(null);
      setKdFileName('');
      setKdTitle('');
      setKdScope('全业务通用 / 专项审查基线');
      setKdVersion('v1.0');
      setKdMaintainer('法务主管');
      setKdRawMarkdown('');
    }
    setShowKnowledgeModal(true);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden px-6 py-5 gap-4">
      {/* Fixed Top Header & Sub-Tabs */}
      <div className="shrink-0 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold text-slate-900 tracking-tight">
              审查配置中心与规则库
            </h1>
            <p className="text-[13px] text-slate-500 mt-1">
              围绕「合同分类 × 角色 → 审查方案 → 规则包 → 审查规则」三层架构管理配置、我方主体档案与知识库
            </p>
          </div>

          {/* Clean Top Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md text-[12.5px]">
            {[
              { id: 'rules' as const, label: `审查规则 (${rules.length})` },
              { id: 'packages' as const, label: `规则包 (${rulePackages.length})` },
              { id: 'schemes' as const, label: `审查方案目录 (${schemes.length})` },
              { id: 'parties' as const, label: `我方主体档案 (${ourParties.length})` },
              { id: 'knowledge' as const, label: '知识库与模板' },
              { id: 'skills' as const, label: `专精 Skill (${skills.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === t.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {!perms.publishRules && subTab === 'rules' && (
          <div className="px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-md flex items-center gap-2 text-[12.5px] text-slate-600">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>当前视角为只读权限，仅「法务主管 / 系统管理员」可执行规则发布、审查方案调整与主体档案变更。</span>
          </div>
        )}
      </div>

      {/* ==================== TAB 1: RULES CONFIG ==================== */}
      {subTab === 'rules' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          <div className="shrink-0 space-y-3">
            {/* Candidate rules notification bar if any */}
            {pendingCandidates.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12.5px] text-amber-900">
                  <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    工作台闭环回流了 <strong className="font-mono-tabular">{pendingCandidates.length}</strong> 条待确认候选规则（如：{pendingCandidates[0].title}）
                  </span>
                </div>
                {perms.publishRules && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onAcceptCandidate(pendingCandidates[0].id);
                        showToast('已采纳候选规则并加入规则库');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>一键采纳首条入库</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissCandidate(pendingCandidates[0].id)}
                      className="px-2 py-1 text-[12px] text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      忽略
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Filter & Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={ruleSearch}
                onChange={(e) => setRuleSearch(e.target.value)}
                placeholder="搜索规则编号 (如 IP02)、名称或知识文档锚点..."
                className="px-3 py-1.5 w-64 text-[12.5px] bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-400"
              />
              <select
                value={pkgFilter}
                onChange={(e) => setPkgFilter(e.target.value)}
                className="px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded text-slate-700 cursor-pointer"
              >
                <option value="全部">全部规则包</option>
                {rulePackages.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
              <select
                value={execFilter}
                onChange={(e) => setExecFilter(e.target.value as '全部' | RuleExecutionMode)}
                className="px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded text-slate-700 cursor-pointer"
              >
                <option value="全部">全部执行方式</option>
                <option value="代码">代码校验</option>
                <option value="LLM">LLM 推理</option>
                <option value="混合">代码+LLM混合</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as '全部' | RulePublishStatus)}
                className="px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded text-slate-700 cursor-pointer"
              >
                <option value="全部">全部状态</option>
                <option value="已发布">已发布</option>
                <option value="草稿">草稿</option>
                <option value="停用">停用</option>
              </select>
            </div>

            {perms.publishRules && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    loadDemoExcelBatch();
                    setExcelSourceLabel('当前预加载 P01 增补演示批次（2 条规则校验就绪）');
                    setShowExcelModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Excel 导入与校验</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateRuleModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新建规则</span>
                </button>
              </div>
            )}
            </div>
          </div>

          {/* Rules Table (Scrollable Body + Sticky Thead + Pagination) */}
          <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                  <tr className="text-[11.5px] text-slate-500 font-medium">
                    <th className="py-2.5 px-4">规则 ID / 名称 / 规则包</th>
                    <th className="py-2.5 px-3">触发时机与对比材料</th>
                    <th className="py-2.5 px-3">执行与标签</th>
                    <th className="py-2.5 px-3">依据与知识文档引用</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">状态 / 采纳率</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {rulesPagination.pagedItems.map((r) => {
                    const pubState: RulePublishStatus =
                      r.publishStatus || (r.enabled ? '已发布' : '停用');
                    const pkgCode = (r.rulePackage || 'PKG-COMMON').split(' ')[0];
                    const refSchemes = schemes.filter(
                      (s) => s.status !== '停用' && s.rulePackageCodes.includes(pkgCode)
                    );
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 align-top max-w-[300px]">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-slate-900">
                              {r.id}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                r.severity === '高风险'
                                  ? 'text-red-600'
                                  : r.severity === '中风险'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {r.severity}
                            </span>
                            <span className="font-mono-tabular text-[11px] text-slate-400">
                              {r.version}
                            </span>
                          </div>
                          <div className="font-medium text-slate-900 mt-0.5">{r.name}</div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            规则包：{r.rulePackage || 'PKG-COMMON · 通用基础'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            间接适用方案：
                            {refSchemes.length > 0 ? (
                              <span className="font-mono-tabular text-slate-700 font-medium">
                                {refSchemes.length === schemes.filter((s) => s.status !== '停用').length
                                  ? `全部启用方案 (${refSchemes.length})`
                                  : refSchemes.map((s) => s.code).join('、')}
                              </span>
                            ) : (
                              <span className="text-slate-400">暂未被方案引用</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top max-w-[220px]">
                          <div className="text-slate-800">
                            {r.triggerTiming || '适用方案内每次都检查'}
                          </div>
                          {r.triggerMatter && (
                            <div className="text-[11px] text-amber-800 font-medium mt-0.5">
                              条件：{r.triggerMatter}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500 mt-1">
                            范围：{(r.compareMaterials || ['主协议']).join('、')}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono-tabular text-slate-900 font-medium">
                            {r.executionMode || 'LLM'}
                          </div>
                          <div className="text-[11.5px] text-slate-700 mt-1">
                            {r.riskTag}
                            {r.secondaryRiskTags && r.secondaryRiskTags.length > 0
                              ? ` · ${r.secondaryRiskTags[0]}`
                              : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top max-w-[260px]">
                          <div className="text-slate-700">
                            <span className="text-slate-400 mr-1">[{r.basisType || '制度'}]</span>
                            {r.basis}
                          </div>
                          {r.knowledgeRef && (
                            <button
                              type="button"
                              onClick={() => jumpToKnowledgeRef(r.knowledgeRef)}
                              className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-mono-tabular text-slate-700 hover:text-slate-950 underline decoration-slate-300 cursor-pointer"
                            >
                              <FileCode2 className="w-3 h-3" />
                              <span>{r.knowledgeRef}</span>
                            </button>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`text-[12px] font-medium ${
                              pubState === '已发布'
                                ? 'text-emerald-700'
                                : pubState === '草稿'
                                ? 'text-amber-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {pubState}
                          </span>
                          <div className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                            采纳率 {r.acceptRate}% · 命中 {r.hitCount30d}
                          </div>
                        </td>

                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          {perms.publishRules ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditRuleModal(r)}
                                className="px-2 py-1 text-[11.5px] text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                              >
                                编辑
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleRule(r.id)}
                                className={`px-2 py-1 text-[11.5px] rounded border cursor-pointer ${
                                  r.enabled
                                    ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                                    : 'border-emerald-300 text-emerald-700 bg-emerald-50'
                                }`}
                              >
                                {r.enabled ? '停用' : '启用'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11.5px] text-slate-400">只读</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={rulesPagination.totalItems}
              currentPage={rulesPagination.page}
              pageSize={rulesPagination.pageSize}
              onPageChange={rulesPagination.setPage}
              onPageSizeChange={rulesPagination.setPageSize}
            />
          </div>
        </div>
      )}

      {/* ==================== TAB 2: RULE PACKAGES ==================== */}
      {subTab === 'packages' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] text-slate-600">
              审查规则只归属「规则包」，不直接绑定合同类型；「审查方案」通过绑定多个规则包实现通用底座与专项规则的间接复用。
            </div>
            {perms.publishRules && (
              <button
                type="button"
                onClick={() => {
                  setPkgForm({
                    id: '',
                    code: `PKG-CUSTOM-${rulePackages.length + 1}`,
                    name: '',
                    applicableScene: '',
                    description: '',
                    version: 'V1.0',
                    status: '草稿',
                    owner: '林静',
                  });
                  setPkgSelectedRuleIds([]);
                  setShowPkgModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 text-white rounded cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新建规则包</span>
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rulePackages.map((pkg) => {
              const boundRules = rules.filter((r) =>
                (r.rulePackage || '').startsWith(pkg.code)
              );
              const referencingSchemes = schemes.filter(
                (s) => s.status !== '停用' && s.rulePackageCodes.includes(pkg.code)
              );
              return (
                <div
                  key={pkg.id}
                  className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Package className="w-4 h-4 text-slate-600" />
                          <span className="font-mono-tabular text-[12px] font-semibold text-slate-700">
                            {pkg.code}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            {pkg.version}
                          </span>
                        </div>
                        <h3 className="text-[15px] font-semibold text-slate-900 mt-1">
                          {pkg.name}
                        </h3>
                      </div>
                      <span
                        className={`text-[12px] font-medium shrink-0 ${
                          pkg.status === '已发布' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {pkg.status}
                      </span>
                    </div>

                    <p className="text-[12.5px] text-slate-600 leading-relaxed">
                      {pkg.description}
                    </p>

                    <div className="text-[12px] text-slate-500 space-y-1">
                      <div>
                        <span>适用场景：{pkg.applicableScene}</span>
                        <span className="mx-2">·</span>
                        <span>维护人：{pkg.owner}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">已被审查方案引用：</span>
                        {referencingSchemes.length > 0 ? (
                          <span className="font-mono-tabular font-medium text-slate-800">
                            {referencingSchemes.map((s) => `${s.code}`).join('、')}
                            <span className="font-sans text-slate-500 font-normal ml-1">
                              （共 {referencingSchemes.length} 套）
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">暂未被任何审查方案绑定</span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[11.5px] font-medium text-slate-500 mb-1.5">
                        包内包含规则（{boundRules.length} 条）：
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {boundRules.map((br) => (
                          <span
                            key={br.id}
                            className="px-2 py-0.5 text-[11.5px] bg-slate-50 border border-slate-200 rounded text-slate-700"
                          >
                            <span className="font-mono-tabular font-semibold mr-1">{br.id}</span>
                            {br.name.slice(0, 14)}
                            {br.name.length > 14 ? '…' : ''}
                          </span>
                        ))}
                        {boundRules.length === 0 && (
                          <span className="text-[11.5px] text-slate-400">暂未绑定规则</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        setPkgFilter(pkg.code);
                        setSubTab('rules');
                      }}
                      className="text-slate-700 hover:text-slate-950 underline decoration-slate-300 cursor-pointer"
                    >
                      在规则库中筛选查看 ({boundRules.length})
                    </button>
                    {perms.publishRules && (
                      <button
                        type="button"
                        onClick={() => {
                          setPkgForm({ ...pkg });
                          setPkgSelectedRuleIds(boundRules.map((r) => r.id));
                          setShowPkgModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-700 border border-slate-200 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>配置规则包与包含规则</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SCHEMES (SINGLE SOURCE OF TRUTH + 4-STAGE PENETRATION SIMULATOR) ==================== */}
      {subTab === 'schemes' && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-6">
          {/* Part A: 4-Stage Penetration Simulator */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-slate-700" />
                  <h2 className="text-[15px] font-semibold text-slate-900">
                    方案命中与规则穿透模拟器
                  </h2>
                </div>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  遵循 PRD 三层间接映射：选择「合同分类 × 我方角色」→ 自动匹配审查方案 → 展开绑定的规则包 → 穿透查看最终执行规则清单（无需单独维护重复映射表）
                </p>
              </div>
            </div>

            {/* Simulator Selectors */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={simL1}
                  onChange={(e) => {
                    const nextL1 = e.target.value as ContractCategoryL1;
                    setSimL1(nextL1);
                    const grp = CONTRACT_CATEGORY_TREE.find((c) => c.level1 === nextL1)!;
                    setSimL2(grp.children[0].name);
                    setSimRole(grp.children[0].candidateRoles[0]);
                  }}
                  className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded"
                >
                  {CONTRACT_CATEGORY_TREE.map((g) => (
                    <option key={g.level1} value={g.level1}>
                      一级：{g.level1}
                    </option>
                  ))}
                </select>
                <select
                  value={simL2Spec.name}
                  onChange={(e) => {
                    const nextL2 = e.target.value;
                    setSimL2(nextL2);
                    const ch = simL1Spec.children.find((c) => c.name === nextL2);
                    if (ch) setSimRole(ch.candidateRoles[0]);
                  }}
                  className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded"
                >
                  {simL1Spec.children.map((ch) => (
                    <option key={ch.name} value={ch.name}>
                      二级：{ch.name}
                    </option>
                  ))}
                </select>
                <select
                  value={simRole}
                  onChange={(e) => setSimRole(e.target.value as ContractPartyRole)}
                  className="px-3 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded"
                >
                  {([...simL2Spec.candidateRoles, '待确认'] as ContractPartyRole[]).map((r) => (
                    <option key={r} value={r}>
                      我方角色：{r}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4-Stage Penetration Output */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-[12px]">
                {/* Stage 1: Matched Scheme */}
                <div className="bg-white border border-slate-200 rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11.5px] text-slate-500">
                    <span className="font-semibold text-slate-700">第 1 跳 · 命中审查方案</span>
                    {simMatchedScheme && perms.publishRules && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingScheme(false);
                          setEditingScheme({
                            ...simMatchedScheme,
                            applicableCategories: getSchemeCategories(simMatchedScheme),
                            supportedRoles: getSchemeRoles(simMatchedScheme),
                          });
                        }}
                        className="text-slate-700 hover:text-slate-950 underline decoration-slate-300 cursor-pointer"
                      >
                        编辑方案
                      </button>
                    )}
                  </div>
                  {simMatchedScheme ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {simMatchedScheme.code}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {simMatchedScheme.name}
                        </span>
                      </div>
                      <div className="text-slate-500">
                        状态：{simMatchedScheme.status} · {simMatchedScheme.version}
                      </div>
                      <div className="text-slate-600">
                        必审材料：{simMatchedScheme.defaultMaterials.join('、')}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5 text-amber-800">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        当前「{simL2Spec.name} × {simRole}」未配置专项方案，建单时自动降级为{' '}
                        <strong className="font-mono-tabular">PKG-COMMON</strong> 通用预检并转法务核实。
                      </span>
                    </div>
                  )}
                </div>

                {/* Stage 2: Loaded Rule Packages */}
                <div className="bg-white border border-slate-200 rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11.5px] text-slate-500">
                    <span className="font-semibold text-slate-700">
                      第 2 跳 · 加载审查规则包 ({simLoadedPackages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubTab('packages')}
                      className="text-slate-700 hover:text-slate-950 underline decoration-slate-300 cursor-pointer"
                    >
                      去规则包管理
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {simLoadedPackages.map((pkg) => {
                      const cnt = rules.filter(
                        (r) =>
                          (r.rulePackage || '').startsWith(pkg.code) &&
                          (r.publishStatus || (r.enabled ? '已发布' : '停用')) !== '停用'
                      ).length;
                      return (
                        <div
                          key={pkg.code}
                          className="flex items-center justify-between px-2 py-1 bg-slate-50 border border-slate-200/80 rounded"
                        >
                          <span className="truncate text-slate-800">
                            <span className="font-mono-tabular font-semibold mr-1.5">{pkg.code}</span>
                            {pkg.name}
                          </span>
                          <span className="font-mono-tabular text-slate-500 shrink-0 ml-2">
                            {cnt} 条
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Stage 3: Effective Rules List */}
                <div className="bg-white border border-slate-200 rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11.5px] text-slate-500">
                    <span className="font-semibold text-slate-700">
                      第 3 跳 · 最终执行规则 ({simEffectiveRules.length} 条)
                    </span>
                    <span className="text-slate-400">含必查与按事项触发</span>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                    {simEffectiveRules.map((er) => (
                      <div
                        key={er.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0"
                      >
                        <div className="min-w-0 truncate text-slate-800">
                          <span className="font-mono-tabular font-semibold mr-1">{er.id}</span>
                          <span>{er.name}</span>
                        </div>
                        <span
                          className={`text-[10.5px] shrink-0 px-1.5 py-0.5 rounded ${
                            er.triggerTiming === '合同涉及指定事项时检查'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {er.triggerTiming === '合同涉及指定事项时检查'
                            ? `条件:${er.triggerMatter || '指定事项'}`
                            : '每次必查'}
                        </span>
                      </div>
                    ))}
                    {simEffectiveRules.length === 0 && (
                      <div className="text-slate-400">暂无已启用规则</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Part B: P01~P12 Schemes Catalog (Single Source of Truth) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">
                  P01–P{String(schemes.length).padStart(2, '0')} 审查方案配置目录
                </h2>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  每个方案直接维护其覆盖的「合同二级分类（支持多选）× 适用角色」与「绑定的规则包」，作为建单路由与审核组装的唯一数据源
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded text-[12px]">
                  {[
                    { id: 'all' as const, label: `全部 (${schemes.length})` },
                    {
                      id: 'live' as const,
                      label: `已发布 (${schemes.filter((s) => s.status.includes('一期试点')).length})`,
                    },
                    {
                      id: 'planned' as const,
                      label: `规划/待发布 (${schemes.filter((s) => !s.status.includes('一期试点')).length})`,
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSchemeScopeFilter(f.id)}
                      className={`px-2.5 py-1 rounded font-medium cursor-pointer whitespace-nowrap ${
                        schemeScopeFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {perms.publishRules && (
                  <button
                    type="button"
                    onClick={() => {
                      const firstL1 = CONTRACT_CATEGORY_TREE[0];
                      const firstL2 = firstL1.children[0];
                      const nextCode = `P${String(schemes.length + 1).padStart(2, '0')}`;
                      setIsCreatingScheme(true);
                      setEditingScheme({
                        id: `scheme-${Date.now()}`,
                        code: nextCode,
                        name: '',
                        categoryLevel1: firstL1.level1,
                        categoryLevel2: firstL2.name,
                        applicableCategories: [{ level1: firstL1.level1, level2: firstL2.name }],
                        supportedRole: firstL2.candidateRoles[0],
                        supportedRoles: [firstL2.candidateRoles[0]],
                        status: '已发布（一期试点）',
                        version: 'V1.0',
                        defaultMaterials: ['主协议'],
                        conditionalMaterials: '如附带补充协议或计费结算附件，则触发跨文件交叉核验',
                        rulePackageCodes: ['PKG-COMMON'],
                        pendingPolicy: '缺失必审材料或关键字段时标记「待核实」，待补件或人工确认后放行',
                        escalationPolicy: '高风险或跨条款冲突命中时提示法务负责人复核',
                        mixedOverlayNote: '',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>新增审查方案</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSchemes.map((sc) => {
                const isLive = sc.status.includes('一期试点');
                const cats = getSchemeCategories(sc);
                const roles = getSchemeRoles(sc);
                const indirectRulesCount = rules.filter((r) => {
                  const pub = r.publishStatus || (r.enabled ? '已发布' : '停用');
                  if (pub === '停用') return false;
                  const pkgCode = (r.rulePackage || 'PKG-COMMON').split(' ')[0];
                  return sc.rulePackageCodes.includes(pkgCode);
                }).length;
                return (
                  <div
                    key={sc.id}
                    className={`bg-white border rounded-md p-5 space-y-3 ${
                      isLive ? 'border-slate-900' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-[12px] font-semibold px-1.5 py-0.5 bg-slate-900 text-white rounded">
                            {sc.code}
                          </span>
                          <span className="font-mono-tabular text-[11.5px] text-slate-500">
                            {sc.version}
                          </span>
                          <span
                            className={`text-[11.5px] font-medium ${
                              isLive ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {sc.status}
                          </span>
                        </div>
                        <h3 className="text-[15px] font-semibold text-slate-900 mt-1.5">
                          {sc.name}
                        </h3>
                        <div className="text-[12px] text-slate-500 mt-1 space-y-0.5">
                          <div>
                            <span className="text-slate-400">适用合同子类：</span>
                            <span className="text-slate-700">
                              {cats.map((c) => c.level2).join('、')}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">适用我方角色：</span>
                            <span className="text-slate-700 font-medium">{roles.join('、')}</span>
                          </div>
                        </div>
                      </div>
                      {perms.publishRules && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCreatingScheme(false);
                            setEditingScheme({
                              ...sc,
                              applicableCategories: getSchemeCategories(sc),
                              supportedRoles: getSchemeRoles(sc),
                            });
                          }}
                          className="px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          配置方案
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 text-[12px] pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-400">引用规则包：</span>
                        <span className="font-mono-tabular text-slate-800 font-medium">
                          {sc.rulePackageCodes.join('、')}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          （间接生效 <strong className="font-mono-tabular text-slate-800">{indirectRulesCount}</strong> 条规则）
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">默认/条件材料：</span>
                        <span className="text-slate-700">
                          必审 {sc.defaultMaterials.join('、')}；{sc.conditionalMaterials}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">待核实与升级策略：</span>
                        <span className="text-slate-700">{sc.pendingPolicy}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: OUR PARTIES ==================== */}
      {subTab === 'parties' && (
        <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-md p-5 flex flex-col gap-4 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-600" />
                <h2 className="text-[15px] font-semibold text-slate-900">
                  我方主体档案配置（集团主体识别与别名映射字典）
                </h2>
              </div>
              <p className="text-[12px] text-slate-500 mt-0.5">
                建单阶段 AI 优先根据企业全称、简称及信用代码匹配我方位置（如在乙方亦准确识别为我方），彻底解决甲乙方角色反判问题
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                placeholder="搜索公司全称、别名或信用代码..."
                className="px-3 py-1.5 w-60 text-[12.5px] bg-white border border-slate-200 rounded focus:outline-none"
              />
              {perms.publishRules && (
                <button
                  type="button"
                  onClick={() => {
                    setPartyForm({
                      id: '',
                      companyName: '',
                      creditCode: '',
                      aliasesText: '',
                      groupName: '星野零售集团（子公司）',
                      status: '已核实',
                    });
                    setShowPartyModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增主体档案</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 border border-slate-200 rounded flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                  <tr className="text-[12px] text-slate-500 font-medium">
                    <th className="py-2.5 px-4">我方企业全称</th>
                    <th className="py-2.5 px-3">统一社会信用代码</th>
                    <th className="py-2.5 px-3">常用简称 / 别名</th>
                    <th className="py-2.5 px-3">所属板块</th>
                    <th className="py-2.5 px-3">核验状态</th>
                    <th className="py-2.5 px-4 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {partiesPagination.pagedItems.map((op) => (
                  <tr key={op.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-medium text-slate-900">{op.companyName}</td>
                    <td className="py-3 px-3 font-mono-tabular text-[12.5px] text-slate-700">
                      {op.creditCode}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {op.aliases.join(' · ') || '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{op.groupName}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[12px] font-medium ${
                          op.status === '已核实' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {op.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {perms.publishRules ? (
                        <div className="inline-flex items-center gap-2 text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              setPartyForm({
                                id: op.id,
                                companyName: op.companyName,
                                creditCode: op.creditCode,
                                aliasesText: op.aliases.join('、'),
                                groupName: op.groupName,
                                status: op.status,
                              });
                              setShowPartyModal(true);
                            }}
                            className="text-slate-700 hover:text-slate-950 cursor-pointer"
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveOurParty({
                                ...op,
                                status: op.status === '已核实' ? '待核实' : '已核实',
                              });
                              showToast(`已切换「${op.companyName}」核验状态`);
                            }}
                            className="text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {op.status === '已核实' ? '标待核实' : '设为已核实'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[12px] text-slate-400">只读</span>
                      )}
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={partiesPagination.totalItems}
              currentPage={partiesPagination.page}
              pageSize={partiesPagination.pageSize}
              onPageChange={partiesPagination.setPage}
              onPageSizeChange={partiesPagination.setPageSize}
            />
          </div>
        </div>
      )}

      {/* ==================== TAB 5: KNOWLEDGE, TAGS, TEMPLATES, DOCS ==================== */}
      {subTab === 'knowledge' && (
        <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded text-[12.5px]">
              {[
                { id: 'markdown' as const, label: 'Markdown 规则知识文档' },
                { id: 'tags' as const, label: '14 项条款语义标签' },
                { id: 'templates' as const, label: `标准合同模板 (${templates.length})` },
                { id: 'docs' as const, label: `只读制度原件库 (${referenceDocs.length})` },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setKnowledgeSubTab(st.id)}
                  className={`px-3 py-1 rounded font-medium cursor-pointer ${
                    knowledgeSubTab === st.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">

          {knowledgeSubTab === 'markdown' && (
            <div className="space-y-3">
              <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12.5px] text-slate-600">
                  上传 <code className="font-mono-tabular text-slate-800">.md</code> 规则知识文档后，系统自动解析 <code className="font-mono-tabular text-slate-800">## 章节</code> 生成可被审查规则直接引用的 <code className="font-mono-tabular text-slate-800">#锚点</code>。
                </div>
                {perms.publishRules && (
                  <button
                    type="button"
                    onClick={() => openUploadKnowledgeModal()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 text-white rounded cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>上传 Markdown 知识文档</span>
                  </button>
                )}
              </div>

              {activeKnowledgeDoc ? (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5">
                    <div className="px-2 py-1 text-[11.5px] font-semibold text-slate-500">
                      config/review-knowledge/ ({knowledgeDocs.length})
                    </div>
                    {knowledgeDocs.map((kd) => (
                      <button
                        key={kd.id}
                        type="button"
                        onClick={() => setSelectedKnowledgeId(kd.id)}
                        className={`w-full text-left px-3 py-2.5 rounded text-[12.5px] transition-colors cursor-pointer ${
                          kd.id === activeKnowledgeDoc.id
                            ? 'bg-slate-900 text-white'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="font-mono-tabular font-semibold truncate">
                          {kd.filePath.replace('config/review-knowledge/', '')}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 truncate ${
                            kd.id === activeKnowledgeDoc.id ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {kd.title}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200">
                      <div>
                        <div className="font-mono-tabular text-[11.5px] text-slate-500">
                          {activeKnowledgeDoc.filePath} · {activeKnowledgeDoc.version} · 维护人：{activeKnowledgeDoc.maintainer} · 更新于 {activeKnowledgeDoc.updatedAt}
                        </div>
                        <h3 className="text-[16px] font-semibold text-slate-900 mt-1">
                          {activeKnowledgeDoc.title}
                        </h3>
                        <div className="text-[12px] text-slate-500 mt-0.5">
                          适用范围：{activeKnowledgeDoc.scope} · 关联规则：{activeKnowledgeDoc.linkedRuleIds.length > 0 ? activeKnowledgeDoc.linkedRuleIds.join('、') : '待规则引用'}
                        </div>
                      </div>
                      {perms.publishRules && (
                        <button
                          type="button"
                          onClick={() => openUploadKnowledgeModal(activeKnowledgeDoc)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>上传更新版本</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {activeKnowledgeDoc.chapters.map((ch) => (
                        <div
                          key={ch.anchor}
                          className="p-4 bg-slate-50/70 border border-slate-200 rounded space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-semibold text-slate-900">
                              {ch.title}
                            </span>
                            <span className="font-mono-tabular text-[11.5px] text-slate-500">
                              #{ch.anchor}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-slate-700 leading-relaxed whitespace-pre-line">
                            {ch.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-[13px] text-slate-500">
                  暂无 Markdown 规则知识文档，请点击右上角「上传 Markdown 知识文档」添加。
                </div>
              )}
            </div>
          )}

          {knowledgeSubTab === 'tags' && (
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Tags className="w-4 h-4 text-slate-600" />
                <h3 className="text-[15px] font-semibold text-slate-900">
                  14 项条款语义标签体系（10 项通用基础 + 4 项维权代理补充）
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CLAUSE_SEMANTIC_TAGS.map((t, i) => (
                  <div
                    key={t.tag}
                    className="p-3 border border-slate-200 rounded flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[13px] font-semibold text-slate-900">{t.tag}</span>
                      </div>
                      <div className="text-[12px] text-slate-600 mt-0.5">{t.desc}</div>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">{t.group}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {knowledgeSubTab === 'templates' && (
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-[13.5px] font-semibold text-slate-900">
                  企业标准合同模板库
                </div>
                {perms.publishRules && (
                  <button
                    type="button"
                    onClick={() => {
                      const firstL1 = CONTRACT_CATEGORY_TREE[0];
                      const firstL2 = firstL1.children[0];
                      setTplTitle('');
                      setTplL1(firstL1.level1);
                      setTplL2(firstL2.name);
                      setTplRole(firstL2.candidateRoles[0]);
                      setTplVersion('v1.0');
                      setTplFileName('');
                      setTplFileSizeLabel('');
                      setTplClauseCount(24);
                      setTplSummary('');
                      setTplBaseline('');
                      setTplContentPreview('');
                      setShowTemplateModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>登记标准模板</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="p-4 border border-slate-200 rounded space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
                      <span className="font-mono-tabular font-semibold text-slate-700">
                        {tpl.tplCode} · {tpl.version}
                      </span>
                      <span className="truncate">
                        {tpl.categoryLevel1 && tpl.categoryLevel2
                          ? `${tpl.categoryLevel1} / ${tpl.categoryLevel2}`
                          : tpl.category}{' '}
                        · {tpl.ourRole}
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-slate-900">{tpl.title}</div>
                    <p className="text-[12.5px] text-slate-600">{tpl.summary}</p>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular truncate">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-700">{tpl.fileName}</span>
                        {tpl.fileSizeLabel && <span>({tpl.fileSizeLabel})</span>}
                        <span>· {tpl.clauseCount} 条款</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewTemplate(tpl)}
                        className="inline-flex items-center gap-1 text-slate-800 hover:text-slate-950 font-medium cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>查看模板基线</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {knowledgeSubTab === 'docs' && (
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-[13.5px] font-semibold text-slate-900">
                  公司制度与法律原件索引（供法务工作台溯源查阅）
                </div>
                {perms.publishRules && (
                  <button
                    type="button"
                    onClick={() => {
                      setRefNo('');
                      setRefTitle('');
                      setRefType('公司制度');
                      setRefDept('法务合规部');
                      setRefEffectiveDate(new Date().toISOString().slice(0, 10));
                      setRefFileName('');
                      setRefFileSizeLabel('');
                      setRefExcerpt('');
                      setRefFullPreview('');
                      setShowRefDocModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>上传制度原件</span>
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {referenceDocs.map((doc) => (
                  <div key={doc.id} className="p-4 border border-slate-200 rounded space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {doc.docNo} · {doc.title}
                      </span>
                      <span className="shrink-0">
                        {doc.docType} · {doc.department} · {doc.version}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-slate-600 leading-relaxed">{doc.excerpt}</p>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular truncate">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-700">{doc.fileName}</span>
                        {doc.fileSizeLabel && <span>({doc.fileSizeLabel})</span>}
                        <span>· 生效 {doc.effectiveDate}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewRefDoc(doc)}
                        className="inline-flex items-center gap-1 text-slate-800 hover:text-slate-950 font-medium cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>查看原件内容</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
        </div>
      )}

      {/* ==================== TAB 6: 6+1 MODULAR SKILLS ==================== */}
      {subTab === 'skills' && (
        <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
          <div className="shrink-0 bg-white border border-slate-200 rounded-md p-4 text-[13px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              6+1 专精 Skill 模块：由审查方案与规则包动态调度执行，支持查看各 Skill 的 <code className="font-mono-tabular text-slate-800">SKILL.md</code> 与 Schema。
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {skills.map((sk) => (
              <div key={sk.id} className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11.5px] text-slate-500">
                      {sk.triggerMode || '按章动态调度'} · {sk.avgDuration} · {sk.tokenBudget}
                    </div>
                    <h3 className="text-[14.5px] font-semibold text-slate-900 mt-0.5">
                      {sk.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={!perms.manageSkills}
                    onClick={() => onToggleSkill(sk.id)}
                    className={`px-2.5 py-1 text-[12px] rounded border cursor-pointer shrink-0 ${
                      sk.enabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    {sk.enabled ? '已启用' : '已停用'}
                  </button>
                </div>
                <p className="text-[12.5px] text-slate-600">{sk.promptFocus}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[12px]">
                  <span className="font-mono-tabular text-slate-500 truncate">
                    {sk.folderPath}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSkillDrawer(sk)}
                    className="inline-flex items-center gap-1 text-slate-800 hover:text-slate-950 font-medium cursor-pointer shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>查看 Skill 文档</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT RULE (PRD §5) ==================== */}
      {showRuleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-slate-900">
                {editingRuleId ? `编辑审查规则 · ${editingRuleId}` : '新建审查规则（PRD §5 完整字段）'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRuleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRuleSubmit} className="p-5 space-y-3.5 overflow-y-auto text-[12.5px]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">规则 ID</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingRuleId)}
                    value={ruleIdInput}
                    onChange={(e) => setRuleIdInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular disabled:bg-slate-100"
                  />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="font-medium text-slate-700">规则名称</span>
                  <input
                    type="text"
                    required
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="例如：主协议与授权委托书代收款权限一致性校验"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">所属规则包（仅按包归属）</span>
                  <select
                    value={rulePkg}
                    onChange={(e) => setRulePkg(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {rulePackages.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-slate-400">
                    规则不直接绑合同类型，由引用该包的方案继承范围
                  </span>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">执行方式</span>
                  <select
                    value={ruleExecMode}
                    onChange={(e) => setRuleExecMode(e.target.value as RuleExecutionMode)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="代码">代码校验</option>
                    <option value="LLM">LLM 推理</option>
                    <option value="混合">代码 + LLM 混合</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">发布状态</span>
                  <select
                    value={rulePubStatus}
                    onChange={(e) => setRulePubStatus(e.target.value as RulePublishStatus)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="已发布">已发布</option>
                    <option value="草稿">草稿</option>
                    <option value="停用">停用</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">触发时机</span>
                  <select
                    value={ruleTiming}
                    onChange={(e) => setRuleTiming(e.target.value as RuleTriggerTiming)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="适用方案内每次都检查">适用方案内每次都检查</option>
                    <option value="合同涉及指定事项时检查">合同涉及指定事项时检查</option>
                  </select>
                </label>
                {ruleTiming === '合同涉及指定事项时检查' && (
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">指定触发事项</span>
                    <input
                      type="text"
                      value={ruleMatter}
                      onChange={(e) => setRuleMatter(e.target.value)}
                      placeholder="如：涉及代收款 / 涉及转委托 / 涉及结果计费"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                    />
                  </label>
                )}
              </div>

              {/* Compare Materials Multi-Select */}
              <div className="space-y-1">
                <span className="font-medium text-slate-700 block">对比材料范围</span>
                <div className="flex flex-wrap gap-2">
                  {ALL_MATERIAL_TYPES.map((mt) => {
                    const checked = ruleCompareMats.includes(mt);
                    return (
                      <button
                        key={mt}
                        type="button"
                        onClick={() =>
                          setRuleCompareMats((prev) =>
                            checked ? prev.filter((x) => x !== mt) : [...prev, mt]
                          )
                        }
                        className={`px-2.5 py-1 rounded border text-[12px] cursor-pointer ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-300'
                        }`}
                      >
                        {mt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 15-tag 2-level cascader + severity */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">风险一级大类</span>
                  <select
                    value={ruleTagGroup}
                    onChange={(e) => {
                      const nextGrp = e.target.value as typeof ruleTagGroup;
                      setRuleTagGroup(nextGrp);
                      const grpObj = RISK_TAG_GROUPS.find((g) => g.group === nextGrp);
                      if (grpObj) setRuleRiskTag(grpObj.tags[0]);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {RISK_TAG_GROUPS.map((g) => (
                      <option key={g.group} value={g.group}>
                        {g.group}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">风险类型标签（15 类）</span>
                  <select
                    value={ruleRiskTag}
                    onChange={(e) => setRuleRiskTag(e.target.value as RiskTag)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {(RISK_TAG_GROUPS.find((g) => g.group === ruleTagGroup)?.tags || []).map(
                      (tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">风险等级</span>
                  <select
                    value={ruleSeverity}
                    onChange={(e) => setRuleSeverity(e.target.value as Severity)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="高风险">高风险</option>
                    <option value="中风险">中风险</option>
                    <option value="低风险">低风险</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">依据类型</span>
                  <select
                    value={ruleBasisType}
                    onChange={(e) => setRuleBasisType(e.target.value as RuleBasisType)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="法规">法规</option>
                    <option value="公司制度">公司制度</option>
                    <option value="谈判偏好">谈判偏好</option>
                  </select>
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="font-medium text-slate-700">依据说明</span>
                  <input
                    type="text"
                    value={ruleBasis}
                    onChange={(e) => setRuleBasis(e.target.value)}
                    placeholder="如：《IP 维权代理授权风控指引》第 2 条"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">关联 Markdown 知识引用锚点</span>
                  <select
                    value={ruleKnowledgeRef}
                    onChange={(e) => setRuleKnowledgeRef(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono-tabular text-[12.5px]"
                  >
                    <option value="">不关联 Markdown 知识锚点</option>
                    {knowledgeDocs.map((kd) => {
                      const shortFile = kd.filePath.replace('config/review-knowledge/', '');
                      return (
                        <optgroup key={kd.id} label={`${shortFile} · ${kd.title}`}>
                          {kd.chapters.map((ch) => (
                            <option key={`${kd.id}-${ch.anchor}`} value={`${shortFile}#${ch.anchor}`}>
                              {shortFile}#{ch.anchor}（{ch.title}）
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                    {ruleKnowledgeRef &&
                      !knowledgeDocs.some((kd) =>
                        kd.chapters.some(
                          (ch) =>
                            `${kd.filePath.replace('config/review-knowledge/', '')}#${ch.anchor}` ===
                            ruleKnowledgeRef
                        )
                      ) && (
                        <option value={ruleKnowledgeRef}>
                          {ruleKnowledgeRef}（当前引用）
                        </option>
                      )}
                  </select>
                </label>
                {ruleKnowledgeRef && (() => {
                  const matchedChapter = knowledgeDocs
                    .flatMap((kd) =>
                      kd.chapters.map((ch) => ({
                        ref: `${kd.filePath.replace('config/review-knowledge/', '')}#${ch.anchor}`,
                        content: ch.content,
                      }))
                    )
                    .find((x) => x.ref === ruleKnowledgeRef);
                  if (!matchedChapter) return null;
                  return (
                    <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] text-slate-600 leading-relaxed">
                      <span className="font-medium text-slate-700">锚点知识摘要：</span>
                      {matchedChapter.content}
                    </div>
                  );
                })()}
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">核心审核口径与改写要求</span>
                <textarea
                  rows={3}
                  required
                  value={ruleStandardText}
                  onChange={(e) => setRuleStandardText(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRuleModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-medium bg-[#0F172A] text-white rounded cursor-pointer"
                >
                  保存规则
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EXCEL IMPORT & VALIDATION ==================== */}
      {showExcelModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-[15.5px] font-semibold text-slate-900">
                  Excel 审查规则导入与字段校验
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  支持上传法务梳理的 .xlsx 规则表，自动校验 rule_id 唯一性、规则包编码及知识锚点引用
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExcelModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-white bg-[#0F172A] hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>上传本地 .xlsx 规则文件</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleUploadExcelFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleDownloadExcelTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>下载标准模板 (.xlsx)</span>
                  </button>
                </div>
                <span className="text-[12px] text-slate-500">{excelSourceLabel}</span>
              </div>

              {/* Field Requirement & Enum Spec Guide */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1.5 text-[11.5px] text-slate-600">
                <div className="font-semibold text-slate-800">
                  模板字段填写规范（下载的 .xlsx 含「规则导入模板」示例行与「填写说明与枚举字典」工作表）
                </div>
                <div>
                  <span className="font-medium text-red-700">必填字段（6 项）：</span>
                  <span className="font-mono-tabular">规则ID</span>（唯一）、
                  <span className="font-mono-tabular">规则名称</span>、
                  <span className="font-mono-tabular">规则包编码</span>（当前可用：
                  {rulePackages.map((p) => p.code).join(' / ') || 'PKG-COMMON'}）、
                  <span className="font-mono-tabular">风险等级</span>（高风险 / 中风险 / 低风险）、
                  <span className="font-mono-tabular">风险类型标签</span>（15 类风险标签之一）、
                  <span className="font-mono-tabular">核心审查标准</span>
                </div>
                <div>
                  <span className="font-medium text-slate-700">选填字段（8 项）：</span>
                  <span className="font-mono-tabular">触发时机</span>（默认：适用方案内每次都检查；或：合同涉及指定事项时检查）、
                  <span className="font-mono-tabular">触发条件事项</span>、
                  <span className="font-mono-tabular">执行方式</span>（代码 / LLM / 混合，默认 LLM）、
                  <span className="font-mono-tabular">对比材料范围</span>（顿号分隔，默认主协议）、
                  <span className="font-mono-tabular">依据类型</span>（法规 / 公司制度 / 谈判偏好）、
                  <span className="font-mono-tabular">依据说明</span>、
                  <span className="font-mono-tabular">知识引用锚点</span>（如 ip-recovery.md#费用透明）、
                  <span className="font-mono-tabular">发布状态</span>（已发布 / 草稿 / 停用，默认已发布）
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden flex flex-col">
                <div className="max-h-64 overflow-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                      <tr className="text-slate-500 text-[11.5px]">
                        <th className="py-2 px-3">规则 ID</th>
                        <th className="py-2 px-3">规则名称 / 规则包</th>
                        <th className="py-2 px-3">执行 / 状态</th>
                        <th className="py-2 px-3">校验结果</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {excelPagination.pagedItems.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-mono-tabular font-semibold text-slate-900">
                            {row.rule.id}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-900">{row.rule.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {row.rule.rulePackage} · {row.rule.severity} · {row.rule.riskTag}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular">
                            {row.rule.executionMode} · {row.rule.publishStatus}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={row.valid ? 'text-emerald-700' : 'text-red-600'}>
                              {row.validationMsg}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {excelPagination.totalItems > 0 && (
                  <TablePagination
                    totalItems={excelPagination.totalItems}
                    currentPage={excelPagination.page}
                    pageSize={excelPagination.pageSize}
                    onPageChange={excelPagination.setPage}
                    onPageSizeChange={excelPagination.setPageSize}
                  />
                )}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExcelModal(false)}
                className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmExcelImport}
                className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer"
              >
                确认批量导入规则库
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: RULE PACKAGE EDIT (WITH BIDIRECTIONAL RULE BINDING) ==================== */}
      {showPkgModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-slate-900">
                {pkgForm.id ? `配置规则包 · ${pkgForm.code}` : '新建审查规则包'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPkgModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!pkgForm.code.trim() || !pkgForm.name.trim()) return;
                onSaveRulePackage(
                  {
                    ...pkgForm,
                    code: pkgForm.code.trim().toUpperCase(),
                    name: pkgForm.name.trim(),
                    id: pkgForm.id || `pkg-${Date.now()}`,
                  },
                  pkgSelectedRuleIds
                );
                setShowPkgModal(false);
                showToast(`已保存规则包 ${pkgForm.code}（含 ${pkgSelectedRuleIds.length} 条绑定规则）`);
              }}
              className="p-5 space-y-3.5 overflow-y-auto text-[12.5px]"
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">规则包编码</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(pkgForm.id)}
                    value={pkgForm.code}
                    onChange={(e) => setPkgForm({ ...pkgForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular disabled:bg-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">状态</span>
                  <select
                    value={pkgForm.status}
                    onChange={(e) =>
                      setPkgForm({ ...pkgForm, status: e.target.value as RulePublishStatus })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="已发布">已发布</option>
                    <option value="草稿">草稿</option>
                    <option value="停用">停用</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">规则包名称</span>
                <input
                  type="text"
                  required
                  value={pkgForm.name}
                  onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">适用场景说明</span>
                <input
                  type="text"
                  value={pkgForm.applicableScene}
                  onChange={(e) => setPkgForm({ ...pkgForm, applicableScene: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">规则包描述</span>
                <textarea
                  rows={2}
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>

              {/* Bidirectional rule checklist */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">
                    包内绑定规则（已选 {pkgSelectedRuleIds.length} 条）
                  </span>
                  <span className="text-[11px] text-slate-400">
                    勾选即划入本规则包；原属其他包的规则将自动迁入本包
                  </span>
                </div>
                <div className="border border-slate-200 rounded max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {rules.map((r) => {
                    const checked = pkgSelectedRuleIds.includes(r.id);
                    const currentPkgCode = (r.rulePackage || 'PKG-COMMON').split(' ')[0];
                    return (
                      <label
                        key={r.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50 ${
                          checked ? 'bg-slate-50/90' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setPkgSelectedRuleIds((prev) =>
                                checked ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                              )
                            }
                            className="rounded border-slate-300"
                          />
                          <div className="min-w-0 truncate">
                            <span className="font-mono-tabular font-semibold text-slate-900 mr-1.5">
                              {r.id}
                            </span>
                            <span className="text-slate-800">{r.name}</span>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                          {currentPkgCode === pkgForm.code ? '当前在本包' : `现属 ${currentPkgCode}`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPkgModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-medium bg-[#0F172A] text-white rounded cursor-pointer"
                >
                  保存规则包
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: SCHEME CONFIG EDITOR (MULTI-CATEGORY + MULTI-ROLE + CONFLICT CHECK) ==================== */}
      {editingScheme && (() => {
        const selectedCats = getSchemeCategories(editingScheme);
        const selectedRoles = getSchemeRoles(editingScheme);

        // Collect candidate roles from selected L2 categories + fallback common roles
        const candidateRolePool: ContractPartyRole[] = [];
        selectedCats.forEach((scCat) => {
          const grp = CONTRACT_CATEGORY_TREE.find((g) => g.level1 === scCat.level1);
          const ch = grp?.children.find((x) => x.name === scCat.level2);
          ch?.candidateRoles.forEach((r) => {
            if (!candidateRolePool.includes(r)) candidateRolePool.push(r);
          });
        });
        selectedRoles.forEach((r) => {
          if (!candidateRolePool.includes(r)) candidateRolePool.push(r);
        });
        const allAvailableRoles: ContractPartyRole[] =
          candidateRolePool.length > 0
            ? candidateRolePool
            : ['委托方', '受托方', '采购方', '供货方', '服务采购方', '服务提供方'];

        // Detect conflicts with other active schemes
        const conflicts: string[] = [];
        if (editingScheme.status !== '停用') {
          schemes.forEach((other) => {
            if (other.id === editingScheme.id || other.code === editingScheme.code) return;
            if (other.status === '停用') return;
            const otherCats = getSchemeCategories(other);
            const otherRoles = getSchemeRoles(other);
            selectedCats.forEach((c) => {
              if (otherCats.some((oc) => oc.level1 === c.level1 && oc.level2 === c.level2)) {
                selectedRoles.forEach((r) => {
                  if (otherRoles.includes(r)) {
                    conflicts.push(`${c.level2} + ${r}（已被 ${other.code} 认领）`);
                  }
                });
              }
            });
          });
        }

        const indirectRulesPreviewCount = rules.filter((r) => {
          const pub = r.publishStatus || (r.enabled ? '已发布' : '停用');
          if (pub === '停用') return false;
          const pkgCode = (r.rulePackage || 'PKG-COMMON').split(' ')[0];
          return editingScheme.rulePackageCodes.includes(pkgCode);
        }).length;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-[15.5px] font-semibold text-slate-900">
                  {isCreatingScheme
                    ? '新增审查方案'
                    : `配置审查方案 · ${editingScheme.code} ${editingScheme.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingScheme(null);
                    setIsCreatingScheme(false);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto text-[12.5px]">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">方案编码</span>
                    <input
                      type="text"
                      disabled={!isCreatingScheme}
                      value={editingScheme.code}
                      onChange={(e) =>
                        setEditingScheme({ ...editingScheme, code: e.target.value.toUpperCase() })
                      }
                      placeholder="如 P13"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular disabled:bg-slate-100"
                    />
                  </label>
                  <label className="sm:col-span-2 block space-y-1">
                    <span className="font-medium text-slate-700">审查方案名称</span>
                    <input
                      type="text"
                      value={editingScheme.name}
                      onChange={(e) =>
                        setEditingScheme({ ...editingScheme, name: e.target.value })
                      }
                      placeholder="例如：调查取证专项委托审查方案"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">版本号</span>
                    <input
                      type="text"
                      value={editingScheme.version}
                      onChange={(e) =>
                        setEditingScheme({ ...editingScheme, version: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                    />
                  </label>
                </div>

                {/* Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">方案发布状态</span>
                    <select
                      value={editingScheme.status}
                      onChange={(e) =>
                        setEditingScheme({
                          ...editingScheme,
                          status: e.target.value as ReviewSchemeSpec['status'],
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                    >
                      <option value="已发布（一期试点）">已发布（一期试点）</option>
                      <option value="待开发（二期规划）">待开发（二期规划）</option>
                      <option value="停用">停用</option>
                    </select>
                  </label>
                </div>

                {/* Multi-select L2 Categories */}
                <div className="space-y-2 border border-slate-200 rounded p-3.5 bg-slate-50/60">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">
                      适用合同分类（支持多选二级子类，已选 {selectedCats.length} 项）
                    </span>
                    <span className="text-[11px] text-slate-500">
                      建单确认分类与角色后，系统自动匹配该方案
                    </span>
                  </div>
                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {CONTRACT_CATEGORY_TREE.map((grp) => (
                      <div key={grp.level1} className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-500">{grp.level1}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {grp.children.map((ch) => {
                            const checked = selectedCats.some(
                              (c) => c.level1 === grp.level1 && c.level2 === ch.name
                            );
                            return (
                              <button
                                key={ch.name}
                                type="button"
                                onClick={() => {
                                  const nextCats = checked
                                    ? selectedCats.filter(
                                        (c) => !(c.level1 === grp.level1 && c.level2 === ch.name)
                                      )
                                    : [...selectedCats, { level1: grp.level1, level2: ch.name }];
                                  setEditingScheme({
                                    ...editingScheme,
                                    applicableCategories: nextCats,
                                    categoryLevel1: nextCats[0]?.level1 || grp.level1,
                                    categoryLevel2: nextCats[0]?.level2 || ch.name,
                                  });
                                }}
                                className={`px-2 py-1 rounded border text-[11.5px] cursor-pointer ${
                                  checked
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                {ch.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Multi-select Our Roles */}
                <div className="space-y-1.5">
                  <span className="font-medium text-slate-700 block">
                    适用我方角色（可多选，已根据所选合同分类聚合候选角色）
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {allAvailableRoles.map((role) => {
                      const checked = selectedRoles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            const nextRoles = checked
                              ? selectedRoles.filter((r) => r !== role)
                              : [...selectedRoles, role];
                            setEditingScheme({
                              ...editingScheme,
                              supportedRoles: nextRoles,
                              supportedRole: nextRoles[0] || role,
                            });
                          }}
                          className={`px-2.5 py-1 rounded border text-[12px] cursor-pointer ${
                            checked
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {conflicts.length > 0 && (
                  <div className="p-3 rounded bg-amber-50 border border-amber-200 text-[12px] text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">检测到路由适用范围冲突（请先调整原方案或取消勾选冲突项）：</div>
                      <div className="mt-0.5">{conflicts.join('；')}</div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="font-medium text-slate-700 block">默认必审材料范围（多选）</span>
                  <div className="flex flex-wrap gap-2">
                    {ALL_MATERIAL_TYPES.map((mt) => {
                      const checked = editingScheme.defaultMaterials.includes(mt);
                      return (
                        <button
                          key={mt}
                          type="button"
                          onClick={() =>
                            setEditingScheme({
                              ...editingScheme,
                              defaultMaterials: checked
                                ? editingScheme.defaultMaterials.filter((x) => x !== mt)
                                : [...editingScheme.defaultMaterials, mt],
                            })
                          }
                          className={`px-2.5 py-1 rounded border text-[12px] cursor-pointer ${
                            checked
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {mt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">绑定审查规则包（多选）</span>
                    <span className="text-[11.5px] text-slate-500">
                      当前已绑 <strong className="font-mono-tabular text-slate-800">{editingScheme.rulePackageCodes.length}</strong> 个规则包 · 间接生效{' '}
                      <strong className="font-mono-tabular text-slate-800">{indirectRulesPreviewCount}</strong> 条规则
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {rulePackages.map((p) => {
                      const checked = editingScheme.rulePackageCodes.includes(p.code);
                      const pkgRuleCnt = rules.filter(
                        (r) =>
                          (r.rulePackage || '').startsWith(p.code) &&
                          (r.publishStatus || (r.enabled ? '已发布' : '停用')) !== '停用'
                      ).length;
                      return (
                        <button
                          key={p.code}
                          type="button"
                          onClick={() =>
                            setEditingScheme({
                              ...editingScheme,
                              rulePackageCodes: checked
                                ? editingScheme.rulePackageCodes.filter((c) => c !== p.code)
                                : [...editingScheme.rulePackageCodes, p.code],
                            })
                          }
                          className={`text-left px-3 py-2 rounded border cursor-pointer ${
                            checked
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tabular font-semibold text-[11.5px]">{p.code}</span>
                            <span className={`text-[11px] font-mono-tabular ${checked ? 'text-slate-300' : 'text-slate-400'}`}>
                              {pkgRuleCnt} 条规则
                            </span>
                          </div>
                          <div className="text-[12px] mt-0.5">{p.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">条件附件触发规则</span>
                  <textarea
                    rows={2}
                    value={editingScheme.conditionalMaterials}
                    onChange={(e) =>
                      setEditingScheme({ ...editingScheme, conditionalMaterials: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">待核实处理策略</span>
                  <textarea
                    rows={2}
                    value={editingScheme.pendingPolicy}
                    onChange={(e) =>
                      setEditingScheme({ ...editingScheme, pendingPolicy: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">人工升级与混合场景叠加说明</span>
                  <textarea
                    rows={2}
                    value={editingScheme.escalationPolicy}
                    onChange={(e) =>
                      setEditingScheme({ ...editingScheme, escalationPolicy: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingScheme(null);
                    setIsCreatingScheme(false);
                  }}
                  className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingScheme.code.trim() || !editingScheme.name.trim()) {
                      showToast('请填写方案编码与审查方案名称');
                      return;
                    }
                    if (selectedCats.length === 0 || selectedRoles.length === 0) {
                      showToast('请至少选择一个适用合同子类和一个适用我方角色');
                      return;
                    }
                    if (conflicts.length > 0) {
                      showToast('存在适用范围冲突，请先消除冲突后再保存');
                      return;
                    }
                    if (
                      isCreatingScheme &&
                      schemes.some((s) => s.code.toUpperCase() === editingScheme.code.trim().toUpperCase())
                    ) {
                      showToast(`方案编码 ${editingScheme.code} 已存在，请更换编码`);
                      return;
                    }
                    const normalized: ReviewSchemeSpec = {
                      ...editingScheme,
                      code: editingScheme.code.trim().toUpperCase(),
                      name: editingScheme.name.trim(),
                      applicableCategories: selectedCats,
                      categoryLevel1: selectedCats[0].level1,
                      categoryLevel2: selectedCats[0].level2,
                      supportedRoles: selectedRoles,
                      supportedRole: selectedRoles[0],
                      defaultMaterials:
                        editingScheme.defaultMaterials.length > 0
                          ? editingScheme.defaultMaterials
                          : ['主协议'],
                    };
                    onSaveScheme(normalized);
                    setEditingScheme(null);
                    setIsCreatingScheme(false);
                    showToast(
                      isCreatingScheme
                        ? `已新增审查方案 ${normalized.code} · ${normalized.name}`
                        : `已更新审查方案 ${normalized.code}`
                    );
                  }}
                  className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer"
                >
                  {isCreatingScheme ? '创建并保存方案' : '保存方案配置'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== MODAL: OUR PARTY CRUD ==================== */}
      {showPartyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-slate-900">
                {partyForm.id ? '编辑我方主体档案' : '新增我方主体档案'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPartyModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!partyForm.companyName.trim()) return;
                onSaveOurParty({
                  id: partyForm.id || `op-${Date.now()}`,
                  companyName: partyForm.companyName.trim(),
                  creditCode: partyForm.creditCode.trim() || '91310115MA1K00000X',
                  aliases: partyForm.aliasesText
                    .split(/[、,，]/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                  groupName: partyForm.groupName.trim() || '星野零售集团',
                  status: partyForm.status,
                });
                setShowPartyModal(false);
                showToast(`已保存主体档案「${partyForm.companyName.trim()}」`);
              }}
              className="p-5 space-y-3 text-[12.5px]"
            >
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">企业全称</span>
                <input
                  type="text"
                  required
                  value={partyForm.companyName}
                  onChange={(e) => setPartyForm({ ...partyForm, companyName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">统一社会信用代码</span>
                <input
                  type="text"
                  value={partyForm.creditCode}
                  onChange={(e) => setPartyForm({ ...partyForm, creditCode: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">简称 / 别名（用顿号或逗号分隔）</span>
                <input
                  type="text"
                  value={partyForm.aliasesText}
                  onChange={(e) => setPartyForm({ ...partyForm, aliasesText: e.target.value })}
                  placeholder="例如：星野零售、星野集团"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">所属板块</span>
                  <input
                    type="text"
                    value={partyForm.groupName}
                    onChange={(e) => setPartyForm({ ...partyForm, groupName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">核验状态</span>
                  <select
                    value={partyForm.status}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        status: e.target.value as '已核实' | '待核实',
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="已核实">已核实</option>
                    <option value="待核实">待核实</option>
                  </select>
                </label>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPartyModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-medium bg-[#0F172A] text-white rounded cursor-pointer"
                >
                  保存主体档案
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: TEMPLATE & REF DOC ==================== */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-slate-900">登记标准合同模板</h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 overflow-y-auto text-[12.5px]">
              {/* Real file upload for template */}
              <div className="space-y-1">
                <span className="font-medium text-slate-700 block">
                  上传标准模板文件（支持 .docx / .doc / .pdf / .txt / .md）
                </span>
                <label className="flex items-center justify-between gap-3 px-3.5 py-3 border border-dashed border-slate-300 rounded bg-slate-50 hover:bg-slate-100/70 cursor-pointer">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Upload className="w-4 h-4 text-slate-600 shrink-0" />
                    <div className="min-w-0">
                      {tplFileName ? (
                        <div className="font-mono-tabular font-medium text-slate-900 truncate">
                          {tplFileName}{' '}
                          {tplFileSizeLabel && (
                            <span className="text-slate-500 font-normal">({tplFileSizeLabel})</span>
                          )}
                        </div>
                      ) : (
                        <div className="text-slate-600">点击选择本地模板文件（上传后自动识别文件名与条款结构）</div>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 text-[11.5px] font-medium bg-white border border-slate-300 rounded text-slate-700 shrink-0 whitespace-nowrap">
                    {tplFileName ? '重新选择' : '选择文件'}
                  </span>
                  <input
                    type="file"
                    accept=".doc,.docx,.pdf,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const sizeLabel =
                        file.size < 1024
                          ? `${file.size} B`
                          : file.size < 1024 * 1024
                            ? `${(file.size / 1024).toFixed(1)} KB`
                            : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
                      setTplFileName(file.name);
                      setTplFileSizeLabel(sizeLabel);
                      const baseName = file.name.replace(/\.[^.]+$/, '');
                      if (!tplTitle.trim()) setTplTitle(baseName);

                      const ext = file.name.split('.').pop()?.toLowerCase() || '';
                      if (ext === 'txt' || ext === 'md') {
                        const reader = new FileReader();
                        reader.onload = () => {
                          const text = typeof reader.result === 'string' ? reader.result : '';
                          const lines = text
                            .split(/\r?\n/)
                            .map((l) => l.trim())
                            .filter(Boolean);
                          setTplClauseCount(Math.max(1, lines.length));
                          setTplContentPreview(text.slice(0, 4000));
                          if (!tplBaseline.trim() && text.trim()) {
                            setTplBaseline(text.slice(0, 180).replace(/\s+/g, ' '));
                          }
                        };
                        reader.readAsText(file, 'UTF-8');
                      } else {
                        const estClauses = Math.max(12, Math.min(60, Math.round(file.size / 1600) || 18));
                        setTplClauseCount(estClauses);
                        setTplContentPreview(
                          `已读取本地二进制模板文件：${file.name}（${sizeLabel}，格式 .${ext}）。\n系统已按文档结构预估约 ${estClauses} 条基线条款；如需在浏览器内展示纯文本逐条基线，请在下方「核心基线条款要求」补充或上传 .txt / .md 文本范本。`
                        );
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="font-medium text-slate-700">模板名称</span>
                  <input
                    type="text"
                    placeholder="例如：星野集团知识产权维权委托代理标准合同"
                    value={tplTitle}
                    onChange={(e) => setTplTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">模板版本号</span>
                  <input
                    type="text"
                    value={tplVersion}
                    onChange={(e) => setTplVersion(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
              </div>

              {/* 2-level contract classification + linked ourRole */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">合同分类（一级）</span>
                  <select
                    value={tplL1}
                    onChange={(e) => {
                      const nextL1 = e.target.value as ContractCategoryL1;
                      const grp = CONTRACT_CATEGORY_TREE.find((c) => c.level1 === nextL1)!;
                      const firstL2 = grp.children[0];
                      setTplL1(nextL1);
                      setTplL2(firstL2.name);
                      setTplRole(firstL2.candidateRoles[0]);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {CONTRACT_CATEGORY_TREE.map((g) => (
                      <option key={g.level1} value={g.level1}>
                        {g.level1}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">合同分类（二级）</span>
                  <select
                    value={tplL2}
                    onChange={(e) => {
                      const grp = CONTRACT_CATEGORY_TREE.find((c) => c.level1 === tplL1)!;
                      const ch = grp.children.find((x) => x.name === e.target.value);
                      setTplL2(e.target.value);
                      if (ch) setTplRole(ch.candidateRoles[0]);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {(CONTRACT_CATEGORY_TREE.find((c) => c.level1 === tplL1)?.children || []).map(
                      (ch) => (
                        <option key={ch.name} value={ch.name}>
                          {ch.name}
                        </option>
                      )
                    )}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">我方默认角色</span>
                  <select
                    value={tplRole}
                    onChange={(e) => setTplRole(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {(
                      CONTRACT_CATEGORY_TREE.find((c) => c.level1 === tplL1)?.children.find(
                        (x) => x.name === tplL2
                      )?.candidateRoles || ['委托方', '受托方']
                    ).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">识别条款数量</span>
                  <input
                    type="number"
                    min={1}
                    value={tplClauseCount}
                    onChange={(e) => setTplClauseCount(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="font-medium text-slate-700">适用场景简介</span>
                  <input
                    type="text"
                    placeholder="适用业务场景与签约范围说明"
                    value={tplSummary}
                    onChange={(e) => setTplSummary(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">核心基线条款要求（供 AI 模板比对基线）</span>
                <textarea
                  rows={2}
                  placeholder="例如：禁止转委托；赔偿款直付委托方账户；15 日内完成退案与授权撤销声明移交"
                  value={tplBaseline}
                  onChange={(e) => setTplBaseline(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!tplTitle.trim() || !tplFileName.trim()) {
                    showToast('请上传模板文件并填写模板名称');
                    return;
                  }
                  const l2Spec = CONTRACT_CATEGORY_TREE.find((c) => c.level1 === tplL1)?.children.find(
                    (x) => x.name === tplL2
                  );
                  onAddTemplate({
                    id: `tpl-${Date.now()}`,
                    tplCode: `TPL-NEW-${templates.length + 1}`,
                    title: tplTitle.trim(),
                    category: l2Spec?.legacyCategory || '服务类',
                    categoryLevel1: tplL1,
                    categoryLevel2: tplL2,
                    ourRole: tplRole,
                    version: tplVersion.trim() || 'v1.0',
                    updatedAt: new Date().toISOString().slice(0, 10),
                    fileName: tplFileName,
                    fileSizeLabel: tplFileSizeLabel || undefined,
                    clauseCount: tplClauseCount,
                    summary: tplSummary.trim() || `${tplL1} · ${tplL2} 标准合同基线模板`,
                    keyBaselineSummary: tplBaseline.trim() || '需核验付款、授权与管辖条款',
                    contentPreview: tplContentPreview || undefined,
                  });
                  setShowTemplateModal(false);
                  showToast(`已登记标准模板「${tplTitle.trim()}」`);
                }}
                className="px-4 py-1.5 text-[12.5px] bg-[#0F172A] text-white font-medium rounded cursor-pointer"
              >
                保存模板
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: UPLOAD MARKDOWN KNOWLEDGE DOC ==================== */}
      {showKnowledgeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-[15.5px] font-semibold text-slate-900">
                  {editingKnowledgeId ? '更新 Markdown 规则知识文档' : '上传 Markdown 规则知识文档'}
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  自动提取二级/三级标题（## 章节）为可引用锚点，入库后即可在规则编辑弹窗直接关联
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowKnowledgeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 overflow-y-auto text-[12.5px]">
              <div className="space-y-1">
                <span className="font-medium text-slate-700 block">
                  选择本地 Markdown 文件（支持 .md / .markdown / .txt）
                </span>
                <label className="flex items-center justify-between gap-3 px-3.5 py-3 border border-dashed border-slate-300 rounded bg-slate-50 hover:bg-slate-100/70 cursor-pointer">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Upload className="w-4 h-4 text-slate-600 shrink-0" />
                    <div className="min-w-0">
                      {kdFileName ? (
                        <div className="font-mono-tabular font-medium text-slate-900 truncate">
                          config/review-knowledge/{kdFileName}
                        </div>
                      ) : (
                        <div className="text-slate-600">
                          点击选择本地 .md 文件（也可直接在下方粘贴或编写 Markdown 内容）
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 text-[11.5px] font-medium bg-white border border-slate-300 rounded text-slate-700 shrink-0 whitespace-nowrap">
                    {kdFileName ? '重新选择' : '选择 .md 文件'}
                  </span>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const normalizedName = file.name.endsWith('.md')
                        ? file.name
                        : `${file.name.replace(/\.[^.]+$/, '')}.md`;
                      setKdFileName(normalizedName);
                      const reader = new FileReader();
                      reader.onload = () => {
                        const text = typeof reader.result === 'string' ? reader.result : '';
                        setKdRawMarkdown(text);
                        const parsed = parseMarkdownChapters(text);
                        if (!kdTitle.trim()) {
                          setKdTitle(parsed.docH1Title || normalizedName.replace(/\.md$/i, ''));
                        }
                      };
                      reader.readAsText(file, 'UTF-8');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">文档文件名（.md）</span>
                  <input
                    type="text"
                    placeholder="如：data-privacy.md"
                    value={kdFileName}
                    onChange={(e) => setKdFileName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="font-medium text-slate-700">知识文档标题</span>
                  <input
                    type="text"
                    placeholder="如：数据安全与个人信息跨境合规审查口径"
                    value={kdTitle}
                    onChange={(e) => setKdTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-1 block space-y-1">
                  <span className="font-medium text-slate-700">版本号</span>
                  <input
                    type="text"
                    value={kdVersion}
                    onChange={(e) => setKdVersion(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
                <label className="sm:col-span-1 block space-y-1">
                  <span className="font-medium text-slate-700">维护人</span>
                  <input
                    type="text"
                    value={kdMaintainer}
                    onChange={(e) => setKdMaintainer(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
                <label className="sm:col-span-1 block space-y-1">
                  <span className="font-medium text-slate-700">适用范围</span>
                  <input
                    type="text"
                    value={kdScope}
                    onChange={(e) => setKdScope(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">
                  Markdown 正文内容（支持用 <code className="font-mono-tabular">## 章节名称</code> 或{' '}
                  <code className="font-mono-tabular">## 章节名称 &#123;#自定义锚点&#125;</code> 切分章节）
                </span>
                <textarea
                  rows={6}
                  placeholder={'# 示例审查知识文档\n\n## 授权范围一致性 {#授权范围一致性}\n所有涉及代收款的授权书必须写明账号归属委托方。\n\n## 保密义务与留存期限\n合作终止后 30 日内须销毁或返还全部涉密资料。'}
                  value={kdRawMarkdown}
                  onChange={(e) => setKdRawMarkdown(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono-tabular text-[12px]"
                />
              </label>

              {/* Parsed Anchor Preview */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-slate-800">
                    已解析章节与引用锚点预览
                  </span>
                  <span className="font-mono-tabular text-slate-500">
                    共 {parsedKdPreview.chapters.length} 个可引用锚点
                  </span>
                </div>
                {parsedKdPreview.chapters.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {parsedKdPreview.chapters.map((ch) => (
                      <span
                        key={ch.anchor}
                        className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11.5px] font-mono-tabular text-slate-700"
                      >
                        {(kdFileName.trim() || 'doc.md').replace(/^config\/review-knowledge\//, '')}#{ch.anchor}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11.5px] text-slate-400">
                    上传或输入 Markdown 正文后，这里将预览自动识别的章节锚点。
                  </div>
                )}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowKnowledgeModal(false)}
                className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanFile = kdFileName
                    .trim()
                    .replace(/^config\/review-knowledge\//, '');
                  if (!cleanFile || !kdTitle.trim() || parsedKdPreview.chapters.length === 0) {
                    showToast('请填写 .md 文件名、知识标题并上传或输入 Markdown 内容');
                    return;
                  }
                  const finalFileName = cleanFile.endsWith('.md') ? cleanFile : `${cleanFile}.md`;
                  const fullPath = `config/review-knowledge/${finalFileName}`;
                  const existingDoc = knowledgeDocs.find(
                    (d) =>
                      d.id === editingKnowledgeId ||
                      d.filePath.toLowerCase() === fullPath.toLowerCase()
                  );
                  const savedDoc: KnowledgeDocSpec = {
                    id: existingDoc?.id || `kd-${Date.now()}`,
                    filePath: fullPath,
                    title: kdTitle.trim(),
                    scope: kdScope.trim() || '全业务通用 / 专项审查基线',
                    version: kdVersion.trim() || 'v1.0',
                    maintainer: kdMaintainer.trim() || '法务主管',
                    updatedAt: new Date().toISOString().slice(0, 10),
                    linkedRuleIds: existingDoc?.linkedRuleIds || [],
                    chapters: parsedKdPreview.chapters,
                  };
                  onSaveKnowledgeDoc(savedDoc);
                  setSelectedKnowledgeId(savedDoc.id);
                  setShowKnowledgeModal(false);
                  showToast(
                    `已保存知识文档「${savedDoc.title}」（解析 ${savedDoc.chapters.length} 个章节锚点）`
                  );
                }}
                className="px-4 py-1.5 text-[12.5px] bg-[#0F172A] text-white font-medium rounded cursor-pointer"
              >
                保存并解析锚点
              </button>
            </div>
          </div>
        </div>
      )}

      {showRefDocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-[15.5px] font-semibold text-slate-900">上传只读制度原件</h3>
              <button
                type="button"
                onClick={() => setShowRefDocModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 overflow-y-auto text-[12.5px]">
              {/* Real file upload for reference doc */}
              <div className="space-y-1">
                <span className="font-medium text-slate-700 block">
                  上传制度/法规原件文件（支持 .pdf / .docx / .doc / .txt / .md）
                </span>
                <label className="flex items-center justify-between gap-3 px-3.5 py-3 border border-dashed border-slate-300 rounded bg-slate-50 hover:bg-slate-100/70 cursor-pointer">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Upload className="w-4 h-4 text-slate-600 shrink-0" />
                    <div className="min-w-0">
                      {refFileName ? (
                        <div className="font-mono-tabular font-medium text-slate-900 truncate">
                          {refFileName}{' '}
                          {refFileSizeLabel && (
                            <span className="text-slate-500 font-normal">({refFileSizeLabel})</span>
                          )}
                        </div>
                      ) : (
                        <div className="text-slate-600">点击选择本地制度或法规原件文件</div>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 text-[11.5px] font-medium bg-white border border-slate-300 rounded text-slate-700 shrink-0 whitespace-nowrap">
                    {refFileName ? '重新选择' : '选择文件'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const sizeLabel =
                        file.size < 1024
                          ? `${file.size} B`
                          : file.size < 1024 * 1024
                            ? `${(file.size / 1024).toFixed(1)} KB`
                            : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
                      setRefFileName(file.name);
                      setRefFileSizeLabel(sizeLabel);
                      const baseName = file.name.replace(/\.[^.]+$/, '');
                      if (!refTitle.trim()) setRefTitle(baseName);

                      const ext = file.name.split('.').pop()?.toLowerCase() || '';
                      if (ext === 'txt' || ext === 'md') {
                        const reader = new FileReader();
                        reader.onload = () => {
                          const text = typeof reader.result === 'string' ? reader.result : '';
                          setRefFullPreview(text.slice(0, 6000));
                          if (!refExcerpt.trim() && text.trim()) {
                            setRefExcerpt(text.slice(0, 220).replace(/\s+/g, ' '));
                          }
                        };
                        reader.readAsText(file, 'UTF-8');
                      } else {
                        setRefFullPreview(
                          `已上传只读制度原件：${file.name}（${sizeLabel}，格式 .${ext}）。\n该文件已挂载至只读制度原件库供法务审核溯源查阅。`
                        );
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">文件编号</span>
                  <input
                    type="text"
                    placeholder="如：星野法〔2026〕08号"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">原件类型</span>
                  <select
                    value={refType}
                    onChange={(e) => setRefType(e.target.value as typeof refType)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="公司制度">公司制度</option>
                    <option value="法律法规">法律法规</option>
                    <option value="标准范本参考">标准范本参考</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">制度/法规标题</span>
                <input
                  type="text"
                  placeholder="制度标题"
                  value={refTitle}
                  onChange={(e) => setRefTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">发布部门 / 机关</span>
                  <input
                    type="text"
                    value={refDept}
                    onChange={(e) => setRefDept(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">生效日期</span>
                  <input
                    type="date"
                    value={refEffectiveDate}
                    onChange={(e) => setRefEffectiveDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono-tabular"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700">核心条文摘要</span>
                <textarea
                  rows={3}
                  placeholder="核心条款摘要（上传 .txt/.md 时会自动截取前段，也可手动补充）"
                  value={refExcerpt}
                  onChange={(e) => setRefExcerpt(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </label>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRefDocModal(false)}
                className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!refTitle.trim() || !refFileName.trim()) {
                    showToast('请选择制度原件文件并填写制度标题');
                    return;
                  }
                  onAddReferenceDoc({
                    id: `doc-${Date.now()}`,
                    docNo: refNo.trim() || `星野法〔2026〕新${referenceDocs.length + 1}号`,
                    title: refTitle.trim(),
                    docType: refType,
                    department: refDept.trim() || '法务合规部',
                    version: 'v1.0',
                    effectiveDate: refEffectiveDate || new Date().toISOString().slice(0, 10),
                    fileName: refFileName,
                    fileSizeLabel: refFileSizeLabel || undefined,
                    linkedRuleIds: [],
                    excerpt: refExcerpt.trim() || '已登记原件文件，可点击「查看原件内容」查阅详情',
                    fullContentPreview: refFullPreview || undefined,
                  });
                  setShowRefDocModal(false);
                  showToast(`已上传只读制度原件「${refTitle.trim()}」`);
                }}
                className="px-4 py-1.5 text-[12.5px] bg-[#0F172A] text-white font-medium rounded cursor-pointer"
              >
                保存原件
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PREVIEW STANDARD TEMPLATE ==================== */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11.5px] font-mono-tabular text-slate-500">
                  {previewTemplate.tplCode} · {previewTemplate.version} · {previewTemplate.fileName}
                  {previewTemplate.fileSizeLabel ? ` (${previewTemplate.fileSizeLabel})` : ''}
                </div>
                <h3 className="text-[15.5px] font-semibold text-slate-900 mt-0.5">
                  {previewTemplate.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto text-[12.5px]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
                <div>
                  <div className="text-slate-400 text-[11.5px]">合同分类</div>
                  <div className="font-medium text-slate-800 mt-0.5">
                    {previewTemplate.categoryLevel1 && previewTemplate.categoryLevel2
                      ? `${previewTemplate.categoryLevel1} / ${previewTemplate.categoryLevel2}`
                      : previewTemplate.category}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11.5px]">我方角色</div>
                  <div className="font-medium text-slate-800 mt-0.5">{previewTemplate.ourRole}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11.5px]">条款数量</div>
                  <div className="font-mono-tabular font-medium text-slate-800 mt-0.5">
                    {previewTemplate.clauseCount} 条
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11.5px]">更新日期</div>
                  <div className="font-mono-tabular font-medium text-slate-800 mt-0.5">
                    {previewTemplate.updatedAt}
                  </div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1">核心基线条款要求</div>
                <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded text-slate-800 leading-relaxed">
                  {previewTemplate.keyBaselineSummary}
                </div>
              </div>
              {previewTemplate.contentPreview && (
                <div>
                  <div className="font-semibold text-slate-800 mb-1">上传模板文件解析预览</div>
                  <pre className="p-3.5 bg-slate-900 text-slate-100 rounded text-[12px] whitespace-pre-wrap leading-relaxed font-mono-tabular max-h-64 overflow-y-auto">
                    {previewTemplate.contentPreview}
                  </pre>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PREVIEW REFERENCE DOC ==================== */}
      {previewRefDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11.5px] font-mono-tabular text-slate-500">
                  {previewRefDoc.docNo} · {previewRefDoc.docType} · {previewRefDoc.fileName}
                  {previewRefDoc.fileSizeLabel ? ` (${previewRefDoc.fileSizeLabel})` : ''}
                </div>
                <h3 className="text-[15.5px] font-semibold text-slate-900 mt-0.5">
                  {previewRefDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRefDoc(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto text-[12.5px]">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
                <div>
                  <div className="text-slate-400 text-[11.5px]">发布部门 / 机关</div>
                  <div className="font-medium text-slate-800 mt-0.5">{previewRefDoc.department}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11.5px]">版本</div>
                  <div className="font-mono-tabular font-medium text-slate-800 mt-0.5">
                    {previewRefDoc.version}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11.5px]">生效日期</div>
                  <div className="font-mono-tabular font-medium text-slate-800 mt-0.5">
                    {previewRefDoc.effectiveDate}
                  </div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1">核心条文摘要</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-700 leading-relaxed">
                  {previewRefDoc.excerpt}
                </div>
              </div>
              {previewRefDoc.fullContentPreview && (
                <div>
                  <div className="font-semibold text-slate-800 mb-1">原件文件全文 / 登记预览</div>
                  <pre className="p-3.5 bg-slate-900 text-slate-100 rounded text-[12px] whitespace-pre-wrap leading-relaxed font-mono-tabular max-h-64 overflow-y-auto">
                    {previewRefDoc.fullContentPreview}
                  </pre>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewRefDoc(null)}
                className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] text-white rounded cursor-pointer"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skill Package Inspector Drawer */}
      {activeSkillDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end">
          <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  {activeSkillDrawer.name}
                </h3>
                <p className="text-[12px] font-mono-tabular text-slate-500 mt-0.5">
                  {activeSkillDrawer.folderPath}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSkillDrawer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-[12.5px]">
              <div className="space-y-2">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <FolderCode className="w-4 h-4 text-slate-600" />
                  <span>Skill 目录与组件说明</span>
                </div>
                {(activeSkillDrawer.packageFiles || []).map((pf) => (
                  <div key={pf.path} className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                    <div className="font-mono-tabular font-semibold text-slate-900">
                      {pf.path} · {pf.role}
                    </div>
                    <div className="text-slate-600 mt-0.5">{pf.description}</div>
                  </div>
                ))}
              </div>
              {activeSkillDrawer.skillMarkdown && (
                <div className="space-y-2">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-slate-600" />
                    <span>SKILL.md 指令内容</span>
                  </div>
                  <pre className="p-4 bg-slate-900 text-slate-100 rounded text-[12px] whitespace-pre-wrap leading-relaxed font-mono-tabular">
                    {activeSkillDrawer.skillMarkdown}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-6 z-50 bg-[#0F172A] text-white text-[13px] px-4 py-2.5 rounded-md shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
