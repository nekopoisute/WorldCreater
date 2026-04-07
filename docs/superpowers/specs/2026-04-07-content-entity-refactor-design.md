# Content Entity Refactor Design

日期：2026-04-07  
状态：待审阅  
适用仓库：`D:\WorldCreator\.worktrees\worldbuilding-tool`

## 目标

将当前以通用 `WorldCardRecord` 为中心的内容系统重构为“专用实体 + 公共索引”的体系，优先解决人物档案不能结构化表达、人物技能与 AI 技能混用、删除缺失、引用清理缺失的问题。

本次重构不是 UI 微调，而是内容模型、仓储、引用和页面路由的整体替换。重构完成后：

- 人物档案不再依赖通用 `title + fields` 的弱结构
- 人物技能库和 AI 技能库彻底分离
- 技能、关系、实体引用都进入可追踪和可清理的模型
- 所有实体都具备可验证的删除路径

## 现状问题

当前原型存在以下结构性问题：

- `character` 仍是通用卡片，人物详情页只有少量字段，不能表达完整档案
- 人物主显示名依赖 `title`，而不是明确的 `name`
- 技能库栏目承载的是 AI 技能，不能表达人物技能体系
- 关系网络只是通用引用，缺少专用关系结构
- 没有删除能力，也没有删除后的引用清理
- 内容系统把人物、地区、势力、事件、规则都压成一个通用卡片模型，长期扩展会越来越脆

## 总体方案

采用“双轨迁移”的重构路线：

1. 建立新的专用实体模型和服务层
2. 人物相关页面优先切到新模型
3. 其余内容类型逐步迁移
4. 最后下线旧的通用卡片编辑路径

不采用“一次性大爆炸替换”，以避免同时重写所有内容页面带来的高风险。

## 目标架构

### 专用实体

系统内容拆为以下实体：

- `CharacterProfile`
- `RegionEntity`
- `FactionEntity`
- `EventEntity`
- `RuleEntity`
- `CharacterSkill`
- `AiSkill`

### 公共能力

系统抽出以下公共服务：

- `entity-index`
  - 给所有可引用对象提供统一最小视图
- `reference-service`
  - 统一解析和检索实体引用关系
- `deletion-service`
  - 统一执行删除和引用清理

### 页面层

页面从“通用卡片页”转为“类型专用详情页”：

- 人物档案页
- 人物技能详情页
- AI 技能详情页
- 其他实体详情页后续逐步切换

## 核心数据结构

### CharacterProfile

```ts
type CharacterProfile = {
  id: string
  kind: "character"
  name: string
  summary: string
  status: "draft" | "stable" | "conflicted"
  basics: {
    aliases: string[]
    gender: string
    age: string
    identity: string
    faction_ids: string[]
    origin_region_id: string | null
    race_or_type: string
  }
  appearance: {
    description: string
    body_shape: string
    outfit: string
    signature_items: string[]
    habits: string
  }
  personality: {
    traits: string[]
    core_desire: string
    core_fear: string
    belief: string
    weakness: string
    core_conflict: string
  }
  background: {
    history: string
    key_events: string[]
    trauma_or_turning_points: string[]
    current_position_origin: string
  }
  relationships: Array<{
    target_entity_id: string
    relation_type: string
    attitude: string
    description: string
  }>
  attributes: {
    strength: number
    technique: number
    intelligence: number
    faith: number
    charisma: number
  }
  current_state: {
    physical_state: string
    mental_state: string
    disability_or_abnormality: string
    current_situation: string
  }
  resources: {
    wealth: string
  }
  vitals: {
    hp_current: number
    hp_max: number
    mp_current: number
    mp_max: number
  }
  skills: Array<{
    skill_id: string
    value: number
    description: string
  }>
  created_at: string
  updated_at: string
}
```

约束：

- `name` 是人物唯一展示名
- 不再保留独立的用户可编辑 `title`
- 属性值范围固定 `0-100`
- 生命值、魔法值使用整数
- 关系目标必须是系统内实体
- 技能类别不存于人物技能行，由技能实体提供

