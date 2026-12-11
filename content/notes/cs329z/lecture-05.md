---
title: Frameworks & Orchestration：怎么把模型、工具和数据组织成可靠的系统
lecture: 5
---

## 1. 从 building agents 到 engineering agents

:::outline
1. 核心问题 - 把 LLM、工具、数据和业务逻辑组织成可执行、可评估、可恢复、可优化的系统
2. AI engineering 三大支柱
   1. Data - 学习和评估的依据：标注数据、demonstrations、rollouts、人工反馈
   2. System / Model - 实际完成任务的系统：LLM、RAG、tools、workflow、harness
   3. Evaluation + Metric - 判断表现的依据：准确率、exact match、LLM-as-judge、成本、延迟
   4. 工程循环：build → run → evaluate → improve → 再运行
   5. 自动优化器通常是在给定数据和指标下，优化系统中的某一部分
3. Model、workflow、agent 的区别 - 看控制流由谁决定，不看调用了几次 LLM
   1. Model - 外部程序调用模型完成单项任务，例：提取合同日期
   2. Workflow - 开发者预先定义执行路径，例：解析合同 → 提取字段 → 核对授权 → 生成报告
   3. Agent - 模型根据中间结果决定下一步，例：自己决定要不要继续检索、用哪个工具
   4. Workflow 里可以有局部 agent；agent 的自主性也可以被程序规则约束
4. 本课各技术分别解决什么
   1. DSPy - 怎么组织和优化 LLM 调用
   2. LangGraph - 怎么管理执行流程和状态
   3. Agent harness - 怎么让模型在实际环境里持续执行任务
   4. Temporal - 怎么处理中断、重试和恢复
   5. MLflow / LangSmith / Langfuse - 怎么观察和评估系统表现
   6. 框架封装了底层实现，复杂性仍然在；HW1 的手写代码就是这些机制的手动版
:::

## 2. DSPy：programming, not prompting

:::outline
1. DSPy - 把 LLM 调用变成可组合、可评估、可优化的程序模块，prompt 的构造交给框架
2. 三个核心抽象
   1. Signature - 做什么：定义输入和输出，例：`email -> category, reason`
      - Typed signature 规定字段类型，例：category 只能是 urgent / normal / ignore；缺失字段允许返回 `None`，避免模型硬编
      - 结构正确只保证格式：日期格式合法，内容仍可能和原文不符；模型自报的 confidence 也没有校准
   2. Module - 怎么做：组合模型调用和程序逻辑
   3. Optimizer - 怎么做得更好：根据数据和 metric 改进指令或权重
3. 常用 modules
   1. Predict - 直接生成目标字段
   2. ChainOfThought - 先输出推理字段再给结果，不一定要两次调用
   3. BestOfN - 生成多个候选，按评价选最好的
   4. ReAct - 模型动态选工具，根据返回结果继续决策
   5. RLM - 用代码探索长上下文，必要时调用子模型
   6. Custom module - 把多次模型调用、工具和 Python 逻辑组合起来
4. 课件的日历案例
   1. 流程：邮件 → LLM 提取日程 → Python 检查必要字段 → 字段齐全才让 LLM 选图标 → 写入日历
   2. 这是 workflow：路径由程序预先定义；检查字段为空用 Python 就够，不需要再调 LLM
   3. 如果让模型自己决定查询、创建还是修改日程，就更接近 agent
5. GEPA（Genetic-Pareto）- 用运行结果和评价反馈自动搜索更好的指令
   1. 流程：标注数据 + 当前 prompt → target LM 执行 → evaluator 给分数和文字反馈 → reflection LM 分析错误、提出候选指令 → GEPA 测试比较后继续迭代
   2. Target LM - 真正执行任务的模型
   3. Reflection LM - 分析错误、提修改建议，可以用更强的模型
   4. Score 判断好不好，textual feedback 说明错在哪
   5. 课件实验：50 封标注邮件，30 封优化、20 封测试；日期、开始时间、时长全对才得 1 分
      - GPT-5.4-nano（参考）：20/20
      - Gemma 3 12B 优化前：11/20；GEPA 优化后：20/20
      - 只改指令、不更新权重；预算 100 次 metric calls
   6. 意义：特定任务上，便宜的模型优化后也可能够用
      - Cons：样本小、任务简单，不能推出两个模型通用能力相同；实际要有独立测试集，防止过拟合
