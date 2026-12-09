# 契约明鉴（合同 AI 辅助审核工作台）全链路开发技术设计方案

> **当前生效版本**：`V2.0`（2026-12-08）  
> **文档用途**：供工程开发 / Codex 依据本项目前端原型（`src/`）完成全链路后端、数据库、多格式文档解析与 AI 审核引擎落地。  
> **目标技术栈**：前端 `TypeScript + React + Vite + Tailwind CSS` ｜ 后端 `Python 3.11+ + FastAPI` ｜ 数据库 `PostgreSQL 16 + pgvector` ｜ 对象存储 `MinIO / S3` ｜ 任务队列 `Redis + ARQ/Celery` ｜ 模型接入 `OpenAI 兼容接口（内网 vLLM Qwen3-32B 或 Gemini）`

---

## 版本修订记录（Version History）

| 版本 | 日期 | 变更摘要 | 维护说明 |
| :--- | :--- | :--- | :--- |
| **V1.0** | 2026-11-28 | 初始全链路技术方案：`TaskCenter` + `Workbench` + `RulesAndSkills` + `ReportsAndEval`（含历史台账 `.xlsx` 导出与 20 份评测）+ `RolePermissionsView`；PostgreSQL 10 张基础表与 `6+1` AI 审核流水线。 | **完整保留于文末「历史版本归档：V1.0」**，供架构溯源。 |
| **V2.0** | 2026-12-08 | **PRD V0.2 深化与导航收敛升级**：<br>1. **信息架构 3 变 2**：移除 `TaskCenter.tsx`，合并为单一「合同审核」入口（`Workbench.tsx` 内置同页「队列列表 ↔ 三栏详情」双向切换 + 可点击联动 KPI + 独立两步向导 `NewContractModal.tsx`）。<br>2. **两级分类与我方角色确认**：升级 6 大一级 / 27 项二级分类树与我方主体称谓→业务角色映射；支持多文件清单及缺件标记 `待核实` 与工作台补传重检。<br>3. **三层解耦配置架构**：确立「`合同分类 × 我方角色 → 审查方案 → 审查规则包 → 审查规则`」单源真相模型；取消独立映射表，方案内直接配置多分类/多角色并校验冲突；规则支持 Markdown 知识章节下拉锚点绑定；模板与制度库支持本地文件上传与预览。<br>4. **台账归档与全局效能**：`ReportsAndEval.tsx` 历史台账默认筛选 `已完成` 归档合同；原试点评测升级为「全局效能与试点评测」，增加真实聚合统计面板。 | **当前生效开发基准（Codex 增量改造以本节为准）**。 |

---

# V2.0 最新生效架构与增量对齐规范（2026-12-08）

> **注意**：若本地 Codex 仓库仍基于 V1.0 开发，请**保留 V1.0 的 FastAPI + PostgreSQL + JWT 后端骨架与 `AuthGate.tsx` 鉴权方式**（切勿覆盖引入 AI Studio 演示环境使用的 Firebase SDK），按以下 V2.0 规范进行前后端增量对齐。

## 1. V2.0 前端架构与同步边界

### 1.1 更新后的 `frontend/src/` 目录结构
```text
frontend/src/
├── types/
│   ├── contract.ts               # [V2.0 更新] 新增两级分类树、三层方案/规则包/规则类型、知识库与多材料类型
│   └── auth.ts                   # [V1.0 沿用] 4 角色 RBAC 权限矩阵
├── data/
│   └── mockContracts.ts          # [V2.0 更新] 12 个方案 (P01-P12)、规则包、27 二级分类、知识库与试点合同
├── components/
│   ├── Sidebar.tsx               # [V2.0 更新] 导航收敛为 4 项：合同审核(workbench) / 配置中心与规则(rules) / 报告与台账(reports) / 角色与权限(rbac)
│   ├── TablePagination.tsx       # [V2.0 增补] 通用表格分页条 + useTablePagination Hook（全页表格统一分页、每页 10/20/50 条）
│   ├── NewContractModal.tsx      # [V2.0 新增] 从原 TaskCenter 抽离的 PRD V0.2 两步新建合同审核向导弹窗
│   ├── Workbench.tsx             # [V2.0 重构] 全宽铺满视口、头部/KPI/筛选栏与表头固定+表格体滚动+分页、同页「队列 ↔ 三栏详情」切换
│   ├── RulesAndSkills.tsx        # [V2.0 重构] 全宽铺满、固定子Tab/筛选栏+表头固定+分页、三层解耦配置、Markdown 知识上传与 2-sheet Excel 模板
│   ├── ReportsAndEval.tsx        # [V2.0 升级] 全宽铺满、台账/报告/评测表头固定与统一分页、历史台账默认已归档 + 全局效能面板
│   ├── RolePermissionsView.tsx   # [V2.0 调整] 全宽铺满、权限矩阵/账号表/审计日志固定表头与分页
│   └── AuthGate.tsx              # [Codex 自维护] 保持企业邮箱/工号 + 密码 JWT 登录
├── api/                          # [Codex 对接] FastAPI /api/* 与 SSE 封装
└── App.tsx                       # [Codex 增量改造] 保留 FastAPI 调用，对齐 workbenchViewMode 与新 Props
```

> **已废除文件**：`src/components/TaskCenter.tsx`（所有队列筛选与新建建单逻辑已收敛至 `Workbench.tsx` + `NewContractModal.tsx`）。

### 1.2 `App.tsx` 必改状态与 Props 对齐清单
1. **全局导航状态**：
   - `activeTab`: `'workbench' | 'rules' | 'reports' | 'rbac'`，默认值改为 `'workbench'`。
   - 新增 `workbenchViewMode: 'list' | 'detail'`（默认 `'list'`）。
   - 点击 `Sidebar` 切换至 `'workbench'` 时强制重置 `setWorkbenchViewMode('list')`；从 `ReportsAndEval` 点击「前往工作台」或新建合同提交后，调用 `handleOpenWorkbench(id)` 将 `workbenchViewMode` 设为 `'detail'` 并高亮对应合同。
2. **`<Workbench />` Props**：
   - 传入 `templates`、`ourParties`、`schemes`、`referenceDocs`、`selectedContractId`、`viewMode={workbenchViewMode}`、`onChangeViewMode={setWorkbenchViewMode}`、`onAddContract`、`onSupplementMaterial`、`onUpdateFinding`、`onAddManualFinding`、`onDeleteManualFinding`、`onPromoteManualFindingToCandidate`、`onRecordRejectionToRules`、`onFinalSignOff`、`onGoToReport`。
   - 移除已废弃的 `onGoToTasks`。
3. **`<RulesAndSkills />` Props**：
   - 传入 `rules`、`candidates`、`skills`、`templates`、`referenceDocs`、`ourParties`、`rulePackages`、`schemes`、`knowledgeDocs`、`effectiveRole` 及对应写操作回调 `onSaveOurParty`、`onSaveRulePackage(pkg, selectedRuleIds?)`、`onSaveScheme`、`onUpdateRule`、`onBatchImportRules`。
   - **已移除**：独立 `schemeMappings` / `onSaveSchemeMapping` / `onDeleteSchemeMapping`（改由 `ReviewSchemeSpec` 自身维护适用范围）。

