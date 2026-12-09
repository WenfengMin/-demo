export type ContractCategory = '采购类' | '销售类' | '服务类' | '保密协议' | '数据合规';

export type ContractCategoryL1 =
  | '法律事务与争议处理'
  | '采购与供应链'
  | '工程与物业'
  | '渠道销售与营销'
  | 'IT 与技术服务'
  | '通用服务';

export type ContractPartyRole =
  | '委托方'
  | '受托方'
  | '采购方'
  | '供货方'
  | '服务采购方'
  | '服务提供方'
  | '出租方'
  | '承租方'
  | '许可方'
  | '被许可方'
  | '主张权利方'
  | '被主张方'
  | '待确认';

export type ContractMaterialType =
  | '主协议'
  | '授权委托书'
  | '计费结算附件'
  | '补充协议'
  | '终止协议';

export interface ContractCategoryL2Spec {
  name: string;
  legacyCategory: ContractCategory;
  relationType: string;
  candidateRoles: ContractPartyRole[];
  defaultSchemeId?: string;
}

export interface ContractCategoryL1Spec {
  level1: ContractCategoryL1;
  children: ContractCategoryL2Spec[];
}

export const CONTRACT_CATEGORY_TREE: ContractCategoryL1Spec[] = [
  {
    level1: '法律事务与争议处理',
    children: [
      {
        name: '知识产权维权委托代理',
        legacyCategory: '服务类',
        relationType: '委托代理',
        candidateRoles: ['委托方', '受托方'],
        defaultSchemeId: 'P01',
      },
      {
        name: '诉讼／仲裁代理',
        legacyCategory: '服务类',
        relationType: '委托代理',
        candidateRoles: ['委托方', '受托方'],
        defaultSchemeId: 'P02',
      },
      {
        name: '调查取证',
        legacyCategory: '服务类',
        relationType: '委托代理',
        candidateRoles: ['委托方', '受托方'],
      },
      {
        name: '侵权及其他争议和解',
        legacyCategory: '服务类',
        relationType: '争议和解',
        candidateRoles: ['主张权利方', '被主张方'],
      },
    ],
  },
  {
    level1: '采购与供应链',
    children: [
      {
        name: '行政物资采购',
        legacyCategory: '采购类',
        relationType: '买卖、采购和供货',
        candidateRoles: ['采购方', '供货方'],
        defaultSchemeId: 'P03',
      },
      {
        name: '原辅料／包材／成品采购',
        legacyCategory: '采购类',
        relationType: '买卖、采购和供货',
        candidateRoles: ['采购方', '供货方'],
        defaultSchemeId: 'P03',
      },
      {
        name: '外协加工',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
      },
      {
        name: '运输配送',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P04',
      },
      {
        name: '仓储及仓配一体',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P04',
      },
    ],
  },
  {
    level1: '工程与物业',
    children: [
      {
        name: '建设工程',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P05',
      },
      {
        name: '装修施工',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P05',
      },
      {
        name: '场地／房屋租赁',
        legacyCategory: '采购类',
        relationType: '租赁',
        candidateRoles: ['承租方', '出租方'],
        defaultSchemeId: 'P06',
      },
      {
        name: '设施设备维保',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
      },
    ],
  },
  {
    level1: '渠道销售与营销',
    children: [
      {
        name: '线下经销／代理',
        legacyCategory: '销售类',
        relationType: '买卖、采购和供货',
        candidateRoles: ['供货方', '采购方'],
        defaultSchemeId: 'P07',
      },
      {
        name: 'KA 商超供货',
        legacyCategory: '销售类',
        relationType: '买卖、采购和供货',
        candidateRoles: ['供货方', '采购方'],
        defaultSchemeId: 'P07',
      },
      {
        name: '电商平台合作',
        legacyCategory: '销售类',
        relationType: '买卖、采购和供货',
        candidateRoles: ['供货方', '采购方'],
        defaultSchemeId: 'P08',
      },
      {
        name: '电商代运营',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P08',
      },
      {
        name: '明星进播／达人带货',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P09',
      },
      {
        name: '广告投放与内容制作',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P09',
      },
    ],
  },
  {
    level1: 'IT 与技术服务',
    children: [
      {
        name: 'SaaS／软件许可',
        legacyCategory: '数据合规',
        relationType: '软件和知识产权许可',
        candidateRoles: ['被许可方', '许可方'],
        defaultSchemeId: 'P10',
      },
      {
        name: '信息数据订阅',
        legacyCategory: '数据合规',
        relationType: '软件和知识产权许可',
        candidateRoles: ['被许可方', '许可方'],
        defaultSchemeId: 'P10',
      },
      {
        name: '系统采购与开发实施',
        legacyCategory: '采购类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P11',
      },
      {
        name: 'IT 运维与安全服务',
        legacyCategory: '数据合规',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P11',
      },
      {
        name: '技术咨询与 AI 赋能',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P12',
      },
    ],
  },
  {
    level1: '通用服务',
    children: [
      {
        name: '会务活动',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P12',
      },
      {
        name: '洗涤服务',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P12',
      },
      {
        name: '其他专业服务',
        legacyCategory: '服务类',
        relationType: '服务与工程',
        candidateRoles: ['服务采购方', '服务提供方'],
        defaultSchemeId: 'P12',
      },
    ],
  },
];

