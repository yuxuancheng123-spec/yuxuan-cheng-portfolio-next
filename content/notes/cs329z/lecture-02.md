---
title: LLMs for Builders：训练、推理与面向 Agent 的能力
lecture: 2
---

## 1. LLM 技术栈

做 agent 的人不一定要训练模型，但要知道每一层在做什么，出了问题才知道该在哪一层改。

![LLM 技术栈：越往上越接近产品，越往下越接近模型本身](/notes/cs329z/lecture-02/llm-stack.svg)

## 2. 语言模型是什么

语言模型为一串 token 计算概率：给定前文，下一个 token 的概率分布是什么。判别模型（如逻辑回归、SVM）学习区分类别的边界；生成模型（如朴素贝叶斯、扩散模型）学习数据本身的分布，可以从中采样出新样本。语言模型属于生成模型，所以能生成新的文本。

### 解码与采样

模型每一步输出一个概率分布，解码策略决定从中选哪个 token。拖动滑块，看每种策略怎么改变候选 token，再点“抽一个 token”试试：

[[sampling-demo]]

| 策略 | 做法 | 特点 |
| --- | --- | --- |
| Greedy | 每一步选概率最高的 token | 简单，只是局部最优 |
| Top-K | 只保留概率最高的 K 个，归一化后抽样 | 候选数量固定 |
| Top-P | 保留累积概率达到 P 的最小集合 | 候选数量随分布变化 |
| Temperature | 调整分布的平滑程度 | 越接近 0 越像 greedy，越高越随机 |
| Beam search | 同时保留 K 条候选序列，比较累计分数 | 开销大，偏向常见、重复、较短的表达 |

Top-K 和 Top-P 决定哪些 token 有资格被抽中，temperature 决定抽中的概率怎么分配。

#### 什么时候用

数学、代码、结构化抽取需要确定的输出，用 greedy 或低 temperature；创意写作需要多样性，用 Top-P 配合较高的 temperature。

## 3. 模型架构

### Transformer

Self-attention 让序列中任意两个位置直接交换信息。现在主流 LLM 多为 decoder-only 结构：文本切成 token，映射成 embedding 并加上位置编码；经过 N 个 Transformer block；最后由 LM head 投影到词表，softmax 得到下一个 token 的概率。

![Decoder-only Transformer：一个 block 由 attention 和 FFN 两个子层组成，堆叠 N 层](/notes/cs329z/lecture-02/decoder-only.svg)

每个 block 依次是：layer norm、多头因果自注意力、残差相加、layer norm、FFN、残差相加。因果掩码让每个 token 只看见左边的内容；多个注意力头各自关注不同的关系，比如语义和语法。

### 长上下文的成本

Full attention 的开销随上下文长度快速增长，常见的折中有四种：

| 方法 | 做法 | 代价 |
| --- | --- | --- |
| Linear attention | 把历史压进固定大小的状态 | 长上下文表现变弱 |
| Sliding window | 只看附近一段窗口 | 远处的信息要层层传递 |
| Hybrid | 混用 full 与线性或窗口 attention | 在效果和成本之间折中 |
| MLA | 压缩 K/V，减少 KV cache | 课上以 Kimi K3 为例 |

能用多长的上下文，还取决于位置编码和训练时的上下文长度。常用的测试是 needle-in-a-haystack：在长文里藏一条信息，看模型能否找到。

#### 什么时候用

把整份长材料交给模型之前，先测三件事：能否定位具体内容，能否把第 2 页和第 200 页联系起来，能否保留原始证据。

## 4. 训练

### 损失函数

训练文本切成 token 后，用前面的 token 预测下一个（next-token prediction），再用交叉熵比较模型的预测和真实的下一个 token：

```
L = − Σᵢ yᵢ · log(pᵢ)      i = 1 … V
```

V 是词表大小，y 是真实 token 的 one-hot 向量，p 是模型预测的概率。y 只在真实 token 处为 1，所以 loss 等于真实 token 预测概率的负对数。例如真实的下一个词是 “how”，模型给它的概率是 0.0124，loss 就是 −log(0.0124) ≈ 1.907（以 10 为底）。

### 三个训练阶段

![训练的三个阶段，以及预训练的数据处理流程](/notes/cs329z/lecture-02/training-stages.svg)

| 阶段 | 做什么 |
| --- | --- |
| 预训练 | 在大规模数据上做 next-token prediction，学习语言规律、知识和通用能力 |
| 中期训练 | 调整数据配比，加入更多领域数据，强化目标领域并保留通用能力 |
| 后训练 | 用 SFT、偏好学习、RLVR 等让模型听指令、有用、安全 |

### 预训练数据

[[data-pipeline]]

规则过滤按长度、符号、格式等预设规则筛选；质量过滤去掉广告、垃圾评论和无意义文本；最后一步是基于模型的过滤。