### CharacterSkill

```ts
type CharacterSkill = {
  id: string
  kind: "character-skill"
  name: string
  category: string
  description: string
  prerequisites: string
  source: string
  restrictions: string
  created_at: string
  updated_at: string
}
```

设计原因：

- 这是一个独立详情页实体，不是人物卡里的附属字串
- 未来可以继续扩展前置条件、来源、限制条件等规则字段

### AiSkill

AI 技能继续作为独立实体存在，但与人物技能完全隔离：

```ts
type AiSkill = {
  id: string
  kind: "ai-skill"
  title: string
  prompt: string
  output_format: "markdown" | "json"
  updated_at: string
}
```

### EntityIndexEntry

```ts
type EntityIndexEntry = {
  id: string
  kind:
    | "character"
    | "region"
    | "faction"
    | "event"
    | "rule"
    | "character-skill"
    | "ai-skill"
  name: string
  summary: string
  status?: "draft" | "stable" | "conflicted"
}
```

用途：

- 关系网络下拉选择
- 技能引用下拉选择
- 通用索引搜索
- 删除影响分析

## 人物档案页面设计

### 页面原则

- 主标题只显示 `name`
- 不再向用户暴露通用 `title` 字段
- 页面采用“单页结构化档案”，而不是单个大描述框
- 结构化输入和数据可视化并存，但可视化不承担编辑职责

### 页面模块

人物档案固定包含以下模块：

- 基础信息
- 外貌与辨识
- 性格与核心矛盾
- 背景经历
- 关系网络
- 属性值
- 当前状态
- 财富
- 生命值/魔法值
- 技能表

### 布局

第一页两栏：

- 左栏
  - 基础信息
  - 外貌与辨识
- 右栏
  - 属性值输入
  - 只读雷达图
  - 生命值/魔法值
  - 当前状态

第二屏两栏：

- 左栏
  - 性格与核心矛盾
  - 背景经历
- 右栏
  - 关系网络

底部整宽：

- 技能表

### 属性值与雷达图

属性项固定为：

- 力量
- 技巧
- 智力
- 信仰
- 魅力

规则：

- 每项为 `0-100`
- 雷达图只展示，不支持拖拽编辑
- 实际编辑通过数值输入框完成

### 关系网络

关系网络行结构：

- 关联对象
- 关系类型
- 当前态度
- 说明

规则：

- 关联对象必须从系统索引中选择
- 允许关联任意系统实体
  - 人物
  - 势力
  - 地区
  - 事件
  - 规则
- 删除被关联对象时，对应关系整行删除

### 技能表

技能表每行结构：

- 技能名
- 技能类别
- 数值 `0-100`
- 说明

规则：

- 技能名必须从人物技能库选择
- 技能类别自动从 `CharacterSkill.category` 带出
- 人物卡中不能覆盖修改技能类别
- 删除人物技能时，所有人物档案中引用该技能的整行直接删除

## 人物技能库与 AI 技能库

### 栏目拆分

现有“技能库”拆成两个独立栏目：

- 人物技能库
- AI 技能库

### 人物技能库

人物技能库提供：

- 列表页
- 新建入口
- 技能详情页
- 编辑
- 删除

详情页字段：

- 名称
- 技能类别
- 说明
- 前置条件
- 来源
- 限制条件

### AI 技能库

AI 技能库保留当前职责：

- 用于 AI 生成和补全
- 不与人物档案技能系统共享数据

## 删除系统

### 删除覆盖范围

删除能力覆盖以下对象：

- 人物
- 地区
- 势力
- 事件
- 规则
- 人物技能
- AI 技能

### 删除行为

统一通过 `deletion-service` 执行，并返回影响摘要。

#### 删除人物技能

- 删除技能实体本身
- 扫描所有人物档案
- 删除所有引用该技能的技能表整行

#### 删除普通实体

