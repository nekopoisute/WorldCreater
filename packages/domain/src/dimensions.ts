export const dimensionGroupCatalog = [
  { id: "world-foundations", label: "世界基底" },
  { id: "order-systems", label: "秩序系统" },
  { id: "life-texture", label: "生活肌理" },
  { id: "conflict-network", label: "冲突网络" },
  { id: "narrative-engine", label: "叙事引擎" }
] as const;

export type DimensionGroupId = (typeof dimensionGroupCatalog)[number]["id"];

export const sharedDimensionTemplateIds = [
  "origin-myth",
  "physical-laws",
  "world-boundary",
  "geographic-frame",
  "era-pressure",
  "power-structure",
  "social-contract",
  "resource-flow",
  "belief-ritual",
  "knowledge-system",
  "settlement-network",
  "livelihood-cycle",
  "language-symbol",
  "craft-technology",
  "ecology-diet",
  "faction-game",
  "identity-friction",
  "taboo-law",
  "hidden-truth",
  "external-pressure",
  "desire-hook",
  "event-trigger",
  "turning-path",
  "wonder-system",
  "ending-pressure"
] as const;

export type DimensionTemplateId = (typeof sharedDimensionTemplateIds)[number];

export const sharedDimensionStructureFieldIds = [
  "thesis",
  "current_conclusion",
  "preconditions",
  "carriers",
  "main_tensions",
  "failure_effects",
  "affects",
  "depends_on",
  "open_points"
] as const;

export type DimensionStructureFieldId =
  (typeof sharedDimensionStructureFieldIds)[number];

export const sharedDimensionStructureTextFieldIds = [
  "thesis",
  "current_conclusion"
] as const;

export const sharedDimensionStructureListFieldIds = [
  "preconditions",
  "carriers",
  "main_tensions",
  "failure_effects",
  "affects",
  "depends_on",
  "open_points"
] as const;

export type DimensionFieldControlType = "text" | "textarea" | "string-list";

export type DimensionFieldDefinition = {
  id: DimensionStructureFieldId;
  label: string;
  hint: string;
  control: DimensionFieldControlType;
};

export const sharedDimensionEssaySectionIds = [
  "definition",
  "operation",
  "exceptions",
  "typical_scenes",
  "misreading",
  "narrative_value"
] as const;

export type DimensionEssaySectionId =
  (typeof sharedDimensionEssaySectionIds)[number];

export type DimensionEssaySectionDefinition = {
  id: DimensionEssaySectionId;
  label: string;
  promptHint: string;
};

export const sharedDimensionEvidenceGroupIds = [
  "direct",
  "indirect",
  "exception"
] as const;

export type DimensionEvidenceGroupId =
  (typeof sharedDimensionEvidenceGroupIds)[number];

export const sharedDimensionEvidenceEntityKindIds = [
  "character",
  "region",
  "faction",
  "event",
  "rule",
  "character-skill",
  "ai-skill"
] as const;

export type DimensionEvidenceEntityKind =
  (typeof sharedDimensionEvidenceEntityKindIds)[number];

export type DimensionEvidenceGroupDefinition = {
  id: DimensionEvidenceGroupId;
  label: string;
  allowedEntityKinds: readonly DimensionEvidenceEntityKind[];
};

export const dimensionFieldCatalog = [
  {
    id: "thesis",
    label: "核心论题",
    hint: "用一句话概括这一维度当前最核心的判断。",
    control: "textarea"
  },
  {
    id: "current_conclusion",
    label: "当前结论",
    hint: "记录团队目前阶段性的结论，后续可随证据迭代。",
    control: "textarea"
  },
  {
    id: "preconditions",
    label: "成立前提",
    hint: "列出这一维度成立必须满足的前提条件。",
    control: "string-list"
  },
  {
    id: "carriers",
    label: "承载载体",
    hint: "列出承载这一维度的组织、制度、地点或媒介。",
    control: "string-list"
  },
  {
    id: "main_tensions",
    label: "主要张力",
    hint: "列出最关键的矛盾、冲突或对立关系。",
    control: "string-list"
  },
  {
    id: "failure_effects",
    label: "失效后果",
    hint: "说明这一维度一旦失效会造成的系统性后果。",
    control: "string-list"
  },
  {
    id: "affects",
    label: "影响维度",
    hint: "选择会被这一维度直接影响的其他维度。",
    control: "string-list"
  },
  {
    id: "depends_on",
    label: "依赖维度",
    hint: "选择这一维度成立所依赖的其他维度。",
    control: "string-list"
  },
  {
    id: "open_points",
    label: "待解问题",
    hint: "保留尚未确认、需要继续调查的问题。",
    control: "string-list"
  }
] as const satisfies readonly DimensionFieldDefinition[];