---

## 2. V2.0 核心业务模型：三层解耦与两级分类规范

### 2.1 三层解耦架构（Single Source of Truth）
1. **第一跳（入口路由）**：由 `NewContractModal` 在建单第 2 步确认「`一级分类 (categoryLevel1)` + `二级分类 (categoryLevel2)` + `我方业务角色 (ourRole)`」。
2. **第二跳（命中审查方案 `ReviewSchemeSpec`）**：
   - 方案自身通过 `applicableCategories: { level1, level2 }[]` 与 `supportedRoles: ContractPartyRole[]` 声明适用范围（一个方案可覆盖多个二级分类及多个角色）。
   - 后端与前端校验：**同一 `(level1, level2, ourRole)` 组合只能被一个在用（非 `停用`）方案命中**，保存方案若发生冲突需拦截提示（HTTP `409 Conflict`）。
   - 若未命中或我方角色为 `待确认` / 非一期试点范围，自动降级加载通用底座规则包 `PKG-COMMON`。
3. **第三跳（加载审查规则包 `RulePackageSpec` → 审查规则 `ReviewRule`）**：
   - 方案绑定 `rulePackageCodes[]`；规则只归属于某个 `rulePackage`（**不直接绑定合同类型**），范围由引用该规则包的审查方案间接继承。
   - 规则支持 `triggerTiming`（`适用方案内每次都检查` | `合同涉及指定事项时检查`）、`triggerMatter`、`executionMode`（`代码` | `LLM` | `混合`）、`compareMaterials[]` 与 `knowledgeRef`（指向 Markdown 知识章节锚点，如 `ip-recovery.md#代收款与授权一致性`）。
   - 支持在规则包编辑时**双向勾选/解绑包内规则**（`onSaveRulePackage(pkg, selectedRuleIds)`）。

### 2.2 多文件送审与「待核实」流转机制
- 送审不再是单文件，而是 `materials: ContractMaterialSpec[]`（区分 `主协议`、`授权委托书`、`计费结算附件`、`补充协议`、`终止协议`）。
- **硬门禁**：必须至少包含 1 份 `主协议` 才允许提交初审；若仅传补充协议/授权书，前端引导补传主协议。
- **缺件不阻断但标 `待核实`**：例如 P01 方案缺少《授权委托书》时允许建单，合同置为 `需业务补充`，涉及跨文件权限比对的规则（如 `IP01`/`IP02`）产出 `resultStatus = '待核实'` 并附带 `missingMaterialHint`；待后续在工作台补传《授权委托书》后，触发局部跨文件重检更新为 `命中风险` 或合规通过。

---

## 3. V2.0 PostgreSQL 增量 DDL（在 V1.0 10 张表基础上扩展）

```sql
-- 1. 扩展 contracts 主表（两级分类、我方角色识别、命中方案与多材料清单）
ALTER TABLE contracts
    ADD COLUMN IF NOT EXISTS category_level1 VARCHAR(64),
    ADD COLUMN IF NOT EXISTS category_level2 VARCHAR(120),
    ADD COLUMN IF NOT EXISTS our_party_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS our_contract_label VARCHAR(32),
    ADD COLUMN IF NOT EXISTS our_role VARCHAR(32),
    ADD COLUMN IF NOT EXISTS role_reasoning_quote TEXT,
    ADD COLUMN IF NOT EXISTS scheme_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS scheme_name VARCHAR(160),
    ADD COLUMN IF NOT EXISTS scheme_version VARCHAR(32),
    ADD COLUMN IF NOT EXISTS materials JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS missing_materials JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. 扩展 review_findings 表（缺件待核实与知识引用溯源）
ALTER TABLE review_findings
    ADD COLUMN IF NOT EXISTS material_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS result_status VARCHAR(24) NOT NULL DEFAULT '命中风险' CHECK (result_status IN ('命中风险', '待核实')),
    ADD COLUMN IF NOT EXISTS missing_material_hint TEXT,
    ADD COLUMN IF NOT EXISTS knowledge_ref VARCHAR(200),
    ADD COLUMN IF NOT EXISTS secondary_risk_tags JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 3. 扩展 review_rules 表（归属规则包、触发时机、执行模式、知识库锚点）
ALTER TABLE review_rules
    ADD COLUMN IF NOT EXISTS rule_package VARCHAR(120) DEFAULT 'PKG-COMMON · 通用基础',
    ADD COLUMN IF NOT EXISTS trigger_timing VARCHAR(64) DEFAULT '适用方案内每次都检查',
    ADD COLUMN IF NOT EXISTS trigger_matter VARCHAR(160),
    ADD COLUMN IF NOT EXISTS execution_mode VARCHAR(16) DEFAULT 'LLM' CHECK (execution_mode IN ('代码', 'LLM', '混合')),
    ADD COLUMN IF NOT EXISTS compare_materials JSONB NOT NULL DEFAULT '["主协议"]'::jsonb,
    ADD COLUMN IF NOT EXISTS publish_status VARCHAR(24) DEFAULT '已发布' CHECK (publish_status IN ('已发布', '草稿', '停用')),
    ADD COLUMN IF NOT EXISTS basis_type VARCHAR(32) DEFAULT '公司制度',
    ADD COLUMN IF NOT EXISTS knowledge_ref VARCHAR(200),
    ADD COLUMN IF NOT EXISTS owner VARCHAR(64);

-- 4. 新增审查规则包表
CREATE TABLE IF NOT EXISTS review_rule_packages (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,                     -- 如 PKG-IP-AUTH
    name VARCHAR(160) NOT NULL,
    applicable_scene VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    version VARCHAR(32) NOT NULL DEFAULT 'v1.0',
    status VARCHAR(24) NOT NULL DEFAULT '已发布' CHECK (status IN ('已发布', '草稿', '停用')),
    owner VARCHAR(64) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. 新增审查方案表（维护适用两级分类 × 我方角色，作为路由单一数据源）
CREATE TABLE IF NOT EXISTS review_schemes (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,                     -- 如 P01
    name VARCHAR(200) NOT NULL,
    category_level1 VARCHAR(64) NOT NULL,
    category_level2 VARCHAR(120) NOT NULL,
    applicable_categories JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ "level1": "...", "level2": "..." }]
    supported_role VARCHAR(32) NOT NULL,
    supported_roles JSONB NOT NULL DEFAULT '[]'::jsonb,       -- ["委托方", ...]
    status VARCHAR(32) NOT NULL CHECK (status IN ('已发布（一期试点）', '待开发（二期规划）', '停用')),
    version VARCHAR(32) NOT NULL DEFAULT 'V1',
    default_materials JSONB NOT NULL DEFAULT '[]'::jsonb,
    conditional_materials TEXT,
    rule_package_codes JSONB NOT NULL DEFAULT '[]'::jsonb,    -- ["PKG-COMMON", "PKG-IP-AUTH", ...]
    pending_policy TEXT,
    escalation_policy TEXT,
    mixed_overlay_note TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 新增 Markdown 知识库索引表（支撑规则 knowledgeRef 下拉选择与原文跳转）
CREATE TABLE IF NOT EXISTS knowledge_docs (
    id VARCHAR(64) PRIMARY KEY,
    file_path VARCHAR(200) UNIQUE NOT NULL,               -- 如 ip-recovery.md
    title VARCHAR(200) NOT NULL,
    scope VARCHAR(200) NOT NULL,
    version VARCHAR(32) NOT NULL,
    maintainer VARCHAR(64) NOT NULL,
    chapters JSONB NOT NULL DEFAULT '[]'::jsonb,          -- [{ "anchor": "...", "title": "...", "content": "..." }]
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. 扩展标准模板与只读原件表（两级分类与文件大小/文本预览）
ALTER TABLE contract_templates
    ADD COLUMN IF NOT EXISTS category_level1 VARCHAR(64),
    ADD COLUMN IF NOT EXISTS category_level2 VARCHAR(120),
    ADD COLUMN IF NOT EXISTS file_size_label VARCHAR(32),
    ADD COLUMN IF NOT EXISTS content_preview TEXT;

ALTER TABLE reference_documents
    ADD COLUMN IF NOT EXISTS file_size_label VARCHAR(32),
    ADD COLUMN IF NOT EXISTS full_content_preview TEXT;
```

