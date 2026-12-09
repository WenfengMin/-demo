import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CONTRACT_CATEGORY_TREE,
  ContractCategoryL1,
  ContractItem,
  ContractMaterialSpec,
  ContractMaterialType,
  ContractPartyRole,
  ContractTemplateSpec,
  OurPartySpec,
  ReviewFinding,
  ReviewSchemeSpec,
  matchSchemeByCategoryAndRole,
} from '../types/contract';
import { UserProfile } from '../types/auth';

interface NewContractModalProps {
  templates: ContractTemplateSpec[];
  ourParties: OurPartySpec[];
  schemes: ReviewSchemeSpec[];
  userProfile: UserProfile;
  onClose: () => void;
  onCreated: (contract: ContractItem) => void;
}

type ScenarioPresetKey = 'p01_full' | 'p01_missing_auth' | 'p01_entrusted' | 'no_main_doc';

const SCENARIO_PRESETS: Record<
  ScenarioPresetKey,
  {
    label: string;
    desc: string;
    title: string;
    counterparty: string;
    l1: ContractCategoryL1;
    l2: string;
    ourPartyName: string;
    ourContractLabel: string;
    ourRole: ContractPartyRole;
    reasoningQuote: string;
    materials: ContractMaterialSpec[];
  }
> = {
  p01_full: {
    label: '场景 A · P01 完整三件套（我方为乙方却是委托方）',
    desc: '主协议 + 授权委托书 + 计费结算附件；演示“合同称谓乙方”映射业务角色「委托方」及主附件代收款冲突。',
    title: '重点品牌线上打假维权委托代理合同（2026）',
    counterparty: '华诚知识产权代理有限公司',
    l1: '法律事务与争议处理',
    l2: '知识产权维权委托代理',
    ourPartyName: '星野零售集团有限公司',
    ourContractLabel: '乙方',
    ourRole: '委托方',
    reasoningQuote:
      '第 1.1 条：乙方（星野零售集团有限公司）委托甲方（华诚知识产权代理有限公司）在授权电商平台及线下渠道开展商标维权取证与诉讼代理。',
    materials: [
      { id: 'pre-m1', name: '重点品牌线上打假维权委托代理主协议.docx', type: '主协议', pages: 18, uploadedAt: '刚刚' },
      { id: 'pre-m2', name: '附件一：维权授权委托书.pdf', type: '授权委托书', pages: 2, uploadedAt: '刚刚' },
      { id: 'pre-m3', name: '附件二：风险代理计费与回款表.xlsx', type: '计费结算附件', pages: 3, uploadedAt: '刚刚' },
    ],
  },
  p01_missing_auth: {
    label: '场景 B · 缺《授权委托书》（允许建单，规则标待核实）',
    desc: '仅上传主协议与结算表；演示缺件不阻断流程，IP01/IP02 权限校验自动标为「待核实」并提示补传。',
    title: '区域商标监测与行政投诉委托协议',
    counterparty: '中知维权咨询事务所',
    l1: '法律事务与争议处理',
    l2: '知识产权维权委托代理',
    ourPartyName: '星野零售集团有限公司',
    ourContractLabel: '甲方',
    ourRole: '委托方',
    reasoningQuote:
      '第 1.1 条：甲方（星野零售集团有限公司）委托乙方开展行政查处投诉与市场监测工作，具体授权范围以另行出具的授权委托书为准。',
    materials: [
      { id: 'pre-b1', name: '区域商标监测与行政投诉委托协议.docx', type: '主协议', pages: 14, uploadedAt: '刚刚' },
      { id: 'pre-b2', name: '附件：投诉代理计费说明.pdf', type: '计费结算附件', pages: 2, uploadedAt: '刚刚' },
    ],
  },
  p01_entrusted: {
    label: '场景 C · 我方为「受托方」（超出 P01 试点范围提示）',
    desc: '演示我方作为受托服务方时，系统提示当前 P01 仅支持「委托方」并切换至通用基础预检模式。',
    title: '生态合作品牌知产联防协助服务协议',
    counterparty: '晨曦生活用品股份有限公司',
    l1: '法律事务与争议处理',
    l2: '知识产权维权委托代理',
    ourPartyName: '星野云数科技有限公司',
    ourContractLabel: '乙方',
    ourRole: '受托方',
    reasoningQuote:
      '第 1.1 条：甲方委托乙方（星野云数科技有限公司）提供品牌防伪监测技术支持与线上投诉协同处理服务。',
    materials: [
      { id: 'pre-c1', name: '生态合作品牌知产联防协助服务协议.docx', type: '主协议', pages: 16, uploadedAt: '刚刚' },
    ],
  },
  no_main_doc: {
    label: '场景 D · 仅上传补充/授权文件（主协议缺位引导）',
    desc: '演示未上传《主协议》仅传补充协议或授权书时，系统阻断直接进审并提示补传主协议或转人工。',
    title: '维权委托代理补充协议（二）',
    counterparty: '华诚知识产权代理有限公司',
    l1: '法律事务与争议处理',
    l2: '知识产权维权委托代理',
    ourPartyName: '星野零售集团有限公司',
    ourContractLabel: '委托方',
    ourRole: '待确认',
    reasoningQuote: '当前上传文件仅为《补充协议》或单列《授权委托书》，缺乏主协议完整权利义务条款支撑。',
    materials: [
      { id: 'pre-d1', name: '维权委托代理补充协议（二）.docx', type: '补充协议', pages: 4, uploadedAt: '刚刚' },
      { id: 'pre-d2', name: '附件：授权委托书变更件.pdf', type: '授权委托书', pages: 1, uploadedAt: '刚刚' },
    ],
  },
};