export const CLAUSE_SEMANTIC_TAGS: { tag: string; group: '通用基础（10个）' | '维权与代理补充（4个）'; desc: string }[] = [
  { tag: '主体与签约方', group: '通用基础（10个）', desc: '签约主体名称、信用代码、代称映射及签约身份' },
  { tag: '交易标的与范围', group: '通用基础（10个）', desc: '服务/货物范围、项目清单与合作边界' },
  { tag: '金额与付款', group: '通用基础（10个）', desc: '合同价款、计费方式、账期、开票与对账' },
  { tag: '履行期限', group: '通用基础（10个）', desc: '起止日期、自动续期与里程碑节点' },
  { tag: '交付与验收', group: '通用基础（10个）', desc: '交付成果标准、验收程序与默示验收约束' },
  { tag: '知识产权与保密', group: '通用基础（10个）', desc: '成果归属、品牌授权使用、商业秘密范围' },
  { tag: '违约与责任限制', group: '通用基础（10个）', desc: '违约金、损失赔偿上限、单方免责条款' },
  { tag: '解除与终止', group: '通用基础（10个）', desc: '单方解约权、终止通知期及终止后衔接' },
  { tag: '争议解决', group: '通用基础（10个）', desc: '诉讼管辖法院、仲裁机构与法律适用' },
  { tag: '附件与通知送达', group: '通用基础（10个）', desc: '主附件冲突效力顺位、送达地址与签章效验' },
  { tag: '授权权限', group: '维权与代理补充（4个）', desc: '一般代理/特别授权范围、委托期限与转委托限制' },
  { tag: '取证与程序', group: '维权与代理补充（4个）', desc: '调查取证合法合规要求、公证/时间戳合规约束' },
  { tag: '代收款项', group: '维权与代理补充（4个）', desc: '侵权赔偿款/和解款回款账户限制与截留禁止' },
  { tag: '终止交接与在办事项', group: '维权与代理补充（4个）', desc: '撤销授权声明、在办案件清单与卷宗材料移交' },
];

export type ReviewStatus = '待人工复核' | '审查中' | '待终审放行' | '已完成' | '需业务补充';

export type Severity = '高风险' | '中风险' | '低风险';

export type Confidence = '高' | '中';

export type DispositionStatus = '待处置' | '已采纳' | '调整后采纳' | '不采纳';

export type FindingResultStatus = '命中风险' | '未发现风险' | '不适用' | '待核实';

export type RiskTagGroup = '效力与合规类' | '交易结构与履行类' | '争议解决与文本类';

export type RiskTag =
  | '合同效力'
  | '格式条款'
  | '主体授权'
  | '关联交易'
  | '合规审查'
  | '价款与支付'
  | '交付与验收'
  | '违约责任'
  | '解除与终止'
  | '担保与增信'
  | '争议解决'
  | '知识产权与保密'
  | '定义与附件'
  | '文本一致性'
  | '文字与格式';

export const RISK_TAG_GROUPS: { group: RiskTagGroup; tags: RiskTag[] }[] = [
  {
    group: '效力与合规类',
    tags: ['合同效力', '格式条款', '主体授权', '关联交易', '合规审查'],
  },
  {
    group: '交易结构与履行类',
    tags: ['价款与支付', '交付与验收', '违约责任', '解除与终止', '担保与增信'],
  },
  {
    group: '争议解决与文本类',
    tags: ['争议解决', '知识产权与保密', '定义与附件', '文本一致性', '文字与格式'],
  },
];