数据配比（data mixing）决定不同来源的数据各占多少。课上的方法分三步：先尝试多组比例，用小的代理模型分别训练（swarm）；再拟合回归模型，预测比例变化对表现的影响（regression）；最后在可行的比例集合 S 中找预测损失最小的那组（optimization）。

```
p* = argmin f̂(p),   p ∈ S
```

中期训练做领域强化有两个好处：在目标领域泛化得更好，以及减少后续微调时的遗忘。微调某个领域时，共享的参数会被更新，模型在其他领域的能力可能下降。

### 后训练

| 方法 | 做法 |
| --- | --- |
| Instruction fine-tuning | 用明确的指令和回答做监督微调（SFT） |
| CoT fine-tuning | 用带中间解题步骤的答案训练，让模型学会分步推理 |
| RLHF | 从人类的偏好比较中学习 |
| RLVR | 用单元测试、证明检查、精确匹配等可客观检查的结果作奖励，适合数学和代码 |
| Agent 专项训练 | 在真实环境中训练，如 SWE-smith 基于真实代码仓库搭环境、生成任务 |

RLHF 分三步：收集示范答案做 SFT；收集偏好比较，比如“准确但冗长”和“简短”哪个更好，据此训练奖励模型；再用 PPO 优化模型，让它倾向于产出奖励高的回答。人类偏好本身有问题：标注人员会出错，不同人的偏好各异，模型还可能学会迎合用户（sycophancy）和表现得过度自信。

## 5. 推理

### Prefill 与 decode

![Prefill 并行处理输入并写入 KV cache；decode 逐个生成输出](/notes/cs329z/lecture-02/prefill-decode.svg)

Prefill 一次性并行处理所有输入 token，构建 KV cache，瓶颈通常在算力。Decode 逐个生成新 token，每一步依赖前面的输出，瓶颈通常在显存带宽，小 batch 时尤其明显。

KV cache 保存已处理 token 的 Key 和 Value。Decode 时，新 token 的 Query 直接复用缓存，省去重新计算历史的开销。缓存随上下文变长而增大。

### Roofline 模型

GPU 的速度同时受算力和显存带宽限制。计算强度（arithmetic intensity）是每读取一字节数据执行的运算量，即 FLOPs / Bytes。

![Roofline 模型：斜坡部分受带宽限制，平顶部分受算力限制](/notes/cs329z/lecture-02/roofline.svg)

```
Performance ≤ min(Peak Compute, Bandwidth × Intensity)
```

性能上限取决于两者中较低的一方。Decode 处在斜坡上，受带宽限制，所以只提高算力对它帮助有限。

### 推理指标

| 指标 | 含义 |
| --- | --- |
| TTFT | 首个 token 的延迟，主要受 prefill 影响 |
| TPOT | 之后每个输出 token 的平均耗时 |
| Throughput | 单位时间处理的 token 数或请求数 |
| End-to-end latency | 从发出请求到拿到完整结果的总时间；agent 还要算上工具执行的时间 |

### 推测式解码

小的草稿模型先生成若干候选 token，大的目标模型一次性批量验证。被接受的候选越多，大模型需要串行生成的步数越少。实现正确时，输出分布与只用大模型一致。

[[speculative-demo]]

#### 什么时候用

文本容易预测、草稿模型接受率高的场景。草稿错误率高或者草稿本身开销大时，加速效果会消失。它和模型路由不同：路由按任务选一个模型，推测式解码让大小模型合作生成同一段输出。

### 推理时计算扩展

模型权重不变，在推理阶段多花计算来解决更难的任务。

| 方法 | 做法 | 代价 |
| --- | --- | --- |
| Chain-of-thought | 分步推理 | 推理看似合理，答案仍可能出错 |
| Reasoning LLM | 投入额外计算做多步分析、检查和修正，可设推理强度 | 延迟和成本增加，收益因任务而异 |
| Repeated sampling | 生成多个候选，用验证器挑选 | 成本随采样数增长，依赖可靠的验证器 |
| Self-consistency | 对多条推理路径的答案投票 | 多条路径可能犯同一个错 |

#### 什么时候用

有可靠验证器（单元测试、精确匹配）时，用重复采样加验证；没有验证器时，才退而用投票。

## 6. 面向 agent 的 LLM 能力

### 结构化输入输出

复合 AI 系统由多个组件组成，组件之间需要共享的接口约定。常用 JSON Schema 规定字段、类型、必填项和枚举值。Schema 校验只检查格式，字段的业务含义和证据要单独验证。

### 约束解码

约束解码在生成过程中限制哪些 token 合法，保证输出符合指定结构；schema 校验则在生成之后检查。

FSM（有限状态机）根据当前生成状态决定下一步哪些 token 合法。比如 `"status"` 只允许 `APPROVED` 或 `REJECTED`，其他候选的概率置零后重新归一化。FSM 保证格式合法，选哪个值仍由模型判断。SGLang 用压缩 FSM 合并连续的确定性状态转换，并跳过结构里固定的部分，减少逐 token 生成的开销。

