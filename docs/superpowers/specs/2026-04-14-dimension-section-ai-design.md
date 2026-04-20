# 子版面 AI 生成重构设计

## Context
当前维度子版面的 AI 生成功能效果不对。现状是后端把整个 dimension record 和 sectionId 直接丢给通用 `coWriteDimension`，模型返回格式也不稳定，导致前端经常拿不到可用建议。更重要的是，生成逻辑本身不符合创作场景：它没有明确围绕当前子版面的标题、已有正文、同级版面、证据与引用来做定向补充和纠正。

目标是把它改成一个专门的“子版面 AI 生成器”：当子版面为空时，它能根据上下文起草；当子版面已有内容时，它能在保留核心信息和立场的前提下，做补充、纠错、扩写和结构整理。输出始终是当前子版面的可采纳修订稿。

## Scope
本次只重构“维度子版面 AI 生成”这条链路：
- 不改 structure / essay / evidence 三类 AI 共写流程
- 不改前端交互入口名称（仍然是 `suggestDimensionSection`）
- 不改 AI 建议区的采纳机制

## Problems In Current Design
1. `apps/api/src/routes/worlds.ts` 里 section AI 仍走通用 `coWriteDimension(..., mode: "custom-section")`
2. `packages/llm/src/providers/openai-compatible-adapter.ts` 需要兜底解析不稳定返回，说明协议本身不清晰
3. 模型输入缺少明确上下文整理：没有把“当前 section 是什么、现有正文是什么、其他版面说了什么、有哪些证据和引用”清晰展开
4. 当前生成语义不明确：空白 section 和已有正文 section 没有区分处理策略

## Recommended Architecture

### 1. 新增专门的 section generation 服务
新增一个专门的服务层，例如放在：
- `packages/server/src/section-generation-service.ts`

职责：
- 接收 world / dimension / target section
- 组装 section generation context
- 调用 LLM provider
- 返回稳定的 `section_suggestions` 结果

它不再复用通用 `coWriteDimension` 的 prompt 语义，而是定义一套专门面向 section 的输入输出。

### 2. 明确 section generation context
服务层组装一个结构化上下文对象，至少包含：

```ts
{
  world: {
    id: string,
    title: string,
    summary?: string
  },
  dimension: {
    id: string,
    title: string,
    summary: string
  },
  target_section: {
    id: string,
    title: string,
    body: string,
    pinned: boolean
  },
  sibling_sections: Array<{
    id: string,
    title: string,
    body_excerpt: string
  }>,
  evidence: Array<{
    entity_id: string,
    entity_kind: string,
    group_id: "direct" | "indirect" | "exception",
    title?: string,
    summary?: string,
    reason: string
  }>,
  user_prompt: string
}
```

说明：
- `target_section.body === ""` 时，表示首稿生成
- `target_section.body !== ""` 时，表示修订模式
- `sibling_sections` 用于防止当前版面和其他版面重复、冲突
- `evidence` 需要尽量补上实体标题和摘要，而不仅是 id

### 3. 明确生成规则
新的 section AI 生成规则：

#### 当正文为空
- 根据 section 标题决定写作目标
- 参考维度摘要、其他版面、证据与引用生成首稿
- 输出应可直接作为该 section 的首版正文

#### 当正文非空
- 允许较大幅度重写
- 但必须保留用户原文中的核心信息、立场、事实关系
- AI 负责补充缺失内容、纠正歧义、扩展细节、整理结构
- 输出是“可直接替换当前正文的修订稿”

#### 通用约束
- 只生成当前 section，不触碰其他 section
- 避免与兄弟版面重复
- 优先吸收 evidence / 引用中的具体信息
- 不凭空引入与当前世界设定冲突的新事实
- 如果上下文不足，也要给出一个谨慎、可继续编辑的版本，而不是空返回

### 4. 固定 LLM 输出协议
section 生成器只接受这一种输出：

```json
{
  "section_suggestions": [
    {
      "section_id": "pinned-origin-myth-0",
      "content": "...",
      "reason": "结合当前维度摘要、同级版面和证据，对该子版面进行了起草/修订。"
    }
  ]
}
```

