export type UserRole = 'initiator' | 'legal_reviewer' | 'legal_lead' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  department: string;
  role: UserRole;
  requestedRole: UserRole;
  status: 'active' | 'pending_upgrade' | 'disabled';
  email?: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: 'user' | 'contract' | 'rule' | 'skill';
  targetId: string;
  detail: string;
  createdAtLabel: string;
}

export interface RoleDefinition {
  role: UserRole;
  label: string;
  shortLabel: string;
  typicalHolder: string;
  summary: string;
  permissions: {
    submitContract: boolean;
    viewAllDepartments: boolean;
    reviewDispositions: boolean;
    finalSignOff: boolean;
    exportRedline: boolean;
    submitCandidateRules: boolean;
    publishRules: boolean;
    manageSkills: boolean;
    viewBenchmark: boolean;
    manageUsersAndRoles: boolean;
  };
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  initiator: {
    role: 'initiator',
    label: '业务发起人（合同承办）',
    shortLabel: '业务发起人',
    typicalHolder: '采购 / 销售 / 业务运营经办人',
    summary: '发起合同初审、补充交易背景，查看自己名下合同的审核进度与终审修订稿；隔离他部门合同与内部规则配置。',
    permissions: {
      submitContract: true,
      viewAllDepartments: false,
      reviewDispositions: false,
      finalSignOff: false,
      exportRedline: true,
      submitCandidateRules: false,
      publishRules: false,
      manageSkills: false,
      viewBenchmark: false,
      manageUsersAndRoles: false,
    },
  },
  legal_reviewer: {
    role: 'legal_reviewer',
    label: '法务审核人（复核专员）',
    shortLabel: '法务审核人',
    typicalHolder: '企业法务专员 / 合同审核律师',
    summary: '跨部门审查全部待审合同，在工作台执行「采纳 / 调整 / 不采纳」、导出修订对照稿，并沉淀候选规则建议。',
    permissions: {
      submitContract: true,
      viewAllDepartments: true,
      reviewDispositions: true,
      finalSignOff: false,
      exportRedline: true,
      submitCandidateRules: true,
      publishRules: false,
      manageSkills: false,
      viewBenchmark: true,
      manageUsersAndRoles: false,
    },
  },
  legal_lead: {
    role: 'legal_lead',
    label: '法务主管（终审 / 规则发布）',
    shortLabel: '法务主管',
    typicalHolder: '法务总监 / 合同合规负责人',
    summary: '拥有全量法务复核权限、高风险合同「终审放行权」、企业审查规则库发布/启停审批权，以及试点评测基准查看权。',
    permissions: {
      submitContract: true,
      viewAllDepartments: true,
      reviewDispositions: true,
      finalSignOff: true,
      exportRedline: true,
      submitCandidateRules: true,
      publishRules: true,
      manageSkills: false,
      viewBenchmark: true,
      manageUsersAndRoles: false,
    },
  },
  admin: {
    role: 'admin',
    label: 'IT / 系统管理员',
    shortLabel: '系统管理员',
    typicalHolder: 'IT 平台管理员 / 信息安全专员',
    summary: '负责账号与角色审批授权、专精 Skill 模块开关与架构配置、全链路安全审计；遵循职责分离原则，不修改法务专业意见。',
    permissions: {
      submitContract: false,
      viewAllDepartments: true,
      reviewDispositions: false,
      finalSignOff: false,
      exportRedline: false,
      submitCandidateRules: false,
      publishRules: false,
      manageSkills: true,
      viewBenchmark: true,
      manageUsersAndRoles: true,
    },
  },
};

export const PERMISSION_MATRIX_ROWS: {
  key: keyof RoleDefinition['permissions'];
  label: string;
  description: string;
}[] = [
  {
    key: 'submitContract',
    label: '发起合同 AI 初审',
    description: '上传合同文件并触发模块化初审队列',
  },
  {
    key: 'viewAllDepartments',
    label: '跨部门查看全部合同',
    description: '未授权时仅可查看本人发起的合同',
  },
  {
    key: 'reviewDispositions',
    label: '工作台条款处置（采纳/调整/不采纳）',
    description: '对 AI 风险建议执行法律专业判断与正文红线修订',
  },
  {
    key: 'finalSignOff',
    label: '高风险合同终审放行',
    description: '锁定处置结论、生成终审签署意见并归档',
  },
  {
    key: 'exportRedline',
    label: '导出修订对照稿与审核报告',
    description: '下载带修改痕迹的合同文本或回传飞书',
  },
  {
    key: 'submitCandidateRules',
    label: '沉淀「不采纳」候选规则',
    description: '将人工驳回理由聚类回流为候选规则',
  },
  {
    key: 'publishRules',
    label: '发布 / 启停正式审查规则',
    description: '审批候选规则入库、新建或停用企业合规红线',
  },
  {
    key: 'manageSkills',
    label: '专精 Skill 模块开关与调度配置',
    description: '管理全局骨架与章节专精 Skill 启停状态',
  },
  {
    key: 'viewBenchmark',
    label: '查看 20 份试点评测 (Go/No-Go)',
    description: '查阅召回率、准确率、幻觉率与人时对照基线',
  },
  {
    key: 'manageUsersAndRoles',
    label: '账号角色审批与系统审计日志',
    description: '审批成员角色升级请求、查阅全链路 RBAC 操作审计',
  },
];