- 删除实体本身
- 扫描所有人物档案
- 删除 `relationships` 中所有指向该实体的整行

#### 删除 AI 技能

- 删除技能本体
- 不影响人物档案

### 删除前反馈

删除确认弹窗或接口返回中应包含：

- 将删除的实体名称
- 将清理的关系条数
- 将清理的技能引用条数

## 仓储与目录结构

建议新增专用仓储目录：

- `characters/`
- `regions/`
- `factions/`
- `events/`
- `rules/`
- `character-skills/`
- `ai-skills/`
- `indexes/`

对应服务层：

- `character-repository`
- `character-skill-repository`
- `ai-skill-repository`
- `entity-index-service`
- `deletion-service`

## 迁移策略

### 路线

采用三步迁移：

1. 新实体模型和 API 先落地
2. 人物相关页面先切换到新模型
3. 其他内容类型后续迁移并逐步移除旧通用卡片页

### 旧人物卡处理

用户已明确要求：

- 不做 `title -> name` 的自动显示兜底
- `name` 为空就按空处理

因此迁移脚本规则为：

- 旧 `character` 卡转换为 `CharacterProfile`
- 不自动把旧 `title` 视为 `name`
- 缺失 `name` 的人物进入待补全状态

### 双轨期间约束

- 新人物页面只读写新实体
- 旧通用卡片页不再承担人物编辑职责
- 旧通用人物卡仅作为迁移输入，不作为长期真实来源

## 最小实施顺序

### 阶段 1：底座

- 新 domain schema
- 新 repository
- 新索引服务
- 新删除服务

### 阶段 2：人物纵向切片

- 人物列表页
- 人物档案详情页
- 结构化人物编辑器
- 属性雷达图
- 关系网络编辑器
- 技能表与人物技能库引用

### 阶段 3：人物技能库

- 人物技能库列表页
- 人物技能详情页
- 新建/编辑/删除

### 阶段 4：AI 技能库拆分

- AI 技能列表和详情维持独立
- UI 文案与导航改为“AI 技能库”

### 阶段 5：删除系统接入所有实体

- 删除 API
- 删除确认
- 引用清理
- 删除后刷新索引

### 阶段 6：迁移和旧路径下线

- 迁移脚本
- 迁移验证
- 旧人物编辑入口下线

## 测试策略

### Domain

- `CharacterProfile` schema 校验
- `CharacterSkill` schema 校验
- 删除规则相关输入输出校验

### Server

- repository 增删改查
- 索引结果正确
- 删除后技能引用清理
- 删除后关系引用清理

### Web

- 人物档案表单渲染
- 姓名作为主标题显示
- 属性输入与雷达图联动
- 人物技能选择和类别自动带出
- 删除技能后技能行消失
- 删除关联对象后关系行消失

### Migration

- 旧人物卡到新人物实体的转换
- 缺失 `name` 时保持为空
- 双轨切换期间新旧数据不串写

## 风险与边界

### 主要风险

- 双轨期间新旧模型并存，容易出现数据来源混乱
- 删除能力接入所有实体后，引用清理逻辑必须严格可测试
- 索引服务一旦设计不清，会反过来影响关系和技能选择体验

### 明确不在本次设计内

- 战斗计算或数值检定系统
- 技能熟练度派生规则
- 关系图可视化画布
- 自动从旧 `title` 推断 `name`

## 决策摘要

- 内容系统确认为重构项目，不做局部修补
- 采用双轨迁移，不走一次性大爆炸替换
- 人物档案改为专用实体 `CharacterProfile`
- 人物主显示名只认 `name`
- 人物技能库和 AI 技能库拆分
- 人物技能采用独立详情页实体 `CharacterSkill`
- 技能类别只在人物技能实体维护，人物卡中只读展示
- 关系网络允许关联任意系统实体
- 删除人物技能时，人物档案中对应技能整行删除
- 删除普通实体时，人物关系网络中对应关系整行删除
- 删除能力覆盖所有实体