6. RAG、ReAct、RLM 的关系
   1. RAG - 检索相关片段交给模型读（给模型找资料）
   2. ReAct - reasoning → action → observation 循环（模型自己决定下一步）
   3. RLM（Recursive Language Models）- 长上下文放在 REPL 里当数据，root LLM 写代码查看、筛选、切分、统计，必要时调用 sub-LM，再整合结果
      - 主模型可以反复探索；子模型不一定更小，也可以不调用；单次调用仍受 context window 限制
   4. Agentic RAG 也能自主规划检索；RLM 的特点是程序化探索和子调用；三者可以组合
:::

## 3. LangGraph：可执行的流程图

:::outline
1. LangGraph - 用图组织执行流程，能实际运行并管理状态、分支和循环
2. 核心抽象
   1. State - 共享工作空间，保存任务的中间数据
      - 和 context window 是两回事：每次 LLM 调用只读需要的字段；不配置持久化就不会永久保存
   2. Node - 读取 state、返回更新的可执行单元：Python 函数、LLM、retriever、tool 或子流程
   3. Edge - 决定节点执行顺序
   4. Conditional edge - 根据条件选下一步，可以是 Python 规则，也可以按模型输出路由
   5. Graph runtime - 执行图并管理状态更新
   6. Checkpointer - 可配置的状态持久化，支持恢复
3. 日历案例：`START → extract`，无有效日程则 `END`；有则 `pick_emoji → add_to_calendar → END`
   - 有条件分支，仍然是 workflow
4. `create_agent()` - LangChain 在 LangGraph 上构建 agent loop：LLM → 请求工具 → tools 返回结果 → LLM 继续决策，直到不需要工具或达到终止条件
5. DSPy vs LangGraph
   1. 核心抽象：signature / module / optimizer vs state / node / edge
   2. 关注点：模型程序及其优化 vs 执行流程和状态
   3. 组织方式：组合模块，用 Python 控制逻辑 vs 显式定义图
   4. 功能有重叠，都能搭 workflow 和 agent；可以把 GEPA 优化过的 DSPy module 放进 LangGraph 的 node
6. HW1 对照
   1. `adapters.py` 的邮件分类和输出解析 ≈ DSPy 封装的部分职责
   2. Daily Digest Pipeline 的分类、验证、筛选、摘要 ≈ LangGraph 的节点和顺序
:::

## 4. Agent harness：模型外部的运行系统

:::outline
1. Harness - 协调模型、工具、上下文、记忆、执行环境和终止条件；可以用 DSPy 或 LangGraph 搭，也可以用现成的
2. 课件里的四个开源 harness
   1. Mini SWE-Agent - 只有 Bash；线性消息历史；每条命令独立执行
      - 独立 shell 不保留 `cd` 和环境变量，磁盘上的文件修改会保留
   2. OpenHands - 事件式历史；持久终端保留工作目录和环境变量；检测到重复相同操作和结果时判定卡死
   3. Pi Agent - Read / Write / Edit / Bash 四个工具；简短系统指令；树状历史；权限沿用启动进程
      - 树状历史像 git branch：从旧消息开新分支，已改的文件和外部数据库不会跟着恢复
   4. OpenClaw - heartbeat 定时唤醒；长期运行的 gateway；Markdown 身份文件；定期整合记忆
      - 能“主动”运行，是外部调度定时启动 agent
3. Harness tax - 同一个模型，换 harness 结果就不同
   1. 工具定义、系统指令、上下文构造和执行环境都会影响成功率、成本、延迟
   2. Terminal-Bench 2，同为 Claude Haiku 4.5
      - Pi：47.8%，每次 rollout $0.25
      - Claude Code：41.1%，$0.25
      - Codex CLI：31.1%，$0.21
   3. 说明优化 harness 也能改善系统；不代表 Pi 在所有任务上都更好
