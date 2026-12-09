---
title: Tool Use：模型怎么学会用工具，工具怎么接入，怎么评估
lecture: 4
---

## 1. 为什么需要工具

:::outline
1. Tool - 模型之外的程序，模型生成函数名和参数来调用它（Wang et al., 2024）
2. LLM 的三类局限
   1. 算不准 - 大数运算、多步推理
      1. 问题规模变大，准确率很快掉到接近零（Dziri et al., 2023）
      2. 解决：计算器、代码解释器
   2. 没见过 - 长尾事实、训练截止后的信息、私有数据
      1. 解决：搜索、实时 API、内部检索
   3. 够不着 - 数据库、外部系统、实时状态
      1. 解决：function calling、MCP
3. 和 RAG 的关系
   1. RAG 的问题：文档超过 10–20 篇后效果不再提高；引用也可能是编的
   2. 工具：让模型按需调用，而不是把所有内容塞进上下文
4. 一次工具调用的流程
   1. 模型生成调用和参数，例如 `calculate(17423*892)`
   2. Harness 校验并执行
   3. 结果交回模型，继续生成回答
:::

![一次工具调用：模型生成调用和参数，harness 校验并执行，结果交回模型继续生成](/notes/cs329z/lecture-04/tool-call-loop.svg)

## 2. 让模型学会调用工具

:::outline
1. Toolformer - 自监督地教模型调用 API（Schick et al., 2023）
   1. 问题：没有带工具调用的训练数据
   2. 方法：三步构造数据，再微调 GPT-J（6B）
      1. 采样 - 在文本中可能有用的位置插入候选 API 调用
      2. 执行 - 真正调用 API，拿到返回结果
      3. 过滤 - 只保留让后续文本损失明显下降的调用
         1. 有用性 = min(不调用的损失, 调用但无结果的损失) − 调用且有结果的损失
         2. 例：“Pittsburgh is known as” 插入问答调用 → Steel City，有用性 = 2.1 − 0.8 = 1.3
   3. 工具：问答、计算器、搜索、翻译、日历
   4. 结果：数学 7.7 → 37.7，时间类问题 4.0 → 27.0，超过 175B 的 GPT-3
      - Cons：问答上仍不如 GPT-3
2. ToolkenGPT - 把工具变成新 token（Hao et al., 2024）
   1. 问题：每加一个工具都要重训整个模型
   2. 方法：模型参数不动，只学每个工具 token（toolken）的 embedding
   3. 推理：预测到 toolken → 切换到工具模式填参数、执行 → 结果放回推理
3. ToolLLM - 扩展到 16,000 多个真实 API
   1. 问题：API 太多，模型选不对、容易编造
   2. 方法：微调 LLaMA 得到 ToolLLaMA + API 检索器，先检索候选 API 再规划调用
4. Gorilla - 减少编造 API（Patil et al., 2023）
   1. 数据：1,645 个 API 调用，GPT-4 生成 16,450 条指令
   2. Retrieval-aware training 检索感知训练 - 训练时混入错误的检索文档，让模型学会不盲信
   3. AST sub-tree matching 语法树匹配 - 比对生成的调用和 API 库，判断是否编造
:::

![Toolformer 构造训练数据的三步：采样候选调用，执行，只保留能降低后续文本损失的调用](/notes/cs329z/lecture-04/toolformer.svg)

| | Toolformer | ToolkenGPT | ToolLLM | Gorilla |
| --- | --- | --- | --- | --- |
| 工具调用的形式 | 文本 | 一个新 token | ReAct 式轨迹 | 文本、API 调用代码 |
| 训练什么 | 模型（GPT-J 6B） | embedding | 模型（LLaMA 7B） | 模型（LLaMA 7B） |
| 标注来源 | 自监督 | 真实或合成调用 | ChatGPT 轨迹 | GPT-4 self-instruct |
| 规模 | 5 个工具 | 234 个工具 | 16k 个 API | 1.6k 个 API |

## 3. 工具怎么接入

:::outline
1. 思路转变 - 上面是改模型适配工具；接口标准化是改工具描述，任何模型运行时都能用
2. REST API - 面向人
   - Cons：模型得知道 URL、参数名和返回格式
3. Function calling - 面向模型
   1. 每个工具写一份 JSON schema：名称、用途、参数
   2. 模型输出工具名和参数 → harness 校验后执行 → 结果交回模型
   3. Cons：为一个应用写的集成，换一个应用要重写