---

## 4. V2.0 FastAPI 新增与升级接口契约

| 接口 | 权限 | 说明 |
| :--- | :--- | :--- |
| `POST /api/contracts/upload` | `initiator` / `legal_*` | 支持多文件 `files[]` + `materials_meta`，接收 `categoryLevel1`、`categoryLevel2`、`ourPartyName`、`ourContractLabel`、`ourRole`；后端校验是否含 `主协议` 并按 `(categoryLevel1, categoryLevel2, ourRole)` 匹配 `review_schemes`。 |
| `POST /api/contracts/{id}/supplement-material` | `initiator` / `legal_*` | 工作台补传缺失附件（如《授权委托书》）并触发局部跨文件重检，将关联 `待核实` finding 更新为 `命中风险` 或已核实状态。 |
| `GET / POST / PATCH /api/rule-packages` | 读：非 `initiator`；写：`legal_lead` | 保存规则包时接收可选 `selectedRuleIds[]`，在事务内同步更新 `review_rules.rule_package` 归属。 |
| `GET / POST / PATCH /api/schemes` | 读：全员可用路由；写：`legal_lead` | 写入前后端必须校验 `applicableCategories × supportedRoles` 不与其他非停用方案冲突，冲突返回 `409 Conflict`。 |
| `GET / POST /api/knowledge-docs` | 读：非 `initiator`；写：`legal_lead` | 查询或上传/更新 `.md` 规则知识文档，后端自动解析 `## 章节 {#anchor}` 为 `chapters[]` 供规则配置下拉选择与原文溯源跳转（原 `.md` 可选入库存储）。 |
| `GET /api/rules/import-template` & `POST /api/rules/batch-import` | 读：非 `initiator`；写：`legal_lead` | `import-template` 导出双 Sheet `.xlsx` 模板（Sheet1「规则导入模板」含 6 必填+8 选填示例行；Sheet2「填写说明与枚举字典」动态附带当前可用规则包编码、15 类风险标签与知识库锚点）；`batch-import` 校验必填项、规则 ID 唯一性、规则包存在性与枚举合法性并批量入库写 `audit_logs`。 |
| `GET /api/reports/ledger` | 全角色（按 RBAC 隔离） | 支持默认按 `status='已完成'` 展示已归档记录或切 `all` 查看全部；配合 `/api/reports/ledger/export` 导出双 Sheet `.xlsx`。 |
| `GET /api/reports/analytics` | `legal_reviewer` / `legal_lead` / `admin` | 聚合全量合同的分类高风险集中度、高频命中规则 Top 6、综合采纳率、人工补录率与平均人机耗时，驱动「全局效能与试点评测」面板。 |

---

## 5. 给 Codex 的 V2.0 增量对齐指令

```text
请先阅读 DESIGN_SPEC_FOR_CODEX.md 中「V2.0 最新生效架构与增量对齐规范」章节，以及已同步到 frontend/src/ 的 types/contract.ts、Sidebar.tsx、NewContractModal.tsx、Workbench.tsx、RulesAndSkills.tsx、ReportsAndEval.tsx。

注意：保留当前工程的 FastAPI + PostgreSQL + MinIO + JWT 鉴权架构，禁止引入 Firebase。请分两步完成本次 V2.0 同步改造：

1. 前端对齐：删除旧 TaskCenter.tsx，更新 frontend/src/App.tsx 与 src/api/（默认 activeTab='workbench'、管理 workbenchViewMode='list'|'detail'、补全 Workbench 与 RulesAndSkills 新增 Props、移除已废除的 schemeMappings）。
2. 后端对齐：按 V2.0 第 3、4 节生成 Alembic 迁移脚本扩展表结构（contracts / review_findings / review_rules / contract_templates / reference_documents + review_rule_packages / review_schemes / knowledge_docs），实现方案冲突校验 (409)、规则包双向绑定事务、补传材料局部重检及全局效能聚合接口，并同步调整 AI 审查流水线按方案→规则包动态加载规则。完成后运行前端构建与后端接口测试验证。
```

---
---

# 历史版本归档：V1.0 初始全链路技术方案（保留未删改）

> 以下为 `V1.0` 初始全链路设计文档原文，**已归档保留供历史溯源**；涉及页面导航结构与三层配置模型的新增要求，以本文档上方 **`V2.0`** 章节为准。

## V1.0 · 契约明鉴（合同 AI 辅助审核工作台）全链路开发技术设计方案

> **文档用途**：供工程开发 / Codex 依据本项目前端原型（`src/`）完成全链路后端、数据库、多格式文档解析与 AI 审核引擎落地。  
> **目标技术栈**：前端 `TypeScript + React + Vite + Tailwind CSS` ｜ 后端 `Python 3.11+ + FastAPI` ｜ 数据库 `PostgreSQL 16 + pgvector` ｜ 对象存储 `MinIO / S3` ｜ 任务队列 `Redis + ARQ/Celery` ｜ 模型接入 `OpenAI 兼容接口（内网 vLLM Qwen3-32B 或 Gemini）`

---

## 1. 总体架构与原型改造边界

### 1.1 目标仓库目录结构
Codex 开发时请按前后端分离结构组织代码（直接复用现有 `src/` 前端组件）：