4. Meta-Harness - 自动搜索更好的 harness 代码（GEPA 改指令，它改运行代码）
   1. 流程：历史候选代码 + 执行轨迹 + 分数 → 优化 agent 提出新 harness → 测试评分 → 继续搜索
   2. 结果：文本分类上，4 次候选评估就达到次优方法的最终准确率；TerminalBench-2 上 37.6%，Claude Code 27.5%
      - 和上面 harness tax 的实验设置不同，绝对分数不能直接比
   3. 企业应用要限制优化范围：权限检查、人工审核、审计规则不能为了分数被自动删掉
:::

## 5. Temporal：durable execution

:::outline
1. Temporal - 持久化工作流执行平台：管理调度、执行历史、计时器、重试和恢复
2. 为什么需要：任务越来越长
   1. METR time horizon：50% time horizon 为 4 小时，指人类专家约需 4 小时的任务，agent 成功概率约 50%
3. 核心组件
   1. Client - 发起 workflow、查询状态
   2. Temporal Server - 管理执行历史、任务调度和计时器
   3. Workflow - 任务的控制逻辑
   4. Activity - 可独立调度的具体操作，如 LLM 调用、数据库查询；类似 LangGraph node，但强调超时、重试和结果记录
   5. Worker - 真正运行 workflow 和 activity 代码的进程
   6. Task queue - 分发任务
   7. Event history - 持久化关键事件和已完成 activity 的结果
4. Replay 重放 - 用历史记录重建执行状态
   1. 例：A 成功 → B 成功 → worker 崩溃；恢复后重放 workflow，复用 A、B 的结果，从 C 继续
   2. Determinism：重放同一历史要产生相同的命令序列，所以 LLM、随机数、外部 API 都要放进 activity
5. 三个机制
   1. Retry policy - 按策略重试失败的 activity，不必重跑整个 workflow；例：选图标前两次失败，第三次成功
   2. Durable timer - 等待由 server 管理，worker 不用一直在线；例：20 秒等待中停掉再恢复 worker，任务继续完成，日历没有重复写入
   3. Signal - 向运行中的 workflow 发送外部信息，如人工审核意见；什么时候处理由业务逻辑决定
   4. Worker 离线时，server 仍保留状态、继续计时；但没有 worker 就没法执行新代码
6. Idempotency 幂等性 - 同一操作执行一次或多次，最终效果相同
   1. 幂等：把授权状态设为 `revoked`；不幂等：余额加 100 元
   2. 问题：付款成功后 worker 崩溃，Temporal 没收到完成记录，可能再付一次
   3. 解决：唯一 idempotency key，由付款系统或数据库识别重复请求
   4. Temporal 负责可靠调度和重试；外部操作只发生一次、LLM 判断是否正确，要自己保证
7. 类比 Codex 的使用体验（只是类比，不代表它内部用了 Temporal）
   1. 某个脚本报错后只重跑它 ≈ activity 级重试
   2. 读报错、改代码再运行 ≈ agentic recovery，模型在调整策略
   3. 执行中途补充要求 ≈ signal
8. LangGraph vs Temporal
   1. LangGraph 管流程怎么走，Temporal 管执行怎么可靠和恢复；功能有重叠，不必强行组合
   2. 把整个 LangGraph 包成一个 activity，重试边界就是整张图；要独立恢复子步骤，得拆细 activity 或用图自己的持久化
:::

## 6. Observability & telemetry

:::outline
1. 五个相关概念
   1. Telemetry 遥测 - 怎么收集、传输运行数据
   2. Observability 可观测性 - 系统内部发生了什么
   3. Monitoring 监控 - 指标是否异常
   4. Evaluation 评估 - 任务做得好不好
   5. Optimization 优化 - 怎么改善