export const NewContractModal: React.FC<NewContractModalProps> = ({
  templates,
  ourParties,
  schemes,
  userProfile,
  onClose,
  onCreated,
}) => {
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [activePreset, setActivePreset] = useState<ScenarioPresetKey>('p01_full');
  const [newTitle, setNewTitle] = useState(SCENARIO_PRESETS.p01_full.title);
  const [newCounterparty, setNewCounterparty] = useState(SCENARIO_PRESETS.p01_full.counterparty);
  const [newTextSource, setNewTextSource] = useState<'counterparty' | 'company_template'>('counterparty');
  const [selectedTplCode, setSelectedTplCode] = useState(templates[0]?.tplCode || 'TPL-CG-001');
  const [materials, setMaterials] = useState<ContractMaterialSpec[]>(SCENARIO_PRESETS.p01_full.materials);
  const [extraMatName, setExtraMatName] = useState('');
  const [extraMatType, setExtraMatType] = useState<ContractMaterialType>('授权委托书');

  const [selectedL1, setSelectedL1] = useState<ContractCategoryL1>(SCENARIO_PRESETS.p01_full.l1);
  const [selectedL2, setSelectedL2] = useState<string>(SCENARIO_PRESETS.p01_full.l2);
  const [selectedPartyName, setSelectedPartyName] = useState<string>(SCENARIO_PRESETS.p01_full.ourPartyName);
  const [ourContractLabel, setOurContractLabel] = useState<string>(SCENARIO_PRESETS.p01_full.ourContractLabel);
  const [selectedOurRole, setSelectedOurRole] = useState<ContractPartyRole>(SCENARIO_PRESETS.p01_full.ourRole);
  const [roleReasoningQuote, setRoleReasoningQuote] = useState<string>(SCENARIO_PRESETS.p01_full.reasoningQuote);

  const l1Spec = useMemo(
    () => CONTRACT_CATEGORY_TREE.find((c) => c.level1 === selectedL1) || CONTRACT_CATEGORY_TREE[0],
    [selectedL1]
  );

  const l2Spec = useMemo(
    () => l1Spec.children.find((c) => c.name === selectedL2) || l1Spec.children[0],
    [l1Spec, selectedL2]
  );

  const hasMainProtocol = useMemo(
    () => materials.some((m) => m.type === '主协议'),
    [materials]
  );

  const matchedScheme = useMemo(
    () => matchSchemeByCategoryAndRole(schemes, selectedL1, l2Spec.name, selectedOurRole),
    [schemes, selectedL1, l2Spec.name, selectedOurRole]
  );

  const missingRecommendedMaterials = useMemo(() => {
    const missing: ContractMaterialType[] = [];
    if (!hasMainProtocol) missing.push('主协议');
    if (matchedScheme?.code === 'P01' && !materials.some((m) => m.type === '授权委托书')) {
      missing.push('授权委托书');
    }
    return missing;
  }, [hasMainProtocol, matchedScheme, materials]);

  const applyPreset = (key: ScenarioPresetKey) => {
    const p = SCENARIO_PRESETS[key];
    setActivePreset(key);
    setNewTitle(p.title);
    setNewCounterparty(p.counterparty);
    setSelectedL1(p.l1);
    setSelectedL2(p.l2);
    setSelectedPartyName(p.ourPartyName);
    setOurContractLabel(p.ourContractLabel);
    setSelectedOurRole(p.ourRole);
    setRoleReasoningQuote(p.reasoningQuote);
    setMaterials(p.materials.map((m) => ({ ...m })));
  };

  const handleL1Change = (nextL1: ContractCategoryL1) => {
    setSelectedL1(nextL1);
    const nextGroup = CONTRACT_CATEGORY_TREE.find((c) => c.level1 === nextL1) || CONTRACT_CATEGORY_TREE[0];
    const nextChild = nextGroup.children[0];
    setSelectedL2(nextChild.name);
    setSelectedOurRole(nextChild.candidateRoles[0]);
  };

  const handleL2Change = (nextL2Name: string) => {
    setSelectedL2(nextL2Name);
    const child = l1Spec.children.find((c) => c.name === nextL2Name);
    if (child && !child.candidateRoles.includes(selectedOurRole)) {
      setSelectedOurRole(child.candidateRoles[0]);
    }
  };

  const handleUploadRealFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: ContractMaterialSpec[] = Array.from(files).map((f, idx) => {
      const lower = f.name.toLowerCase();
      let type: ContractMaterialType = '主协议';
      if (lower.includes('授权') || lower.includes('委托书')) type = '授权委托书';
      else if (lower.includes('费') || lower.includes('结算') || lower.includes('报价')) type = '计费结算附件';
      else if (lower.includes('补充')) type = '补充协议';
      else if (lower.includes('终止')) type = '终止协议';
      return {
        id: `up-${Date.now()}-${idx}`,
        name: f.name,
        type,
        pages: Math.max(2, Math.min(48, Math.round(f.size / 18000) || 6)),
        uploadedAt: '刚刚',
      };
    });
    setMaterials((prev) => [...prev, ...added]);
    if (added[0] && added[0].type === '主协议') {
      setNewTitle(added[0].name.replace(/\.(docx?|pdf|xlsx?)$/i, ''));
    }
    e.target.value = '';
  };

  const handleAddManualMaterial = () => {
    if (!extraMatName.trim()) return;
    setMaterials((prev) => [
      ...prev,
      {
        id: `mat-${Date.now()}`,
        name: extraMatName.trim(),
        type: extraMatType,
        pages: 3,
        uploadedAt: '刚刚',
      },
    ]);
    setExtraMatName('');
  };

  const handleCreateSubmit = () => {
    if (!newTitle.trim() || !newCounterparty.trim() || !hasMainProtocol) return;

    const id = `c-${Date.now()}`;
    const totalPages = materials.reduce((s, m) => s + m.pages, 0) || 12;
    const isP01Active = matchedScheme?.code === 'P01' && matchedScheme.status.includes('一期试点');
    const missingAuth = missingRecommendedMaterials.includes('授权委托书');

    const generatedFindings: ReviewFinding[] = isP01Active
      ? [
          {
            id: `${id}-f1`,
            clauseId: `${id}-cl1`,
            clauseRef: missingAuth ? '主协议 第 1.2 条' : '附件一 第 附1.1 条',
            chapterTitle: missingAuth ? '第一条 委托授权范围' : '附件一 维权授权委托书',
            materialName: missingAuth ? '主协议' : '附件一：授权委托书',
            title: missingAuth
              ? '未上传《授权委托书》，主协议与对外授权书代收款权限一致性待核实'
              : '主协议禁止代收侵权赔偿款，但《授权委托书》包含代收款与自行和解特别授权',
            severity: '高风险',
            riskTag: '主体授权',
            secondaryRiskTags: ['定义与附件'],
            confidence: missingAuth ? '中' : '高',
            resultStatus: missingAuth ? '待核实' : '命中风险',
            missingMaterialHint: missingAuth
              ? '缺少《授权委托书》附件，请补传后重新核验特别授权权限是否与主协议一致。'
              : undefined,
            isCrossClause: !missingAuth,
            crossLinks: !missingAuth
              ? [
                  {
                    targetClauseId: `${id}-cl3`,
                    targetClauseRef: '主协议 第 3.1 条',
                    targetTitle: '主协议资金回款限制',
                    relationNote: '主协议禁止受托方代收款，而附件一授出代收赔偿款权限，存在截留风险。',
                  },
                ]
              : undefined,
            ruleId: 'IP02',
            ruleName: '主协议与授权委托书权限一致性校验',
            skillName: 'PKG-IP-AUTH · 授权与取证',
            knowledgeRef: 'ip-recovery.md#代收款与授权一致性',
            rationale: missingAuth
              ? '未检测到单独《授权委托书》附件，系统依据 P01 缺件政策保留“待核实”结论，待补充附件后再比对。'
              : '附件一授出“代为收取侵权赔偿款及自行和解”权限，直接架空主协议资金直付我方账户的监管条款。',
            originalQuote: missingAuth
              ? '具体委托权限及期限以双方另行签署的《授权委托书》为准。'
              : '特别授权：受托方有权代为和解、放弃诉讼请求并代为收取侵权赔偿款。',
            suggestedText: missingAuth
              ? '请补充上传拟签署《授权委托书》扫描件或文本，并明确排除代收赔偿款与未经审批和解权限。'
              : '一般代理及经委托方逐案书面审批后的和解权限，明确不含代收侵权赔偿款、和解款项或放弃实体诉求权限。',
            disposition: '待处置',
          },
          {
            id: `${id}-f2`,
            clauseId: `${id}-cl2`,
            clauseRef: '主协议 第 2.2 条',
            chapterTitle: '第二条 风险代理计费与回款',
            materialName: '主协议',
            title: '风险代理费按“判决金额”而非“实际到达我方对公账户回款”计提',
            severity: '高风险',
            riskTag: '价款与支付',
            confidence: '高',
            resultStatus: '命中风险',
            ruleId: 'IP05',
            ruleName: '结果计费与实际回款挂钩规则',
            skillName: 'PKG-IP-FEE · 计费与回款',
            knowledgeRef: 'ip-recovery.md#代收款与计费口径',
            rationale: '按判决或和解金额先行支付代理费将导致我方在侵权人未履行赔付时产生坏账垫付风险。',
            originalQuote: '乙方应在法院判决生效或和解协议签署后 10 日内按确定金额的 30% 支付代理费。',
            suggestedText: '乙方应在侵权赔偿款实际全额到达乙方指定对公账户并收到合规专票后 15 个工作日内按净回款额的 30% 支付代理费。',
            disposition: '待处置',
          },
        ]
      : [
          {
            id: `${id}-f1`,
            clauseId: `${id}-cl1`,
            clauseRef: '主协议 第 1.2 条',
            chapterTitle: '第一条 主体资质与履约期限',
            materialName: '主协议',
            title:
              selectedOurRole === '待确认' || !matchedScheme
                ? '当前合同超出 P01 试点范围，已挂载通用基础规则集预检（需重点人工核实）'
                : `已加载 ${matchedScheme.code} 规划底座 · 需核实付款与管辖条款`,
            severity: '中风险',
            riskTag: '主体授权',
            confidence: '中',
            resultStatus: '待核实',
            missingMaterialHint:
              selectedOurRole === '受托方'
                ? '一期 P01 仅支持「委托方」视角；当前我方为「受托方」，已自动切换通用基础包预检并标待核实。'
                : '该二级分类对应二期规划方案，通用底座规则已运行，业务专项条款请法务结合标准模板复核。',
            ruleId: 'G01',
            ruleName: '主体名称、统一社会信用代码与我方角色映射校验',
            skillName: 'PKG-COMMON · 通用基础',
            knowledgeRef: 'general-basics.md#主体核验',
            rationale: '已按选定的一二级分类与我方角色加载通用基础规则（G01–G06），部分行业专项条款待二期规则包发布后全量覆盖。',
            originalQuote: '甲方委托乙方按本协议约定提供相关服务，并按约支付对应费用。',
            suggestedText: '请复核我方主体全称、付款前置条件及上海市浦东新区法院管辖约定是否完整写入主协议。',
            disposition: '待处置',
          },
        ];

    const created: ContractItem = {
      id,
      contractNo: `WB-2026-${Math.floor(1200 + Math.random() * 800)}`,
      title: newTitle.trim(),
      counterparty: newCounterparty.trim(),
      category: l2Spec.legacyCategory,
      categoryLevel1: selectedL1,
      categoryLevel2: l2Spec.name,
      ourPartyName: selectedPartyName,
      ourContractLabel,
      ourRole: selectedOurRole,
      roleReasoningQuote,
      schemeId: matchedScheme?.code || 'GENERAL',
      schemeName: matchedScheme?.name || '通用基础兜底审查方案',
      schemeVersion: matchedScheme?.version || 'V1',
      materials,
      missingMaterials: missingRecommendedMaterials,
      ruleSetVersion: matchedScheme ? `${matchedScheme.code} · ${matchedScheme.version}` : 'PKG-COMMON V1',
      pages: totalPages,
      charCount: totalPages * 510,
      submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      submitter: `${userProfile.displayName}（${userProfile.department}）`,
      ownerId: userProfile.uid,
      department: userProfile.department,
      feishuSource: '工作台新建（分类 + 角色已确认）',
      textSource: newTextSource,
      templateCode: newTextSource === 'company_template' ? selectedTplCode : undefined,
      status: missingRecommendedMaterials.length > 0 ? '需业务补充' : '待人工复核',
      aiDurationMin: isP01Active ? 4.2 : 3.1,
      humanDurationMin: null,
      toolCalls: isP01Active ? 8 : 5,
      tokenCostWan: isP01Active ? 7.8 : 4.2,
      skeleton: {
        partyA:
          ourContractLabel === '甲方'
            ? `${selectedPartyName}（${selectedOurRole} / 甲方）`
            : `${newCounterparty.trim()}（相对方 / 甲方）`,
        partyB:
          ourContractLabel === '乙方'
            ? `${selectedPartyName}（${selectedOurRole} / 乙方）`
            : `${newCounterparty.trim()}（相对方 / 乙方）`,
        contractAmount: '待核对主协议及计费附件明细',
        term: '2026 年 12 月起 12 个月',
        signingLocation: '上海市浦东新区',
        keyDefinitions: [
          {
            term: '我方主体与角色',
            definition: `${selectedPartyName}（合同称谓「${ourContractLabel}」→ 业务角色「${selectedOurRole}」）`,
          },
          {
            term: '适用审查方案',
            definition: matchedScheme
              ? `${matchedScheme.code} ${matchedScheme.name}（${matchedScheme.version}）`
              : 'PKG-COMMON 通用基础包兜底',
          },
        ],
        coreObligationsSummary: roleReasoningQuote,
      },
      chapters: [
        {
          id: `${id}-ch1`,
          numberLabel: '第一条',
          title: '委托授权范围与主体映射',
          skillModule: isP01Active ? 'PKG-IP-AUTH' : 'PKG-COMMON',
          materialId: materials[0]?.id,
          materialName: '主协议',
          clauses: [
            {
              id: `${id}-cl1`,
              number: '1.1',
              text:
                roleReasoningQuote +
                ' 具体委托权限及期限以双方另行签署的《授权委托书》为准。',
            },
            {
              id: `${id}-cl2`,
              number: '2.2',
              text: '乙方应在法院判决生效或和解协议签署后 10 日内按确定金额的 30% 支付代理费。',
            },
          ],
        },
        ...(materials.some((m) => m.type === '授权委托书')
          ? [
              {
                id: `${id}-ch2`,
                numberLabel: '附件一',
                title: '维权授权委托书',
                skillModule: 'PKG-IP-AUTH',
                materialId: materials.find((m) => m.type === '授权委托书')?.id,
                materialName: '附件一：授权委托书',
                clauses: [
                  {
                    id: `${id}-cl3`,
                    number: '3.1',
                    text: '主协议约定：全部侵权赔偿款汇入我方账户，受托方不得代收；但本附件写明特别授权：受托方有权代为和解、放弃诉讼请求并代为收取侵权赔偿款。',
                  },
                ],
              },
            ]
          : []),
      ],
      findings: generatedFindings,
      executionStages: [
        {
          id: `${id}-st1`,
          stageName: '01. 两级分类与我方角色确认',
          description: `确认分类「${selectedL1} / ${l2Spec.name}」，主体「${selectedPartyName}（${ourContractLabel}）」→ 业务角色「${selectedOurRole}」。`,
          durationSec: 12,
          tokenUsed: '0.6 万',
          status: '已完成',
          inputScope: `合同材料 ${materials.length} 份`,
          outputSummary: matchedScheme ? `匹配方案 ${matchedScheme.code}` : '通用底座预检',
        },
        {
          id: `${id}-st2`,
          stageName: '02. 方案规则包与多文件联动校验',
          description: `加载规则包：${matchedScheme?.rulePackageCodes.join('、') || 'PKG-COMMON'}`,
          durationSec: 138,
          tokenUsed: '5.1 万',
          status: '已完成',
          inputScope: materials.map((m) => m.type).join(' + '),
          outputSummary: `生成 ${generatedFindings.length} 条意见${missingAuth ? '（含缺件待核实项）' : ''}`,
        },
      ],
      auditTrail: [
        {
          time: '刚刚',
          actor: '人工',
          action: '确认合同两级分类与我方业务角色',
          detail: `${selectedL1} / ${l2Spec.name} · 我方「${selectedPartyName}（${ourContractLabel}）」确认为「${selectedOurRole}」，匹配方案 ${matchedScheme?.code || 'PKG-COMMON'}。`,
        },
        {
          time: '刚刚',
          actor: 'AI',
          action: '完成方案规则包初审',
          detail: `扫描 ${materials.length} 份材料（${totalPages} 页），输出 ${generatedFindings.length} 条结构化意见。`,
        },
      ],
    };

    onCreated(created);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[16px] font-semibold text-slate-900">
                新建合同审查任务
              </h2>
              <span className="text-[12px] font-mono-tabular text-slate-500">
                步骤 {wizardStep} / 2 · {wizardStep === 1 ? '上传协议与附件材料' : '两级分类与我方角色确认'}
              </span>
            </div>
            <p className="text-[12px] text-slate-500 mt-0.5">
              先识别两级分类与我方业务角色，再自动匹配审查方案与规则包并进入三栏工作台
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1 */}
        {wizardStep === 1 && (
          <div className="p-6 space-y-5 overflow-y-auto text-[13px]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-slate-700">
                  快速切换测试场景
                </span>
                <span className="text-[11.5px] text-slate-500">
                  也可直接上传本地文件或手动修改下方信息
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(SCENARIO_PRESETS) as ScenarioPresetKey[]).map((key) => {
                  const item = SCENARIO_PRESETS[key];
                  const active = activePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="text-[12px] font-semibold text-slate-900">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        {item.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-slate-700">合同标题</span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-[13px] border border-slate-200 rounded focus:outline-none focus:border-slate-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-slate-700">相对方全称</span>
                <input
                  type="text"
                  value={newCounterparty}
                  onChange={(e) => setNewCounterparty(e.target.value)}
                  className="w-full px-3 py-1.5 text-[13px] border border-slate-200 rounded focus:outline-none focus:border-slate-500"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-[12px] font-medium text-slate-700 block">文本来源</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setNewTextSource('counterparty')}
                  className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    newTextSource === 'counterparty'
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="text-[12.5px] font-semibold text-slate-900">对方来稿文本</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">按方案全量规则包逐条审计</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewTextSource('company_template')}
                  className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    newTextSource === 'company_template'
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="text-[12.5px] font-semibold text-slate-900">我方模板修改稿</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">同步高亮相对方偏离改动</div>
                </button>
              </div>
              {newTextSource === 'company_template' && (
                <select
                  value={selectedTplCode}
                  onChange={(e) => setSelectedTplCode(e.target.value)}
                  className="w-full mt-2 px-3 py-1.5 text-[12.5px] border border-slate-200 rounded bg-white focus:outline-none"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.tplCode}>
                      {tpl.tplCode} · {tpl.title}（{tpl.version}）
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-slate-700">
                  本次送审材料列表（主协议与附件分开识别联动）
                </span>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>选择本地文件上传</span>
                  <input
                    type="file"
                    multiple
                    accept=".doc,.docx,.pdf,.xlsx,.txt"
                    onChange={handleUploadRealFiles}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="border border-slate-200 rounded divide-y divide-slate-100">
                {materials.map((mat) => (
                  <div key={mat.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <select
                        value={mat.type}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((m) =>
                              m.id === mat.id
                                ? { ...m, type: e.target.value as ContractMaterialType }
                                : m
                            )
                          )
                        }
                        className="px-2 py-0.5 text-[11.5px] font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded cursor-pointer"
                      >
                        <option value="主协议">主协议</option>
                        <option value="授权委托书">授权委托书</option>
                        <option value="计费结算附件">计费结算附件</option>
                        <option value="补充协议">补充协议</option>
                        <option value="终止协议">终止协议</option>
                      </select>
                      <span className="text-[12.5px] text-slate-900 font-medium truncate">
                        {mat.name}
                      </span>
                      <span className="text-[11.5px] text-slate-400 font-mono-tabular shrink-0">
                        {mat.pages} 页
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMaterials((prev) => prev.filter((m) => m.id !== mat.id))
                      }
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {materials.length === 0 && (
                  <div className="py-4 text-center text-[12px] text-slate-400">
                    暂未添加送审材料
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <select
                  value={extraMatType}
                  onChange={(e) => setExtraMatType(e.target.value as ContractMaterialType)}
                  className="px-2.5 py-1.5 text-[12px] border border-slate-200 rounded bg-white"
                >
                  <option value="主协议">主协议</option>
                  <option value="授权委托书">授权委托书</option>
                  <option value="计费结算附件">计费结算附件</option>
                  <option value="补充协议">补充协议</option>
                  <option value="终止协议">终止协议</option>
                </select>
                <input
                  type="text"
                  value={extraMatName}
                  onChange={(e) => setExtraMatName(e.target.value)}
                  placeholder="模拟追加材料文件名（如：补充授权委托书.pdf）..."
                  className="flex-1 px-2.5 py-1.5 text-[12px] border border-slate-200 rounded"
                />
                <button
                  type="button"
                  onClick={handleAddManualMaterial}
                  className="px-3 py-1.5 text-[12px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer whitespace-nowrap"
                >
                  追加材料
                </button>
              </div>

              {!hasMainProtocol && (
                <div className="p-3 rounded bg-red-50 border border-red-200 flex items-start gap-2 text-[12px] text-red-800">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">缺少《主协议》原件：</span>
                    当前仅上传了补充协议或附件，无法完整判定主从权利义务边界。请补充上传「主协议」或点击上方“追加材料”标注为主协议后继续。
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 2 */}
        {wizardStep === 2 && (
          <div className="p-6 space-y-5 overflow-y-auto text-[13px]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-slate-900">
                  1. 合同类型两级分类确认
                </span>
                <span className="text-[11.5px] text-slate-500">
                  法律关系：{l2Spec.relationType}（自动联动下方「我方角色」候选字典）
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-slate-600">一级分类（6 大类）</span>
                  <select
                    value={selectedL1}
                    onChange={(e) => handleL1Change(e.target.value as ContractCategoryL1)}
                    className="w-full px-3 py-2 text-[13px] font-medium text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-slate-700 cursor-pointer"
                  >
                    {CONTRACT_CATEGORY_TREE.map((grp) => (
                      <option key={grp.level1} value={grp.level1}>
                        {grp.level1}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-slate-600">
                    二级分类（{l1Spec.children.length} 项）
                  </span>
                  <select
                    value={l2Spec.name}
                    onChange={(e) => handleL2Change(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] font-medium text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-slate-700 cursor-pointer"
                  >
                    {l1Spec.children.map((ch) => (
                      <option key={ch.name} value={ch.name}>
                        {ch.name}
                        {ch.defaultSchemeId === 'P01' ? '（一期试点 P01）' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3.5">
              <div>
                <div className="text-[12.5px] font-semibold text-slate-900">
                  2. 我方主体档案与「我方业务角色」确认
                </div>
                <div className="text-[11.5px] text-slate-500 mt-0.5">
                  先匹配集团主体确定合同甲乙称谓，再结合实质权利义务确认我方业务角色
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[11.5px] font-medium text-slate-600">
                    匹配我方主体档案
                  </span>
                  <select
                    value={selectedPartyName}
                    onChange={(e) => setSelectedPartyName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none cursor-pointer"
                  >
                    {ourParties.map((op) => (
                      <option key={op.id} value={op.companyName}>
                        {op.companyName}（{op.creditCode}）
                      </option>
                    ))}
                    <option value="未匹配集团主体">未匹配到档案主体（待人工确认）</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-slate-600">
                    合同中对应称谓
                  </span>
                  <select
                    value={ourContractLabel}
                    onChange={(e) => setOurContractLabel(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[12.5px] bg-white border border-slate-300 rounded focus:outline-none cursor-pointer"
                  >
                    <option value="甲方">对应「甲方」</option>
                    <option value="乙方">对应「乙方」</option>
                    <option value="丙方">对应「丙方」</option>
                    <option value="委托方">原文直接称「委托方」</option>
                    <option value="待核实">称谓模糊</option>
                  </select>
                </label>
              </div>

              <div className="px-3 py-2 bg-white border border-slate-200 rounded text-[12px]">
                <div className="text-[11px] font-medium text-slate-500 mb-0.5">
                  AI 角色识别原文依据（避免仅凭甲方/乙方名称误判）：
                </div>
                <div className="text-slate-700 leading-relaxed">{roleReasoningQuote}</div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11.5px] font-medium text-slate-600 block">
                  确认我方在「{l2Spec.relationType}」中的真实角色：
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {([...l2Spec.candidateRoles, '待确认'] as ContractPartyRole[]).map((role) => {
                    const active = selectedOurRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setSelectedOurRole(role)}
                        className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {role}
                        {selectedL2 === '知识产权维权委托代理' && role === '委托方' && (
                          <span className="ml-1.5 text-[11px] opacity-80">（P01 试点支持）</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border border-slate-200 rounded-md space-y-2.5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {matchedScheme?.status.includes('一期试点') ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span className="text-[13px] font-semibold text-slate-900">
                    {matchedScheme
                      ? `命中审查方案：${matchedScheme.code}｜${matchedScheme.name}（${matchedScheme.version}）`
                      : '未命中一期专项方案（自动降级为通用基础包预检）'}
                  </span>
                </div>
                {matchedScheme && (
                  <span
                    className={`text-[11.5px] font-medium ${
                      matchedScheme.status.includes('一期试点')
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {matchedScheme.status}
                  </span>
                )}
              </div>

              <div className="text-[12px] text-slate-600 space-y-1">
                <div>
                  <span className="text-slate-400">加载规则包：</span>
                  <span className="font-mono-tabular text-slate-800 font-medium">
                    {matchedScheme ? matchedScheme.rulePackageCodes.join(' + ') : 'PKG-COMMON'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">送审材料核验：</span>
                  <span className="text-slate-800">
                    已上传 {materials.map((m) => m.type).join('、')}
                  </span>
                </div>
              </div>

              {missingRecommendedMaterials.includes('授权委托书') && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[12px] text-amber-900">
                  未检测到《授权委托书》附件：允许继续发起审查，但 P01 中涉及主协议与授权书比对的规则（IP01 / IP02）将自动标为「待核实」，可在工作台随时补传核对。
                </div>
              )}

              {selectedL2 === '知识产权维权委托代理' && selectedOurRole === '受托方' && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[12px] text-amber-900">
                  超出试点角色提示：一期 P01 仅支持「委托方」视角维权代理合同。若按「受托方」建单，系统仅执行通用基础合规预检（G01–G06）并提醒法务人工审查。
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          {wizardStep === 1 ? (
            <>
              <span className="text-[12px] text-slate-500">
                {hasMainProtocol
                  ? `已就绪 ${materials.length} 份材料，下一步确认分类与角色`
                  : '需至少包含 1 份「主协议」方可进入 AI 审查'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={!hasMainProtocol || !newTitle.trim() || !newCounterparty.trim()}
                  onClick={() => setWizardStep(2)}
                  className="inline-flex items-center gap-1 px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded cursor-pointer"
                >
                  <span>下一步：识别分类与我方角色</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setWizardStep(1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[12.5px] text-slate-700 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>返回上一步</span>
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleCreateSubmit}
                  className="px-4 py-1.5 text-[12.5px] font-medium bg-[#0F172A] hover:bg-slate-800 text-white rounded cursor-pointer"
                >
                  确认角色并启动 AI 审查
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