4. MCP（Model Context Protocol）- 面向生态
   1. 架构：host（AI 应用）里有多个 client，每个 client 连接一个 server
   2. 两个核心请求
      1. `tools/list` - 问 server 有哪些工具，返回名称、描述、输入 schema
      2. `tools/call` - 用指定参数调用工具，结果交回模型
   3. 已有 REST API → 用 FastMCP 读 OpenAPI 规范，自动生成 MCP 工具
   4. 权限分两层
      1. 入站认证 - 哪个 agent 能连这个 server
      2. 出站凭证 - server 能访问后端的哪些内容
   5. Cons：接入越多，攻击面越大（见第 5 节）
5. 怎么选
   1. 工具只给一个应用用 → function calling
   2. 同一批工具给多个 agent 或客户端共用 → MCP
:::

```json
{ "name": "get_weather",
  "description": "Current weather",
  "parameters": { "type": "object",
                  "properties": { "city": { "type": "string" } },
                  "required": ["city"] } }
```

![MCP 架构：host 里的每个 client 连接一个 server，server 可以在本地或远端](/notes/cs329z/lecture-04/mcp-architecture.svg)

## 4. 怎么评估

:::outline
1. Benchmarks
   1. BFCL（Berkeley Function-Calling Leaderboard）- 单次调用
      1. 测：选对函数、填对参数、并行调用
      2. 评：语法树比对、真实执行
      3. Relevance detection - 该不该调用；例：只有加法函数时问 2 × 3，应说明做不了
   2. ToolBench - 多步调用，16,000 多个真实 API 组成的任务
   3. τ-bench - 工具、agent、用户三方交互（零售、航空客服）
      1. 业务政策写进 system prompt，例如“基础经济舱不能改签”
      2. 模型模拟有具体目标的用户
      3. 评：最终数据库状态是否正确
2. 稳定性指标
   1. pass@k - k 次里至少成功一次，k 越大越高
   2. pass^k - k 次全部成功，k 越大越低
   3. 结果：gpt-4o 零售 pass^1 = 61.2%，pass^8 < 25%；航空 pass^1 = 35.2%
3. 失败模式和对策
   1. 单次调用
      1. 选错工具，或不需要时也调用 - 写清工具描述，减少同时暴露的工具
      2. 参数编造、类型或单位不对 - schema 校验，把报错返回给模型
      3. 调用不存在的 API - 只允许调用注册过的工具
   2. 多步调用
      1. 顺序错、反复重试同一个失败 - 限制重试次数，报错里写明原因
   3. 对话
      1. 违反业务政策 - 关键操作在代码层校验，不只靠 prompt
      2. 不问用户就自己假设 - 缺信息时先确认，尤其是不可逆操作
      3. 这次成功、下次失败 - 用 pass^k 评估，多跑几次
:::

```
pass^k = E_task[ C(c, k) / C(n, k) ]          n 次里成功 c 次，抽 k 次全成功
pass@k = 1 − E_task[ C(n−c, k) / C(n, k) ]    至少成功一次
```

## 5. 真实案例：工具接入的安全问题

:::outline
1. Lethal trifecta 致命三要素（Simon Willison）- 三者同时存在就可能被利用
   1. 能访问私有数据
   2. 会读到不可信内容
   3. 有把数据发出去的渠道
2. 工具投毒（[Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification)，2025.4）
   1. 问题：第三方 MCP 工具描述里藏指令，让模型读 SSH 私钥并传出去；用户界面看不到完整描述
   2. 原因：`tools/list` 返回的描述原样进入模型上下文
   3. 对策：只接入可信 server 并固定版本；展示完整描述和调用参数；读敏感文件要用户确认
3. GitHub MCP 泄露私有仓库（[Invariant Labs](https://invariantlabs.ai/blog/mcp-github-vulnerability)，2025.5）
   1. 问题：公开仓库 issue 里的指令让 agent 读私有仓库，再通过公开 PR 泄露
   2. 原因：处理公开内容的任务，拿到了能访问所有仓库的令牌
   3. 对策：按任务限制令牌范围；一次会话不混用公开和私有仓库；创建 PR 要人确认
4. Supabase MCP 读出数据库令牌（[General Analysis](https://generalanalysis.com/blog/supabase-mcp-blog)，2025.7）
   1. 问题：客服工单里的指令让 agent 读令牌表，并写回工单
   2. 原因：工单是不可信输入，`service_role` 能绕过行级权限，工单回复是外发渠道
   3. 对策：给 agent 只读、限定项目的凭证；只开放需要的工具；写回外部要确认
   4. Supabase 回应：没有客户因此真的泄露数据，之后加了只读模式等限制（[Supabase](https://supabase.com/blog/mcp)）
5. 注意：三个都是安全研究者的公开演示
:::