```text
contract-review-platform/
├── frontend/                     # 现有前端原型代码（复用 src/ 下全部业务组件）
│   ├── src/
│   │   ├── components/           # TaskCenter, Workbench, RulesAndSkills, ReportsAndEval, RolePermissionsView, Sidebar
│   │   ├── types/                # contract.ts, auth.ts（作为前后端接口契约基准）
│   │   ├── api/                  # [新建] 封装对 FastAPI /api/* 的 HTTP 与 SSE 请求（携带 JWT Bearer）
│   │   └── App.tsx               # [改造] 移除 Firebase SDK，改接 /api/* 鉴权与业务接口
│   └── vite.config.ts            # 配置 dev proxy: /api -> http://localhost:8000
│
└── backend/                      # [新建] Python FastAPI 全栈服务
    ├── app/
    │   ├── main.py               # FastAPI 入口、CORS、全局异常处理
    │   ├── core/
    │   │   ├── config.py         # 环境变量（DATABASE_URL, JWT_SECRET, LLM_BASE_URL, MINIO_*）
    │   │   ├── security.py       # JWT 签发校验、bcrypt 密码哈希、RBAC Depends 依赖注入
    │   │   └── storage.py        # MinIO/本地文件读写封装 + SHA256 计算
    │   ├── db/
    │   │   ├── session.py        # SQLAlchemy AsyncSession
    │   │   └── models.py         # ORM 模型（含 pgvector Vector 类型）
    │   ├── schemas/              # Pydantic 模型（字段与前端 src/types/*.ts 严格对齐）
    │   ├── api/                  # 路由层：auth, users, contracts, rules, skills, reports, audit
    │   ├── services/
    │   │   ├── parser/           # 多格式解析（Word XML, PDF 坐标, MinerU/PaddleOCR 扫描件与表格）
    │   │   ├── ai_pipeline/      # 模块化审查流水线（阶段 0.5 Diff + 4 阶段 6+1 流水线）
    │   │   │   └── skills/       # 每个 Skill 为独立目录（SKILL.md + schema.json + playbook.md）
    │   │   │       ├── sk-1_skeleton_gate/   # SKILL.md, schema.json, playbook_validity.md
    │   │   │       ├── sk-2_commercial_payment/
    │   │   │       ├── sk-3_delivery_exit/
    │   │   │       ├── sk-4_liability_dispute/
    │   │   │       ├── sk-5_ip_data_nda/
    │   │   │       ├── sk-6_cross_clause/
    │   │   │       └── sk-7_domain_gates/    # SKILL.md + gates/*.md（按需加载 14 类专项门禁）
    │   │   ├── redline_docx.py   # Word 原生修订痕迹（<w:ins>/<w:del>）生成导出
    │   │   └── feishu.py         # 飞书消息卡片与多维表格同步（Webhook/API）
    │   └── worker.py             # 异步长任务 Worker（解析与 AI 审查）
    ├── migrations/               # Alembic 数据库迁移脚本
    └── pyproject.toml
```

### 1.2 从当前前端 Demo 切换到生产后端的改造清单
1. **保留不动**：`TaskCenter.tsx`、`Workbench.tsx`、`RulesAndSkills.tsx`、`ReportsAndEval.tsx`、`RolePermissionsView.tsx`、`Sidebar.tsx` 的所有 UI 与交互逻辑。
2. **移除**：`src/firebase.ts`、`firebase-applet-config.json`、`firestore.rules`、`firebase-blueprint.json` 以及 `package.json` 中的 `firebase` 依赖。
3. **重写 `AuthGate.tsx`**：从 Google 弹窗登录改为企业标准的 **邮箱/工号 + 密码 注册与登录表单**（调用 `POST /api/auth/register` 与 `POST /api/auth/login`，获取 JWT Token 存入内存/安全存储）。
4. **改造 `App.tsx`**：将原本 `onSnapshot` / `setDoc` / `updateDoc` 全部替换为对 FastAPI `/api/*` 的 `fetch` 调用，并在上传新合同时通过 `EventSource`（SSE）接收 4 阶段实时进度。

---

## 2. PostgreSQL 数据库设计（含 `pgvector`）

必须启用扩展：`CREATE EXTENSION IF NOT EXISTS vector;`

### 2.1 核心表结构 DDL