export const dimensionEssaySectionCatalog = [
  {
    id: "definition",
    label: "定义",
    promptHint: "定义这一维度在本世界中的边界与判断标准。"
  },
  {
    id: "operation",
    label: "运作机制",
    promptHint: "描述它如何在日常与关键节点中真实运作。"
  },
  {
    id: "exceptions",
    label: "例外情况",
    promptHint: "记录哪些角色、地点或条件会形成例外。"
  },
  {
    id: "typical_scenes",
    label: "典型场景",
    promptHint: "写出能直接体现这一维度的情境片段。"
  },
  {
    id: "misreading",
    label: "常见误读",
    promptHint: "说明外来者或其他群体最常见的误解。"
  },
  {
    id: "narrative_value",
    label: "叙事价值",
    promptHint: "解释这一维度如何制造冲突并推动剧情前进。"
  }
] as const satisfies readonly DimensionEssaySectionDefinition[];

const defaultEvidenceAllowedEntityKinds =
  sharedDimensionEvidenceEntityKindIds;

export const dimensionEvidenceGroupCatalog = [
  {
    id: "direct",
    label: "直接证据",
    allowedEntityKinds: defaultEvidenceAllowedEntityKinds
  },
  {
    id: "indirect",
    label: "间接证据",
    allowedEntityKinds: defaultEvidenceAllowedEntityKinds
  },
  {
    id: "exception",
    label: "反例证据",
    allowedEntityKinds: defaultEvidenceAllowedEntityKinds
  }
] as const satisfies readonly DimensionEvidenceGroupDefinition[];

type DimensionLayerEmphasis = "low" | "medium" | "high";

export type DimensionTemplateDefinition = {
  id: DimensionTemplateId;
  title: string;
  groupId: DimensionGroupId;
  groupLabel: string;
  legacyIds: readonly string[];
  emphasis: {
    structure: DimensionLayerEmphasis;
    essay: DimensionLayerEmphasis;
    evidence: DimensionLayerEmphasis;
  };
  structureFields: readonly DimensionStructureFieldId[];
  essaySections: readonly DimensionEssaySectionId[];
  evidenceGroups: readonly DimensionEvidenceGroupId[];
  reviewFocus: readonly string[];
  starterQuestions: readonly string[];
  defaultSections: readonly string[];
};

const defaultEmphasis = {
  structure: "high",
  essay: "medium",
  evidence: "high"
} as const;

const defaultStructureFields = sharedDimensionStructureFieldIds;
const defaultEssaySections = sharedDimensionEssaySectionIds;
const defaultEvidenceGroups = sharedDimensionEvidenceGroupIds;

function groupLabel(groupId: DimensionGroupId): string {
  return dimensionGroupCatalog.find((group) => group.id === groupId)?.label ?? groupId;
}

function defineTemplate(
  id: DimensionTemplateId,
  title: string,
  groupId: DimensionGroupId,
  reviewFocus: string[],
  starterQuestions: string[],
  defaultSections: string[],
  legacyIds: string[] = []
): DimensionTemplateDefinition {
  return {
    id,
    title,
    groupId,
    groupLabel: groupLabel(groupId),
    legacyIds,
    emphasis: defaultEmphasis,
    structureFields: defaultStructureFields,
    essaySections: defaultEssaySections,
    evidenceGroups: defaultEvidenceGroups,
    reviewFocus,
    starterQuestions,
    defaultSections
  };
}