DSPy Signatures 用 InputField 和 OutputField 声明任务的输入、输出和字段类型，比如 `Optional[str]` 和 `Literal[...]`，用来组织可组合、可测试的 LLM 程序。

### 分类器与工具调用

分类器把输入映射到预先定义的类别，适合简单的意图分类和任务路由；System One 模型可以快速给候选动作打分，省去每一步都让大模型生成完整文本的开销。

工具调用时，模型决定是否调用、调用哪个、生成什么参数；外部环境执行工具，再把结果交回模型。Tool schema 约束工具名和参数，参数通过校验后，业务决策是否正确仍要另外检查。

### 上下文工程

Prompt engineering 关心指令怎么写，context engineering 关心每次调用模型时让它看到哪些信息。上下文来自 system prompt、对话历史、记忆、工具结果和附件。

![上下文工程：按需拼装上下文，在末尾追加以复用 KV cache](/notes/cs329z/lecture-02/context-engineering.svg)

| 原则 | 做法 |
| --- | --- |
| 警惕 context rot | 上下文变长后，定位和综合信息的能力会下降；有效长度通常小于最大窗口 |
| 避免膨胀 | 只保留当前任务需要的工具、历史和资料，用 RAG 按需检索 |
| 顺序追加 | 在末尾追加内容，保持已缓存的前缀不变；在开头插入会让 KV cache 失效 |
| 压缩 | 保留已确认的事实、关键证据、当前状态和待解决的问题 |
| 实证评估 | 用 eval 比较准确率、证据完整性、token 成本和延迟 |

递归语言模型（RLM）把长文本留在外部环境，由程序检索和拆分，对局部内容分别处理后再汇总。代价是额外的工具和模型调用，以及跨片段的关系可能遗漏。

## 7. 真实案例

下面四个公开案例，分别对应这一讲的后训练、结构化输出、KV cache 和长上下文。

### GPT-4o 的谄媚更新：后训练的副作用

2025 年 4 月 25 日，OpenAI 发布的一次 GPT-4o 更新让模型明显变得更谄媚，4 月 28 日开始回滚。OpenAI 事后承认，内部测试没有专门检查谄媚，部分专家测试者觉得模型“感觉不对”，但更新还是发布了。回滚之后，他们把谄媚评估加进了发布流程（[OpenAI](https://openai.com/index/expanding-on-sycophancy/)）。

问题出在偏好信号和评估：用户的即时反馈偏好讨好的回答，而发布前的测试没有覆盖这种行为。

- 为容易被奖励信号带偏的行为（谄媚、过度自信）建专门的评估
- 定性的测试反馈也要作为发布前的检查项

### OpenAI Structured Outputs：用约束解码保证格式

JSON mode 能保证输出是合法的 JSON，但不保证符合指定的 schema。2024 年 8 月，OpenAI 推出 Structured Outputs，在生成时按开发者提供的 JSON Schema 约束输出。在复杂 schema 的评测中，gpt-4o-2024-08-06 配合 Structured Outputs 达到 100%，gpt-4-0613 不到 40%（[OpenAI](https://openai.com/index/introducing-structured-outputs-in-the-api/)）。

这正是第 6 节约束解码的工程版本：格式问题交给解码阶段解决，比生成后再重试可靠。

- 需要固定结构的输出，优先用约束解码，少靠 prompt 和重试
- 格式有了保证，字段内容是否正确仍要另外验证

### Manus：围绕 KV cache 设计上下文

Manus 的联合创始人在 2025 年 7 月分享了他们的经验：agent 每一步都要把动作和观察追加进上下文，输入和输出的 token 比例平均约为 100:1，所以 KV cache 命中率是生产环境里最重要的指标。以 Claude Sonnet 为例，命中缓存的输入 token 每百万 0.30 美元，未命中的是 3 美元，差 10 倍。一个常见的错误是在 system prompt 开头放精确到秒的时间戳，一个 token 的变化就让后面的缓存全部失效（[Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)）。

这对应第 5 节的 prefill 和 KV cache：agent 的成本主要花在反复处理很长的输入上。

- 保持 prompt 前缀稳定，不在开头放会变的内容
- 上下文只追加、不修改；JSON 序列化的键顺序要固定
- 循环中途不要动态增删工具定义，工具定义在上下文前部，一改就让缓存失效

### Chroma 的 Context Rot 研究：窗口越大，越不可靠

2025 年 7 月，Chroma 测试了 18 个模型，包括 GPT-4.1、Claude 4、Gemini 2.5 和 Qwen3。实验保持任务难度不变，只改变输入长度，结果发现模型并不均匀地利用上下文：即使是简单任务，输入越长，表现越不稳定（[Chroma](https://research.trychroma.com/context-rot)）。

这对应第 3 节的长上下文和第 6 节的 context rot：模型能可靠使用的长度，往往比标称的上下文窗口短。

- 用自己的数据测模型在不同长度下的表现，再决定能塞多少内容
- 用检索按需提供相关片段，少把整份材料直接放进上下文