export interface CrossClauseLink {
  targetClauseId: string;
  targetClauseRef: string;
  targetTitle: string;
  relationNote: string;
}

export interface ContractMaterialSpec {
  id: string;
  name: string;
  type: ContractMaterialType;
  pages: number;
  uploadedAt: string;
  missing?: boolean;
}

export interface ReviewFinding {
  id: string;
  clauseId: string;
  clauseRef: string;
  chapterTitle: string;
  materialName?: string;
  title: string;
  severity: Severity;
  riskTag: RiskTag;
  secondaryRiskTags?: RiskTag[];
  confidence: Confidence;
  resultStatus?: FindingResultStatus;
  missingMaterialHint?: string;
  isCrossClause?: boolean;
  isTemplateDeviation?: boolean;
  crossLinks?: CrossClauseLink[];
  ruleId: string;
  ruleName: string;
  skillName: string;
  knowledgeRef?: string;
  rationale: string;
  originalQuote: string;
  suggestedText: string;
  disposition: DispositionStatus;
  editedSuggestion?: string;
  rejectionReason?: string;
  dispositionTime?: string;
  source?: 'ai' | 'manual';
  createdBy?: string;
}

export interface ContractClause {
  id: string;
  number: string;
  text: string;
}

export interface ContractChapter {
  id: string;
  numberLabel: string;
  title: string;
  skillModule: string;
  materialId?: string;
  materialName?: string;
  clauses: ContractClause[];
}

export interface GlobalSkeleton {
  partyA: string;
  partyB: string;
  contractAmount: string;
  term: string;
  signingLocation: string;
  keyDefinitions: { term: string; definition: string }[];
  coreObligationsSummary: string;
}

export interface SkillExecutionStage {
  id: string;
  stageName: string;
  description: string;
  durationSec: number;
  tokenUsed: string;
  status: '已完成' | '运行中' | '待执行';
  inputScope: string;
  outputSummary: string;
}

export interface ContractItem {
  id: string;
  contractNo: string;
  title: string;
  counterparty: string;
  category: ContractCategory;
  categoryLevel1?: ContractCategoryL1;
  categoryLevel2?: string;
  ourPartyName?: string;
  ourContractLabel?: string;
  ourRole?: ContractPartyRole;
  roleReasoningQuote?: string;
  schemeId?: string;
  schemeName?: string;
  schemeVersion?: string;
  materials?: ContractMaterialSpec[];
  missingMaterials?: ContractMaterialType[];
  ruleSetVersion: string;
  pages: number;
  charCount: number;
  submittedAt: string;
  submitter: string;
  ownerId?: string;
  department?: string;
  feishuSource: string;
  textSource?: 'company_template' | 'counterparty';
  templateCode?: string;
  status: ReviewStatus;
  finalDecision?: string;
  finalApprovedBy?: string;
  aiDurationMin: number;
  humanDurationMin: number | null;
  toolCalls: number;
  tokenCostWan: number;
  skeleton: GlobalSkeleton;
  chapters: ContractChapter[];
  findings: ReviewFinding[];
  executionStages: SkillExecutionStage[];
  auditTrail: {
    time: string;
    actor: 'AI' | '人工' | '系统';
    action: string;
    detail: string;
  }[];
}

export type RuleTriggerTiming = '适用方案内每次都检查' | '合同涉及指定事项时检查';
export type RuleExecutionMode = '代码' | 'LLM' | '混合';
export type RuleBasisType = '法规' | '公司制度' | '谈判偏好';
export type RulePublishStatus = '已发布' | '草稿' | '停用';

export interface ReviewRule {
  id: string;
  name: string;
  category: ContractCategory;
  rulePackage?: string;
  triggerTiming?: RuleTriggerTiming;
  triggerMatter?: string;
  executionMode?: RuleExecutionMode;
  compareMaterials?: ContractMaterialType[];
  riskTag: RiskTag;
  riskTags?: RiskTag[];
  secondaryRiskTags?: RiskTag[];
  severity: Severity;
  hitCount30d: number;
  acceptRate: number;
  version: string;
  enabled: boolean;
  publishStatus?: RulePublishStatus;
  basisType?: RuleBasisType;
  basis: string;
  knowledgeRef?: string;
  sourceDocId?: string;
  standardText: string;
  skillModule: string;
  owner?: string;
}

export interface RulePackageSpec {
  id: string;
  code: string;
  name: string;
  applicableScene: string;
  description: string;
  version: string;
  status: RulePublishStatus;
  owner: string;
}