```sql
-- 1. 用户与 RBAC 角色表
CREATE TABLE users (
    uid VARCHAR(64) PRIMARY KEY,
    email VARCHAR(160) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(64) NOT NULL,
    department VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL CHECK (role IN ('initiator', 'legal_reviewer', 'legal_lead', 'admin')),
    requested_role VARCHAR(32) NOT NULL CHECK (requested_role IN ('initiator', 'legal_reviewer', 'legal_lead', 'admin')),
    status VARCHAR(32) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_upgrade', 'disabled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 合同主表（半结构化骨架、章节树、链路追踪采用 JSONB）
CREATE TABLE contracts (
    id VARCHAR(64) PRIMARY KEY,
    contract_no VARCHAR(64) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    counterparty VARCHAR(200) NOT NULL,
    category VARCHAR(32) NOT NULL CHECK (category IN ('采购类', '销售类', '服务类', '保密协议', '数据合规')),
    rule_set_version VARCHAR(64) NOT NULL,
    pages INT NOT NULL DEFAULT 1,
    char_count INT NOT NULL DEFAULT 0,
    owner_uid VARCHAR(64) NOT NULL REFERENCES users(uid),
    submitter_name VARCHAR(64) NOT NULL,
    department VARCHAR(64) NOT NULL,
    feishu_source VARCHAR(160) DEFAULT '工作台直传',
    status VARCHAR(32) NOT NULL CHECK (status IN ('待人工复核', '审查中', '待终审放行', '已完成', '需业务补充', '解析失败')),
    review_mode VARCHAR(32) NOT NULL DEFAULT 'modular', -- 'modular' | 'fast'
    text_source VARCHAR(32) NOT NULL DEFAULT 'counterparty' CHECK (text_source IN ('company_template', 'counterparty')),
    template_id VARCHAR(64),                           -- 若 text_source='company_template'，关联 contract_templates(id)
    our_party_id VARCHAR(64),                          -- 自动匹配到的我方主体 our_parties(id)
    file_object_key VARCHAR(255),        -- MinIO/对象存储路径，原件不入库
    file_mime_type VARCHAR(128),
    file_sha256 VARCHAR(64),
    ai_duration_min NUMERIC(6,2) DEFAULT 0,
    human_duration_min NUMERIC(6,2),
    tool_calls INT DEFAULT 0,
    token_cost_wan NUMERIC(8,2) DEFAULT 0,
    final_decision VARCHAR(64),
    final_approved_by VARCHAR(64),
    skeleton JSONB NOT NULL DEFAULT '{}'::jsonb,          -- 对应前端 GlobalSkeleton
    chapters JSONB NOT NULL DEFAULT '[]'::jsonb,          -- 对应前端 ContractChapter[]
    execution_stages JSONB NOT NULL DEFAULT '[]'::jsonb,  -- 对应前端 SkillExecutionStage[]
    audit_trail JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_contracts_owner ON contracts(owner_uid);
CREATE INDEX idx_contracts_status ON contracts(status);
CREATE INDEX idx_contracts_chapters_gin ON contracts USING GIN (chapters);

-- 3. 审核风险意见与法务处置表（与合同 1:N 强关联）
CREATE TABLE review_findings (
    id VARCHAR(64) PRIMARY KEY,
    contract_id VARCHAR(64) NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
    clause_id VARCHAR(64) NOT NULL,
    clause_ref VARCHAR(64) NOT NULL,
    chapter_title VARCHAR(160) NOT NULL,
    title VARCHAR(255) NOT NULL,
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('高风险', '中风险', '低风险')),
    risk_tag VARCHAR(32) NOT NULL CHECK (risk_tag IN (
        '合同效力', '格式条款', '主体授权', '关联交易', '合规审查',
        '价款与支付', '交付与验收', '违约责任', '解除与终止', '担保与增信',
        '争议解决', '知识产权与保密', '定义与附件', '文本一致性', '文字与格式'
    )),
    confidence VARCHAR(8) NOT NULL CHECK (confidence IN ('高', '中')),
    is_cross_clause BOOLEAN NOT NULL DEFAULT FALSE,
    is_template_deviation BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE 时批注标【对方修改】
    cross_links JSONB NOT NULL DEFAULT '[]'::jsonb,       -- 对应前端 CrossClauseLink[]
    rule_id VARCHAR(64) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    skill_name VARCHAR(120) NOT NULL,
    rationale TEXT NOT NULL,
    original_quote TEXT NOT NULL,
    suggested_text TEXT NOT NULL,
    disposition VARCHAR(24) NOT NULL DEFAULT '待处置' CHECK (disposition IN ('待处置', '已采纳', '调整后采纳', '不采纳')),
    source VARCHAR(16) NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'manual')), -- 区分 AI 检出与人工漏审补录
    created_by_uid VARCHAR(64) REFERENCES users(uid),
    edited_suggestion TEXT,
    rejection_reason VARCHAR(255),
    reviewer_uid VARCHAR(64) REFERENCES users(uid),
    disposition_at TIMESTAMPTZ,
    sort_order INT NOT NULL DEFAULT 0
);
CREATE INDEX idx_findings_contract ON review_findings(contract_id);

-- 4. 专精 Skill 模块配置表
CREATE TABLE modular_skills (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    role_desc VARCHAR(200) NOT NULL,
    token_budget VARCHAR(64) NOT NULL,
    avg_duration VARCHAR(64) NOT NULL,
    receives_global_skeleton BOOLEAN NOT NULL DEFAULT TRUE,
    covered_chapters VARCHAR(255) NOT NULL,
    prompt_focus TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(64) REFERENCES users(uid),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. 企业审查规则库表（含 pgvector 向量用于 RAG 语义召回）
CREATE TABLE review_rules (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL CHECK (category IN ('采购类', '销售类', '服务类', '保密协议', '数据合规')),
    risk_tag VARCHAR(32) NOT NULL CHECK (risk_tag IN (
        '合同效力', '格式条款', '主体授权', '关联交易', '合规审查',
        '价款与支付', '交付与验收', '违约责任', '解除与终止', '担保与增信',
        '争议解决', '知识产权与保密', '定义与附件', '文本一致性', '文字与格式'
    )),
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('高风险', '中风险', '低风险')),
    hit_count_30d INT NOT NULL DEFAULT 0,
    accept_rate INT NOT NULL DEFAULT 100,
    version VARCHAR(32) NOT NULL DEFAULT 'v1.0',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    basis VARCHAR(255) NOT NULL,
    source_doc_id VARCHAR(64),                            -- 关联 reference_documents(id) 实现制度原文溯源
    standard_text TEXT NOT NULL,
    skill_module VARCHAR(120) NOT NULL,
    embedding vector(1024),                               -- BGE-M3 向量（若使用其他维度可调整）
    updated_by VARCHAR(64) REFERENCES users(uid),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_rules_category_enabled ON review_rules(category, enabled);

-- 6. 候选规则表（由工作台「不采纳」理由聚类产生）
CREATE TABLE candidate_rules (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL,
    source_count INT NOT NULL DEFAULT 1,
    sample_reason TEXT NOT NULL,
    suggested_rule TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT '待确认' CHECK (status IN ('待确认', '已入库', '已忽略')),
    submitted_by VARCHAR(64) REFERENCES users(uid),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. 不可篡改合规审计日志（Append-Only）
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_uid VARCHAR(64) NOT NULL,
    actor_name VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    action VARCHAR(120) NOT NULL,
    target_type VARCHAR(32) NOT NULL CHECK (target_type IN ('user', 'contract', 'rule', 'skill', 'template', 'doc')),
    target_id VARCHAR(128) NOT NULL,
    detail TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. 我方主体主数据表（替代 56 家主体 Markdown，仅用于精确身份匹配，不直接喂入长文）
CREATE TABLE our_parties (
    id VARCHAR(64) PRIMARY KEY,
    company_name VARCHAR(200) UNIQUE NOT NULL,
    credit_code VARCHAR(32) UNIQUE,
    aliases JSONB NOT NULL DEFAULT '[]'::jsonb,           -- 简称 / 曾用名数组
    group_name VARCHAR(120),
    status VARCHAR(32) NOT NULL DEFAULT '已核实' CHECK (status IN ('已核实', '待核实', '已注销')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. 公司标准合同模板表（二进制原件存 MinIO，数据库存索引与预解析章节供 Stage 0.5 Diff）
CREATE TABLE contract_templates (
    id VARCHAR(64) PRIMARY KEY,
    tpl_code VARCHAR(64) UNIQUE NOT NULL,                 -- 如 TPL-CG-001
    title VARCHAR(200) NOT NULL,
    category VARCHAR(32) NOT NULL,
    our_role VARCHAR(64) NOT NULL,                        -- 如 采购方(甲方) / 品牌方(甲方)
    version VARCHAR(32) NOT NULL,
    file_object_key VARCHAR(255) NOT NULL,                -- MinIO 只读桶路径
    file_name VARCHAR(200) NOT NULL,
    chapters_json JSONB NOT NULL DEFAULT '[]'::jsonb,     -- 预解析标准条款，用于比对对方偏离
    summary TEXT NOT NULL,
    updated_by VARCHAR(64) REFERENCES users(uid),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. 只读制度与法规原件库索引表（不直接喂给 AI，供法务在工作台/规则库点击溯源预览）
CREATE TABLE reference_documents (
    id VARCHAR(64) PRIMARY KEY,
    doc_no VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    doc_type VARCHAR(32) NOT NULL CHECK (doc_type IN ('公司制度', '法律法规', '标准范本参考')),
    department VARCHAR(64) NOT NULL,
    version VARCHAR(32) NOT NULL,
    effective_date DATE NOT NULL,
    file_object_key VARCHAR(255) NOT NULL,                -- MinIO 只读桶路径
    file_name VARCHAR(200) NOT NULL,
    excerpt TEXT NOT NULL,                                -- 关键摘要用于快速预览
    uploaded_by VARCHAR(64) REFERENCES users(uid),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 3. RBAC 权限矩阵与 FastAPI 后端校验规范

后端必须通过 `Depends(require_roles([...]))` 强校验所有接口，**禁止仅靠前端隐藏按钮做权限控制**。

| 接口能力 | 业务发起人 (`initiator`) | 法务审核人 (`legal_reviewer`) | 法务主管 (`legal_lead`) | 系统管理员 (`admin`) |
|---|---|---|---|---|
| 注册与登录 | 允许（注册默认获 `initiator`） | 允许 | 允许 | 允许 |
| 上传合同并触发 AI 审查 | 允许 | 允许 | 允许 | **禁止**（职责分离） |
| 查询合同列表 (`GET /contracts`) | **仅 `owner_uid == 本人`** | 跨部门全量 | 跨部门全量 | 跨部门只读 |
| 条款处置（采纳/调整/不采纳） | **禁止 (403)** | 允许（终审前） | 允许（终审前） | **禁止 (403)** |
| 终审放行锁定 (`POST /sign-off`) | **禁止 (403)** | **禁止 (403)** | **允许** | **禁止 (403)** |
| 导出 `.docx` 修订对照稿 | 允许（本人合同） | 允许 | 允许 | **禁止 (403)** |
| 提交「不采纳」候选规则 | **禁止 (403)** | 允许 | 允许 | **禁止 (403)** |
| 审批候选规则 / 新建 / 启停正式规则 | **禁止 (403)** | **禁止 (403)** | **允许** | **禁止 (403)** |
| 专精 Skill 模块开关配置 | **禁止 (403)** | **禁止 (403)** | **禁止 (403)** | **允许** |
| 成员角色审批与全量审计日志 | **禁止 (403)** | **禁止 (403)** | 仅看审计日志 | **允许（审批角色 + 看日志）** |

**状态机锁定约束**：当 `contracts.status == '已完成'` 时，后端对 `PATCH /api/contracts/{id}/findings/{finding_id}` 必须返回 `409 Conflict`（终审已锁定，不可修改）。

---

## 4. FastAPI 核心 API 契约（与前端 TypeScript 类型严格对齐）

> 注意：为无缝兼容现有前端组件，Pydantic 响应建议使用 `alias` 或 camelCase 序列化，或由 `frontend/src/api/` 做字段映射。以下直接给出接口定义：

### 4.1 认证与用户权限
- `POST /api/auth/register`：入参 `{ email, password, displayName, department, requestedRole }`
  - 逻辑：若系统内尚无任何管理员且邮箱匹配环境变量 `BOOTSTRAP_ADMIN_EMAIL`（或首个注册用户开启演示模式），则直接激活为 `admin`；否则 `role='initiator'`，`status='pending_upgrade'`（若申请非 initiator）。返回 `{ accessToken, userProfile }`。
- `POST /api/auth/login`：入参 `{ email, password }` -> 返回 `{ accessToken, userProfile }`。
- `GET /api/auth/me`：返回当前登录 `UserProfile`。
- `GET /api/users`（仅 `admin`）：返回所有成员列表。
- `PATCH /api/users/{uid}/role`（仅 `admin`）：入参 `{ role, status }`，同步写入 `audit_logs`。

### 4.2 合同上传、进度订阅与工作台操作
- `GET /api/contracts?category=&search=`：按当前用户角色过滤返回 `ContractItem[]`（`initiator` 强制加 `WHERE owner_uid = current_user.uid`）。
- `POST /api/contracts/upload`（`multipart/form-data`：`file`, `title`, `counterparty`, `category`, `reviewMode`, `textSource`, `templateId?`）：
  1. 校验文件类型（`.docx`, `.doc`, `.pdf`, `.png`, `.jpg`）与大小（≤ 50MB）。
  2. 计算 SHA256，上传原件至 MinIO。
  3. 创建 `contracts` 记录（`status='审查中'`），投递异步任务到 Worker 队列，立即返回 `{ contractId, status: '审查中' }`。
- `GET /api/contracts/{id}/events`（SSE `text/event-stream`）：实时推送 4 个阶段状态 `{ stage: 1..4, status, message, partialFindingsCount }`。
- `GET /api/contracts/{id}`：返回完整 `ContractItem`（含 `skeleton`、`chapters`、`findings`、`executionStages`、`auditTrail`）。
- `PATCH /api/contracts/{id}/findings/{finding_id}`（`legal_reviewer` / `legal_lead`）：
  - 入参 `{ disposition, editedSuggestion?, rejectionReason? }`。
  - 若 `disposition == '不采纳'` 且存在 `rejectionReason`，自动向 `candidate_rules` 聚合或插入一条待确认候选规则。
  - 若该合同所有 findings 均已非 `'待处置'`，自动更新 `contracts.status = '待终审放行'`。
- `POST /api/contracts/{id}/findings/manual`（`legal_reviewer` / `legal_lead`，终审锁死前可用）：
  - 用于 AI 漏审时人工在只读原件条款上划词/整条补充修订（禁止直接覆盖 `contracts.chapters` 原文）。
  - 入参 `{ clauseId, clauseRef, chapterTitle, title, severity, riskTag, rationale, originalQuote, suggestedText, alsoPromoteToCandidate? }`，落库置 `source='manual'`、`disposition='调整后采纳'`、`rule_id='MANUAL'`，同步写入 `audit_logs`；导出 `.docx` 时与 AI 采纳项统一走 `<w:del>/<w:ins>` + `<w:comment>` 修订留痕。
- `DELETE /api/contracts/{id}/findings/{finding_id}`（`legal_reviewer` / `legal_lead`，终审锁死前仅允许删除 `source='manual'` 记录）。
- `POST /api/contracts/{id}/sign-off`（仅 `legal_lead`）：更新 `status='已完成'`、`final_decision`、`final_approved_by`，写 `audit_logs`。
- `GET /api/contracts/{id}/export-redline`：返回带修订痕迹的 `.docx` 二进制流（若原件为 PDF/图片，则返回对照修订报告 `.docx`）。

### 4.3 规则库、Skill、只读原件库、台账导出与审计
- `GET /api/rules`、`POST /api/rules`（`legal_lead`）、`PATCH /api/rules/{id}`（`legal_lead`，启停或修改）
- `GET /api/candidate-rules`、`POST /api/candidate-rules/{id}/approve`（`legal_lead` 原子事务：标为 `已入库` 并插入 `review_rules`）、`POST /api/candidate-rules/{id}/dismiss`
- `GET /api/skills`、`PATCH /api/skills/{id}`（`admin`）
- `GET /api/templates`、`POST /api/templates`（`legal_lead` / `admin`，上传标准 `.docx` 模板至 MinIO 并预解析 `chapters_json`）
- `GET /api/reference-docs`、`POST /api/reference-docs`（`legal_lead` / `admin`，上传只读制度/法规 PDF 至 MinIO）、`GET /api/reference-docs/{id}/download`（只读预览流）
- `GET /api/our-parties`、`POST /api/our-parties`（`legal_lead` / `admin`）
- `GET /api/reports/ledger`（全角色按 RBAC 隔离：`initiator` 仅看本人）：支持 `search`, `category`, `status`, `text_source`, `risk_filter`, `date_from`, `date_to` 多条件组合筛选、KPI 汇总与分页查询（不拉取 `chapters` 大字段）。
- `GET /api/reports/ledger/export`（全角色按 RBAC 隔离）：复用相同筛选条件，基于 `openpyxl` 流式导出包含「历史审核台账」与「风险条款处置明细」双工作表的 `.xlsx` 文件，并写 `audit_logs`。
- `GET /api/benchmark`（`legal_reviewer` / `legal_lead` / `admin`）：返回 20 份基准评测统计数据
- `GET /api/audit-logs`（`legal_lead` / `admin`）

---

## 5. 多格式文档解析流水线实现规范（`app/services/parser/`）

解析层的唯一目标是：无论上传什么格式，**统一输出标准结构的 `chapters: ContractChapter[]` + 原文全文字符索引**。

1. **Word（`.docx` / `.doc`）**：
   - `.doc` 先调用 `soffice --headless --convert-to docx` 转为 `.docx`。
   - 用 `python-docx` 直接读取段落与样式：
     - 识别 `Heading 1/2` 或正则匹配中文章节号（`^第[一二三四五六七八九十百]+条`、`^\d+\.\d+`）切分出 `ContractChapter` 与 `ContractClause`。
     - 注意处理原生 XML 中的修订痕迹：默认提取“接受修订后正文”（忽略 `<w:del>`，保留 `<w:ins>`）。
     - 遇到 `<w:tbl>` 表格，**序列化为结构化 HTML `<table>`** 保留合并单元格（`colspan`/`rowspan`），嵌入对应条款文本中。
2. **原生电子版 PDF（可提取文本）**：
   - 使用 **`PyMuPDF (fitz)`** 或 **`pdfplumber`** 逐页提取文本块及坐标 `bbox`。
   - 过滤页眉页脚区域（页面顶部 8% 和底部 8% 的重复页码/水印文本）。
   - 使用 `pdfplumber` 提取有框线表格并转为 HTML `<table>`，按阅读顺序合并跨页断句后切分章节。
3. **扫描件 PDF / 图片（`.png`, `.jpg`）**：
   - 当检测到 PDF 单页有效字符数 < 30 时，自动判定为扫描件，走 **`MinerU (Magic-PDF)` 或 `PaddleOCR (PP-StructureV2)`** 流水线：
     - 图像预处理（纠偏 + 红章通道滤除，避免公章遮挡金额与日期）。
     - 版面识别区分标题、正文段落、表格（表格还原为 HTML `<table>`）。
4. **Word 原生红线修订导出（`redline_docx.py`）**：
   - 针对上传原件为 `.docx` 且法务已处置「采纳 / 调整后采纳」的条款，使用 `python-docx` / `lxml` 在原段落精确匹配 `original_quote`，替换为原生 OOXML `<w:del>`（原句删除线）+ `<w:ins>`（修改后文本下划线），并附带 `<w:comment>` 写入法务审核理由与规则编号。

---

## 6. 模块化 AI 审核引擎实现规范（`app/services/ai_pipeline/`）

严格禁止将全篇合同和全部规则塞进单次大 Prompt。Backend Worker 必须按以下 **前置确定性比对（阶段 0.5） + 核心 4 阶段流水线（严格对应 `6+1` 专精 Skill 架构）** 执行（使用 `openai.AsyncOpenAI` 兼容客户端，同时支持内网 vLLM 部署的 `Qwen3-32B` 或外部 `Gemini` API）：

| 流水线阶段 | 调度模块 / 机制 | 核心输入 | 关键输出与下游作用 |
|---|---|---|---|
| **阶段 0.5（前置）** | 纯 Python 确定性预处理（0 Token） | 解析后 `chapters` + `our_parties` + `contract_templates` | 锁定 `our_party_id`；若基于标准模板则用 `difflib` 标注 `diff_changed=True` |
| **阶段 1** | **`sk-1`（必选前置）**：全局骨架、效力初筛与门禁路由 | 前 3 页 + 目录 + 首尾关键页 + 阶段 0.5 结果 | 输出 `GlobalSkeleton` + 主体/名实不符/格式条款初筛意见 + **`detected_gate_packs[]`（决定是否唤醒 `sk-7`）** |
| **阶段 2** | **`sk-2`~`sk-5`（按章并行） + `sk-7`（按需条件唤醒）** | `GlobalSkeleton` + 对应章节（含 `diff_changed`）+ RAG Top-6 规则（`sk-7` 额外挂载专项 `.md` 知识包） | 各维度条款风险意见（普通合同跳过 `sk-7`，0 Token 消耗） |
| **阶段 3** | **`sk-6`（必选归并）**：跨条款一致性与冲突校验 | `GlobalSkeleton` + 阶段 2（含 `sk-7`）抽取的核心承诺节点 | 跨章节逻辑冲突校验结果（`is_cross_clause=true` + `cross_links`） |
| **阶段 4** | 纯 Python 防幻觉硬校验与落库（0 Token） | 阶段 1–3 产出的全部候选意见 + 文档原文全文 | 校验 `original_quote` 存在性（幻觉率 ≤ 1%）与 15 类 `risk_tag`，落库并推 SSE |

### 阶段 0.5：我方主体识别与标准模板文本 Diff（纯 Python 确定性预处理）
- **我方主体匹配**：将解析出的合同当事人与 `our_parties` 表做统一社会信用代码 / 公司全称精确匹配（禁止模糊猜集团关联），锁定我方主体 ID；脱敏合同跳过真实主体校验。
- **我方模板 Diff（仅 `text_source == 'company_template'` 且关联 `template_id` 时触发）**：
  - 使用 Python `difflib` 将来稿 `chapters` 与 `contract_templates.chapters_json` 逐条对比。
  - 被对方增删改的条款标记为 `diff_changed=True`，阶段 2 优先重点审查并在产出 `review_findings` 时置 `is_template_deviation=True`（前端展示 `【对方修改】` 标签）；完全未动的标准条款降级轻量核验，大幅提速并降低误报。

### 阶段 1：全局骨架、效力初筛与专项门禁路由（`sk-1`）
- **输入**：合同前 3 页 + 目录 + 首尾关键页（约 3,000–5,000 字）+ 阶段 0.5 主体匹配结果。
- **任务**：强制 Structured Output（JSON Schema）输出 `GlobalSkeleton` 与路由信号：
  - 提取 `partyA`, `partyB`, `contractAmount`, `term`, `signingLocation`, `keyDefinitions[]`, `coreObligationsSummary`；
  - 初筛主体适格性、越权签章、名实不符与格式条款无效风险；
  - **判定 `detected_gate_packs[]`**：识别合同是否命中专项门禁（如 `VCPE增资`、`股权转让`、`建设工程`、`借贷担保`、`租赁`、`劳动` 等），作为阶段 2 是否唤醒 `sk-7` 的唯一开关。

### 阶段 2：按章动态路由 + 规则 RAG + `4 底座 + 1 专项插件` 并行审查
- **通用分章底座（按章节关键词动态路由，不空跑无关章节）**：
  - `sk-2` 商务、价款与结算专精 Skill（金额、预付、账期、发票、调价、返利）
  - `sk-3` 履约交付、SLA 与解除终止 Skill（交付、验收、SLA 扣减、自动续期、解除与退场清算）
  - `sk-4` 违约责任、担保增信与争议解决 Skill（违约金、赔偿上限、保证/抵押/质押、不可抗力、管辖仲裁）
  - `sk-5` 知识产权、保密与数据合规 Skill（保密期限、IP 归属、数据留存销毁、AI 数据合规）
- **按需唤醒专项包（`sk-7` 条件分支，未命中时 0 Token / 0 耗时跳过）**：
  - 仅当阶段 1 返回 `detected_gate_packs` 非空时，动态挂载对应的轻量 `.md` 门禁知识包与专项规则（例如 VC/PE 对赌回购、建设工程优先受偿与黑白合同），与 `sk-2`~`sk-5` 并行执行。
- **规则过滤 + RAG**：
  - 先按 `contracts.category` 和 `review_rules.enabled = true` 过滤；
  - 对长章内容用 Embedding（`BGE-M3`）检索 `pgvector` Top-6 相关规则，保证每次注入给 Skill 的规则控制在 **4–8 条**。
- **并发执行与强制输出**：使用 `asyncio.Semaphore(5)` 并行调用 LLM，每次请求只带 `[GlobalSkeleton JSON] + [当前章节原文及Diff标记] + [命中的 4–8 条规则 (+ 可选 sk-7 门禁包)]`。每条意见必须返回 `clause_id`, `original_quote`, `severity`, `risk_tag`（15 类枚举）, `confidence`, `is_template_deviation`, `rule_id`, `title`, `rationale`, `suggested_text`。

### 阶段 3：跨条款一致性与冲突校验（`sk-6` 归并校验）
- **输入**：`GlobalSkeleton` + 阶段 2（`sk-2`~`sk-5` 及若触发的 `sk-7`）抽取出的核心承诺节点（付款前提、验收周期、SLA 扣减限制、赔偿上限、解除退场、对赌回购/担保联动等）。
- **任务**：专门检测前后条款逻辑矛盾与兜底架空（例如“第 4.2 条约定不以验收为付款前提”与“第 5.2 条约定 15 日试运行验收”脱钩，或“对赌回购触发条件与股权交割先决条件冲突”）。输出 `is_cross_clause=true` 及 `cross_links` 关联数组。

### 阶段 4：确定性防幻觉校验与入库（0 Token）
- **原文锚点硬校验**：后端用 Python 对阶段 1–3（`sk-1`~`sk-7`）返回的每一条 `original_quote`，在对应 `chapters` 原文中做精确子串匹配（或去空白标点后的模糊匹配，相似度阈值 ≥ 0.90）：
  - 若匹配成功且 `risk_tag` 合法：保留该意见，落库 `review_findings`；
  - 若匹配失败（说明模型编造了原文）：直接拦截丢弃，记录拦截日志，确保**幻觉率 ≤ 1%**。
- **更新状态**：记录耗时、`tool_calls`、Token 消耗与 `execution_stages`，将合同状态置为 `'待人工复核'`，并通过 SSE 推送完成事件，同时触发飞书通知。

---

## 7. 给 Codex 的分步执行指令（建议按 5 个阶段投喂）

为避免上下文过载导致 Codex 遗漏细节，建议将本项目连同本文件交给 Codex 后，分以下 **5 次指令** 推进开发：

1. **指令 1（数据库与 RBAC 底座）**：
   > “请阅读 `DESIGN_SPEC_FOR_CODEX.md` 第 2、3、4 节和 `src/types/`，在 `backend/` 初始化 FastAPI + SQLAlchemy Async + PostgreSQL (`pgvector`) 工程，完成 10 张表的建表与 Alembic 迁移（含 `our_parties`、`contract_templates`、`reference_documents`）、种子数据初始化（含 7 个 `6+1` Skill、10 条基础规则、示例模板与制度文档及管理员账号），并实现 `/api/auth/*`、`/api/users/*` 和完整的 RBAC `require_roles` 权限校验中间件与单元测试。”
2. **指令 2（多格式文档解析、模板 Diff 与文件存储）**：
   > “依据 `DESIGN_SPEC_FOR_CODEX.md` 第 5 节和阶段 0.5，实现 `app/services/parser/`（支持 `.docx` XML 与表格转 HTML、`.doc` 转码、原生 PDF 坐标提取、扫描件 OCR 预留/PaddleOCR 接入），输出严格符合 `ContractChapter[]` 结构的 JSON；并实现我方标准模板预解析入库及 `POST /api/contracts/upload`、`GET/POST /api/templates`、`GET/POST /api/reference-docs`。”
3. **指令 3（`6+1` 模块化 AI 审核引擎与防幻觉校验）**：
   > “依据 `DESIGN_SPEC_FOR_CODEX.md` 第 6 节，使用 `openai.AsyncOpenAI` 实现 阶段 0.5 模板 Diff + 4 阶段模块化审核流水线（阶段 1 全局骨架与效力初筛 -> 阶段 2 规则 RAG 过滤与 `6+1` 专精 Skill 并行审查含 `risk_tag` -> 阶段 3 跨条款冲突校验 -> 阶段 4 原文 `original_quote` 精确匹配防幻觉校验），并通过 SSE `/api/contracts/{id}/events` 实时推送进度。”
4. **指令 4（工作台操作、终审与 Word 红线导出）**：
   > “实现 `PATCH /api/contracts/{id}/findings/{finding_id}`（含「不采纳」自动聚类进 `candidate_rules` 与终审状态锁）、`POST /api/contracts/{id}/sign-off`、`GET /api/contracts/{id}/export-redline`（用 `python-docx`/XML 写入 `<w:ins>/<w:del>` 修订痕迹并支持宋体批注标签），以及规则库、Skill 配置、只读模板/制度库与审计日志 CRUD 接口。”
5. **指令 5（前端对接联调）**：
   > “保留当前 `src/` 全部页面布局与交互设计，移除 Firebase 依赖，修改 `AuthGate.tsx` 为邮箱密码注册/登录，在 `src/api/` 封装对 FastAPI `/api/*` 和 SSE 的调用并更新 `App.tsx`，确保 4 种角色的权限门控、上传解析与模板比对、SSE 进度、工作台红线修订、规则审批、只读原件库预览与报告导出全链路在本地联调跑通。”