要求：
- 必须只返回一个 suggestion
- `section_id` 必须等于目标 section id
- `content` 必须是正文字符串
- `reason` 用一句话解释这次生成依据了哪些上下文

这样前端 `mergeDimensionSuggestions` 与 `DimensionAiPanel` 不需要任何协议兜底逻辑。

### 5. API 路由调整
`apps/api/src/routes/worlds.ts` 的：
- `POST /api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId`

内部实现改为：
1. 加载 dimension record
2. 找到 target section
3. 调用新的 section generation service
4. 返回标准 `DimensionSuggestionResult`

这样 route 仍保留原 URL，不影响前端调用。

### 6. Provider 层调整
有两种实现路径：

#### 推荐做法
在 `packages/llm` 新增一个专门方法，例如：
- `generateDimensionSection(context)`

优点：
- 语义清晰
- 不再污染 `coWriteDimension`
- prompt 更容易稳定

#### 不推荐做法
继续塞进 `coWriteDimension(mode="custom-section")`

问题：
- 语义会越来越混乱
- 后面继续扩展 structure / essay / evidence 时更难维护

建议采用专门方法。

### 7. Prompt 设计
system prompt 应明确：
- 你是世界观维度写作助手
- 当前任务是生成一个子版面的正文修订稿
- 如果正文为空，则起草首稿
- 如果正文非空，则保留核心信息并补充、纠错、整理
- 优先使用维度摘要、同级版面、证据与引用
- 不要生成其他版面的内容
- 输出必须是严格 JSON，且只能使用 `section_suggestions`

用户消息传入结构化 context JSON，而不是裸 `record`。

### 8. 前端交互保持不变
前端仍然：
- 点击“AI 生成内容”
- 自动保存当前 record
- 请求 `suggestDimensionSection`
- 将结果 merge 到 `llm_workspace.section_suggestions`
- 在 AI 建议区显示并允许采纳

用户感知上不需要学习新交互。

## Files To Change
- `apps/api/src/routes/worlds.ts`
  - section AI route 改用新服务
- `packages/server/src/section-generation-service.ts`（新文件）
  - 组装 context 并调用 LLM
- `packages/server/src/*repository*.ts`
  - 如有需要，补充 evidence 关联实体解析能力
- `packages/llm/src/contracts.ts`
  - 增加专门的 section generation 接口定义
- `packages/llm/src/provider-registry.ts`
  - 新增对应路由
- `packages/llm/src/providers/openai-compatible-adapter.ts`
  - 新增 `generateDimensionSection`，不再依赖 custom-section 兜底解析

## Data Flow After Change
1. 用户点击子版面“AI 生成内容”
2. 前端先保存当前 dimension
3. 前端调用 `suggestDimensionSection(worldId, dimensionId, sectionId)`
4. route 加载 dimension record + target section
5. service 组装 context（摘要、目标版面、兄弟版面、证据、引用、世界信息）
6. provider 用专门 prompt 生成标准 JSON
7. API 返回 `section_suggestions`
8. 前端 merge 到 `llm_workspace`
9. 用户在 AI 建议区点击采纳，替换 section body

## Error Handling
- 找不到 dimension → 404
- 找不到 section → 404
- LLM 返回非 JSON / 空 suggestion → 502，带清晰错误信息
- 如果 evidence 关联实体解析失败，不应阻止生成；只忽略缺失实体的扩展信息
- 若 section 为空且上下文不足，仍应返回一个谨慎草稿，而不是空 suggestions

## Verification
1. 打开一个空白 section，点击“AI 生成内容”，应返回首稿
2. 给 section 手写一段内容，再点“AI 生成内容”，应返回修订稿而不是重复原文
3. 修改兄弟版面内容后再次生成，结果应体现上下文差异
4. 添加 evidence / 引用后再次生成，结果应明显吸收这些信息
5. AI 建议区应只出现当前 section 的 suggestion
6. 采纳 suggestion 后，应正确写回对应 section body
7. 其他 AI 流程（image prompt、run skill、pack graph）不受影响