export const dimensionTemplateCatalog = {
  "origin-myth": defineTemplate(
    "origin-myth",
    "起源母题",
    "world-foundations",
    ["起源叙事是否解释当下秩序", "谁在垄断或争夺起源解释权"],
    ["世界最被相信的起源叙事是什么？", "谁在维护或篡改这套起源说法？"],
    ["起源传说", "起源真相"],
    ["myth"]
  ),
  "physical-laws": defineTemplate(
    "physical-laws",
    "物理法则",
    "world-foundations",
    ["规则边界是否可验证", "破例行为是否伴随清晰代价"],
    ["这个世界最重要的底层规则是什么？", "哪些行为会打破常识并带来代价？"],
    ["基本规则", "破例代价"]
  ),
  "world-boundary": defineTemplate(
    "world-boundary",
    "世界边界",
    "world-foundations",
    ["边界定义是否一致", "越界后果是否具备稳定逻辑"],
    ["世界的边界是地理上的，还是认知上的？", "人们最害怕越过哪条边线？"],
    ["边界定义", "越界后果"]
  ),
  "geographic-frame": defineTemplate(
    "geographic-frame",
    "地理骨架",
    "world-foundations",
    ["关键节点是否影响权力与流动", "地理阻隔是否被叙事充分利用"],
    ["哪些地理节点决定了世界格局？", "地理骨架如何影响政治和贸易？"],
    ["关键节点", "流动路线"]
  ),
  "era-pressure": defineTemplate(
    "era-pressure",
    "时代气压",
    "world-foundations",
    ["时代情绪是否能在多个场景里体现", "时代压力是否持续推动决策"],
    ["这个时代最强烈的集体感受是什么？", "哪些旧秩序正在失效？"],
    ["时代情绪", "旧秩序崩塌"]
  ),
  "power-structure": defineTemplate(
    "power-structure",
    "权力结构",
    "order-systems",
    ["权力来源与更替机制是否闭环", "隐性决策链是否有证据支撑"],
    ["最高权力掌握在谁手里？", "谁在台面下真正左右决策？"],
    ["明面权力", "暗面操控"],
    ["hierarchy"]
  ),
  "social-contract": defineTemplate(
    "social-contract",
    "社会契约",
    "order-systems",
    ["义务与权利是否成对出现", "违背契约后的惩罚路径是否清晰"],
    ["普通人为了安全交出了什么？", "什么行为会被视为破坏共同体？"],
    ["义务与权利", "违约惩罚"]
  ),
  "resource-flow": defineTemplate(
    "resource-flow",
    "资源流转",
    "order-systems",
    ["关键资源是否能被追踪", "短缺点是否会引发结构性冲突"],
    ["世界最关键的资源是什么？", "谁控制生产、分配与运输？"],
    ["关键资源", "控制与分配"]
  ),
  "belief-ritual": defineTemplate(
    "belief-ritual",
    "信仰仪式",
    "order-systems",
    ["仪式是否与秩序维护绑定", "异端的定义与处理是否一致"],
    ["人们最常参与的仪式是什么？", "哪些仪式实际上在巩固权力？"],
    ["核心仪式", "异端处理"]
  ),
  "knowledge-system": defineTemplate(
    "knowledge-system",
    "知识体系",
    "order-systems",
    ["知识生产与审查机制是否可见", "禁忌知识泄露是否会改变秩序"],
    ["真正重要的知识掌握在谁手里？", "哪些知识一旦公开会动摇秩序？"],
    ["知识垄断", "禁忌知识"]
  ),
  "settlement-network": defineTemplate(
    "settlement-network",
    "聚落网络",
    "life-texture",
    ["聚落分工是否形成依赖链", "人口流动是否存在长期趋势"],
    ["哪些聚落承担核心功能？", "人口如何在不同区域之间流动？"],
    ["核心聚落", "人口流动"]
  ),
  "livelihood-cycle": defineTemplate(
    "livelihood-cycle",
    "生计循环",
    "life-texture",
    ["日常生计逻辑是否可持续", "关键中断点是否有可观察征候"],
    ["大多数人的一天如何度过？", "什么会打断这套循环并引发危机？"],
    ["日常生计", "危机中断"]
  ),
  "language-symbol": defineTemplate(
    "language-symbol",
    "语言与符号",
    "life-texture",
    ["符号是否清晰区分群体身份", "误读符号是否会触发冲突"],
    ["不同群体如何通过符号识别彼此？", "哪些称谓带有强烈立场？"],
    ["身份符号", "符号冲突"]
  ),
  "craft-technology": defineTemplate(
    "craft-technology",
    "工艺与技术",
    "life-texture",
    ["技术扩散路径是否可解释", "垄断技术是否塑造权力差距"],
    ["最能代表世界水平的工艺是什么？", "高阶技术由谁垄断？"],
    ["代表工艺", "技术垄断"]
  ),
  "ecology-diet": defineTemplate(
    "ecology-diet",
    "生态与饮食",
    "life-texture",
    ["生态约束是否影响文化习惯", "食物链变化是否反馈到社会结构"],
    ["最典型的食物与材料来自哪里？", "什么物种或资源象征这片土地？"],
    ["食物来源", "生态象征"]
  ),
  "faction-game": defineTemplate(
    "faction-game",
    "势力博弈",
    "conflict-network",
    ["主要阵营动机是否彼此牵制", "合作链条是否存在明显薄弱点"],
    ["当前最强的三方势力是谁？", "哪条合作链条最脆弱？"],
    ["主要势力", "脆弱联盟"]
  ),
  "identity-friction": defineTemplate(
    "identity-friction",
    "身份摩擦",
    "conflict-network",
    ["身份标签是否可被操控", "摩擦是否有现实承载者"],
    ["哪些身份标签最容易触发结构性冲突？", "这些摩擦由谁维持、利用或掩盖？"],
    ["身份标签", "摩擦利用"],
    ["class-friction"]
  ),
  "taboo-law": defineTemplate(
    "taboo-law",
    "禁忌与法律",
    "conflict-network",
    ["禁忌与法律边界是否清晰", "越界执行是否具有一致标准"],
    ["最严重的禁忌是什么？", "哪些人可以合法越界？"],
    ["核心禁忌", "越界特权"]
  ),
  "hidden-truth": defineTemplate(
    "hidden-truth",
    "隐秘真相",
    "conflict-network",
    ["真相分层是否清晰", "泄露链路是否足以触发系统震荡"],
    ["这个世界最不能公开的真相是什么？", "真相一旦暴露最先会撕裂什么？"],
    ["真相分层", "泄露后果"]
  ),
  "external-pressure": defineTemplate(
    "external-pressure",
    "外部威胁",
    "conflict-network",
    ["外部威胁是否长期稳定存在", "防御机制是否与现实成本匹配"],
    ["最大的外部威胁来自哪里？", "人们在哪些地方明显低估了危险？"],
    ["威胁来源", "防御盲区"]
  ),
  "desire-hook": defineTemplate(
    "desire-hook",
    "欲望钩子",
    "narrative-engine",
    ["核心欲望是否跨群体传播", "诱因是否能稳定驱动行动"],
    ["角色最常被什么诱导或逼迫行动？", "什么承诺最能驱动冒险？"],
    ["核心诱因", "冒险承诺"]
  ),
  "event-trigger": defineTemplate(
    "event-trigger",
    "事件触发器",
    "narrative-engine",
    ["触发条件是否可观察", "触发后的链式反应是否可复用"],
    ["哪类事件会立刻改写局势？", "谁最擅长利用这些触发器？"],
    ["触发条件", "连锁反应"]
  ),
  "turning-path": defineTemplate(
    "turning-path",
    "转折路径",
    "narrative-engine",
    ["升级与反转节奏是否可预期", "关键节点是否具备决策压力"],
    ["局势从稳定走向失控通常经过哪几步？", "角色最容易在哪个节点被迫选边？"],
    ["失控阶段", "选边节点"]
  ),
  "wonder-system": defineTemplate(
    "wonder-system",
    "奇观系统",
    "narrative-engine",
    ["奇观形成与维持是否有机制", "奇观是否同时带来吸引力和风险"],
    ["如果只展示一个画面，什么最能代表这个世界？", "奇观如何同时制造惊艳与危险？"],
    ["奇观形态", "奇观风险"],
    ["wonder-signature"]
  ),
  "ending-pressure": defineTemplate(
    "ending-pressure",
    "收束压力",
    "narrative-engine",
    ["倒计时机制是否明确", "拖延与引爆双方是否都有行动抓手"],
    ["什么正在逼近终局？", "如果所有人都不行动，会发生什么？"],
    ["终局倒计时", "不行动后果"]
  )
} as const satisfies Record<DimensionTemplateId, DimensionTemplateDefinition>;

export const dimensionTemplateList = Object.values(dimensionTemplateCatalog);

export const dimensionTemplateGroupCatalog = dimensionGroupCatalog.map((group) => ({
  ...group,
  items: dimensionTemplateList.filter((template) => template.groupId === group.id)
}));

export function getDimensionTemplate(
  dimensionId: string
): DimensionTemplateDefinition | undefined {
  const templateById = Object.prototype.hasOwnProperty.call(
    dimensionTemplateCatalog,
    dimensionId
  )
    ? dimensionTemplateCatalog[dimensionId as DimensionTemplateId]
    : undefined;

  return (
    templateById ??
    dimensionTemplateList.find((template) => template.legacyIds.includes(dimensionId))
  );
}