export interface SchemeCategoryScope {
  level1: ContractCategoryL1;
  level2: string;
}

export interface ReviewSchemeSpec {
  id: string;
  code: string;
  name: string;
  categoryLevel1: ContractCategoryL1;
  categoryLevel2: string;
  applicableCategories?: SchemeCategoryScope[];
  supportedRole: ContractPartyRole;
  supportedRoles?: ContractPartyRole[];
  status: '已发布（一期试点）' | '待开发（二期规划）' | '停用';
  version: string;
  defaultMaterials: ContractMaterialType[];
  conditionalMaterials: string;
  rulePackageCodes: string[];
  pendingPolicy: string;
  escalationPolicy: string;
  mixedOverlayNote: string;
}

export function getSchemeCategories(scheme: ReviewSchemeSpec): SchemeCategoryScope[] {
  if (scheme.applicableCategories && scheme.applicableCategories.length > 0) {
    return scheme.applicableCategories;
  }
  return [{ level1: scheme.categoryLevel1, level2: scheme.categoryLevel2 }];
}

export function getSchemeRoles(scheme: ReviewSchemeSpec): ContractPartyRole[] {
  if (scheme.supportedRoles && scheme.supportedRoles.length > 0) {
    return scheme.supportedRoles;
  }
  return [scheme.supportedRole];
}

export function matchSchemeByCategoryAndRole(
  schemes: ReviewSchemeSpec[],
  level1: ContractCategoryL1,
  level2: string,
  ourRole: ContractPartyRole
): ReviewSchemeSpec | null {
  const candidates = schemes.filter((s) => {
    if (s.status === '停用') return false;
    const cats = getSchemeCategories(s);
    const roles = getSchemeRoles(s);
    return (
      cats.some((c) => c.level1 === level1 && c.level2 === level2) &&
      roles.includes(ourRole)
    );
  });
  if (candidates.length === 0) return null;
  return (
    candidates.find((s) => s.status.includes('一期试点')) ||
    candidates[0]
  );
}

export interface ReviewSchemeRuleMapping {
  id: string;
  categoryLevel1: ContractCategoryL1;
  categoryLevel2: string;
  ourRole: ContractPartyRole;
  schemeId: string;
  note?: string;
}

export interface KnowledgeDocSpec {
  id: string;
  filePath: string;
  title: string;
  scope: string;
  version: string;
  maintainer: string;
  updatedAt: string;
  linkedRuleIds: string[];
  chapters: {
    anchor: string;
    title: string;
    content: string;
  }[];
}

export interface CandidateRule {
  id: string;
  title: string;
  category: ContractCategory;
  sourceCount: number;
  sampleReason: string;
  suggestedRule: string;
  status: '待确认' | '已入库' | '已忽略';
}

export interface SkillPackageFile {
  path: string;
  role: string;
  description: string;
}

export interface ModularSkillSpec {
  id: string;
  name: string;
  role: string;
  tokenBudget: string;
  avgDuration: string;
  receivesGlobalSkeleton: boolean;
  coveredChapters: string;
  ruleCount: number;
  enabled: boolean;
  triggerMode?: '必选前置' | '按章动态调度' | '必选归并' | '按需条件触发';
  promptFocus: string;
  folderPath?: string;
  routingKeywords?: string[];
  packageFiles?: SkillPackageFile[];
  skillMarkdown?: string;
  outputSchemaSummary?: string;
}

export interface ContractTemplateSpec {
  id: string;
  tplCode: string;
  title: string;
  category: ContractCategory;
  categoryLevel1?: ContractCategoryL1;
  categoryLevel2?: string;
  ourRole: string;
  version: string;
  updatedAt: string;
  fileName: string;
  fileSizeLabel?: string;
  clauseCount: number;
  summary: string;
  keyBaselineSummary: string;
  contentPreview?: string;
}

export interface ReferenceDocSpec {
  id: string;
  docNo: string;
  title: string;
  docType: '公司制度' | '法律法规' | '标准范本参考';
  department: string;
  version: string;
  effectiveDate: string;
  fileName: string;
  fileSizeLabel?: string;
  linkedRuleIds: string[];
  excerpt: string;
  fullContentPreview?: string;
}

export interface OurPartySpec {
  id: string;
  companyName: string;
  creditCode: string;
  aliases: string[];
  groupName: string;
  status: '已核实' | '待核实';
}