2. Trace 和 span
   1. Trace - 一次完整请求的执行轨迹
   2. Span - 其中的一项操作，如一次 LLM 调用、检索、数据库查询；可以多层嵌套
   3. 用法：看每个 span 的输入、输出、耗时、错误和状态变化，定位根因
      - 例：最终报告出错，trace 显示 retriever 漏了关键文档，后面的模型只是基于不完整证据作答 → 先修检索，而不是换最后一个 LLM
3. 平台（功能有重叠）
   1. MLflow - 实验管理、版本比较、运行追踪
   2. LangSmith - LLM 应用追踪、调试、评估
   3. Langfuse - LLM 可观测性：token、成本、延迟、评分监控
   4. 平台可以承载 evaluator，评价标准仍要自己定义
4. 常见运行指标
   1. Cost、token usage、error rate、latency、throughput
   2. P50 是中位数延迟；P95 是 95% 请求在此时间内完成；P99 看极端尾部
   3. 平均延迟会掩盖少数严重超时
5. Temporal 的 event history 服务于恢复执行；observability trace 服务于监控和诊断
:::

## 7. Best practices & challenges

:::outline
1. 四项工程原则
   1. Keep it simple - 普通代码能解决就不用 LLM；一次调用够就不搭 workflow；固定流程够就不加自主性
   2. Design for failure - 记录运行信息，设超时、重试上限、执行预算，提供恢复机制
   3. Run evaluations - 按质量、成本、延迟和业务风险做架构决策；测代表性任务、边界情况和失败场景
   4. Understand the internals - 框架隐藏细节，也带来外部依赖、维护成本和调试难度
2. 累积错误
   1. 例：8 个必需步骤各 98% 成功，全部成功 = `0.98^8 ≈ 85%`
   2. 这是简化模型；加入验证和恢复步骤可以提高整体成功率
3. Shepherd - 用 meta-agent 观察、干预、回退和分叉其他 agent 的执行轨迹
   1. 对比
      - Pi 树状历史：管会话历史，从旧消息开新路径
      - Temporal replay：管持久化执行历史，恢复原任务
      - Shepherd revert / fork：管执行轨迹和受管理环境，回退并探索不同路径
   2. 已经发出的邮件、完成的付款等现实副作用不一定能回退
   3. 研究应用：多 agent 运行时干预、反事实优化、树状强化学习
4. Custom domain eval 领域评估
   1. 问题：通用 coding benchmark 代表不了具体业务能力
   2. 解决：用自己业务的标注数据建测试集，覆盖正常情况、边界情况、字段缺失、证据冲突和异常恢复
   3. 指标：字段准确率、错误批准率、错误拒绝率、证据准确率、规则遵循、pass^k、成本、延迟
   4. 高风险错误单独设安全门槛
:::

## 8. 总结

| 技术 | 一句话记忆 |
| --- | --- |
| DSPy | 模型任务怎么做得更好 |
| LangGraph | 整个任务怎么走 |
| Harness | 模型怎么在环境里实际工作 |
| Temporal | 执行中断后怎么继续 |
| Observability | 哪里出错、为什么出错 |
| Evaluation | 系统做得对不对 |
| Optimizer | 怎么用评价结果改善系统 |

L3 解决知识获取，L4 解决外部工具调用，L5 解决怎么把这些能力组织成可靠、可评估、可优化的系统。一个项目不需要用上所有框架：先用简单方案建基线，用真实评估找到问题，再决定要不要加复杂度。

参考：[课程代码与 notebook](https://github.com/cs329z/lecture5-frameworks) · [GEPA](https://arxiv.org/abs/2507.19457) · [ReAct](https://arxiv.org/abs/2210.03629) · [Recursive Language Models](https://arxiv.org/abs/2512.24601) · [Harness Tax](https://arena.ai/blog/coding-agents-harness-tax) · [Meta-Harness](https://arxiv.org/abs/2603.28052) · [METR Time Horizons](https://metr.org/time-horizons/) · [Shepherd](https://arxiv.org/abs/2605.10913)
