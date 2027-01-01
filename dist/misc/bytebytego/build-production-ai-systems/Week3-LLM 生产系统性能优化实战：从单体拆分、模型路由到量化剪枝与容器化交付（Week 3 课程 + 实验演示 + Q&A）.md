# Week3-LLM 生产系统性能优化实战：从单体拆分、模型路由到量化剪枝与容器化交付（Week 3 课程 + 实验演示 + Q&A）

### 📑 智能总结

#### 内容信息

- **时长**：约 3 小时 34 分钟
- **内容类型**：课程讲座 + 实验演示（Live Build）+ 问答互动

#### 内容总结

本课以 Acme 公司（25,000 用户）周一早 9 点流量从 20–50 问/分钟飙升至 600 问/分钟、p95 延迟近 10 秒、单日 LLM 账单超 1,000 美元的事故为引子，提出在保证答案质量前提下让系统更快、更便宜、更可靠的四级杠杆：**拆分服务、路由请求、针对瓶颈优化、可复现打包**。课程依次讲解 app tier 与 inference tier 拆分、三种服务框架选型、prefill（计算受限）与 decode（显存带宽受限）原理、级联路由（70% 请求由小模型解决）、自建 vs 托管 API 的 27,000 问/天盈亏平衡点、缓存/连续批处理/自动扩缩容、量化/剪枝/蒸馏及执行顺序，最后以 Docker 镜像、API 契约与冒烟测试收尾，并进行了完整代码走查与约 55 分钟问答。

**议题一：课程定位与事故引子（为什么模型质量不够）**

- **本周主题**：Week 3 聚焦"构建可靠的模型 pipeline"，承接 Week 2 的数据准备（数据摄取、结构校验、数据版本 digest），本周输入已就绪，转向模型工件（model artifacts）的 pipeline，目标是**成本可控、快速、响应及时、可用**。
- **Acme 流量曲线**：周一早 7:00–7:30 约 **20–50 问/分钟**，8:30 升至约 **200 问/分钟**，9:00 跳升至 **600 问/分钟**，随后回落，对应员工到岗开始使用 AI 工具。
- **事故代价**：峰值期间 **p95 延迟接近 10 秒**，当日 LLM 账单**超过 1,000 美元**（讲师注明为示意数字）。
- **核心问题**：如何在不重写整个系统的前提下，让答案保持有用、准确，同时更快、可负担、可靠——答案是一系列工程决策，分布在 **4 个相互关联的杠杆**上。

**议题二：杠杆一——拆分单体为 app tier 与 inference tier**

- **单体为何失败**：一个巨型 Python 进程同时处理 API 接入、向量库取 embedding、拼上下文、调用 LLM、格式化返回；任一子步骤卡住则**整个系统挂起**。
- **横向扩容无效**：即使开 4 个 worker 做水平扩展，每个 worker 仍是同样的单体，问题不变。
- **拆分方案**：左侧 **app server 6 个实例**（认证、检索、缓存、路由等），右侧 **inference tier 2 个 vLLM 实例**（加载模型权重、批处理请求、生成回答）。
- **拆分三大收益**：① 硬件异构——app 跑 **CPU**、inference 跑 **GPU**，避免全部占用昂贵 GPU；② 扩缩信号不同——app 按 **requests per second** 扩，inference 按**队列深度与 GPU 显存压力**扩；③ 独立发布——两侧可各自按自己的节奏部署，互不影响。
- **代码实现要点**：inference client 不硬编码模型，通过**配置文件**切换 local/remote 与 inference URL；示例中客户端超时设为 **30 秒**（讲师称对交互式体验偏高，仅为示例）；app server 起在 **8000 端口**。

**议题三：三种服务模式——同步、队列、流式**

- **同步（synchronous）**：发问后等待结果，适合**短任务、可快速完成**的请求。
- **队列（queuing）**：app server 先返回 **job ID** 并排队，处理完成后通知用户取结果，适合**夜间报表**等长耗时重任务，避免长时间占用 HTTP 连接。
- **流式（streaming）**：token 边生成边推送，ChatGPT、Copilot 等交互式聊天均采用；关键认知是**流式并不加快生成**，只是管理用户对等待时间的**感知**。
- **选择原则**：快任务直接等；长任务入队；需要让用户看到部分结果时用流式。

**议题四：服务框架选型（vLLM / SGLang / Ray / Triton / TorchServe）**

- **选型两轴**：模型类型 × 需要管理的模型/管道数量。
- **vLLM**：高吞吐 LLM 服务，核心优势是 **paged KV cache** 与 **continuous batching**。
- **SGLang**：适合 **prefix caching** 与结构化输出生成。
- **Ray**：多模型、多步骤的 Python 管道编排，随需求弹性扩缩。
- **Triton**：可跨框架管理多模型与集成（ensemble），适合异构模型类型或多管道。
- **TorchServe**：**2025 年已归档**，讲师保留它作为警示——采用任何软件前必须检查维护状态。
- **Acme 实际组合**：**vLLM** 生成答案、**Triton** 跑 embedding 模型与 reranker、**FastAPI** 接收请求——结论是框架可按强项组合使用，不必只选一个。
- **vLLM 启动参数**：inference 节点起在 **8001 端口**，`GPU memory utilization = 0.9`（最多用 90% 显存放权重与 KV cache），`max model length = 8192`（单请求输入+输出总 token 上限）；app 侧用 **OpenAI Python client** 指向该 URL，实现**客户端可移植性**（自建 vLLM 与托管 API 用同一接口，后端可替换）。

**议题五：健康检查——liveness 与 readiness 的区别**

- **liveness（存活）**：应用是否在运行并响应；失败说明实例已死，需要**重启基础设施**。
- **readiness（就绪）**：模型是否已预热、能处理请求；系统活着不等于能接流量。
- **不检查的后果**：未就绪就灌流量会导致大量请求积压、重试，形成**请求风暴**；正确顺序是先确认心跳存活，再确认已预热可答。

**议题六：LLM 生成原理——prefill 与 decode**

- **Transformer 基础**：文本序列并行处理后逐个生成下一个 token，再追加回序列循环。
- **两阶段**：**prefill** 是处理 prompt（可并行、快）；**decode** 是逐 token 生成答案（串行、慢）。
- **Attention 机制**：query/key/value 三组件，类比信息检索——当前 token 作为 query 与所有 token 的 key 匹配，按匹配度取 value；这些 QKV 是**巨大数字矩阵**，是所有优化（如 KV cache）的靶心。
- **KV cache 原理**：prefill 阶段一次性算好所有 key/value 并缓存，decode 时直接读取，避免每个 token 重算。
- **算例**：**2,000 token** 的 prompt 并行处理约 **0.15 秒**（即 time to first token）；decode 按 **10 毫秒/token** 计，**300 token** 的回答约需 **3 秒**——长 prompt 不一定慢，长回答一定慢。

**议题七：prefill 是计算受限，decode 是显存带宽受限**

- **GPU 内存层级**：大容量 **HBM**（存模型权重）与片上小容量高速内存（SM 共享内存/寄存器），数据在两者间搬运耗时。
- **prefill = compute bound**：全部并行计算，权重加载一次供所有 prompt token 使用，受**算力**限制。
- **decode = memory bound**：每生成一个 token 都要重新读取模型权重与 KV cache，数学运算少、数据搬运多，受**显存带宽**限制。
- **术语澄清**：memory bound 指**数据搬运速度**，不是"显存够不够"；讲师强调这是简化图景，实际还有其他 GPU 加速手段。

**议题八：按请求画像选择优化方向**

- **三种典型负载**：① 简单查询 **2,000 token 进 / 40 token 出**，小模型即可快速完成；② RAG 场景检索 **20 个 chunk**，输入涨到约 **11,000 token**、输出约 **150 token**，首 token 时间显著变长；③ 起草事故总结，输入约 **2,000 token**、输出 **800 token 以上**，大部分时间耗在 decode。
- **对应优化**：首 token 慢 → 压缩 prompt（减少 chunk、删除无用 token）；生成慢 → 针对 decode 优化（如量化）。
- **问题画像数据**：Acme 请求中 **58% 是简单查询**、**30% 需要解释与比较**、**12% 是多步骤复杂问题**——超过一半请求可用小模型处理，**8B 参数模型**即可胜任，无需 70B。

**议题九：模型拓扑三选一——单大模型 / 级联 / 托管 API**

- **单一大模型**：部署维护最简单，但把简单问题送进昂贵模型，如同"雇高级专家做日常杂事"，成本高。
- **级联（cascade）**：小模型先答，答不好再升级到大模型；代价是**要维护两个模型**，且升级请求会被**处理两次**（小模型+大模型），若升级比例过高则延迟与成本双升——因此小模型必须足够好。
- **托管 API**：无需管基础设施、上手快，但按用量付费、有**速率限制**，且存在**数据驻留（data residency）**问题——员工把公司机密贴进 ChatGPT 即属数据泄露。
- **代码实现**：先查缓存，未命中则用**便宜模型 + 3 个 chunk 的 RAG** 生成；质量门控（gating）不通过才调大模型，并**累加 escalation 指标**；触发条件包括**引用证据太弱**或**多部分 prompt**。
- **实测效果**：约 **28%（近 30%）** 请求升级到大模型，**70%** 由小模型解决，节省可观成本。

**议题十：级联的经济学——盈亏平衡点分析**

- **成本模型**：便宜模型基础成本 **0.3**，p 为升级到大 **70B 模型**的请求比例；虚线为全部直送 70B 的成本。
- **盈亏平衡**：升级比例在 **10%、28%、50%** 时仍低于全用大模型的成本线；到 **70%** 时基本打平；**超过 70% 则毫无意义**（等于串行跑两个模型）。
- **决策方法**：上线前必须做此类分析；也可对多个候选小模型分别画曲线，选出最划算的一个。

**议题十一：自建 vs 托管 API——27,000 问/天的分水岭**

- **决策三要素**：日请求量、流量稳定性、组织愿意承担的工程开销。
- **成本曲线**：托管 API 成本随量线性上升（蓝线），自建为固定成本（绿线）；**低于 27,000 问/天用托管 API 更便宜，超过 27,000 问/天自建更划算**。
- **数据驻留实例**：Acme 应用在 **EU West** 私有云，供应商 API 在 **US East**；工程文档可出境，但 **HR 问题**含机密信息必须留在 EU West，app 需**拦截**此类请求外发——除非拿到合规审批，否则只能自建这部分。
- **速率限制风险**：托管 API 有配额上限（红线），Acme 需求（黑线）在峰值会触顶，触发 **429 too many requests**，叠加重试形成恶性循环。
- **混合方案**：大部分问题走内部小模型；小模型可升级到 **70B**；流量峰值时把**非 HR 的合规请求**分流到托管 API，HR 请求留在内部处理。
- **自建隐性成本**：不是一次性投入——要搭基础设施、招人维护、安排**on-call**；但对大企业或机密数据场景，这仍是正确选择。

**议题十二：外部依赖故障——熔断器与降级序列**

- **brownout 场景**：外部 API 变慢但不完全宕机（"挣扎"状态），需要**熔断器（circuit breaker）**。
- **三态机制**：**closed** 为正常（30 秒内允许 5 次超时以内）；超过阈值则**跳闸打开（open）**，停止调用；**half-open** 状态每 **60 秒** ping 一次探测是否恢复。
- **降级顺序**：① 试自建小模型；② 用缓存答案（须校验用户**有权访问**该答案）；③ 最坏情况明确告知"服务不可用"。
- **禁忌**：绝不要无限重试——只会加重远端过载；同时必须**记录降级答案日志**，以评估 brownout 期间的回答质量。

**议题十三：优化前的基线纪律（baseline / p95 / 黄金测试集）**

- **先基线后优化**：没测量就无法优化；讲师举近年亲历案例——有人凭"直觉"认为模型没问题就跳过基线。
- **别看平均值**：平均值会掩盖长尾；亚马逊某次部署只看 **P50** 符合 SLA，A/B 测试时才发现 **p95 远超 SLA**。
- **固定测试集**：优化前后必须用**同一套问题（golden test set）** 基准测试，否则不是苹果对苹果。
- **瓶颈对照表**：p95 高但均值正常 → 请求排队，用**连续批处理或自动扩缩容**；首 token 慢 → prompt 太长，压缩输入；长回答慢 → decode 受限，用**量化**；GPU 显存不足 → 用 **paged KV cache** 或缩短上下文；重复问题多 → **答案缓存**。
- **缓存术语区分**：**prefix caching** 复用 prompt 前缀的 KV；**答案缓存**复用完整答案，两者不同。

**议题十四：低成本优化三件套——缓存、连续批处理、自动扩缩容**

- **缓存层级**：**精确匹配**（regex 级，最快，作为第一层）→ **语义匹配**（embedding + 余弦相似度阈值）→ **prefix cache**（模型侧复用相同 prompt 开头）。
- **语义缓存两道护栏**：① **相似度阈值**必须调好，否则"全职员工 PTO 天数"与"合同工 PTO 天数"会被误判为同一问题；② **版本校验**——`best.corpus_version == index.version`，政策更新后旧缓存答案必须作废。
- **连续批处理**：静态批处理中短请求（如 C）完成后必须等最长请求（B）结束，**灰色空白即浪费的 GPU 算力**（利用率约一半）；连续批处理让新请求随时插入，利用率可达 **90%**，并复用模型权重提升吞吐。
- **自动扩缩容三注意**：① **不要用 CPU 使用率作信号**——CPU 只做接请求、协调等轻活，瓶颈在 GPU；应使用**队列深度**（如阈值 **50**，示例中 8:57 触发）、**KV cache 使用率**、**p95 延迟 vs SLA**；② 副本启动有延迟——8:57 触发、**9:01** 才就绪，约 **4 分钟**空窗；③ 因此要**预扩（pre-scaling）**，把阈值调早，让副本在峰值到来前上线。

**议题十五：模型级优化——量化（quantization）**

- **原理**：用更少 bit 存权重（FP32 → FP16/BF16 → INT8 → INT4），降低显存占用并提升 decode 速度（decode 受带宽限制，权重越小搬得越快）。
- **精度选择**：FP32 只适合训练、几乎从不用于服务；**BF16 是合理基线**；**INT8 通常安全**但需验证；**INT4 最省显存但可能掉质量**。
- **显存误区**：8B 模型 INT4 后权重约 **4GB**，不代表单卡就能跑——还要留 **KV cache** 等额外显存。
- **PTQ 流程**：模型已用 FP32 训练完成，做**训练后量化（post-training quantization）**；需要**校准数据集**（Acme 真实问题样本）对比 FP32 与量化模型的**激活分布**，确保行为一致。
- **量化配置**：`w8a8` 表示权重 8bit + 激活 8bit（两者可不同）；`ignore head` 表示最后一层预测下一 token 的 head **不量化**；量化后保存模型，vLLM 直接加载。
- **质量评估**：激活分布一致**不等于**答案质量好；必须用**约 300 题**的黄金集（含参考答案）分类型评估——**政策查询、数字类、多步骤、总体**——因为总体分数好不代表某一分层没崩。

**议题十六：模型级优化——剪枝（pruning）与蒸馏（distillation）**

- **剪枝**：把权重矩阵中无用的部分置零或删除；分**非结构化**（零散置零，除非有专用稀疏 kernel，否则加速有限）与**结构化**（整列/整块删除，仍是稠密矩阵，能在 GPU 上获得真实加速）。
- **2:4 稀疏**：NVIDIA 支持的稀疏模式——每 4 个元素中固定 2 个为零；需下沉到 GPU 层面评估适用性。
- **蒸馏**：用大模型（如 **70B**）作 teacher 训练小模型（如 **8B**）作 student；student 学习 teacher 输出的**概率分布**而非单一答案；成本高（需要训练），且**不保证**在所有任务上追平 teacher，必须评估。
- **执行顺序**：**先剪枝 → 再蒸馏 → 最后量化**——剪枝改变架构，蒸馏修复/提升行为，量化最后压缩权重；每步之后都要评估，避免走到最后才发现质量崩了。
- **成本排序**：量化最易，蒸馏最费工，剪枝（在蒸馏之后）同样费工。

**议题十七：GPU 层优化——硬件匹配、KV cache 权衡、FlashAttention、投机解码**

- **软硬件匹配**：小模型（如工单分类）跑 **CPU** 即可，GPU 留给大 LLM；部署路径示例：PyTorch 训练 → 导出 **ONNX**（自带优化、跨框架）→ 按硬件选运行时：**TensorRT**（NVIDIA GPU）、**OpenVINO**（Intel，含 CPU）、**ONNX Runtime**（跨硬件）；没有万能组合。
- **KV cache 权衡**：省计算但吃显存；RAG 检索 chunk 越多、上下文越长，KV cache 越大，**单卡可同时服务的用户数越少**，容易 OOM。
- **FlashAttention**：attention 的 QKV 表是 **N×N**，token 越多表越大，在 HBM 与计算单元间反复搬运极慢；FlashAttention 把大表切成 **tiles** 放进片上内存，智能调度计算，避免读写往返——**不改架构、不改数值**，只是更聪明的计算方式。
- **投机解码（speculative decoding）**：小模型（drafter）快速起草多个 token，大模型只做**校验**（"这个好、这个好"），生成工作由小模型完成故更快；drafter 质量差则大模型频繁否决，毫无收益；主流大模型多有配套 drafter，可作为起点。

**议题十八：打包与交付——容器镜像、API 契约、冒烟测试**

- **可复现打包流程**：导出/量化 checkpoint → 评估 → 保存结果与权重 → 写 **model card**（记录优化方法、每步性能、runtime 版本、p99 延迟）→ 打包部署。
- **镜像内容**：模型权重、推理服务代码、**固定版本的 vLLM**、固定版本的 **CUDA** 软件栈，以及 lock 文件；必须**按 digest 固定**（digest 是"指纹"，label 可被篡改）。
- **Dockerfile 结构**：首行指定 vLLM 版本与 CUDA 依赖，逐层加入权重与推理代码，最后 **entrypoint** 启动 vLLM、加载模型、暴露端口与 API 名。
- **大模型注意**：权重不必打进镜像（镜像会过大、加载过慢），放在外部存储由镜像运行时拉取。
- **API 契约**：`/v1/generate` 作为统一端点，响应携带 **model profile 与 model version**，告知是哪个配置在作答；边界（浏览器等外部客户端）用 **REST**，内部服务间可用 **gRPC**——这是架构选择而非硬性要求，也可全用 REST。
- **冒烟测试**：小测试集只抓明显部署问题，放行标准示例为 **20 题中至少 19 题**答对、**p99 延迟低于 2 秒**；不是全面评估。

**议题十九：实验演示（Live Build）关键结果**

- **环境**：本地模式启动服务，ingest 三份文档切成 **3 个 chunk**；基准测试为无缓存基线（演示中延迟为代码模拟值）。
- **健康检查**：`GET /health` 返回 status ok、inference mode 为 local、healthy。
- **首次提问**："全职员工有多少 PTO 天？"指定 **cheap** 模型、`use_cache=true`，返回答案与引用，**cache hit = false**（首次），并给出延迟与成本。
- **重复提问**：同一问题再次询问，**cache hit = true，成本为 0**。
- **缓存陷阱演示**：把模型切到 **quality** 但保留 `use_cache=true`，返回的仍是 **cheap** 模型的缓存答案——说明缓存答案的模型来源、时效性与访问权限都必须校验。
- **关闭缓存后**：`use_cache=false` + quality 模型，延迟与成本均上升，profile 正确显示为 quality。
- **指标面板**：累计 **4 个请求**，缓存命中率 **0.5**，并显示平均延迟与总成本。
- **拓扑权衡报告**：推荐 **router cascade** 方案，输出 prefill/decode 分析、各拓扑数字、数据驻留与 SLA 说明，并写入 **JSON 文件**——演示"用数据支撑架构决策"。
- **代码走查**：`inference` 模块从配置读取 local/remote 与 URL；`cache` 模块的核心是**阈值调优**（如"全职 PTO"vs"合同工 PTO"的误判风险）。
- **GPU 动画**：引用 **Daily Dose of DS** 的动画展示软件任务如何切块下发到 GPU、HBM 与片上内存（SM 共享内存、寄存器）的层级，以及 FlashAttention 如何把中间结果留在片上。

**议题二十：问答环节要点（路由、缓存、限流、量化顺序）**

- **SGLang 适用场景**：结构化数据、prefix caching 场景；讲师承诺在 Week 3 材料中发布 vLLM/Llama/SGLang 的速查表。
- **memory bound 澄清**：指**显存带宽**（数据搬运速度），不是显存容量。
- **升级判定机制**：没有通用公式，取决于延迟预算、成本预算与质量承诺；可在 prompt 中写"不确定就不要回答"（大量 if 条件）强制模型不猜测；也可用黄金集测出小模型能答 **80%** 即建立信心。
- **路由 vs 级联**：按问题类型（HR/工程）分派是**路由器/编排**；小模型答不了再升级是**级联**，两者不同。
- **限流争议**：讲师称在亚马逊时连 Bedrock 的速率限制都拿不到豁免，现实中总有上限；提问者认为高流量本身说明系统复杂、应权衡 buy vs build；讲师回应：若只是**时段性尖峰**而非持续高流量，自动扩缩容即可应对。
- **缓存时效判定**：亚马逊的做法是按相似查询分桶，分析答案**典型过期时间**并定期刷新；同时校验索引版本一致。
- **预扩触发**：依据过去几天的**运行平均流量**模式设定提前量（如 8:45 预扩）。
- **激活分布检查的定位**：是**快速粗筛**——若 INT4 的激活分布已严重偏离，就不必浪费黄金集评估，直接改试 INT8。
- **量化顺序再确认**：若同时做剪枝/蒸馏/量化，量化必须最后；只做量化则随时可做。
- **投机解码答疑**：大模型只做校验、不做生成计算，故比逐 token 生成快；类比"作者+助理"——助理起草、作者修改；与 Jamba 类架构的一次前向出全部概率不是同一机制。
- **权重放镜像 vs 外部存储**：两者都要下载同体积数据，差别主要是镜像臃肿程度，非关键决策。
- **语义阈值标定**：构造"表面相似但实际不同"的样本集，跑 embedding 看余弦相似度分布来定阈值；**regex 精确匹配作为第一层**（极快），不命中再走语义匹配。
- **Triton 定位**：讲师确认 Triton 在图中位于右侧（多模型/异构场景），与提问者理解一致。
- **扩缩信号**：讲师澄清自己说的是**不要用 CPU 负载**作信号，应用 GPU 相关信号（队列深度等），并非否定流量与队列深度的相关性。
- **护栏实践**：prompt 中显式禁止 + 事后**分类器**检查 + **regex** 过滤（如约 **80 个**敏感词黑名单）；亚马逊还要求向法务证明个性化答案无法反推到个人（PII 合规）。
- **PTQ vs 训练时量化**：训练中量化会"截断信息"导致模型学不好，故业界普遍采用**训练后量化**。
- **参考资料**：讲师将上传 prefill/decode、投机解码、GPU kernel 相关材料，现有参考含 UML perf、Triton、vLLM、SGLang、ONNX、量化、memory bandwidth 等。

### 📅 章节概要

[00:00:00] **课程开场与本周定位**

讲师欢迎进入 Week 3，回顾上周已完成数据准备（摄取、结构校验、版本 digest），本周转向模型工件 pipeline，目标是成本可控、快速、响应及时、可用。三小时安排为：先设定背景，再讲各主题间的关联，最后进行 live build。

[00:02:27] **Acme 事故：9 点流量洪峰与代价**

以 Acme（25,000 用户）周一早 9 点为场景：7:00–7:30 约 20–50 问/分钟，8:30 约 200 问/分钟，9:00 跳至 600 问/分钟，随后回落。峰值期间 p95 延迟近 10 秒、单日 LLM 账单超 1,000 美元。结论：模型质量（答案正确）本身不够，需在保持准确的同时让系统更快、更便宜、可靠，且不重写全部系统——答案落在 4 个杠杆上。

[00:05:34] **杠杆一：拆分单体为 app tier 与 inference tier**

单体 Python 进程同时做 API、embedding、上下文拼接、LLM 调用与格式化，任一环节卡住则全系统挂起；开 4 个 worker 水平扩展也无济于事。拆分后：app server 6 实例（认证、检索、缓存、路由）跑 CPU，inference tier 2 个 vLLM 实例跑 GPU。三大收益：硬件异构降本、扩缩信号不同（RPS vs 队列深度/显存压力）、独立发布节奏。代码上通过配置文件切换 local/remote 与 URL，示例客户端超时 30 秒，app 起在 8000 端口。

[00:15:20] **三种服务模式：同步、队列、流式**

同步适合短任务；队列先返回 job ID、处理完再通知，适合夜间报表等长任务；流式边生成边推送，是 ChatGPT/Copilot 等交互式体验的标配。关键认知：流式不加快生成，只管理用户对等待的感知。选择原则：快任务直接等、长任务入队、需要部分结果可见时用流式。

[00:19:25] **服务框架选型与 Acme 的组合方案**

选型两轴：模型类型 × 需管理的模型/管道数量。vLLM 强在高吞吐（paged KV cache + continuous batching）；SGLang 适合 prefix caching 与结构化输出；Ray 编排多模型 Python 管道；Triton 跨框架管理多模型与 ensemble；TorchServe 已于 2025 年归档，作为"采用前查维护状态"的警示。Acme 组合：vLLM 生成 + Triton 跑 embedding/reranker + FastAPI 接请求。vLLM 启动参数：8001 端口、GPU 显存利用率 0.9、max model length 8192；app 侧用 OpenAI Python client 实现客户端可移植性。

[00:27:49] **健康检查：liveness 与 readiness**

拆分后不能假设服务一定在。liveness 检查应用是否运行响应，失败需重启基础设施；readiness 检查模型是否预热可接请求。未就绪就灌流量会导致请求积压与重试风暴，正确顺序是先确认心跳、再确认可答。

[00:30:34] **LLM 生成原理：prefill、decode 与 KV cache**

Transformer 并行处理输入、逐 token 生成输出。prompt 处理称 prefill（快），答案生成称 decode（慢，串行）。Attention 的 query/key/value 类比信息检索，QKV 是巨大矩阵，是优化靶心。KV cache 在 prefill 时算好并缓存 key/value，decode 时直接读取。算例：2,000 token prompt 约 0.15 秒出首 token；10 毫秒/token × 300 token ≈ 3 秒生成。

[00:39:58] **计算受限 vs 显存带宽受限**

GPU 有大容量 HBM 与片上高速小内存，数据搬运耗时。prefill 全并行、权重加载一次复用，是 compute bound；decode 每 token 都要重读权重与 KV cache，运算少、搬运多，是 memory bound。讲师澄清：memory bound 指带宽而非容量，且这是简化图景。

[00:44:46] **按请求画像决定优化方向**

三类负载：简单查询 2,000 进/40 出；RAG 检索 20 chunk 后输入约 11,000 token、输出约 150 token，首 token 明显变慢；事故总结类 2,000 进/800+ 出，时间主要耗在 decode。对应策略：首 token 慢就压缩 prompt，生成慢就优化 decode（如量化）。Acme 请求画像：58% 简单查询、30% 解释比较、12% 多步骤——过半可用 8B 小模型处理。

[00:48:46] **模型拓扑：单大模型、级联与托管 API**

单一大模型简单但贵（"高级专家做杂事"）；级联用小模型兜底、大模型升级，代价是维护两个模型且升级请求被处理两次；托管 API 免运维但有速率限制与数据驻留风险。代码实现：先查缓存，未命中用便宜模型 + 3 chunk RAG，质量门控不通过（引用证据弱、多部分 prompt）才升级，并累加 escalation 指标。实测约 28% 升级、70% 由小模型解决。

[00:58:34] **级联经济学：盈亏平衡分析**

成本模型：便宜模型基础成本 0.3，p 为升级到 70B 的比例。升级比例 10%、28%、50% 时均低于全用大模型的成本线，70% 时打平，超过 70% 则毫无意义。上线前必须做此分析，也可对多个候选小模型分别画曲线择优。

[01:01:14] **自建 vs 托管 API：27,000 问/天的分水岭**

决策三要素：日请求量、流量稳定性、工程开销意愿。成本曲线显示低于 27,000 问/天用托管 API 更便宜，超过则自建更划算。数据驻留实例：Acme 在 EU West、供应商在 US East，HR 问题必须留在本地，工程文档可出境。速率限制在峰值会触发 429 并因重试形成恶性循环。混合方案：内部小模型为主、可升级 70B、峰值时把非 HR 请求分流到托管 API。自建还有长期人力与 on-call 成本。

[01:07:39] **熔断器与降级序列**

外部 API brownout（变慢但未死）时启用熔断器：closed 为正常（30 秒内 5 次超时以内），超限则 open 停止调用，half-open 每 60 秒探测恢复。降级顺序：自建小模型 → 缓存答案（须校验访问权限）→ 明确告知不可用。禁忌是无限重试加重远端过载，且必须记录降级答案日志以评估质量。

[01:15:11] **优化前的基线纪律**

先基线后优化，不能凭直觉跳过；别看平均值，亚马逊某次只看 P50 符合 SLA，A/B 时才发现 p95 远超 SLA；必须用同一套黄金测试集做前后对比。瓶颈对照：p95 高但均值正常 → 排队，用连续批处理或自动扩缩容；首 token 慢 → 压缩 prompt；长回答慢 → 量化；显存不足 → paged KV cache 或缩短上下文；重复问题多 → 答案缓存。并区分 prefix caching（复用 prompt 前缀 KV）与答案缓存（复用完整答案）。

[01:29:35] **低成本优化：缓存、连续批处理、自动扩缩容**

缓存三层：regex 精确匹配（最快，第一层）→ 语义匹配（embedding + 余弦阈值）→ prefix cache。语义缓存两道护栏：阈值调优（避免"全职 PTO"与"合同工 PTO"误判）、版本校验（`best.corpus_version == index.version`）。连续批处理让短请求完成后立即插入新请求，GPU 利用率从约一半提升到 90%。自动扩缩容三注意：不用 CPU 使用率作信号（应用队列深度如阈值 50、KV cache 使用率、p95 vs SLA）；副本启动有延迟（8:57 触发、9:01 就绪，约 4 分钟）；因此要预扩，把阈值调早。

[01:45:11] **量化：原理、精度选择与评估**

量化用更少 bit 存权重（FP32→BF16→INT8→INT4），降低显存占用并加速 decode。FP32 只用于训练；BF16 是基线；INT8 通常安全；INT4 最省但可能掉质量。8B 模型 INT4 后权重约 4GB，但仍需 KV cache 等额外显存。PTQ 需校准数据集对比激活分布；配置 w8a8 表示权重与激活均 8bit，ignore head 表示最后一层不量化。激活分布一致不等于质量好，必须用约 300 题黄金集按政策查询、数字类、多步骤、总体分层评估。

[01:59:14] **剪枝与蒸馏**

剪枝删除无用权重：非结构化零散置零、加速有限（除非有专用稀疏 kernel）；结构化整列删除、仍是稠密矩阵，能在 GPU 上真实加速；2:4 稀疏为每 4 个元素固定 2 个零。蒸馏用 70B teacher 训练 8B student，student 学习概率分布而非单一答案，成本高且不保证追平 teacher。执行顺序：剪枝 → 蒸馏 → 量化，每步后都要评估。成本排序：量化最易，蒸馏与剪枝最费工。

[02:09:17] **GPU 层优化：硬件匹配、KV cache 权衡、FlashAttention、投机解码**

小模型（如工单分类）跑 CPU 即可；部署路径 PyTorch → ONNX → TensorRT（NVIDIA）/ OpenVINO（Intel）/ ONNX Runtime（跨硬件），无万能组合。KV cache 省计算但吃显存，RAG chunk 越多、上下文越长，可同时服务的用户越少。FlashAttention 把 N×N 的 QKV 表切成 tiles 放进片上内存，避免 HBM 读写往返，不改架构与数值。投机解码由小 drafter 起草、大模型只做校验，drafter 质量差则无收益；主流大模型多有配套 drafter。

[02:24:04] **打包交付：镜像、API 契约与冒烟测试**

流程：导出/量化 checkpoint → 评估 → 保存结果与权重 → 写 model card（优化方法、每步性能、runtime 版本、p99）→ 打包部署。镜像含权重、推理代码、固定版本 vLLM 与 CUDA、lock 文件，必须按 digest 固定（digest 是防篡改指纹）。Dockerfile 首行指定 vLLM 与 CUDA 版本，entrypoint 启动服务并暴露端口。大模型权重宜放外部存储。API 契约 `/v1/generate` 返回 model profile 与 version；边界用 REST、内部可用 gRPC（架构选择非硬性）。冒烟测试放行标准示例：20 题至少 19 题正确、p99 低于 2 秒。

[02:35:04] **课程收尾：三条核心原则与课程路线**

三条原则：永远先建基线；机密数据必须留在内部（亚马逊要求向法务证明个性化答案无法反推到个人，仅靠 prompt 禁止输出 PII 不够）；不要所有查询都用同一个模型。课程路线：Week 1 从 notebook 到生产、Week 2 数据管道、本周性能与成本优化、下周评估与监控（RTO/RPO 等）。

[02:40:49] **Live Build：健康检查、缓存与指标演示**

本地模式启动服务，ingest 三份文档切成 3 个 chunk，先跑无缓存基线。`GET /health` 返回 status ok、local、healthy。首次提问"全职员工有多少 PTO 天"用 cheap 模型，cache hit=false 并返回延迟与成本；重复提问 cache hit=true、成本为 0。陷阱演示：切到 quality 但保留 use_cache=true，返回的仍是 cheap 模型的缓存答案。关闭缓存后延迟与成本上升、profile 正确显示 quality。指标面板：4 个请求、缓存命中率 0.5。拓扑权衡报告推荐 router cascade 并写入 JSON 文件。代码走查 inference 配置与 cache 阈值调优。最后播放 Daily Dose of DS 的 GPU 动画说明 HBM 与片上内存层级。

[02:57:26] **问答：框架、路由、限流与量化顺序**

SGLang 适合结构化数据与 prefix caching，讲师将发布速查表；memory bound 指带宽；升级判定取决于延迟/成本预算与质量承诺，可在 prompt 中写"不确定就不要回答"，黄金集测出小模型能答 80% 即建立信心；按问题类型分派是路由器、答不了再升级是级联；限流方面讲师称亚马逊时连 Bedrock 豁免都拿不到，提问者认为高流量应权衡 buy vs build，讲师回应时段性尖峰用自动扩缩容即可；缓存时效按相似查询分桶分析过期时间并校验索引版本；预扩依据过去几天运行平均流量；激活分布检查是快速粗筛；量化必须最后做；投机解码大模型只校验不生成；权重放镜像或外部存储差别不大；语义阈值用"表面相似但不同"的样本集标定，regex 精确匹配作第一层；Triton 位于多模型/异构侧；扩缩信号不用 CPU 负载；护栏实践为 prompt 禁止 + 分类器 + 约 80 个敏感词 regex 黑名单；PTQ 优于训练时量化因后者截断信息；讲师将上传 prefill/decode、投机解码与 GPU kernel 参考资料。

### ✨ 金句精选

- "模型质量本身——只说答案是对的——显然不够，我们必须更进一步。"（战略洞见）
- "流式并没有让生成变快，它管理的是用户对等待的感知。"（方法技巧）
- "prefill 是计算受限，decode 是显存带宽受限——记住这一句就够了。"（方法技巧）
- "memory bound 指的是数据搬运速度，不是你有没有足够的显存。"（思考启发）
- "把每个简单问题都送进昂贵模型，就像雇一个高级专家去做日常杂事。"（行业判断）
- "级联只有在便宜模型真能处理大多数问题时才省钱；升级比例超过 70%，你就只是在串行跑两个模型。"（数据洞察）
- "低于 27,000 问/天用托管 API 更便宜，超过就自建更划算。"（数据洞察）
- "你无法优化你没有测量的东西；而且永远不要只看平均延迟——它会掩盖长尾。"（方法技巧）
- "缓存答案时你必须问两件事：这个人有权看吗？这个答案还是最新的吗？"（方法技巧）
- "采用任何软件前，先检查它的维护状态——TorchServe 2025 年已归档就是教训。"（行业判断）

### 💡 关键洞察

- **"拆分"的真正价值不是性能而是解耦运营节奏**：app 与 inference 的扩缩信号（RPS vs 队列深度）、硬件（CPU vs GPU）、发布周期全部独立，这使后续所有优化（路由、量化、扩缩容）成为可能；不拆分则任何单点优化都会被单体拖累。
- **缓存的隐性风险被演示直接暴露**：切到 quality 模型但保留 use_cache=true 时，系统仍返回 cheap 模型的旧答案——说明缓存必须同时校验"模型来源、数据版本、用户权限"三要素，否则优化手段本身会成为正确性漏洞。
- **自动扩缩容的 4 分钟冷启动是 SLA 的隐形杀手**：8:57 触发、9:01 就绪，恰好覆盖 9:00 的 600 问/分钟洪峰；这意味着扩缩容策略必须与业务的时间模式（员工到岗）对齐做预扩，而非被动响应。
- **量化顺序的深层逻辑是"先改结构、后压精度"**：剪枝改变架构、蒸馏修复行为、量化最后压缩；若先量化再剪枝/蒸馏，后续步骤会在低精度权重上操作，误差累积且难以归因。
- **"激活分布一致"是廉价的否决性检查**：它不能证明质量好，但能快速排除明显失败的量化配置（如 INT4 分布严重偏移），从而避免在注定失败的方案上浪费黄金集评估成本——这是一种高性价比的工程筛选思路。

---

## 原文（英文字幕，含时间轴）

内容总时长:3小时34分钟

[00:00 - 00:02] Hey, hello everyone.

[00:03 - 00:05]  Welcome to week 3.

[00:06 - 00:11] we are going to continue with um. 

[00:12 - 00:17] basically building our em production great ai system.

[00:18 - 00:18]  so. 

[00:19 - 00:36] As you remember, um, um, last week we really focused on the data portion, so kind of, you know, making sure that the data is prepared, saved, um, you know, there is. 

[00:37 - 00:50] basically checks in terms of you know um kind of structuring thing ingestion of the data and also like having digest for um. 

[00:50 - 00:58] You know what, what's the version of the data, the latest version, for example, all of those things.

[01:00 - 01:07]  And once you have that, then the next step is really, you have the input essentially to your model.

[01:07 - 01:09]  And then, you know, the next step is. 

[01:10 - 01:13] building a dependable em model pipeline. 

[01:14 - 01:32] so that's really what you know we are going to focus on today, which is you know building a pipeline for the model artifacts so that you know first it's cost effective, it's fast, it's responsive and um. 

[01:34 - 01:36] basically, you know, it's. 

[01:37 - 01:40] A workable um pipeline, I would say. 

[01:43 - 01:43] react.

[01:43 - 01:50]  so this is kind of the high level breakdown of the next three hours.

[01:51 - 01:51]  so. 

[01:52 - 02:06] We kind of start by setting the context and why is it that, you know, we need to focus on a lot of these topics today, kind of, you know, setting the stage.

[02:07 - 02:17]  And then after that, we go through, you know, these different topics and you will kind of see how they. 

[02:18 - 02:20] fde into each other and how they are related.

[02:21 - 02:24]  And then we will finish with the life bill. 

[02:27 - 02:34] Okay, so we are going to continue using our acme example.

[02:34 - 02:40]  And so as you remember, you know, it's Monday morning at 9:00 a.

[02:40 - 02:40] m.

[02:41 - 02:50]  And given we built, you know, our data pipeline already, we assume that, you know, we we get the right answers.

[02:51 - 02:52]  Let's just say for now. 

[02:53 - 02:57] But then, you know, as we approach the nine a.

[02:57 - 03:02] m, you can kind of see that basically the traffic starts spiking, right?

[03:02 - 03:05]  So we start kind of low.

[03:06 - 03:12]  We get like maybe 20 to 50 questions per minute, you know, somewhere between seven to seven thirty.

[03:12 - 03:16]  And then it starts, you know, peaking around maybe 200.

[03:16 - 03:25] Around 8:30, and then we have this jump, you know, at 9:00am to 600 questions per minute. 

[03:26 - 03:38] And you know, this is you can kind of correlate it with when people are basically coming to work, sitting down, they start asking questions from, say, the AI tool. 

[03:39 - 03:43] So that's kind of, you know, the ramp up of the traffic.

[03:43 - 03:49]  And then you see that basically the volume starts dropping after this.

[03:50 - 04:02]  But the real issue is, you know, during that peak burst, if we look at, you know, the numbers, these are illustrative numbers, but they kind of. 

[04:03 - 04:11] explain the issue is that the p95 latency becomes almost 10 seconds.

[04:12 - 04:18]  And also the lld cost, the bill is gonna be over a thousand dollar for that day.

[04:19 - 04:28]  So this is kind of giving you some idea of how you know the bursts can essentially stress your system and how you should. 

[04:28 - 04:31] em try to be prepared for it. 

[04:32 - 04:32] okay. 

[04:33 - 04:45] so the real lesson is that the model quality by itself, just saying the answers are right, obviously is not enough, and we need to go beyond that.

[04:45 - 04:46]  and that's. 

[04:47 - 04:53] essentially the point of you know the rest of this lecture.

[04:53 - 05:02]  So this incident essentially is setting the stage for us to answer one question throughout this lecture.

[05:03 - 05:12]  So the question is really how do we keep the answers useful, accurate, while we make the system. 

[05:13 - 05:24] um faster, affordable, um basically you don't want to you know wipe out your um entire budget in say a day or two, right? 

[05:25 - 05:32] And also is dependable without having to rewrite every part of your system from scratch.

[05:33 - 05:33]  Okay.

[05:34 - 05:37]  And so the answer is really the sequence of. 

[05:38 - 05:46] Engineering decisions, if you will, across these 4 connected pieces or levers that we have.

[05:47 - 05:54]  And that's how the different parts of the sla are broken into.

[05:54 - 05:58]  So the first one is splitting the system into the right services.

[05:58 - 06:00]  So that's our first level. 

[06:00 - 06:10] level then we have um routing the request to the right resources that's the second one uh then optimizing. 

[06:11 - 06:15] around the measured bottlenecks, that's the third one.

[06:16 - 06:27]  And then finally, doing a proper packaging of the results so that we can trust basically what goes into the deployment and make sure it's reliable. 

[06:29 - 06:40] okay, so the first part essentially is this, you know, kind of the first lever, if you will, is splitting.

[06:40 - 06:41]  and. 

[06:41 - 06:51] what we mean by splitting is essentially, um, Not having a single python process doing everything.

[06:52 - 06:58]  So, as you remember, Acme has 25,000 users, right?

[06:58 - 07:00]  And at 9:00 a.

[07:00 - 07:11] m, if there we have 600 questions coming in, if you have this gigantic python process trying to answer everything and do everything. 

[07:12 - 07:21] it's really not going to work because basically that python process should be handling you know the ask essentially the. 

[07:22 - 07:41] api uh aspects coming in uh getting you know the embeddings uh from the vector store essentially you know putting the context together sending it to the lld em uh getting the answer from the vllm uh putting it in the right format sending it back all of these. 

[07:42 - 07:51] Now you may say, well, what if I kind of have 4 workers, you know, em, and I kind of horizontally scale?

[07:52 - 07:55]  Well, that is really not going to solve the problem, right?

[07:55 - 07:59]  Because at the end of the day, each one of these workers. 

[08:00 - 08:16] is still going to have the same issue, which is you know having all the processes being this one single monolith, um, everything being in this monolith, you know, um, block.

[08:17 - 08:31]  So, you know, if, um, any of the, um, services or processes lock and they're not able to finish, the entire system hangs essentially. 

[08:32 - 08:39] So that's why, you know, trying to scale horizontally is not going to solve our issue here.

[08:40 - 08:40]  Okay.

[08:41 - 08:48]  And so what we really need to do is this splitting.

[08:48 - 08:50]  So what we want to do is. 

[08:51 - 08:55] kind of have um like delegates if you will the um. 

[08:56 - 08:59] responsibilities to different processes.

[09:00 - 09:13]  So we break that monolith bottleneck that we have into an app server that orchestrates, and then we have the inference server that basically generates.

[09:14 - 09:19]  So on the left hand side, you see we have, for example, in the app. 

[09:20 - 09:34] Here or app service, we have 6 instances and they're, you know, handling different requests that are coming through like authentication, retrieval, caching, routing, so on and so forth.

[09:34 - 09:41]  All of the things you want to do before you call the generate, which requires running your LLM. 

[09:42 - 09:47] Then on the right hand side, we have the inference server, the inference tier.

[09:47 - 09:50]  And here you see two vllm.

[09:51 - 10:01]  So for now, just think of vllm as being the servers, the software that you're using to run lld. 

[10:02 - 10:20] And you know, this part now, this, you know, but the 2 vllm instances now can just focus on loading the model weights, you know, batching the requests that come in and then having the models generate the responses. 

[10:22 - 10:34] And since you're, you know, decoupling these two tiers right now, and they have different essentially operational profiles by splitting them.

[10:34 - 10:39]  Now you're able to kind of scale and evolve them on their own.

[10:39 - 10:46]  You're not, you know, you're not stuck essentially with everything in one pile. 

[10:47 - 10:53] So first on the hardware side, you know, you can run the app here on CPU.

[10:53 - 10:56]  For example, you don't need to necessarily run it on GPU.

[10:56 - 11:00]  But then for the inference side, you run it on GPU. 

[11:01 - 11:09] So this essentially helps, you know, keep some of the costs down by not running everything on GPU, which is expensive.

[11:11 - 11:14]  The second thing is on the scaling signal.

[11:14 - 11:21]  So the app tier, you know, scales as the requests come in, basically requests per second. 

[11:22 - 11:29] but on the inference side, the inference server basically the scaling. 

[11:29 - 11:39] ses on the size of the queue, like how deep the queue is and how much pressure you have on your GPU memory. 

[11:40 - 11:47] So basically, um, you know, scaling signals are different for these two.

[11:47 - 11:51]  And the way you would want to scale, also the services are different. 

[11:52 - 12:08] And then the third thing that you kind of gain by separating these services or by splitting things is that you're able to update each system independently.

[12:08 - 12:19]  So basically, you know, if there is an update to the app, you can, you know, deploy it as many times as you want without having to touch the inference tier. 

[12:20 - 12:29] Um, and the same with, you know, on the inference side, if you need to do redeploy or update something, you don't have to, you know, touch your app.

[12:29 - 12:37]  So they're, you know, uh, disjoint and you're able to have each one have its own release cadence. 

[12:39 - 12:52] Okay, now in terms of how this would be done in the code, this is basically, you know, what we would do in the lab when I do the walkthrough.

[12:53 - 13:02]  But this is the part of the code where we are actually implementing that splitting of, you know, the app and the inference in code. 

[13:03 - 13:11] Okay, so um, you know, uh, in this inference client that you see, um. 

[13:12 - 13:16] you know, your first one, you're never like directly calling a model, right?

[13:17 - 13:25]  it's basically something that's getting passed in and you know, that's how you're calling.

[13:25 - 13:28]  so nothing is hard-coded essentially. 

[13:29 - 13:36] and we also are able to kind of configure everything through the configuration file.

[13:36 - 13:37]  okay, so. 

[13:38 - 13:51] You know, whether we want to run things locally or whether we are calling a remote server, all of those are part of the configuration that gets loaded and you know, it's used that way.

[13:52 - 13:53]  All right.

[13:53 - 13:55]  So. 

[13:56 - 13:59] This is basically how we are kind of splitting everything.

[14:00 - 14:11]  And another thing to kind of note here is that in this example, we have a timeout of 30 seconds, you know, for the client or upside.

[14:12 - 14:14]  And that is kind of a high number.

[14:15 - 14:30]  If you're really having a interactive experience, You probably want something that is much smaller, but since this is kind of an example, you know, it's not a big deal.

[14:30 - 14:30]  Okay.

[14:31 - 14:43]  Now, if you look at the bottom of the code, you also see in the terminal that, you know, now with the splitting that we have done, it's pretty simple, right?

[14:43 - 14:45]  We can kind of set the inference mode. 

[14:46 - 14:57] uh to be local or remote um and then you know also have the inference url and by doing that you're essentially able to you know. 

[14:58 - 15:03] Have your app server, for example, starting on forte 8000.

[15:03 - 15:14]  And then, you know, you have your endpoint that you the API endpoint that you can also ping to get question. 

[15:16 - 15:18] or get answers to your question. 

[15:20 - 15:22] now um. 

[15:24 - 15:28] as you remember in the I think was maybe the first um. 

[15:29 - 15:35] Class that we discuss kind of, you know, the different modes of operations, if you will.

[15:35 - 15:49]  So you know, deciding between if you want to do synchronous cute doors, you know, streaming service basically comes down to what kind of a user experience you're promising, right? 

[15:50 - 15:52] and here we see all three of them.

[15:52 - 16:00]  so on the left is the synchronous, which means you're basically going to wait for the results, right?

[16:01 - 16:07]  em, Somebody sends a question, you get the answers and that back then the next.

[16:07 - 16:21]  Now this is going to work fine or in a way even good if you know the requests are short, the tasks are you know kind of short and can be done fast.

[16:21 - 16:21]  Okay.

[16:22 - 16:29]  Then it's okay, you know, if you do synchronous because it's not going to lead into any issues. 

[16:30 - 16:36] then we have you know the queuing, which is let's collect the requests and then. 

[16:37 - 16:41] you know get a sent and process later. 

[16:42 - 16:45] Now this is a better option.

[16:45 - 16:54]  You know, when you have kind of heavy jobs, you know, it could be a nightly report that you know you want to run.

[16:54 - 16:56]  For example, that takes a long time.

[16:56 - 17:00]  It's slower than it makes sense to use queuing. 

[17:01 - 17:22] And here, what essentially happens is that instead of having your http connection open while things are getting processed in the backend, the app server basically sends a job ID back and then queues the work.

[17:22 - 17:23]  And when. 

[17:24 - 17:29] you know the prd is processed and the result is ready then you know the um. 

[17:30 - 17:33] user gets notified and gets the result back.

[17:34 - 17:37]  and then on the right, we have essentially streaming.

[17:37 - 17:42]  so this is, you know, essentially as. 

[17:43 - 17:47] things arrive as the responses arrive, you're basically showing those.

[17:48 - 17:55]  And for most, you know, interactive chat experiences, this is what happens, right?

[17:55 - 18:06]  Like, you know, ChatGPT or Copilot, any of those, usually the chatbot starts answering, you know, as it's getting or the model is. 

[18:06 - 18:09] em producing the answers. 

[18:11 - 18:26] And with this one, you don't necessarily, I think I kind of mentioned this before as well, but with streaming, you're not really making the generation faster.

[18:27 - 18:33]  It's really managing the perception of your customers, right?

[18:33 - 18:39]  Because if they see the tokens getting printed, you know it makes the time. 

[18:40 - 18:50] seem shorter while they're waiting in a way, but in reality it's not that you know streaming is able to speed the generation.

[18:51 - 19:06]  So essentially the kind of takeaway here is that you can wait for a fast work if you have you know really long running work queue it and you know use the streaming when. 

[19:07 - 19:12] it from the end user's perspective, seeing partial results helps. 

[19:14 - 19:25] Okay, so now that you know we have separated, you know, our processes essentially into the app tier and inference tier.

[19:26 - 19:33]  Now we want to essentially choose the right serving framework for each of these sites, okay?

[19:33 - 19:38]  And making sure that you know the services alive is ready to. 

[19:38 - 19:40] and they'll traffic etc. 

[19:44 - 19:44] Okay.

[19:45 - 20:03]  So, you know, when you want to essentially choose a serving framework, and by framework, what I mean is essentially the software that's running the AI models and serves, you know, the results to an application.

[20:04 - 20:05]  Okay, so that's what a framework means. 

[20:06 - 20:27] And when you're trying to choose this serving framework, it's kind of helpful to try and look, you know, split them or map them along these two axes, the type of the model that you have and how many models or pipelines your server needs to manage.

[20:28 - 20:28]  Okay.

[20:29 - 20:30]  So. 

[20:30 - 20:39] What you see here, these are kind of, you know, the um, most common, I would say, serving frameworks.

[20:39 - 20:51]  So vllm is great for high throughput, you know, LLM serving, because, you know, it has paged KV cache and continuous batching.

[20:52 - 20:59]  And I will kind of discuss, you know, KV cache and continuous batching in later slides.

[20:59 - 21:00]  So. 

[21:00 - 21:06] if you don't know what they are, um, don't worry for now, just you know, um. 

[21:07 - 21:15] You can kind of think of vllm as, you know, being a high throughput serving framework, because it has kv cash and continuous patching.

[21:16 - 21:23]  Then you have sg lang, which is also another strong um option for serving llms.

[21:23 - 21:30]  Um, and it's great, you know, if you wanna do prefix caching or you have kind of structured output generation. 

[21:32 - 21:46] Then if you have, you know, multi model, multi step, essentially orchestration, there is ray that, you know, is able to coordinate python based model pipelines.

[21:46 - 21:52]  And it does a good job of scaling, you know, deployments.

[21:52 - 21:57]  And as the demand is changing, basically scaling. 

[21:59 - 22:00] Then you have Triton.

[22:00 - 22:07]  It can handle many models and ensembles across essentially different framework.

[22:08 - 22:17]  So if you know have, if you have diverse model types or multiple pipelines, that's a great choice. 

[22:17 - 22:22] um i have tours serve here um. 

[22:23 - 22:28] That said, um, the note kind of says that this was archived in 2025.

[22:29 - 22:47]  Um, but the only reason I put it here is actually more of a cautionary note that, you know, when you want to use a software, especially now with vllm, uh, it's a really good habit to always check what the maintenance status for it is before you adopt it.

[22:47 - 22:55]  Um, because you don't want to go ahead and adopt something and then realize that it's not being actively deployed, maintained, etc. 

[22:57 - 23:05] So now on the right, you can see how our acme corporation is using these.

[23:05 - 23:12]  So they, for example, are using vllm to generate the em answer.

[23:12 - 23:16]  Triton runs their embedding model and reranker. 

[23:17 - 23:33] And then you have fastapi that's used for receiving requests and connections, basically to basically receive those requests and answer.

[23:33 - 23:40]  And so the kind of takeaway point here is that first, you know, you. 

[23:40 - 23:46] You want to pick the framework that matches your workload and what you really need.

[23:47 - 23:51]  And then the second thing is that you're not stuck with one of these.

[23:51 - 23:58]  You can actually combine them because each one, as you can see, has a different sort of strong suit.

[23:58 - 24:00]  So you could actually combine them. 

[24:01 - 24:05] um for kind of getting a bigger um. 

[24:06 - 24:07] ses them together. 

[24:09 - 24:16] Now here again, you know, in the code, you can see how this would work in practice.

[24:17 - 24:17]  So. 

[24:18 - 24:24] Um, here let's say it's the vllm that serves, you know, our model on the inference side.

[24:25 - 24:40]  Um, and then by doing that, by having this vllm, uh, it essentially is enabling our app to talk to the lld like it would through a standard API.

[24:40 - 24:40]  Okay.

[24:41 - 24:42]  So. 

[24:42 - 24:55] You know, basically on the inference side, the inference node, we can start our vlld server, you know, with You know, on the port 8001.

[24:56 - 24:59]  And then you can see, you know, some of these. 

[25:00 - 25:06] And of additional flags that are being passed like GPU memory utilization being 0.9.

[25:06 - 25:19]  So what this means is that the vllm can use up to 90% of the GPU memory for you know loading the LLM model weights having the KV cache. 

[25:21 - 25:26] Then there is the maximum model length, that's another argument you can set.

[25:26 - 25:43]  So when you, you know, here we have 8,192, this basically means that for each request that you receive, you're limiting the size, the combined size of input output to be that many tokens.

[25:43 - 25:46]  So by token, let's. 

[25:46 - 25:53] Assume it for now, let's just assume it's like a word, for example, or it's just a piece of text.

[25:53 - 26:05]  So what you're saying is this is between my input and output total, I'm limiting the total pieces of text to be 8192.

[26:06 - 26:20] Now, you know, on the app side, app tier, you can see we are instantiating essentially, you know, our API using OpenAI's Python client basically.

[26:21 - 26:21]  Okay.

[26:22 - 26:28]  And it's pointing, you know, to the URL for our server. 

[26:29 - 26:33] um, and here obviously I don't have any API key.

[26:33 - 26:41]  If you know, if you weren't using local, then obviously you want to supply the API key as well. 

[26:43 - 27:00] Now, the advantage you get here, you know, by doing what we have is since things are separate on the app and the server side, basically you get a client portability.

[27:00 - 27:04]  And so what that means is that you can use the exact same. 

[27:05 - 27:18] client interface that we have and you know the request shape um whether you're talking to a self-hosted vllm endpoint or a managed API.

[27:18 - 27:25]  So um you're kind of abstracting away that backend from your client.

[27:25 - 27:33]  So you know, By doing things this way, all the client needs to know is what is this interface.

[27:33 - 27:39]  And then in the back, you can swap things, change things, and that's not going to break anything. 

[27:49 - 27:51] okay, now one. 

[27:52 - 28:10] Thing to keep in mind is that you always, you know, now that we are splitting in our app tier and server tier, we always need to be mindful if the server is actually up and running.

[28:10 - 28:14]  Essentially, you can't just assume that it's, you know, it's there. 

[28:15 - 28:19] So because of that, we actually want to do 2 kinds of checks.

[28:20 - 28:27]  So one is the liveliness, which is basically the health check. 

[28:28 - 28:33] and what this is asking is is the application running and responding okay.

[28:33 - 28:39]  so if this check fails then basically it means nothing is running.

[28:39 - 28:42]  you need to restart your instance.

[28:42 - 28:43]  so. 

[28:45 - 28:49] Essentially, the infrastructure needs to be restarted.

[28:50 - 28:59]  And then, you know, again, you check if it's alive this time, then you can proceed to check for the readiness.

[28:59 - 29:02]  Now, the readiness check is. 

[29:02 - 29:05] saying is the model ready to handle requests.

[29:05 - 29:15]  So just because the system is up and running, it doesn't mean it's actually ready to process incoming requests.

[29:15 - 29:16]  Okay.

[29:16 - 29:26]  And the reason it's important to do this readiness check before you start sending traffic is that if it's not ready to. 

[29:27 - 29:32] process you know incoming request then you end up you know getting em. 

[29:33 - 29:37] kind of em a lot of requests that are not getting processed.

[29:37 - 29:42]  And you know, it it just backs the system up and. 

[29:44 - 29:57] you know, it kind of causes this, um, like a storm essentially, um, Of request, not getting processed in time and causing retries and whatnot.

[29:58 - 30:05]  So that's why it's really important to first check, you know, if everything is alive, there's a heartbeat.

[30:06 - 30:12]  And then after that, is it actually warmed up and ready to answer questions? 

[30:14 - 30:34] okay, so now that you know we saw the essentially the first lever we have, um, which was you know splitting our monolith process into two, um, processes one app server and or app tier and one server tier. 

[30:35 - 30:39] Now here is our second level that we have.

[30:40 - 30:47]  So here the question now is like essentially what is you know the. 

[30:48 - 30:51] How should we route the questions?

[30:51 - 30:56]  What you know models to use, you know, build versus buy.

[30:56 - 31:00]  So those are all the questions that fall here. 

[31:02 - 31:03] okay, now em. 

[31:05 - 31:10] because ah I'm not sure, you know, if people um. 

[31:11 - 31:16] um all have you know the background on lld and how things um. 

[31:17 - 31:18] essentially get generated.

[31:19 - 31:33]  The next three slides are just a very, very high level description of, you know, how generation works in vllm so that, you know, what we discuss after these essentially makes sense.

[31:34 - 31:34]  So. 

[31:35 - 31:38] lld at the core of it.

[31:38 - 31:44]  They all have this architecture, which is a transformer, okay?

[31:45 - 31:57]  And essentially, you know, as your text sequence is coming in, it gets, you know, processed by the transformer essentially in parallel.

[31:58 - 31:58]  And. 

[31:59 - 32:03] then it tries to generate the next token, okay?

[32:04 - 32:12]  and then when the next token is there, it appends it to the sequence, then takes that sequence in and generates the next token again.

[32:13 - 32:16]  so by. 

[32:17 - 32:40] you know, if we split this process essentially into kind of the prompt, which is what we kind of start our questions, for example, with, and then the answer, the prompt is usually called pre-fill because, you know, you have the text and. 

[32:41 - 32:44] It just needs to be quickly processed by the transformer.

[32:45 - 32:56]  But then when it comes to the answer portion, since the answering happens, you know, one token at a time, the generation, it's called decoding.

[32:56 - 32:59]  And that's, you know, that takes longer.

[32:59 - 33:00]  So. 

[33:01 - 33:06] Yeah, when people talk about vllm, you always hear pre-filled decode.

[33:06 - 33:12]  So what that means is, you know, you have your prompt, it gets, you know, processed quickly.

[33:12 - 33:17]  And then the decode is when the actual generation of the answer is happening, one token at a time. 

[33:20 - 33:32] Okay, now inside the transformer, the way it works essentially is this mechanism called attention.

[33:32 - 33:37]  Just like how humans, you know, read a sentence and process, right?

[33:38 - 33:41]  You read, you know, a sentence and kind of. 

[33:41 - 33:43] we have been trained to do it.

[33:43 - 33:46]  it's not the conscious thing, but we kind of connect.

[33:46 - 33:49]  okay, this word kind of goes with that word.

[33:49 - 33:54]  this the focus of this one is that right to make. 

[33:55 - 33:58] sense out of the meaning of the sentence.

[33:59 - 34:05]  So in transformers, the attention mechanism basically is similar.

[34:05 - 34:17]  And if you look at the mechanics of it, there are essentially three components, query, key, and value.

[34:17 - 34:18]  And. 

[34:19 - 34:29] The way you can think of it is, you know, when the transformer is processing one of the tokens in this in this sequence, right?

[34:29 - 34:35]  That processing that token, that token is your query or a question.

[34:36 - 34:40]  Now that query looks at all the other tokens. 

[34:42 - 34:45] And then which is the key essentially.

[34:45 - 34:52]  And depending on how much it matches with that key, it gets a value from it. 

[34:53 - 35:03] So this, these query key value kind of are from information retrieval, essentially domain.

[35:03 - 35:17]  So it it just means that okay, this token is looking at all the other tokens, seeing which one of these tokens it has to pay more attention to, and based on that, it you know, has a value. 

[35:18 - 35:36] So the reason this is so important is that these query key and values are essentially huge matrices of numbers that have to be processed when generation happens, essentially. 

[35:36 - 35:37] And so. 

[35:39 - 36:02] All the kind of optimizations that you will see, like, you know, kv cache and those things are concerned with how you, you know, optimize this process instead of, you know, having these huge, for example, matrices or having to reprocess everything for every token generation.

[36:02 - 36:03]  How can you reduce it? 

[36:04 - 36:05] em. 

[36:06 - 36:12] so that's where this concept of kv cache comes in.

[36:12 - 36:35]  so what kv cache does, it says, okay, during the pre-fill, since i already have all the text and all i need to do is just do one quick pass of calculating the key values for these, you know, tokens that I have, I do that and then I save these.

[36:35 - 36:57]  So that when it gets to the decode or the generation, instead of having to essentially redo all of these, you know, key values and reprocess for every token that gets generated, you can just look at the cache and pull those cached values so that you can speed things up. 

[37:00 - 37:01] Okay, all right.

[37:02 - 37:08]  So that's kind of a very high level description of how kv cash works.

[37:08 - 37:14]  Now here we can kind of see how the math or the numbers work essentially.

[37:15 - 37:19]  So let's say you know we have our prompt. 

[37:20 - 37:27] you know that blue block and let's say you know we have two thousand tokens. 

[37:28 - 37:32] uh, tokens mean pieces of text that are coming in with the prompt.

[37:33 - 37:33]  Okay?

[37:34 - 37:47]  So, as I mentioned, you can essentially use parallel computation, you know, uh, process, you know, that kind of block of uh text all at once.

[37:47 - 37:52]  And as you can see, that takes um 0.15 seconds. 

[37:52 - 37:53] Okay. 

[37:54 - 38:04] so this kind of this point 15 seconds is essentially that time to first token that we have already seen.

[38:04 - 38:09]  it's like the time that it takes till the very first token of the answer is generated.

[38:10 - 38:27]  okay, although in practice obviously there are other kind of overhead that gets added to it, but roughly speaking, time to first token is, you know, this the time that takes to process, you know, the prompt.

[38:27 - 38:35]  And then when you get to the decode, that's when the model is actually create generating one token at a time. 

[38:36 - 38:40] So you can see like, you know, the first you have full, then time staff.

[38:40 - 38:44]  So it's essentially generating one token at a time.

[38:45 - 38:46]  Okay.

[38:46 - 38:59]  And so here, if we say, let's say 10 millisecond second per token, then if the answer has 300 tokens, that's about three seconds.

[38:59 - 39:01]  That will take the model to generate the answer. 

[39:02 - 39:02] Right.

[39:03 - 39:23]  So essentially what this means is that, you know, when you have a long pro- uh long prompt and you're processing it, uh, it could actually be kind of fast because uh you know, a lot of the work is happening in parallel computation like the pre-field.

[39:23 - 39:24]  Okay.

[39:24 - 39:31]  But if you have a long answer, then it could take long because it's just the generation is sequential.

[39:31 - 39:32]  You can't do much about that. 

[39:34 - 39:53] And that's why, you know, when we discuss about streaming, it essentially streaming what it's doing is as each of these tokens are getting generated, they get passed to the user so that, you know, the user isn't sitting there looking at the black screen until all the answers ready. 

[39:55 - 39:57] Okay, now. 

[39:58 - 40:09] With that, let's see what essentially limits the speed of these two phases of, you know, the lld request.

[40:09 - 40:16]  Okay, so the bottom line, the question is, is doing the calculation. 

[40:17 - 40:25] you know the harder thing or takes longer or moving the data okay now um. 

[40:27 - 40:39] I don't know how many of you are familiar with, you know, how the GPU works and, you know, like kind of the memory storage for GPU.

[40:39 - 40:45]  But basically, you know, GPU has these cores, the cores kind of. 

[40:45 - 40:55] are able to do these math operations very quickly, and then there is memory that you know, em. 

[40:55 - 40:57] goes along with the g p u.

[40:57 - 41:03]  so there is the high bandwidth memory, uh, h b m and. 

[41:04 - 41:27] that's essentially where you like it's the largest pool of memory and that's where usually the em em models weights are stored and then you know you have the kind of on chip memory which is you know smaller like it holds less but it's faster to access you know in terms of. 

[41:27 - 41:29] Like moving the data.

[41:30 - 41:41]  So every time you have to move data from HBM to these course for processing that, you know, adds time essentially.

[41:41 - 41:51]  So a lot of the speed of work at the end of the day comes to how can we, you know, have least amount of data movement. 

[41:51 - 41:52] essentially. 

[41:53 - 42:03] So with that, I can see that the pre-fill phase, right, is essentially limited by how fast you can calculate something.

[42:04 - 42:07]  Because it, as I said, it's not generation.

[42:07 - 42:10]  Everything can be calculated in parallel.

[42:10 - 42:11]  So. 

[42:11 - 42:17] You're limited essentially by the calculation speed there.

[42:17 - 42:17]  Okay.

[42:19 - 42:34]  And since you know everything, all the processes happening or calculations in parallel, once you load the model weights once, you can just use it for all the tokens in the prompt essentially. 

[42:34 - 42:45] so that's why you know usually you will hear prefill is compute bound, meaning it's limited by you know the kind of. 

[42:46 - 42:48] compute um. 

[42:48 - 42:50] Speak essentially.

[42:51 - 42:54]  Now the opposite of that is a decode site, right?

[42:54 - 42:59]  So decode is usually memory em. 

[43:00 - 43:08] bound and what that means is that it's limited by the speed of data movement or the memory speed. 

[43:09 - 43:29] So essentially, since you're generating a new token pair request like one at a time, each step, each generation step still has to read the model weights again, you know, like then you could have your KV cache data.

[43:29 - 43:32]  So there is essentially less. 

[43:32 - 43:39] Math operations to do, and there is more data movement for the decode phase.

[43:40 - 43:45]  So that's why it's, you know, called it, you know, being memory bound.

[43:45 - 43:46]  So it's limited by em. 

[43:48 - 43:50] movement of the data. 

[43:50 - 43:53] okay now um. 

[43:53 - 44:05] just to point this out, I don't think anybody has a confusion, but you know, saying it's memory bound, it just means how fast you can move the data.

[44:06 - 44:10]  It doesn't mean whether you have enough memory or not.

[44:11 - 44:14]  That's not what the term refers to. 

[44:15 - 44:21] Okay, and also this is obviously somewhat of a simplified picture.

[44:22 - 44:24]  There is, you know, other things going on.

[44:24 - 44:35]  There is, you know, there are many ways you can speed things up essentially with GPU, but you know, at a very high level. 

[44:36 - 44:42] Um, what you need to kind of remember is prefill is compute bound and decode is memory bound. 

[44:46 - 45:00] All right, now, you know, let's see with with that in mind, um, what's the right way to speed up, you know, an llm, um, process, okay?

[45:00 - 45:16]  Because now that we know, you know, um, What is kind of limited by what, like what face, um, is limited by what resource essentially, um, Here you can see, right?

[45:17 - 45:25]  You know, the bar shows essentially the pre-fill in orange, you know, where we are processing the prompt.

[45:26 - 45:32]  Then we have our decode, you know, in purple, that's where we are generating the answer.

[45:32 - 45:36]  And then we have the input output token counts, right? 

[45:37 - 45:37] So. 

[45:38 - 45:41] with, you know, how many pto days there are.

[45:42 - 45:44]  and let's say there was, you know, other stuff in the prompt.

[45:45 - 45:50]  let's say we had 2,000 tokens in, 40 tokens out.

[45:51 - 45:53]  and this is pretty fast, right?

[45:54 - 46:02]  you know, you can just have a small model and it's able to answer this question pretty quickly. 

[46:02 - 46:06] Okay, now imagine you're using rag, right?

[46:07 - 46:09]  So if we are. 

[46:10 - 46:17] You know, using rag and let's say we to answer the question, we have retrieved 20 chunks.

[46:17 - 46:26]  Okay, so those 20 chunks, as you remember, they get added to the context to the prompt that's going to the em.

[46:26 - 46:29]  So now instead of 2000 tokens. 

[46:30 - 46:36] you have let's say 11000 tokens okay and your answer. 

[46:36 - 46:38] might be a little longer now.

[46:38 - 46:39]  Let's say 150.

[46:40 - 46:57] So now here you are going to have a longer time, obviously, you know, before the first token is generated, and also because you have more tokens generated, you know, the overall time is longer. 

[46:59 - 47:03] now, um, if you know the. 

[47:04 - 47:06] The prompt is draft incident summary, right?

[47:07 - 47:20]  You have say about 2,000 again in prompt going in, but now this summary is gonna be much longer, like 800 tokens out or even longer, right?

[47:20 - 47:25]  And given, you know, the the generation is sequential. 

[47:25 - 47:33] then majority of the time for this case is essentially spent in the decode stage.

[47:34 - 47:35]  okay, so. 

[47:37 - 47:50] depending on which one of these you have, essentially, you can kind of figure out what is the right or what optimizations you should use for it.

[47:50 - 48:00]  okay, so you know, um, One thing, for example, if if time to first so can is long, right?

[48:01 - 48:09]  One thing you can do potentially is to make your prompt the input shorter.

[48:09 - 48:13]  So there may be a lot of unnecessary tokens in your input.

[48:14 - 48:19]  If you take those out, then time to first token generation. 

[48:19 - 48:21] comes shorter em. 

[48:24 - 48:40] All right, now that we understand that, you know, not every client request or every question has the same complexity or latency profile. 

[48:41 - 48:46] The next question is, well, do you really need to use the same model for everything?

[48:46 - 48:47]  Okay, so. 

[48:48 - 48:53] The obvious answer is no, right?

[48:53 - 48:56]  Um, So. 

[48:57 - 49:05] there are a lot of questions like you know this how many p t o days do full time employees accrue um. 

[49:06 - 49:09] you don't really need a big model, right?

[49:09 - 49:15]  like a smaller model can handle these types of questions actually fairly well.

[49:16 - 49:18]  okay, so. 

[49:19 - 49:23] one way to figure out you know what's the. 

[49:23 - 49:35] The kind of models that you should use for say different scenarios is to have a breakdown of the profile of questions that you receive.

[49:35 - 49:47]  Okay, so here we have, you know, 58% of the questions are things that you can simply look up like a quick look up 30%.

[49:48 - 49:55] require you to explain and compare, and then 12% are essentially more complex or multi-step.

[49:56 - 50:13]  Okay, so what this then tells you is that more than half of the request can be handled by a small cheap model essentially, and you don't necessarily need to like have a 70 billion parameter model. 

[50:13 - 50:22] Use for those you can probably go to 8 billion parameter model and still have a good, you know, quality of answers.

[50:22 - 50:32]  Okay, so basically, you know, the this kind of points you in the direction of um. 

[50:33 - 50:36] you know, having this tiered or. 

[50:37 - 50:44] response or um cascaded essentially um response and models. 

[50:45 - 51:01] Okay, so um, you know, here we can see, um, Like basically the 3 ways that you can think of the kind of topology that you can have.

[51:01 - 51:06]  And by topology, what I mean is how you're going to arrange your system, right? 

[51:07 - 51:14] So the simplest thing is obviously sending everything to one powerful model.

[51:15 - 51:20]  Um this is, you know, you only have one model is simple to deploy and maintain.

[51:21 - 51:28]  That said, sending every easy question to an expensive model is gonna cost you a lot, right?

[51:28 - 51:33]  It's like, you know, hiring a senior specialist uh to. 

[51:33 - 51:36] kind of do like. 

[51:37 - 51:39] everyday simple tasks, right?

[51:39 - 51:40]  nobody does that. 

[51:41 - 51:46] um the second option is you know you can have essentially that cascade.

[51:46 - 51:52]  so you have a cheaper model for um you know things that are um. 

[51:53 - 51:54] Kind of easier to answer.

[51:55 - 51:58]  And then you have bigger models for things that are harder.

[51:59 - 52:06]  Now, um, this helps you essentially, you know, save, um, on the cost.

[52:07 - 52:20]  Now, the downside or the trade-off for it is that obviously you have two models now that you have to kind of, um, keep up with and maintain and make sure they're working reliably. 

[52:21 - 52:24] and also that when. 

[52:26 - 52:33] The small model, for example, says it's not able to answer and it sends it to the larger model. 

[52:34 - 52:42] that you know that rerouting essentially is gonna cost you twice as much, right?

[52:42 - 52:48]  because the small model had to process and it wasn't able to answer, then it sends it to the bigger model.

[52:49 - 52:53]  now if a lot of the. 

[52:54 - 53:02] The questions that come in are being escalated or sent to the bigger model, then you know, you're essentially running two models.

[53:02 - 53:05]  So your latency goes up and your costs.

[53:05 - 53:18]  So having this cascaded topology working really requires the small model to be good enough so that it can answer a lot of questions.

[53:18 - 53:18]  And it. 

[53:18 - 53:22] truly sense things that it cannot answer to the larger model. 

[53:24 - 53:29] And then, you know, at the very end, you have uh the managed API.

[53:30 - 53:42]  So that's, you know, when essentially uh you're just using um you know, let let's say like ChatGPT or OpenAI's uh APIs.

[53:42 - 53:50]  And the nice thing about that is you don't have to deal with the infrastructure, you know, it's kind of faster in a way. 

[53:50 - 53:55] But you have to obviously pay for the usage.

[53:55 - 54:00]  And then, you know, there's limits on like how many requests you can send.

[54:02 - 54:11]  And also the other issue could be the data residency, meaning can you even send the data, right?

[54:11 - 54:12]  Because. 

[54:13 - 54:21] I'm sure you have all heard like, you know, when ChatGPT initially had come, I I think even right now, still a lot of people might do it.

[54:22 - 54:36]  Uh, they would, you know, people would ask or would, you know, share company confidential data as they were asking questions from ChatGPT, and obviously all of these are getting locked in the backend, so. 

[54:37 - 54:42] you're kind of leaking company confidential information, right?

[54:43 - 54:46]  so that's what this data residency means.

[54:47 - 54:58]  that if you're using managed api, you need to make sure that you're actually able to send that data to. 

[54:58 - 55:03] whoever um it is that you're using their API.

[55:04 - 55:16]  So essentially, you know, the kind of the main takeaway is that obviously a big model, like one big model is the most straightforward setup. 

[55:17 - 55:19] Um, but it could cost you.

[55:19 - 55:24]  And then you know, you have this cascade which could reduce the cost.

[55:25 - 55:29]  And then there's the managed API, which is. 

[55:30 - 55:35] the simplest, but then it comes with its own em kind of issues. 

[55:37 - 55:46] Now, in terms of, you know, how we would put kind of this cascade routing idea into code.

[55:46 - 55:52]  And this is, you know, from the lab, we can essentially see it here, right?

[55:52 - 56:00]  So in where we are answering the question, first of all, we are checking if there's. 

[56:01 - 56:03] Any cashed answer, okay?

[56:03 - 56:07]  If there is great, we return the cashed answer.

[56:07 - 56:15]  If not, then, you know, we say, okay, let's generate the answer.

[56:15 - 56:22]  And here we are saying, you know, let's use rag with three chunks, okay? 

[56:23 - 56:27] And the model that we're using is the cheap model.

[56:27 - 56:28]  Okay.

[56:28 - 56:33]  Now, here comes the gating part, right?

[56:33 - 56:40]  So if the quality doesn't pass, essentially, this is the most important part.

[56:41 - 56:51]  That if the quality of the answer isn't good or, you know, the small model isn't able to answer, that's when. 

[56:52 - 56:55] Essentially, you call the larger model, okay. 

[56:56 - 57:04] So we also want to keep track of these escalations metrics.

[57:04 - 57:18]  So that's why you see, you know, we increment, you know, every time we call the larger model because that's how you can determine, you know, if things are really working or if you're ending up pretty much sending everything to the large model.

[57:18 - 57:20]  Anyways, okay. 

[57:21 - 57:23] now um. 

[57:25 - 57:32] basically in this needs quality, that's where we are keeping our triggering condition, right?

[57:32 - 57:48]  uh, so for example, you know, if the top citation, uh, the evidence is kind of weak, uh, that's, you know, one way the model would say, well, I didn't find anything, um, and. 

[57:48 - 57:58] You know, sends it to the larger model, or maybe if there's a multi-part prompt and you know that gets sent to the larger model. 

[57:58 - 58:22] So now, by doing this, having this cascaded kind of processing routing, we can essentially save or send 28% or almost 30% of the questions to the larger model, and then 70% are essentially resolved by the smaller model. 

[58:23 - 58:27] so that's a pretty decent amount of em. 

[58:28 - 58:31] you know, money you can save essentially by doing this. 

[58:34 - 58:52] Now, you know, just to reiterate, this whole cascading idea only saves you money if essentially the cheap model can really process majority of the questions. 

[58:53 - 58:56] So, you know, just make it kind of concrete.

[58:57 - 59:02]  Let's assume that, you know, the cost has this equation.

[59:02 - 59:10]  Okay, so you have a base cost of 0.3, you know, to run the cheap model.

[59:10 - 59:13]  And then p is essentially the. 

[59:14 - 59:19] portion of the questions that have to be escalated to the larger 70 billion model.

[59:20 - 59:34]  Okay, so the dash line here on the graph is essentially if you were to send every question or every query that comes straight to the larger model to the 70 billion model. 

[59:35 - 59:50] Now, if you look, you know, if you're looking at the portion like the green bars up to gray and red, the green bars are saying, okay, if we have, you know, like em. 

[59:51 - 01:00:01] about i don't know it's kind of hard to maybe 10 percent um or 28 or even 50 percent. 

[01:00:01 - 01:00:09] of, you know, the questions are being sent to the large model, you're still below that break-even point.

[01:00:09 - 01:00:18]  But then around, you know, 70%, that's, you know, if you send 70%, you're essentially breaking even.

[01:00:19 - 01:00:23]  And then beyond that, essentially, there's no point, right?

[01:00:23 - 01:00:29]  Because you're kind of running two models essentially in parallel at this or sequentially. 

[01:00:30 - 01:00:41] so you kind of need to do this type of analysis um you know before you decide um on this cascade um. 

[01:00:42 - 01:01:06] kind of uh topology or uh even if you already have decided this kind of analysis helps you because you can look at different uh types of small model because there you have a lot of options to choose from right and you can kind of look at this type of graph for different um types of small models that. 

[01:01:06 - 01:01:11] to have at your disposal and see which one makes the most sense essentially. 

[01:01:14 - 01:01:22] Okay, so you know, we um kind of saw how we can split um. 

[01:01:23 - 01:01:28] the compute and kind of route traffic across models.

[01:01:29 - 01:01:43]  So the next essentially big architectural question or architectural and I would say economic decision that you have to make is whether you want to. 

[01:01:43 - 01:01:48] you know, uh, self-host or use managed APIs. 

[01:01:54 - 01:01:55] So. 

[01:01:57 - 01:02:11] When you are trying to make this decision, whether to go down the route of self-hosting the GPU infrastructure or calling it a managed API, essentially. 

[01:02:12 - 01:02:14] It comes down to a few things.

[01:02:15 - 01:02:18]  Obviously, what is your daily request volume?

[01:02:19 - 01:02:21]  How steady is the traffic?

[01:02:22 - 01:02:28]  And also the engineering overhead that your organization is willing to take on.

[01:02:28 - 01:02:29]  Okay.

[01:02:29 - 01:02:36]  So here, if we look at, you know, this kind of illustrative cost curve that we have. 

[01:02:36 - 01:02:39] The blue line is essentially the managed API.

[01:02:39 - 01:02:39]  Okay.

[01:02:40 - 01:02:52]  So, you know, when the daily em spend essentially goes up as you have more em volume of, you know, traffic that em you're processing. 

[01:02:53 - 01:03:00] and then the flat green line is essentially owning the infrastructure, so. 

[01:03:01 - 01:03:14] Here, if you're under 27K, 27,000 questions a day, it, you know, seems reasonable to use a managed API.

[01:03:14 - 01:03:15]  It's essentially cheaper.

[01:03:15 - 01:03:24]  But then, you know, once you kind of cross that break even point, and you have more than 27,000 questions. 

[01:03:25 - 01:03:29] then self hosting makes more sense. 

[01:03:30 - 01:03:30] Now. 

[01:03:32 - 01:03:37] that said, it's actually not just the question of cost.

[01:03:37 - 01:03:40]  okay, so um. 

[01:03:41 - 01:03:44] going back to that data residency thing, right?

[01:03:44 - 01:03:54]  you may not be able to use, you know, the managed api for everything.

[01:03:54 - 01:03:58]  and actually, let's look at the. 

[01:03:58 - 01:04:01] more concrete example, so. 

[01:04:01 - 01:04:04] For example, you know, going back to our acme thing, right?

[01:04:05 - 01:04:14]  Let's say the acme app is running inside, you know, the private, the company's private cloud network, okay?

[01:04:15 - 01:04:19]  And it's in this EU West region, okay?

[01:04:19 - 01:04:26]  And then let's say that the vendor API is in US East region. 

[01:04:27 - 01:04:31] Okay, so two separate regions, em, now. 

[01:04:32 - 01:04:37] For the sake of discussion, let's say, you know, the engineering documents uh can go to the API.

[01:04:38 - 01:04:41]  There's no issue because, you know, there are the specs, nobody cares.

[01:04:42 - 01:04:56]  Um, but the HR questions or prompts, they need to stay in, you know, the company's region in EU West, um, because, you know, there there could be confidential information. 

[01:04:57 - 01:05:06] So essentially the app blocks, you know, these kind of questions from going to, you know, the other to the managed API site.

[01:05:07 - 01:05:16]  So this restriction is actually, you know, coming from the company policy, you know, legal requirements, all of those things. 

[01:05:18 - 01:05:21] and you have to comply with them.

[01:05:21 - 01:05:40]  So if that's the case, then you know, you either have to explicitly try and get, you know, kind of an approval to, you know, send these documents to that, you know, to the different region or just, you know, deal with. 

[01:05:40 - 01:05:50] um basically trying to do a self-hosting for that portion okay so you know that's one thing um. 

[01:05:50 - 01:05:51] to keep in mind.

[01:05:52 - 01:06:03]  And then the other thing to sort of keep in mind is that, you know, when you're using managed API, it kind of, there is a rate limit, right? 

[01:06:05 - 01:06:10] You have to kind of be cognizant of how much traffic that API is em. 

[01:06:11 - 01:06:12] willing to accept.

[01:06:12 - 01:06:20]  so here in you know the right hand side graph the red line is kind of the limit okay so. 

[01:06:21 - 01:06:25] And the black line, let's say, is uh, acme's demand.

[01:06:25 - 01:06:35]  So you can kind of see, you know, when obviously the um black line is under the red line, you know, you're okay.

[01:06:35 - 01:06:39]  But when the peak happens, essentially, you know, um. 

[01:06:41 - 01:06:52] You have kind of hit that limit and some of the requests may end up like, you know, getting this too many requests, for example.

[01:06:52 - 01:06:58]  And that will lead to some of your users, you know, experiencing failures, delays.

[01:06:59 - 01:07:05]  And because you also have this retries that happen, you could kind of. 

[01:07:05 - 01:07:12] run into a lot of like kind of becomes a vicious cycle if you will. 

[01:07:13 - 01:07:14] So. 

[01:07:15 - 01:07:18] when you're kind of comparing cost, um. 

[01:07:19 - 01:07:23] You need to also think about these two questions.

[01:07:23 - 01:07:27]  Are you allowed to send the data to a managed API?

[01:07:28 - 01:07:36]  And can the service, the managed API, handle the peak traffic that you know your application has? 

[01:07:39 - 01:07:57] Okay, now, you know, with that, let's look at, you know, how the app can keep working um when there is, you know, this external, let's say you're using the managed API rag, okay. 

[01:07:57 - 01:07:58] um. 

[01:07:59 - 01:08:04] let's see how you can build it so that things are at least reliable.

[01:08:04 - 01:08:26]  Okay, so you know, if the external API becomes kind of slow or unreliable, which this round out is, you know, basically the word for it, like the services having a hard time keeping up or struggling. 

[01:08:27 - 01:08:30] it's not completely dead, but it's struggling essentially. 

[01:08:31 - 01:08:35] so that's when you want to have this circuit breaker.

[01:08:36 - 01:08:43]  so if you remember in the first week, we had a discussion of this concept of a circuit breaker.

[01:08:44 - 01:08:48]  so it essentially has kind of like three states. 

[01:08:49 - 01:08:50] So. 

[01:08:51 - 01:08:57] Um, not very intuitively, at least to me, the closed state is actually the normal operation.

[01:08:57 - 01:09:07]  Okay, so, you know, the app is calling the API, you know, um, the tolerance is like five time timeouts within the 30 second.

[01:09:07 - 01:09:09]  If it's less than that, you're okay.

[01:09:09 - 01:09:13]  If it goes over that, then the circuit breakers trip. 

[01:09:14 - 01:09:20] uh if it's open, if the state is open, then you know you're not calling the api. 

[01:09:21 - 01:09:37] so you know instead of sending and you know the request and waiting you know on the uh kind of the service that's uh struggling uh you know you um kind of. 

[01:09:38 - 01:09:44] to you know the request and you're backing up and then there's this half open state.

[01:09:44 - 01:09:51]  so that's when you're kind of testing to see if um you know the remote um. 

[01:09:52 - 01:09:55] ses api is recovering or has recovered.

[01:09:55 - 01:10:05]  so you know, you can kind of ping it say every 60 seconds and see, um, you know, if you get a response back or not.

[01:10:05 - 01:10:07]  okay, so. 

[01:10:08 - 01:10:10] This is kind of your circuit breaker.

[01:10:10 - 01:10:22]  Now, the question is, okay, let let's say, you know, the circuit actually is open, meaning things have like the remote servers and working.

[01:10:22 - 01:10:23]  What do you do next?

[01:10:23 - 01:10:25]  We want to have a fallback sequence, right?

[01:10:26 - 01:10:34]  And we kind of discuss this, but you know, we could try a smaller model that, you know, we have self-hosted. 

[01:10:34 - 01:10:39] um to maybe at least try and give an answer.

[01:10:39 - 01:10:50]  um maybe if we have cached answers, try to, you know, um use the cached answer, assuming that, you know, um. 

[01:10:51 - 01:11:03] the user is authorized to get that answer because you know uh even when you're using cached answers you have to respect you know the confidentiality and all those uh data access rules. 

[01:11:04 - 01:11:04] um. 

[01:11:05 - 01:11:12] the same as you would, you know, if you were generating the answer, and then you know, em. 

[01:11:13 - 01:11:19] It might at the worst case scenario say, sorry, things are not working.

[01:11:19 - 01:11:31]  But what you really want to avoid in this scenario is just basically sending retry after retry. 

[01:11:32 - 01:11:43] because that all that happens is you're kind of creating this like you're worsening the overload on the remote server.

[01:11:44 - 01:12:10]  And also, you know, in this case, make sure that you're logging the fallback answers because that's one way to see, you know, how your system is performing when there is, you know, uh like a brownout and um that the quality at least of the answers that your fallback mechanism is providing is reasonable. 

[01:12:12 - 01:12:14] Okay, so. 

[01:12:14 - 01:12:27] With that, let's say, you know, acme, you know, has done their analysis, their costs and, you know, traffic, all of these things.

[01:12:28 - 01:12:33]  And, you know, let's say they have chosen to go with this hybrid setup, okay? 

[01:12:34 - 01:12:34] so. 

[01:12:35 - 01:13:00] the way, you know, we are looking at each row, we are basically assessing the response time, the cost, data residency, meaning can the data, you know, be sent to that service or not, you know, the capacity limit, maintenance support, how good the answer is as well.

[01:13:00 - 01:13:01]  Okay.

[01:13:02 - 01:13:13]  So, you know, the first thing is, you know, you send, um, you can send, you know, most of the questions to your internal model, a smaller one.

[01:13:14 - 01:13:20]  Um, then, you know, that smaller model can, uh, essentially escalate. 

[01:13:21 - 01:13:23] say to the seventy billion on. 

[01:13:24 - 01:13:37] um, when you have spike in the traffic, you can send, you know, the eligible requests, like, for example, the non-hld requests to the managed API.

[01:13:37 - 01:13:47]  But, you know, for the hld requests that should not be sent, um, you know, you keep those internal and, you know, you. 

[01:13:48 - 01:14:02] potentially either answer them with, for example, the smaller model or like maybe a bigger model if the smaller model is not good enough.

[01:14:03 - 01:14:12]  Now, obviously, if you know you go with self-hosting or at least self-hosting part of. 

[01:14:13 - 01:14:22] the infrastructure, you also need to look at the long-term maintenance that is involved with it, right?

[01:14:22 - 01:14:24]  Because it's not a one-time cost.

[01:14:24 - 01:14:30]  You have to put the infrastructure together, hire people to maintain it.

[01:14:31 - 01:14:37]  You need to essentially have people on call if. 

[01:14:38 - 01:14:39] something goes down.

[01:14:39 - 01:14:47]  So there's a lot of additional overhead that comes with self-hosting. 

[01:14:49 - 01:15:07] But obviously, for larger corporations or, you know, if you have confidential data, a lot of times that's really the right decision, regardless of that ongoing kind of cost of. 

[01:15:07 - 01:15:09] ah self-hosting. 

[01:15:11 - 01:15:25] okay, so that, you know, we are done with essentially the second lever we had, which was kind of, you know, the apology that we want to choose for serving. 

[01:15:26 - 01:15:34] Now we can actually move into different ways that we can make the model itself faster.

[01:15:35 - 01:15:39]  And one thing that I kind of. 

[01:15:41 - 01:16:00] should have mentioned maybe earlier on is that all of the things, all of the points that I'm discussing today apply to both kind of more traditional machine learning models as well as LLMs. 

[01:16:00 - 01:16:11] The part that is very clearly vllm related is, you know, kind of the pre-fill, uh, decode, kv cache, those pieces.

[01:16:12 - 01:16:29]  Um, but, you know, the overall like kind of the, um, mechanisms and the things that we are discussing sort of apply to both, um, regardless, uh, the main thing that I would say, the main. 

[01:16:29 - 01:16:48] Ryan, I think the difference is that when you have more traditional ML models, like for example, you know, the ticket classification model that we have in this ACME setup, for those, the thing that is important and. 

[01:16:49 - 01:17:13] I haven't really covered it in this set of slides today is that whole, you know, the feature, the feature store and making sure that, you know, the features that the model is going to use for prediction are, you know, up to date and they're consistent with, you know, whatever was used during training and those things.

[01:17:13 - 01:17:40]  So, that feature store concept and the pre-processing of the inputs, if you will, is less critical for LLMs because LLMs just process prompts, whereas with the traditional ML models, you have to pre-process the input, the raw data. 

[01:17:40 - 01:17:44] to extract the features that is going to be used for prediction.

[01:17:44 - 01:18:00]  So that portion, Is something that is going to require you to pay attention to in terms of the infrastructure, the cost, you know, how much latency adds, so on and so. 

[01:18:02 - 01:18:07] alright, with that kind of a side note um. 

[01:18:08 - 01:18:15] the first thing again, regardless of whether it's llm or traditional ml, you. 

[01:18:16 - 01:18:19] always want to start from a baseline, right?

[01:18:19 - 01:18:21]  And this, you know, is. 

[01:18:22 - 01:18:29] True across the board because you're not going to be able to optimize something that you haven't measure.

[01:18:30 - 01:18:41]  Okay, and this might sound like a very obvious statement to make, but. 

[01:18:42 - 01:19:02] I can like come up with a few examples in my career and fairly recent ones for that matter, where people don't necessarily do the baseline because they have a gut feeling of, oh, this model is going to do a good job.

[01:19:02 - 01:19:04]  I kind of know it.

[01:19:04 - 01:19:06]  You know, I have that. 

[01:19:06 - 01:19:09] I got feeling that this is just the right model here.

[01:19:10 - 01:19:13]  And they don't actually do any baseline, right?

[01:19:14 - 01:19:26]  And that baseline actually applies to both the model quality as well as what we are discussing here, which is today we are not really concerned about the quality.

[01:19:26 - 01:19:27]  We are assuming the quality is okay.

[01:19:28 - 01:19:30]  Now let's, you know, think about how we can. 

[01:19:31 - 01:19:39] Speed up the serving, so you know we care about the latency and kind of em p50 p95 those. 

[01:19:41 - 01:19:48] So you know, it's it's very important that you know before anything. 

[01:19:49 - 01:19:57] you kind of start your baselining and the second thing is that never ever. 

[01:19:58 - 01:20:16] uh, count on your average latency as what matters, because that's going to kind of hide, um, Actually, the typical experience a lot of times and how much weight user might face. 

[01:20:17 - 01:20:32] Again, this might on the surface sound like an obvious thing, but you know, even um you know, at amazon when we were deploying something um a couple of years ago. 

[01:20:33 - 01:20:42] You know, the the engineers had actually just looked at the P50 and that kind of fell within the sla that was allowed.

[01:20:43 - 01:20:51]  Um, and so, you know, we're kind of we're getting ready to go, you know, into our A B testing. 

[01:20:51 - 01:20:52] and. 

[01:20:53 - 01:21:02] then you know we started seeing some really really long uh late or large latency numbers.

[01:21:03 - 01:21:15]  long story, it just turned out that yeah, lo and behold, you have a long tail on this thing and p95 was way over the sla that's allowed. 

[01:21:16 - 01:21:17] and so. 

[01:21:18 - 01:21:33] The point I'm trying to make is that although these things seem on the surface kind of logical and things that you should check for first, it, when it comes down to it, um, it's easy sometimes to overlook.

[01:21:33 - 01:21:39]  So, you know, make sure you baseline, make sure you don't just look at average, look at P95.

[01:21:40 - 01:21:41] um. 

[01:21:41 - 01:21:52] And also the other thing that is really important is before you start up, start you know optimizing, have a. 

[01:21:53 - 01:22:11] Whether you want to call it a golden test set or whatever, just you know, a set of questions that you're using essentially every time you make an optimization so that you can use that same set of questions that test set. 

[01:22:12 - 01:22:29] for doing your benchmarking, okay, because you cannot like, you know, start with a set of questions, get your baseline numbers, and then make an improvement, and then use a different set of questions to benchmark, because then you're not comparing apples to apples. 

[01:22:33 - 01:22:49] Okay, so now once you have your baseline numbers, the real trick is understanding where the bottleneck is and trying to figure out how to optimize it.

[01:22:50 - 01:22:51]  Now. 

[01:22:52 - 01:22:57] I'm the first to say this, this is by no means an easy thing to do.

[01:22:57 - 01:23:01]  Obviously, you know, people make a whole career out of it.

[01:23:01 - 01:23:13]  And what's on this slide is just some typical things that would be the bottleneck and you know what you could do for it.

[01:23:13 - 01:23:22]  But this is not like, you know, tcc true for every scenario or you know the only things that can be the issue. 

[01:23:23 - 01:23:43] Um, so for example, like, you know, if the p95 is high, but your averages look fine, typically this means, you know, the requests that are coming in are kind of backing up or queuing up, you know, during your um kind of peak traffic.

[01:23:43 - 01:23:50]  So, you know, things that you can do is continuous batching or maybe auto scaling. 

[01:23:51 - 01:23:53] uh, that those could be helpful.

[01:23:54 - 01:24:05]  um, if you, for example, notice that, you know, there's um time to first token is kind of long, then there is a slow first token.

[01:24:06 - 01:24:11]  it means that, you know, you're process or spending a lot of time processing a long prompt. 

[01:24:12 - 01:24:14] that pre-filled that we discussed.

[01:24:15 - 01:24:24]  So things that you can do is trying to make the prompt more compact, whether by passing in maybe less chunks of data. 

[01:24:25 - 01:24:30] or you know, taking unnecessary you know, tokens out of your prompt.

[01:24:30 - 01:24:32]  Um, that's one way. 

[01:24:37 - 01:24:39] um another thing might be. 

[01:24:40 - 01:24:52] that um you know when you're generating long answers, there is you know you notice um a lot of slowing up or the model being slow. 

[01:24:53 - 01:24:58] And that means you're in decode phase, right?

[01:24:59 - 01:25:08]  And remember, decode essentially is limited by how fast the data can be moved from the GPU memory.

[01:25:08 - 01:25:18]  So some of the things you can do is potentially quantizing the model, as we will see in the next few slides.

[01:25:18 - 01:25:20]  By doing that, the. 

[01:25:21 - 01:25:27] weights of the model will be smaller, take up less space, so moving them. 

[01:25:28 - 01:25:31] could be faster okay em. 

[01:25:33 - 01:25:36] Another one might be GPU is out of memory.

[01:25:36 - 01:25:42]  That could be that you have a lot of requests coming in or you have long conversation.

[01:25:43 - 01:25:49]  And if you're, you know, if you have kv cash, which most of the time, you know, the. 

[01:25:50 - 01:25:56] it's part of the serving framework, you know that. 

[01:25:57 - 01:26:00] Basically means you're kind of eating like that.

[01:26:00 - 01:26:02]  That's eating up into your em memory.

[01:26:03 - 01:26:18]  So you know, some of the things that you could do is use, for example, page kv em caching essentially, or you know, trying to again reduce the context.

[01:26:18 - 01:26:18]  So. 

[01:26:19 - 01:26:21] that's um. 

[01:26:21 - 01:26:23] some of the things. 

[01:26:24 - 01:26:43] And also another thing you can do is, you know, if you have a lot of easy questions or repeated questions, try to, you know, cash the answer and kind of first use the cash for that. 

[01:26:44 - 01:26:45] now this is em. 

[01:26:46 - 01:26:51] actually really important because um. 

[01:26:51 - 01:26:59] a lot of times um again kind of going back to the amazon you know the. 

[01:26:59 - 01:27:12] example that it was giving um like for example when we're looking you know at the typical like the top you know um. 

[01:27:13 - 01:27:20] percentile or quantile of the queries that would come in, you know, from the customers and shopping.

[01:27:21 - 01:27:26]  There were a handful of these questions that were very, very popular.

[01:27:27 - 01:27:31]  So for those, you can just kind of use the cash.

[01:27:32 - 01:27:40]  You don't need to have a separate call going and like, you know, kind of doing the whole em. 

[01:27:40 - 01:27:47] Like song and dance, if you will, to get an answer when you know you can just pull things from the cache.

[01:27:47 - 01:28:03]  The only thing you need to make sure is that you know the cache is up to date, you know, and the answer you're providing to the user in terms of like their confidentiality is okay, you can provide that answer.

[01:28:03 - 01:28:10]  But aside from those two, try to reuse and the cash answers as much as possible. 

[01:28:11 - 01:28:31] Now, one thing that I kind of want to mention is, in case you know, people have heard of prefix caching, that's when you're trying to reuse part of the prompt that you have processed.

[01:28:31 - 01:28:35]  Okay, so that's prefix caching because. 

[01:28:35 - 01:28:46] What that means is, you know, for example, a lot of people that use, for example, ChatGPT, right?

[01:28:47 - 01:28:53]  They may use like a big part of the prompt might be very similar, right, to them.

[01:28:53 - 01:28:59]  For example, it could be like the system prompts or, you know, kind of the things that. 

[01:28:59 - 01:29:01] are very common.

[01:29:02 - 01:29:10]  So a lot of times those prefixes are cash, like the you know, kind of KB for those is cash.

[01:29:10 - 01:29:15]  So by doing that, you know, you're able to speed up things.

[01:29:16 - 01:29:19]  But answer caching is a different thing.

[01:29:19 - 01:29:22]  You're reusing a whole completed answer.

[01:29:22 - 01:29:24]  It's not just part of a prompt. 

[01:29:25 - 01:29:32] So I just kind of wanted to make sure, you know, with the terminology, it's clear what we are discussing. 

[01:29:35 - 01:29:42] Okay, so now that you know, kind of discuss how we can get a solid baseline.

[01:29:43 - 01:29:59]  You know, let's look at the improvements that we can kind of look into or apply kind of in increasing order of cost and risk because you kind of want to go from the low hanging fruit, if you will. 

[01:29:59 - 01:30:00] um onward. 

[01:30:02 - 01:30:02] So. 

[01:30:04 - 01:30:17] the first thing is, you know, as i was discussing, um, whether you can use, you know, uh, or reuse, um, the answers that were given already.

[01:30:18 - 01:30:31]  And usually doing caching is, you know, kind of one of the best low-hanging fruits and cheap wins you can have in terms of speeding things up.

[01:30:31 - 01:30:32]  Okay.

[01:30:32 - 01:30:37]  And there are a few things that you can do with caching.

[01:30:37 - 01:30:47]  One is exact match, meaning you're like, you know, Matching the question to the exact same thing and sending the answer, then there's semantic matching.

[01:30:47 - 01:30:52]  So you know, you can see if the question is close enough to. 

[01:30:53 - 01:30:58] an existing question and then you send that saved answer em. 

[01:30:59 - 01:31:13] The prefix cash I just explained is essentially models safe calculations for you know these identical beginnings of the prompt that they get.

[01:31:15 - 01:31:18]  Now one thing to. 

[01:31:18 - 01:31:22] keep in mind here is um. 

[01:31:22 - 01:31:42] with the semantic cache, you have to be a little careful because, you know, sometimes the questions might, you know, be somewhat similar or at least if you're not, if you haven't tuned your threshold. 

[01:31:43 - 01:31:51] Well enough, you may end up, you know, thinking that 2 questions are similar and answering when they are not.

[01:31:51 - 01:31:52]  Okay.

[01:31:52 - 01:31:55]  And let's look at the codex example.

[01:31:55 - 01:31:58]  So it's a little bit more concrete.

[01:31:58 - 01:31:59]  What I mean by that.

[01:32:00 - 01:32:02]  So here. 

[01:32:02 - 01:32:10] you know, we're kind of looking at this semantic cache, so we kind of need em. 

[01:32:10 - 01:32:16] two things really to two guardrails ah to make sure that em. 

[01:32:17 - 01:32:20] Semantic caching is accurate.

[01:32:21 - 01:32:24]  So the first is the similarity threshold.

[01:32:24 - 01:32:31]  Remember, you know, the last week's lecture, I was discussing the embeddings, right?

[01:32:32 - 01:32:41]  So embeddings are essentially vectors of numbers, and they kind of have. 

[01:32:41 - 01:32:44] you know semantic meaning em. 

[01:32:45 - 01:32:47] encoded in them, if you will.

[01:32:47 - 01:33:07]  So the way, you know, semantic caching works is when the question comes in, you embed, you know, the question, get that vector for the question, you look in your cache, you know, answers, and if, you know, this vector is close to. 

[01:33:07 - 01:33:17] You know, the embedding of one of the questions that's in your, you know, cash answers, then you pull the answer, right?

[01:33:17 - 01:33:31]  And that closeness, like how close these two embeddings, the incoming versus what's cashed are is essentially done by this, you know, cosine similarity and having this threshold. 

[01:33:32 - 01:33:44] Okay, and it's important that you know, just you tune the threshold properly so that you don't end up with cases that you know. 

[01:33:45 - 01:33:51] Essentially, you end up confusing questions that sound similar, but they're not okay.

[01:33:51 - 01:33:59]  So that it's important to make sure that threshold is tuned properly.

[01:33:59 - 01:34:02]  And then the other thing is. 

[01:34:03 - 01:34:06] You also want to check for the version.

[01:34:07 - 01:34:19]  Okay, so you know, remember we discussed like, you know, the pto policy could change and index, you know, might get updated.

[01:34:20 - 01:34:30]  Now the answer, You know, the cash answer might be from the older corpus right before things got updated.

[01:34:30 - 01:34:33]  So that's why you also want to have a check.

[01:34:34 - 01:34:40]  And here you see is that best dot corpus underscore version, equal equal index dot version.

[01:34:40 - 01:34:48]  So what this is saying is was this cash answer created using the current document version? 

[01:34:49 - 01:34:52] And if it was not, then don't use it.

[01:34:52 - 01:34:55]  Don't send this answer, the cash answer back.

[01:34:55 - 01:35:00]  Okay, so basically, you know what we are doing here.

[01:35:00 - 01:35:07]  The the checks are saying, is this the same kind of question and is the answer. 

[01:35:08 - 01:35:19] Based on the current information, okay, so that's essentially what's really important when you're em trying to use a semantic caching. 

[01:35:22 - 01:35:23] Okay. 

[01:35:23 - 01:35:25] now, um. 

[01:35:26 - 01:35:32] Another thing that you know you could do to kind of speed things up.

[01:35:32 - 01:35:37]  Now let's say we're moving from the caching, which is kind of. 

[01:35:37 - 01:35:44] The easiest thing you can do is, you know, continuous batching.

[01:35:44 - 01:35:54]  So here you can see, you know, essentially each of these colored bars are, let's say, a request that is coming in.

[01:35:55 - 01:35:55]  Okay.

[01:35:56 - 01:36:01]  And then the length of these color bars is essentially representing. 

[01:36:01 - 01:36:04] um let's say how. 

[01:36:04 - 01:36:10] much time it will check or how many generation steps the answer needs.

[01:36:10 - 01:36:15]  So if the bar is longer, it takes longer, the answer is longer.

[01:36:15 - 01:36:20]  Okay, so each row is essentially a batch.

[01:36:20 - 01:36:22]  Okay, so. 

[01:36:22 - 01:36:30] When you know, when we have the dynamic batching, which is you know the top um. 

[01:36:31 - 01:36:31] Image.

[01:36:32 - 01:36:38]  So you have, you know, all the requests starting together, the A, B, C, and D, right?

[01:36:39 - 01:36:43]  Now, C is the shortest answer, it finishes, okay?

[01:36:44 - 01:36:54]  But, you know, it can't do anything because of the way things are until the longest answer finishes, which is B in that batch, okay? 

[01:36:55 - 01:37:05] so you can see that basically those empty kind of em gray area, those are all wasted em. 

[01:37:06 - 01:37:09] space on you know your GPU, right?

[01:37:09 - 01:37:13]  Essentially, you're not using the full capacity.

[01:37:13 - 01:37:22]  You may be like using, I don't know, a little bit over half of the capacity.

[01:37:22 - 01:37:23]  Now, what. 

[01:37:24 - 01:37:25] can be done.

[01:37:25 - 01:37:35]  And this one, you know, it's kind of part of the serving framework that you use, like we're discussing earlier, VLLM, SLA, and so on.

[01:37:37 - 01:37:39]  They can do continuous batching.

[01:37:39 - 01:37:42]  So what that means is that. 

[01:37:42 - 01:37:56] The server essentially figures out how it could put these incoming requests together so that there is no empty space left in the batches, if you will.

[01:37:56 - 01:38:04]  And so as soon as one request is processed, the next one starts.

[01:38:04 - 01:38:06]  Essentially, that's what. 

[01:38:06 - 01:38:09] Continuous batching is doing so now.

[01:38:09 - 01:38:22]  Doing it this way, you essentially end up, you know, maybe having a 90% use of your capacity, like basically 90% of the. 

[01:38:23 - 01:38:26] Time your sla are busy, okay?

[01:38:26 - 01:38:40]  And also, you know, the doing it this way, um, again, the GPU is able to uh reuse the model weights uh across multiple requests as well.

[01:38:40 - 01:38:41]  So. 

[01:38:42 - 01:38:48] Um, continuous batching essentially helps, uh, improve the throughput. 

[01:38:49 - 01:38:49] Okay. 

[01:38:55 - 01:39:08] alright, so the next thing is um essentially um you know auto scaling, so you know uh. 

[01:39:09 - 01:39:16] It's another way, um, to try and you know make things faster, um. 

[01:39:17 - 01:39:23] But you have to be kind of careful about three things.

[01:39:23 - 01:39:35]  So the three things that are listed here essentially because we are trying to speed up the generation by the element, right?

[01:39:35 - 01:39:39]  So we are kind of talking about the GPU bottleneck here. 

[01:39:40 - 01:39:57] So the first thing is you don't want to use the CPU usage as a signal to say, oh, I need to now scale up, okay, because essentially the CPU. 

[01:39:58 - 01:40:05] is handling, you know, tasks like receiving the request, coordinating, you know, the work, etc.

[01:40:06 - 01:40:13]  And then it passes the kind of the more expensive work to GPU, which is, you know, generation.

[01:40:14 - 01:40:21]  So most of the time, like the CPU is handling its work quickly. 

[01:40:21 - 01:40:27] And it's really not, you know, there is no signal really, right?

[01:40:28 - 01:40:32]  It's not showing that CPU usage has gone up because it's doing its job.

[01:40:32 - 01:40:35]  The issue is on the GPU side. 

[01:40:35 - 01:40:41] so that's why the first thing is you want to make sure you're using the right signal.

[01:40:41 - 01:40:48]  so you're essentially you want to use a signal that tells you how the gpu is handling it.

[01:40:49 - 01:40:53]  so one of those is you know the request queue.

[01:40:54 - 01:40:57]  okay, so essentially you know that. 

[01:40:58 - 01:41:00] green line here in the graph.

[01:41:01 - 01:41:09]  it shows, you know, the queue depth, like how many requests are waiting to be processed by the llm.

[01:41:09 - 01:41:10]  okay.

[01:41:11 - 01:41:18]  so, you know, here, for example, around eight fifty seven um. 

[01:41:19 - 01:41:24] The queue gets to the threshold that you've set.

[01:41:24 - 01:41:25]  Let's say it's 50.

[01:41:26 - 01:41:26]  Okay.

[01:41:26 - 01:41:38]  So that's an early kind of sign and trigger sign to say, okay, GPU is kind of hitting its capacity, essentially. 

[01:41:39 - 01:41:59] Um, other useful, you know, signals that you can use is, you know, how much of your kv cache has been used, um, because that basically, um, gives you an indication of how much em memory the active requests are consumed em. 

[01:42:01 - 01:42:08] then you have, you know, the em essentially p95 latency versus ah. 

[01:42:09 - 01:42:11] The sla of your system.

[01:42:13 - 01:42:28]  This is again another signal that you should be monitoring because it essentially is telling you if you know those requests that are slower are kind of getting to that threshold of. 

[01:42:28 - 01:42:36] going over your promised response time or the guaranteed response time. 

[01:42:38 - 01:42:50] Now, another thing to keep in mind is that with the auto scaling, let's say you, you know, first of all, you make sure you're using the right signals and they trigger, you know, auto scaling. 

[01:42:52 - 01:43:02] Another thing that you need to keep in mind is that the replan when they're coming online, it's not like they're gonna be ready instantaneously.

[01:43:02 - 01:43:04]  It's gonna take a bit of time.

[01:43:05 - 01:43:11]  So here, for example, let's say they were triggered at 8:57.

[01:43:12 - 01:43:17] and then they're actually ready for serving and processing the request at 901.

[01:43:17 - 01:43:22]  Okay, so that's like a four minute delay from when. 

[01:43:23 - 01:43:25] You know, you had the peak, um. 

[01:43:26 - 01:43:27] kind of traffic. 

[01:43:32 - 01:43:35] so essentially. 

[01:43:36 - 01:43:39] one thing you can do like you know with the um. 

[01:43:40 - 01:44:03] the dash blue line that you see here is, you know, you can do the pre-scaling, like maybe setting the trigger thresholds in a way that it triggers a little sooner so that you have time for the replicas to come up and come online and they're ready to serve. 

[01:44:04 - 01:44:05] before you hit. 

[01:44:06 - 01:44:08] kind of like the maximum.

[01:44:09 - 01:44:25]  So essentially, you know, the uh, tld are again is use the right signals, um, that essentially reflect your GPU, uh, demand or the demand on the GPU. 

[01:44:26 - 01:44:44] So that you can scale, you know, using the right signals and also account for, you know, the startup time that will take for the model to come online or the replicas to come online because they're not going to be ready right then and there. 

[01:44:47 - 01:44:50] ok, so now that we have seen the. 

[01:44:52 - 01:44:56] more cheaper operations, if you will, to speed things up.

[01:44:57 - 01:45:03]  You know, we kind of looked at caching, continuous batching, and then, you know, the auto scaling.

[01:45:04 - 01:45:10]  Now we are kind of moving to things that are a bit more surgical, I would say.

[01:45:11 - 01:45:15]  And they actually deal with the model itself and changing things. 

[01:45:17 - 01:45:20] so em the first thing is quantization. 

[01:45:22 - 01:45:41] And as you most likely are already familiar with it, quantization, what it does is just tries to use fewer bits to store the model weights, the numbers, so that you know the memory footprint is less.

[01:45:41 - 01:45:45]  And you know by doing that, you could potentially get some speed up. 

[01:45:45 - 01:45:46] as well.

[01:45:46 - 01:45:46]  Okay.

[01:45:47 - 01:45:54]  So, you know, let's, for example, go with our 8 billion model that we have discussed.

[01:45:56 - 01:45:58]  So you have 8 billion weights, right?

[01:45:59 - 01:46:01]  And these weights. 

[01:46:03 - 01:46:13] You know, could be stored either in FP32 or, let's say, FP16, int8, int4.

[01:46:13 - 01:46:21]  So each of those are, you know, essentially using less and less bits to store the weights.

[01:46:21 - 01:46:21]  Okay.

[01:46:22 - 01:46:23]  And. 

[01:46:25 - 01:46:45] as you essentially kind of reduce the number of bits to save these weights, you end up kind of having faster response essentially or the estimated minimum time you need to generate improves.

[01:46:46 - 01:46:49]  Okay, so that's this. 

[01:46:49 - 01:46:56] you know the decode floor is that you know estimated minimum time that you need now um. 

[01:46:57 - 01:47:11] If p32 is which which means you're not really quantizing, let's just say, um, that's a good thing to have when you're actually training the model, not serving it.

[01:47:11 - 01:47:14]  It's um almost. 

[01:47:15 - 01:47:25] never a good time or never a good as you know reason to use fp32 for serving.

[01:47:25 - 01:47:29]  so you know you can use bf16.

[01:47:30 - 01:47:37]  this is a pretty good starting point if you want to like kind of start with a baseline. 

[01:47:38 - 01:47:47] Um, from there you can then go to itil and typically speaking this is still uh. 

[01:47:48 - 01:47:59] Safe, I would say, uh, quantization, uh, value, but you obviously have to check for, um, the performance.

[01:48:00 - 01:48:07]  Int four, um, obviously gives you the most memory saving and kind of, you know, speeding things up. 

[01:48:08 - 01:48:16] but it comes with the potential quality degradation, so you do need to check for that. 

[01:48:19 - 01:48:20] All right.

[01:48:20 - 01:48:34]  Now, one thing to, you know, also keep in mind is that quantization obviously, you know, helps with em kind of reducing the memory that's used.

[01:48:34 - 01:48:40]  Em but, you know, when you're kind of doing the benchmarking, there are other things that come around. 

[01:48:41 - 01:48:42] this as well, right?

[01:48:43 - 01:48:55]  Because the overall performance includes like the computation, doing KV cache reads, um, you know, even quantization itself has overhead.

[01:48:55 - 01:49:02]  So it's, it, it does come with, you know, other things around it. 

[01:49:03 - 01:49:05] that you obviously have to account for. 

[01:49:07 - 01:49:09] now another thing to kind of. 

[01:49:10 - 01:49:17] be aware of is um like for example here saying you know um. 

[01:49:18 - 01:49:28] If I, you know, go to um four gigabit of of weights, like, you know, if I do the quantization like in four, right?

[01:49:28 - 01:49:34]  Uh, that I have four, uh, that, you know, gets my weights down to four gigabit.

[01:49:34 - 01:49:44]  That doesn't mean that, you know, you're still uh able to fit your entire or serve your entire model on a single, for example, GPU, because. 

[01:49:45 - 01:49:53] But em, there are other things that require memory beyond the model ways.

[01:49:53 - 01:49:55]  Okay, there's additional memory.

[01:49:55 - 01:50:05]  So there's the KB cache and like, you know, the other things around that you need to have space or memory for.

[01:50:05 - 01:50:07]  So em. 

[01:50:08 - 01:50:18] It's just something to keep in mind that you know the weights are not the only thing that consume memory and there's always more around it essentially. 

[01:50:21 - 01:50:21] Okay. 

[01:50:22 - 01:50:37] so here essentially we can kind of you know see a simplified version of how we can essentially quantize you know. 

[01:50:38 - 01:50:46] A model that was already trained using, you know, say, acme's actual traffic or workload, okay?

[01:50:48 - 01:50:48]  And. 

[01:50:49 - 01:51:03] The reason I'm saying already trained is important because when you discuss quantization, there are methods where you can do the training using quantization as well.

[01:51:04 - 01:51:06]  And that's not what I'm discussing here.

[01:51:07 - 01:51:13]  What we're discussing here is the model is already trained using, you know, FP32.

[01:51:13 - 01:51:14] Now we want to serve it.

[01:51:15 - 01:51:21]  So we are dealing with, you know, quantizing that, you know, that model for serving.

[01:51:22 - 01:51:22]  Okay.

[01:51:23 - 01:51:31]  So the first thing when you want to do this is it's really important to have a calibration data set.

[01:51:31 - 01:51:32]  And you can see it here. 

[01:51:33 - 01:51:45] em, because what that calibration data set is, it's essentially a small collection of real examples of, you know, what your system deals with.

[01:51:45 - 01:51:54]  In this case, acme say, uh, questions that, you know, um, people ask and. 

[01:51:55 - 01:52:10] You want to have this calibration data ses so that you can look at kind of the distribution of the activations. 

[01:52:11 - 01:52:21] For those questions between your full model, the fde 32 and the quantized, and what I mean by activation is um. 

[01:52:22 - 01:52:29] In case you're not familiar with it in neural networks, you know, you have these obviously neurons.

[01:52:30 - 01:52:38]  Those are the components, building blocks of neural networks, and they take inputs, okay?

[01:52:38 - 01:52:42]  And there, you know, each input gets multiplied by a weight.

[01:52:42 - 01:52:45]  Those are the weights of a model that we talk about. 

[01:52:46 - 01:52:56] And then those, you know, that way that sam goes through another function and that other function is some nonlinear function.

[01:52:57 - 01:52:57]  Okay.

[01:52:57 - 01:53:03]  And that nonlinear function is basically the activation function.

[01:53:03 - 01:53:04]  Okay.

[01:53:04 - 01:53:15]  So if you think about the neuron, like, you know, in the brain, you can think of it as, you know, you get these input signals to the neuron and sometimes the neuron fires. 

[01:53:16 - 01:53:21] Because it's been activated and sometimes it's it doesn't fire because it's not activated.

[01:53:21 - 01:53:23]  So that activation function. 

[01:53:24 - 01:53:27] is you know what we are kind of discussing here.

[01:53:27 - 01:53:42]  And the reason it matters is that essentially the these activation you know values across all these neurons in your you know network um. 

[01:53:43 - 01:53:51] determine, you know, the kind of the final answer, if you will, the kind of what the model generates.

[01:53:52 - 01:54:08]  So the reason, you know, we are looking at this calibration data set and looking at the activation distribution is to make sure that essentially kind of the quantized model is behaving similar to. 

[01:54:08 - 01:54:09] the full model. 

[01:54:10 - 01:54:10] Okay.

[01:54:11 - 01:54:18]  Now, uh, here you also see that, um, you know, you're kind of specifying the scheme.

[01:54:18 - 01:54:21]  So it says w8a8.

[01:54:21 - 01:54:22]  So w means the weight.

[01:54:23 - 01:54:31]  So you're saying, I want to quantize the weights of the model to 8 bit and also the activations, okay?

[01:54:32 - 01:54:33]  Because. 

[01:54:33 - 01:54:47] You know, as I said, the weights are what gets multiplied by the input, and then you have the activations, and you know, you don't need to always have them quantized by the same amount.

[01:54:47 - 01:54:50]  You can have kind of different levels.

[01:54:50 - 01:54:55]  And then the other thing you see here is ignore a em head.

[01:54:56 - 01:54:57]  What this means is that. 

[01:54:58 - 01:55:08] you know, when you're at the very last layer where you're actually making a prediction of the next tao can don't quantize that. 

[01:55:08 - 01:55:11] kind of excluded from quantization.

[01:55:11 - 01:55:12]  Okay.

[01:55:12 - 01:55:25]  So this is a very simple way of quantizing, you know, or post-training quantization of a model.

[01:55:25 - 01:55:25]  Okay.

[01:55:26 - 01:55:40]  And once you've done that, you can save that model and then you, as you can see, you know, if you're, let's say you're using VLM to serve the model, You can just basically call that quantized model and load it. 

[01:55:40 - 01:55:41] okay. 

[01:55:43 - 01:55:45] now em. 

[01:55:47 - 01:55:48] hero um. 

[01:55:50 - 01:55:53] this is basically um. 

[01:55:54 - 01:56:02] What you really need to keep in mind when you deal with quantization is that you need to test the answer quality.

[01:56:02 - 01:56:08]  So this is different than that calibration data set I just mentioned about the activations.

[01:56:08 - 01:56:12]  Okay, that is more of kind of comparing these. 

[01:56:13 - 01:56:22] Distribution of activations between the two models, but that doesn't by itself guarantee the answer quality is good.

[01:56:22 - 01:56:31]  So you always always always want to have an evaluation data set or a golden data set, whatever you want to call it.

[01:56:32 - 01:56:38]  That has, you know, some number of questions, maybe say like 300 questions. 

[01:56:39 - 01:56:47] with answer like a good answer reference answer and then when you know you em. 

[01:56:48 - 01:57:03] Do the quantization, you kind of look at, you know, the performance of the model, you know, with different quantization, like, you know, in four, or into eight, BF sixteen.

[01:57:04 - 01:57:12]  And another thing you notice here is that you're not looking at a single. 

[01:57:12 - 01:57:15] Like performance, you're not just saying all 300 questions.

[01:57:16 - 01:57:19]  Let's see how they are, they are, you know, performing.

[01:57:20 - 01:57:25]  It's actually, it's uh kind of splitting by the type of question.

[01:57:25 - 01:57:33]  Okay, so like yeah, policy lookups, speak uh numbers, multi-step, and then you have to overall.

[01:57:33 - 01:57:36]  The reason is that um. 

[01:57:36 - 01:57:38] a lot of times and this is. 

[01:57:39 - 01:57:54] Actually, very typical, you know, with traditional ML models, like when you're, you know, looking at the performance, you usually look at, you know, performance by different kind of cuts of your data, right?

[01:57:55 - 01:58:06]  Um, for example, like you know, let's say you're using some model to predict, um, i don't know, um. 

[01:58:07 - 01:58:11] Uh, how much books should be donated to schools?

[01:58:11 - 01:58:12]  Something like that, right?

[01:58:13 - 01:58:19]  Um, you may like, for example, look at the performance of that model by the area code, right?

[01:58:20 - 01:58:26]  Or by, I don't know, uh, the income of the families that go to the school, things like that.

[01:58:26 - 01:58:30]  So that's, you know, when you kind of look at performance. 

[01:58:31 - 01:58:36] Um, kind of from different angles or different cuts of the data.

[01:58:36 - 01:58:38]  And it's the same thing here because. 

[01:58:39 - 01:58:47] overall gives you just you know everything in aggregate, but it is possible that like. 

[01:58:48 - 01:58:49] Overall would look good.

[01:58:49 - 01:58:55]  But one of these, you know, stratifications would actually perform really bad when you look at it.

[01:58:56 - 01:59:09]  And so, you know, you, you need to kind of look at, you know, different stratifications to make sure that, you know, the quantization is working well across the board. 

[01:59:13 - 01:59:13] Okay. 

[01:59:14 - 01:59:16] now em. 

[01:59:18 - 01:59:24] we looked at quantization, so that's kind of the first thing you can try.

[01:59:26 - 01:59:37]  but let's say that's not enough, and you still need to try and make the model smaller so that things can be. 

[01:59:37 - 01:59:38] run faster.

[01:59:40 - 01:59:45]  So then you look at essentially pruning and distillation. 

[01:59:46 - 01:59:46] em. 

[01:59:48 - 02:00:00] so em pruning simply means, you know, you're really removing parts of the model that is not considered useful.

[02:00:01 - 02:00:05]  so what that means is that, you know, with. 

[02:00:06 - 02:00:18] All these lldm's essentially the model consists of you know these weights and the weights are you can think of them as these matrices right matrices of number.

[02:00:18 - 02:00:21]  So here the blue kind of. 

[02:00:21 - 02:00:21] Ryan, this is sam.

[02:00:21 - 02:00:21]  I have a question.

[02:00:21 - 02:00:21]  So, I think you mentioned that the pruning is done on the hero.

[02:00:21 - 02:00:22]  So, the hero is the model that is being trained.

[02:00:22 - 02:00:22]  And then, the pruning is done on the hero.

[02:00:22 - 02:00:22]  But, I think you mentioned that the pruning is done on the hero.

[02:00:23 - 02:00:23]  So, the hero is the model that is being trained.

[02:00:23 - 02:00:23]  And then, the pruning is done on the hero.

[02:00:23 - 02:00:23]  But, I think you mentioned that the pruning is done on the hero.

[02:00:23 - 02:00:24]  So, the hero is the model that is being trained.

[02:00:24 - 02:00:24]  And then, the pruning is done on the hero.

[02:00:24 - 02:00:24]  But, I think you mentioned that the pruning is done on the hero.

[02:00:24 - 02:00:25]  So, the hero is the model that is being trained.

[02:00:25 - 02:00:25]  And then, the pruning is done on the hero.

[02:00:25 - 02:00:25]  But, I think you mentioned that the pruning is done on the hero.

[02:00:25 - 02:00:26]  So, the hero is the model that is being trained.

[02:00:26 - 02:00:26]  And then, the pruning is done on the hero.

[02:00:26 - 02:00:26]  But, I think you mentioned that the pruning is done on the hero.

[02:00:26 - 02:00:27]  So, the hero is the model that is being trained.

[02:00:27 - 02:00:27]  And then, the pruning is done on the hero.

[02:00:27 - 02:00:27]  But, I think you mentioned that the pruning is done on the hero.

[02:00:27 - 02:00:28]  So, the hero is the model that is being trained.

[02:00:28 - 02:00:28]  And then, the pruning is done on the hero.

[02:00:28 - 02:00:28]  But, I think you mentioned that the pruning is done on the hero.

[02:00:28 - 02:00:28]  So, the hero is the model that is being trained.

[02:00:28 - 02:00:29]  And then, the pruning is done on the hero.

[02:00:29 - 02:00:29]  But, I think you mentioned that the pruning is done on the hero.

[02:00:29 - 02:00:29]  So, the hero is the model that is being trained.

[02:00:29 - 02:00:30]  And then, the pruning is done on the hero.

[02:00:30 - 02:00:30]  But, I think you mentioned that the pruning is done on the hero.

[02:00:30 - 02:00:30]  So, the hero is the model that is being trained.

[02:00:30 - 02:00:31]  And then, the pruning is done on the hero.

[02:00:31 - 02:00:31]  But, I think you mentioned that the pruning is done on the hero.

[02:00:31 - 02:00:31]  So, the hero is the model that is being trained.

[02:00:31 - 02:00:32]  And then, the pruning is done on the hero.

[02:00:32 - 02:00:32]  But, I think you mentioned that the pruning is done on the hero.

[02:00:32 - 02:00:32]  So, the hero is the model that is being trained.

[02:00:32 - 02:00:32]  And then, the pruning is done on the hero.

[02:00:32 - 02:00:33]  But, I think you mentioned that the pruning is done on the hero.

[02:00:33 - 02:00:33]  So, the hero is the model that is being trained.

[02:00:33 - 02:00:33]  And then, the pruning is done on the hero.

[02:00:33 - 02:00:34]  But, I think you mentioned that the pruning is done on the hero.

[02:00:34 - 02:00:34]  So, the hero is the model that is being trained.

[02:00:34 - 02:00:34]  And then, the pruning is done on the hero.

[02:00:34 - 02:00:35]  But, I think you mentioned that the pruning is done on the hero.

[02:00:35 - 02:00:35]  So, the hero is the model that is being trained.

[02:00:35 - 02:00:35]  And then, the pruning is done on the hero.

[02:00:35 - 02:00:36]  But, I think you mentioned that the pruning is done on the hero.

[02:00:36 - 02:00:36]  So, the hero is the model that is being trained.

[02:00:36 - 02:00:36]  And then, the pruning is done on the hero.

[02:00:36 - 02:00:37]  But, I think you mentioned that the pruning is done on the hero.

[02:00:37 - 02:00:37]  So, the hero is the model that is being trained.

[02:00:37 - 02:00:37]  And then, the pruning is done on the hero.

[02:00:37 - 02:00:38]  But, I think you mentioned that the pruning is done on the hero.

[02:00:38 - 02:00:38]  So, the hero is the model that is being trained.

[02:00:38 - 02:00:38]  And then, the pruning is done on the hero.

[02:00:38 - 02:00:39]  But, I think you mentioned that the pruning is done on the hero.

[02:00:39 - 02:00:39]  So, the hero is the model that is being trained.

[02:00:39 - 02:00:39]  And then, the pruning is done on the hero.

[02:00:39 - 02:00:39]  But, I think you mentioned that the pruning is done on the hero.

[02:00:39 - 02:00:40]  So, the hero is the model that is being trained.

[02:00:40 - 02:00:40]  And then, the pruning is done on the hero.

[02:00:40 - 02:00:40]  But, I think you mentioned that the pruning is done on the hero.

[02:00:40 - 02:00:41]  So, the hero is the model that is being trained.

[02:00:41 - 02:00:41]  And then, the pruning is done on the hero.

[02:00:41 - 02:00:41]  But, I think you mentioned that the pruning is done on the hero.

[02:00:41 - 02:00:42]  So, the hero is the model that is being trained.

[02:00:42 - 02:00:42]  And then, the pruning is done on the hero.

[02:00:42 - 02:00:42]  But. 

[02:00:43 - 02:00:48] And you could have, you know, either unstructured or structured pruning.

[02:00:49 - 02:01:00]  Now, the only reason I'm kind of mentioning this because, you know, pruning by itself is a whole kind of, you know, domain.

[02:01:00 - 02:01:04]  And it's not something you can cover in one slide.

[02:01:04 - 02:01:06]  This is more of. 

[02:01:06 - 02:01:14] being aware of you know different methods and what to kind of look for at least. 

[02:01:14 - 02:01:30] So when you, you know, when you're looking at the unstructured tuning, since you know the weights that get zeroed out are kind of scattered all over, you may not get as much. 

[02:01:31 - 02:01:37] improvement as you would like because you know in a way that em. 

[02:01:37 - 02:01:41] program still has to go kind of around these heroes, right?

[02:01:42 - 02:01:45]  uh, to get to where the weights are.

[02:01:45 - 02:02:07]  so, um, if, unless you have specialized like kernels that can deal with sparsity, a lot of times kind of having this irregular zeroing or the unstructured pruning doesn't give you as much speed up as you would hope for. 

[02:02:08 - 02:02:19] Then the structured pruning obviously is when you kind of are removing entire components in a model.

[02:02:20 - 02:02:27]  And here you can see visually, you kind of like get rid of say 2 columns of em. 

[02:02:27 - 02:02:28] mttr.

[02:02:28 - 02:02:36]  So this results in, you know, another matrix that is still dense, right?

[02:02:36 - 02:02:38]  It doesn't have that sparsity pattern.

[02:02:38 - 02:02:46]  So it actually could, you know, really give you real speed ups on a GPU. 

[02:02:48 - 02:02:52] ah now there's also this you know and video um. 

[02:02:53 - 02:02:56] You know, there's a two for sparsity.

[02:02:57 - 02:03:04]  And I'm mentioning it in case, you know, you have seen it somewhere.

[02:03:05 - 02:03:12]  So this is kind of specifying actually the pattern of the sparsity.

[02:03:13 - 02:03:18]  So it's kind of saying having two zeros in a group of four. 

[02:03:18 - 02:03:21] Okay, so this is. 

[02:03:21 - 02:03:41] Yeah, these are all kind of you have to look at really at go down to the GPU level and look at those um to see what kind of pruning would be helpful uh you know given the GPU and um. 

[02:03:42 - 02:03:45] kind of the implementation et cetera. 

[02:03:45 - 02:03:46] Okay. 

[02:03:48 - 02:03:56] Okay, now the next em thing that you can do is distillation.

[02:03:57 - 02:04:06]  So when you do distillation, what you're essentially doing is your training is smaller model.

[02:04:06 - 02:04:21]  And that's why it's kind of like a more of a last resort, if you will, because it or it's not a cheap way of speeding things up because it actually requires training a model.

[02:04:23 - 02:04:27]  And what you're doing is, you know, you're taking this really large model.

[02:04:27 - 02:04:30]  Let's say the 70 billion model that we. 

[02:04:31 - 02:04:41] Um, have been discussing and, um, you know, you want to train a smaller 8 billion, um, model. 

[02:04:42 - 02:04:45] and so what you know tm. 

[02:04:46 - 02:04:52] ses, you know, you put in these em say examples, you have your training example and. 

[02:04:53 - 02:04:56] the teacher gives the answers and. 

[02:04:57 - 02:04:59] so does you know the em. 

[02:05:00 - 02:05:01] essentially the student.

[02:05:01 - 02:05:14]  And so the way, you know, the training works is it, you know, the student kind of looks at the distribution of the answers the teacher is giving and tries to match.

[02:05:15 - 02:05:15]  Okay.

[02:05:15 - 02:05:25]  So instead of the teachers, you know, just giving a single answer, it gives kind of like a probability associated with. 

[02:05:25 - 02:05:30] the answers and this student tries to match that through training.

[02:05:31 - 02:05:41]  And so, you know, by doing this, you're essentially distilling the knowledge from a bigger model to a smaller model. 

[02:05:46 - 02:05:46] Now. 

[02:05:47 - 02:05:52] you know, this is fairly obvious why it helps you know speed things up, right?

[02:05:53 - 02:05:54]  because you're. 

[02:05:54 - 02:05:58] You know, going from a big model to a smaller model.

[02:06:00 - 02:06:10]  That said, you know, there's not necessarily a guarantee that the student would be as good as the teacher on all tasks.

[02:06:11 - 02:06:21]  So, you know, it's something that you need to evaluate for and see if or what the tasks that are important to you, if it's actually. 

[02:06:22 - 02:06:26] um performing as it should. 

[02:06:29 - 02:06:42] Okay, so now that we have seen kind of the non cheap options for speeding things up or you know trying to speed um um the. 

[02:06:43 - 02:06:51] generation or the model up, it also matters kind of the order that you apply things. 

[02:06:51 - 02:06:57] and also that you evaluate after each of these steps, okay?

[02:06:58 - 02:06:59]  so um. 

[02:07:00 - 02:07:18] essentially, you know, you kind of want to go, you know, with the prune, distill, quantize in that order because pruning essentially changes your architecture as you saw, right?

[02:07:18 - 02:07:21]  because you're zeroing out. 

[02:07:21 - 02:07:22] some of the model weights.

[02:07:22 - 02:07:25]  So essentially the architecture is changing.

[02:07:26 - 02:07:38]  Then when you distill that, in a way you can think of it as you're trying to repair or improve the behavior of that model.

[02:07:38 - 02:07:39]  Okay.

[02:07:39 - 02:07:47]  And then you do quantization because that's like kind of the very last thing so that you can kind of compress the weights. 

[02:07:48 - 02:07:52] em of that you know the sealed model okay. 

[02:07:53 - 02:07:54] Now. 

[02:07:55 - 02:08:02] it's you know here in in this table is kind of showing you the trade off and. 

[02:08:02 - 02:08:06] Obviously, quantization is the easiest to apply.

[02:08:08 - 02:08:18]  Distillation requires the most work, I would say, and probably pruning after distillation takes the most work. 

[02:08:21 - 02:08:40] But one thing that is really important is that after each of these steps, you evaluate, you know, the performance of the model to see because you don't want to go through all of these steps and only find out at the very end that oh my god, the performance is terrible, right?

[02:08:41 - 02:08:48]  So, you know, always kind of look at the performance after each step to see if you're kind of. 

[02:08:49 - 02:08:51] going in the right direction, if you will. 

[02:08:53 - 02:09:01] okay, alright, so once we, you know, um. 

[02:09:01 - 02:09:10] have gone through all the cheap options we had, like low hanging fruits, the things we can do with the model. 

[02:09:11 - 02:09:15] You know, like the model footprint, precision, batching, all of those things.

[02:09:17 - 02:09:30]  Then comes kind of the lower level, kind of GPU kernel efficiency methods that you can look into.

[02:09:31 - 02:09:43]  And when I say you, obviously a lot of times there are just engineers that do this for a living, but at least being aware of the options is a good starting point. 

[02:09:48 - 02:09:50] so um. 

[02:09:51 - 02:09:58] The first obvious thing is that you don't necessarily need GPU for every model, right?

[02:09:58 - 02:10:05]  So try to match the hardware and software you pick for each model. 

[02:10:06 - 02:10:12] So for example, like you know, the smaller models may run just fine on CPU.

[02:10:13 - 02:10:22]  So you know, if you have a smaller model, like maybe the ticket classification model that can run on a CPU, you don't need the GPU for it.

[02:10:23 - 02:10:26]  GPU is typically for you know, large lld. 

[02:10:28 - 02:10:39] Then you know, on the left hand side, it kind of is giving you an example of what a deployment path might look like.

[02:10:39 - 02:10:45]  Okay, so let's say you build and train your model. 

[02:10:45 - 02:10:57] you know, in PyTorch, uh, then, you know, you use that and you can, um, you know, export the model to the ONNX format.

[02:10:57 - 02:11:07]  And ONNX, um, if you haven't seen it already, it's, it's just a standard, uh, format that, um, you know, represents the models.

[02:11:08 - 02:11:16]  And, uh, It you know works with a lot of different essentially em frameworks em. 

[02:11:17 - 02:11:28] and also when you export to onyx format, a lot of times it does some optimization for you as well.

[02:11:28 - 02:11:34]  so that that's why it's a popular essentially format.

[02:11:34 - 02:11:38]  okay, so then once you have that. 

[02:11:38 - 02:11:49] you can then run you know the model with the software that is kind of matched or well suited to the hardware.

[02:11:49 - 02:11:54]  okay, so for example, tensor r t um. 

[02:11:54 - 02:12:01] is you know optimized and it supports models for nvidia gpus.

[02:12:01 - 02:12:14]  okay, then there's for example open vino, you know it's optimized for intel hardware, so it also includes cpu for example. 

[02:12:15 - 02:12:21] then there is onyx runtime which can run, you know, obviously the onyx models. 

[02:12:22 - 02:12:32] across, you know, it could run across actually different hardwares, um, if you have the supporting backend essentially.

[02:12:33 - 02:12:34]  So. 

[02:12:34 - 02:12:48] The the point is that, you know, you kind of have to see what hard like hardware software combination is the best for each of the models you have.

[02:12:48 - 02:12:50]  There's no one size fits all. 

[02:12:54 - 02:12:55] Okay. 

[02:12:56 - 02:12:57] now um. 

[02:12:59 - 02:13:05] One thing and this I kind of had discussed a bit earlier.

[02:13:05 - 02:13:14]  The kv cache is one of the things that does save computation for you.

[02:13:15 - 02:13:21]  But the kind of trade-off for it is that it does require GPU memory.

[02:13:22 - 02:13:22]  Okay. 

[02:13:23 - 02:13:37] So when you have a lot of users or you know really long prompts, it's actually fairly easy to eat up, you know, the memory em. 

[02:13:37 - 02:13:38] On the g p u.

[02:13:39 - 02:13:50]  So here, you know, the kind of the example is showing you that, you know, without caching and with k b caching, how you. 

[02:13:51 - 02:13:53] Have the speed up, right?

[02:13:53 - 02:13:57]  And that's why you want to have the caching usually.

[02:13:58 - 02:14:09]  But that said, you end up, you know, on the other side, although you have to speed up, you end up like needing more memory so that you can cache these key values. 

[02:14:10 - 02:14:16] Okay, so it it's kind of again a balancing act.

[02:14:16 - 02:14:24]  And also because you know you require you know memory to keep the kv cache.

[02:14:24 - 02:14:30]  If you're like you know retrieving chunks documents from your rag system. 

[02:14:31 - 02:14:42] and adding it to the prompt your context obviously is growing, which means your kv cache will grow and you will use up more you know memory on the gpu.

[02:14:43 - 02:14:45]  so um. 

[02:14:46 - 02:14:52] the kind of the takeaway is that you know um adding more documents you know. 

[02:14:52 - 02:14:54] could reduce em. 

[02:14:55 - 02:15:02] essentially the number of users that the GPU can actually serve at the same time.

[02:15:02 - 02:15:06]  And it's, you know, you can run out of memory quickly. 

[02:15:09 - 02:15:09] Okay. 

[02:15:11 - 02:15:24] Now another thing that you know, when you're talking about serving lldm and GPU, you will see and hear a lot about is flashattention. 

[02:15:25 - 02:15:38] And what it is is essentially a way of speeding up the attention calculations at the GPU level.

[02:15:39 - 02:15:39]  Okay.

[02:15:39 - 02:15:49]  So remember, you know, vllm use at the core, they use transformer architecture, the transformer. 

[02:15:49 - 02:15:57] has this attention mechanism, and that's where we saw the query key value, you know, concept.

[02:15:59 - 02:16:11]  Now, every time, you know, that you want to generate essentially a new token, you kind of process, you know, these query key values. 

[02:16:12 - 02:16:21] or the attention does it, it gets a score and that score, you know, translates to a probability essentially.

[02:16:22 - 02:16:30]  um now, you can imagine that if you have end tokens, okay, these. 

[02:16:31 - 02:16:41] kind of matrices, tables of, you know, query key value, uh, have n by n entries, right?

[02:16:41 - 02:16:56]  And so as you have more tokens, these get larger and larger, meaning that for every calculation that you want to do, if you're moving these tables, you know, em. 

[02:16:57 - 02:17:09] To from your like em HBM, the GPU memory, the large memory to, you know, the force that are doing the calculation.

[02:17:09 - 02:17:11]  It's going to take a lot of time.

[02:17:11 - 02:17:12]  Okay.

[02:17:13 - 02:17:19]  So what flashattention does is it comes up with this em. 

[02:17:20 - 02:17:23] kind of a smart way of processing. 

[02:17:24 - 02:17:36] You know, the same calculations, but by breaking, you know, that big uh end by end table into smaller blocks, and those are called tiles.

[02:17:37 - 02:17:47]  And essentially those now smaller tiles, you know, can fit in the smaller on chip memory in the GPU. 

[02:17:48 - 02:17:56] And then they do also some, you know, smart way of calculating the attention and all the scores that you need.

[02:17:58 - 02:18:11]  It's done in an intelligent way so that you don't do this reading and writing back and forth, essentially between the processing units of the GPU and the large memory.

[02:18:11 - 02:18:13]  So that's what flashattention. 

[02:18:13 - 02:18:14] ses.

[02:18:14 - 02:18:27]  Okay, so it's not changing the architecture, it's not changing even the numbers, it's just an intelligent way of processing the map that's behind the attention. 

[02:18:28 - 02:18:29] Okay. 

[02:18:32 - 02:18:33] alright. 

[02:18:34 - 02:18:36] now um another. 

[02:18:37 - 02:18:49] thing that you will see when people discuss kind of speeding up lld serving is speculative decoding.

[02:18:50 - 02:18:55]  This one really, I would say, has taken off in the last year a lot. 

[02:18:56 - 02:18:56] Um. 

[02:18:58 - 02:19:01] and what it is is um. 

[02:19:02 - 02:19:05] at a very very very high level. 

[02:19:07 - 02:19:10] what it does is you have this, you know, large. 

[02:19:10 - 02:19:15] vllm, okay, that is, you know, generating one token at a time.

[02:19:16 - 02:19:30]  And so since the large vllm has a lot of weights, you know, it takes a long time for it to kind of, you know, process everything and generate the tao. 

[02:19:31 - 02:19:49] But if you have a smaller model that is able to quickly, you know, generate a bunch of tokens and the large model just looks at these tokens and says, oh, this is a good one, this is a good one, this is a good one, essentially like picking from them. 

[02:19:51 - 02:19:57] then the generation is a lot faster because essentially the generation is not done by the large model.

[02:19:57 - 02:20:05]  all the large model is doing is kind of checking and saying, oh i like this token, i like this token, i like this token.

[02:20:05 - 02:20:09]  okay, so that's what speculative decoding does.

[02:20:09 - 02:20:11]  now it is um. 

[02:20:12 - 02:20:15] Not necessarily an easy thing to do.

[02:20:16 - 02:20:27]  And there are many different ways to create those small models that are called drafters because they're drafting the tokens.

[02:20:28 - 02:20:29]  And. 

[02:20:30 - 02:20:49] For speculative decoding to be successful and actually, you know, help serve things faster, that drafter model needs to have good quality, because you can imagine if it keeps giving bad tokens that the large model says, oh, I can't use this, I can't use that token. 

[02:20:50 - 02:20:52] then you're not saving any time.

[02:20:52 - 02:21:00]  So a lot of time and effort goes into creating good drafter models.

[02:21:00 - 02:21:18]  So the reason I'm mentioning this is sort of along the lines of, you know, whether you cash your answer, which is a very easy thing to do, or you distill your model, which requires you to train a smaller model and. 

[02:21:18 - 02:21:20] has a lot more overhead.

[02:21:20 - 02:21:26]  So speculative decoding is kind of not the easiest thing to do.

[02:21:26 - 02:21:33]  But you know, a lot of times, um, if you're using a specific vllm, it it has a drafter now.

[02:21:34 - 02:21:38]  A lot of, you know, you can find a drafter for it that performs well.

[02:21:38 - 02:21:39]  So at least you have a starting point. 

[02:21:41 - 02:21:41] Okay. 

[02:21:45 - 02:21:46] All right.

[02:21:47 - 02:21:53]  Um, now we are actually, I'm wise, hopefully we are sort of on time.

[02:21:54 - 02:22:05]  Um, so the takeaway I would say here is that I'm not gonna go through every line of, you know, the tableau, but really. 

[02:22:06 - 02:22:12] What you want to do is first start from a proper baseline.

[02:22:13 - 02:22:27]  The measurements you take, make sure you have p95, you know, latency, the dollar amount that it costs you, say, for a thousand requests, you. 

[02:22:27 - 02:22:37] Actually have a golden test set that you use after every optimization, so you can benchmark using the same data set. 

[02:22:38 - 02:22:50] and essentially only use or keep the optimization only if it improves the speed or the cost or hopefully both.

[02:22:51 - 02:22:55]  But it's also preserving answer quality.

[02:22:55 - 02:23:00]  Now, This acceptable answer quality is. 

[02:23:01 - 02:23:04] not something that I can tell you this is a good number, that's a good number.

[02:23:04 - 02:23:07]  It's actually more than anything a business decision.

[02:23:08 - 02:23:22]  So a lot of times you may have to, you know, talk, say to your product manager or whoever and say, you know, what do you consider an acceptable quality degradation?

[02:23:23 - 02:23:29]  And so then you can from that, then you can work and see, okay, I applied this optimization method. 

[02:23:29 - 02:23:36] it improved my speed and cost, oh, but it did not, you know, pass the quality bar.

[02:23:36 - 02:23:41]  okay, so that's really what you want to do at the end of the day. 

[02:23:43 - 02:24:04] Okay, so now that we went through essentially the levers that we have for speeding things up and, you know, trying to, you know, reduce latency, reduce the cost to serve the model, all of those, you know, we essentially now need to package the model.

[02:24:05 - 02:24:08]  And we sort of discussed this in week one, but. 

[02:24:08 - 02:24:22] Um, we need to be able to package it so that, you know, uh, the results are reproducible as well as it's also easy to kind of interact with.

[02:24:23 - 02:24:23]  Okay.

[02:24:24 - 02:24:25]  So. 

[02:24:26 - 02:24:43] the way we can kind of um make sure that you know the model we are saving um is reproducible is by essentially making sure that you know um we create a proper image from it.

[02:24:43 - 02:24:44]  so. 

[02:24:45 - 02:24:49] the image essentially means a container image okay or software package.

[02:24:50 - 02:24:56]  So what for example the workflow you see here is you know we um. 

[02:24:57 - 02:25:02] export or quantize, you know, the model checkpoint, okay?

[02:25:03 - 02:25:14]  Um, then, you know, you evaluate the model if you have quantized, uh, make sure, you know, everything is fine.

[02:25:14 - 02:25:20]  Um, Because obviously, you know, when you quantize the quality might have changed.

[02:25:21 - 02:25:26]  Then you want to save all of these results along with the weights of the model.

[02:25:27 - 02:25:40]  So that, you know, model card is really important to kind of keep track of, you know, what optimization methods you use, what was the model performance after each one, you know. 

[02:25:41 - 02:25:46] Uh, the runtime, uh, version p99 latency, etc. 

[02:25:47 - 02:25:48] and em. 

[02:25:49 - 02:25:52] then you know you can em package and deploy.

[02:25:52 - 02:25:56]  So what's going into your package is essentially the. 

[02:25:57 - 02:26:16] model weights, okay, the uh inference service code, uh if you're using vllm like the specific vllm version, um a specific cuda software base, Well, since I'm at AMD, I should say, welcome software base, maybe.

[02:26:18 - 02:26:26]  And the locks that you see here in the image, it just means these components have fixed versions, which is really important.

[02:26:27 - 02:26:31]  The other thing is it's important to pin by digest.

[02:26:31 - 02:26:33]  We discussed this in week one.

[02:26:33 - 02:26:36]  So essentially, the digest is just. 

[02:26:36 - 02:26:38] you know, kind of fingerprint, right?

[02:26:38 - 02:26:45]  the show, um, so that you know, it's not just the label that could be changed.

[02:26:45 - 02:26:56]  it's like having a fingerprint, um, so that you're certain everything is, you know, uh, correct and exactly what you know you had. 

[02:26:56 - 02:26:57] So. 

[02:27:00 - 02:27:04] That's what you know, essentially goes into your package. 

[02:27:06 - 02:27:17] now, let's see, you know, how essentially, you know, this would work when you're, you know, containerizing this thing.

[02:27:17 - 02:27:23]  so this is like, you know, the docker and containerizing, right?

[02:27:23 - 02:27:24]  so. 

[02:27:24 - 02:27:34] Um, essentially this docker file is kind of the the recipe that helps build the container image.

[02:27:34 - 02:27:47]  Okay, so um, you know, for example, the um first line is kind of uh giving you the specific vllm version and the CUDA dependencies.

[02:27:47 - 02:27:49]  Then you know, um. 

[02:27:49 - 02:28:02] the you have the for example model weights okay then you have like the inference code and so on i'm not gonna go through but essentially you can see each line is kind of like a um. 

[02:28:03 - 02:28:06] the recipe of what to do, okay?

[02:28:06 - 02:28:20]  And then the very last line, the entry point, essentially starts the vllm, the you know serving framework, loads the package model, and then it exposes it on you know the port. 

[02:28:21 - 02:28:26] um and then you know it gives it you know the API name. 

[02:28:27 - 02:28:40] Okay, so then in the bottom, you know, box, you see essentially how the doctor, you know, uses this recipe and builds the image essentially.

[02:28:41 - 02:28:45]  Okay, so this is kind of. 

[02:28:46 - 02:28:56] you know using a docker now one thing is if you have very large models a lot of times you don't want to actually. 

[02:28:56 - 02:29:04] put the weights inside your image because that will take a very long time to load the image.

[02:29:05 - 02:29:18]  so what a lot of times people do is they put the model weights in a storage and then you know load essentially like your image loads the weights from that storage.

[02:29:18 - 02:29:20]  so that's something to keep in mind. 

[02:29:23 - 02:29:37] Okay, so once you have your container, the next thing is essentially how it's going to interact with the APIs.

[02:29:37 - 02:29:38]  Like, when it's. 

[02:29:39 - 02:29:43] It wants to serve request and also the smoke test.

[02:29:44 - 02:29:44]  Okay.

[02:29:45 - 02:29:54]  So, you know, the the first step is I just explained is how do you package and deploy a specific model.

[02:29:54 - 02:29:54]  Okay.

[02:29:55 - 02:29:59]  Now here we are kind of looking at the slightly differently.

[02:29:59 - 02:30:00]  We are saying. 

[02:30:01 - 02:30:23] Okay, regardless of what is the specific model there that, you know, we package and deploy, how can, you know, I access this model without having to worry about, you know, the specifics of, you know, the exact model that's running.

[02:30:23 - 02:30:23]  Okay.

[02:30:24 - 02:30:25]  So. 

[02:30:25 - 02:30:32] Essentially, what you know this means is that we want to give our app kind of an consistent API.

[02:30:32 - 02:30:35]  Okay, it's just a contract, right?

[02:30:35 - 02:30:44]  Of you know, how the requests and responses are going to be handled between the app and the server in the backend. 

[02:30:44 - 02:30:52] So you know, for example, the this v1 slash generate is essentially your API endpoint, okay?

[02:30:53 - 02:31:04]  Uh, and then you know, uh, Your app essentially sends the request to, you know, this endpoint to get the answer.

[02:31:04 - 02:31:05]  Okay.

[02:31:06 - 02:31:10]  And then as you can see, there's also the model profile and model version.

[02:31:11 - 02:31:12]  We'll see this in the lab.

[02:31:14 - 02:31:18]  It basically tells you what configuration actually was answering it. 

[02:31:21 - 02:31:27] Okay, so... now you know um. 

[02:31:28 - 02:31:51] essentially, the kind of having this contract or the easy to access API is great because now you know you can have external clients, you know, or essentially anyone can try to ping your service and use it without having to worry about like what are the specifics of the backend, right? 

[02:31:52 - 02:31:54] em we kind of. 

[02:31:56 - 02:32:02] Or I alluded to rest versus grpc, you know, in the first week.

[02:32:03 - 02:32:19]  And here you just really see an example of like using the rest protocol kind of at the boundary where, you know, a client is accessing your. 

[02:32:19 - 02:32:21] ses, sam, the server.

[02:32:22 - 02:32:25]  You know, it could be like, for example, a browser calling.

[02:32:26 - 02:32:40]  And then you have the grpc, which is more like for internal, you know, kind of sending requests internally, if you will, not on the edge, like not, you know, at the boundary. 

[02:32:41 - 02:32:47] And this is really a design or architectural choice.

[02:32:47 - 02:32:51]  It it doesn't mean it's a requirement that you have to have it this way.

[02:32:51 - 02:32:54]  You can, you know, for example, use rest em. 

[02:32:56 - 02:33:00] you know, without the grpc, just use rest everywhere.

[02:33:01 - 02:33:12]  it's just, you know, like that it's how you want to run essentially your the communication between your services, let's say.

[02:33:12 - 02:33:18]  so it's just something to keep in mind when you're designing things. 

[02:33:21 - 02:33:31] Okay, now finally, um, everything is hopefully ready and kind of, you know, ready to go out the door.

[02:33:32 - 02:33:35]  But one last thing is to run a. 

[02:33:36 - 02:33:38] quick test or a smoke test.

[02:33:39 - 02:33:39]  Okay.

[02:33:40 - 02:33:53]  So it's just a very small test suite that is meant to catch obvious deployment problems, not like, you know, really complex things.

[02:33:53 - 02:34:03]  It's more like, you know, um, kind of quick things that you like a checklist of things that shouldn't, you know, go wrong.

[02:34:03 - 02:34:15]  So um you know, you want to run basically that smoke test and you obviously want to have kind of a um. 

[02:34:16 - 02:34:22] Like a quality for allowing the model go out the door after the smoke test.

[02:34:22 - 02:34:35]  So for example here, saying at least 19 out of 20, you know, questions were gave the expected answer, something like that, or the. 

[02:34:36 - 02:34:41] ah response time of p99 latency is below, you know, two seconds. 

[02:34:45 - 02:34:45] So. 

[02:34:46 - 02:34:50] Again, it's just a kind of a quick release check.

[02:34:50 - 02:34:54]  It's not a comprehensive evaluation by any means. 

[02:34:55 - 02:35:02] it's just doing a very quick em you know check before you send things out the door. 

[02:35:04 - 02:35:08] Okay, so with that, let's do a quick. 

[02:35:09 - 02:35:14] recap and then we will do the live walkthrough.

[02:35:15 - 02:35:25]  So the three things to really keep in mind is make sure you first of all always have a baseline.

[02:35:25 - 02:35:33]  Don't optimize, you know, without having a baseline, cause you don't have anything to go based off of. 

[02:35:33 - 02:35:44] So that's really important, keeping the data that should be confidential, you know, in-house.

[02:35:44 - 02:35:46]  That's again very important.

[02:35:47 - 02:35:55]  Not, you know, for example, using a managed API and sending company confidential data. 

[02:35:56 - 02:35:59] And um, this one I'm actually um. 

[02:36:00 - 02:36:10] Going to give you from my own personal experience something that you don't even on the surface realize that is confidential data.

[02:36:11 - 02:36:12]  So. 

[02:36:13 - 02:36:16] Depending on the company, they could be very strict.

[02:36:16 - 02:36:35]  So for example, at Amazon, If you had used any personal data in generating an answer, you had to show that none of that was going to come out.

[02:36:35 - 02:36:43]  Although like, you know, you could in the prompt and everything tell the LLM do not put out any, you know, personal information, right?

[02:36:44 - 02:36:46]  Like when you're personalizing things, obviously, right?

[02:36:47 - 02:36:53]  You're putting in these personal, essentially signals so that you can personalize things.

[02:36:53 - 02:37:01]  But you know, it, you need to basically show the legal. 

[02:37:01 - 02:37:14] Um, team that nothing coming out of this is in a way that someone can collect this information and pinpoint who the person is behind it essentially.

[02:37:15 - 02:37:18]  Um, and so. 

[02:37:18 - 02:37:31] You know, like, obviously, we had a ton of things in the prompt telling the vllm do not put any like pii out or any of that stuff.

[02:37:31 - 02:37:34]  But that by itself was not even enough.

[02:37:34 - 02:37:40]  And the reason I'm saying it is like, sometimes you don't even realize, like, you have to go two steps back. 

[02:37:41 - 02:37:55] in a way and see where your data came from and if you can even use that data that you don't think has any PII or confidential information in it.

[02:37:55 - 02:38:03]  So it actually took quite a bit of analysis for us to have enough evidence to show legal that. 

[02:38:04 - 02:38:10] In fact, nothing was coming out of these models that could compromise any personal information. 

[02:38:12 - 02:38:31] Um, and then the last one obviously is, you know, just using the same model for every query because a lot of times you can get away with using a small cheap model for majority of things and, um, you know, save yourself a lot of. 

[02:38:32 - 02:38:34] basically money and also save on latency. 

[02:38:36 - 02:38:36] ses.

[02:38:36 - 02:38:42]  so now, um, at the end of, you know, week 3, you know, we kind of started.

[02:38:42 - 02:38:47]  this is sort of showing you, you know, the. 

[02:38:48 - 02:38:53] Progression of, you know, where we started and where we have ended up, right?

[02:38:53 - 02:39:04]  So, you know, week one, we kind of discussed, you know, kind of how you go from a notebook to an actual production.

[02:39:04 - 02:39:09]  Week two, we discussed putting, you know, the data pipelines together and whatnot.

[02:39:10 - 02:39:16]  And then today was more on how you can optimize and make your system faster and cheaper. 

[02:39:17 - 02:39:18] and then. 

[02:39:19 - 02:39:27] next week we are actually going to look at the evaluation because. 

[02:39:27 - 02:39:39] you know, that's very, very like the whole evaluation, monitoring, all of those things are very important to keep up, you know, the. 

[02:39:40 - 02:39:42] kind of um. 

[02:39:42 - 02:39:49] rto, rpo, veo, em, ryan, adr, etc. 

[02:39:51 - 02:40:03] alright with that since we only have 15 minutes i'm gonna start um the um let me just stop this. 

[02:40:05 - 02:40:05] and. 

[02:40:07 - 02:40:11] go to the life build since we don't have. 

[02:40:12 - 02:40:16] a lot of time here, um. 

[02:40:16 - 02:40:21] you should be able to follow along and. 

[02:40:22 - 02:40:24] I have run um. 

[02:40:25 - 02:40:30] Everything before, just make sure there's, you know, no hiccups.

[02:40:30 - 02:40:33]  So here I'm gonna. 

[02:40:34 - 02:40:42] share let me make sure everything is there okay and share screen. 

[02:40:49 - 02:40:50] okay, here we go.

[02:40:51 - 02:40:53]  so let me bring this. 

[02:40:55 - 02:41:00] make it a little bigger so it's easier to see so. 

[02:41:01 - 02:41:20] essentially um on the right hand side right um i have started the server now if you look at the code um i show you the main essentially this is what i'm calling okay so. 

[02:41:22 - 02:41:35] you can see essentially, you know, like all the health ingest ask these are all the essentially apis that you know the calls that we make right.

[02:41:36 - 02:41:40]  so this is basically what's. 

[02:41:41 - 02:41:48] you know getting loaded here, you can see that and i'm starting it in the local mode, i'm not um. 

[02:41:50 - 02:41:52] doing you know the um. 

[02:41:53 - 02:41:56] kind of quote unquote remote inference.

[02:41:57 - 02:42:09]  But I think in the steps, there are the steps if you want to also run, you know, the non-local version, the steps should be there.

[02:42:10 - 02:42:12]  Okay, so. 

[02:42:13 - 02:42:23] Starting at the beginning here, okay, the very first thing so that at least we have something to work with is to run the ingest.

[02:42:23 - 02:42:33]  So this is the same sample docs and this time I hopefully I checked the sample docs were in the zip file. 

[02:42:34 - 02:42:38] so we ingest and essentially we have three documents, three chunks.

[02:42:38 - 02:42:41]  it's super simple for our rag.

[02:42:42 - 02:42:43]  then. 

[02:42:43 - 02:42:45] We do the benchmark.

[02:42:45 - 02:42:50]  So this is kind of before we do any optimization.

[02:42:50 - 02:42:52]  We are trying to benchmark, okay?

[02:42:53 - 02:43:02]  So you kind of see the baseline quality, no cash, because you know, we are not doing any cash.

[02:43:02 - 02:43:11]  Now, if you look at the code, by the way, since you know, we are not calling any real llms or anything. 

[02:43:11 - 02:43:14] ses latency are kind of made up.

[02:43:14 - 02:43:17]  If you look, it's just you know like some. 

[02:43:18 - 02:43:33] like you know, it's calculated in in the code essentially, um, but you know, if you're actually really running an API and everything, it should be able to also get the real numbers for you. 

[02:43:37 - 02:43:37] Okay. 

[02:43:38 - 02:43:45] Then the next thing is remember we want to do the health check kind of liveliness health check.

[02:43:45 - 02:43:48]  So here we are sending that. 

[02:43:49 - 02:43:53] And here you can see the corresponding, right?

[02:43:53 - 02:44:02]  It says get health http, so you're getting, you know, the health and it's okay, so it sends the result back, the status is okay.

[02:44:03 - 02:44:11]  This is the service, the inference mode is local, it's healthy, and the chunking.

[02:44:11 - 02:44:13]  Okay, so this is kind of. 

[02:44:13 - 02:44:16] making sure that the server is up and running here.

[02:44:17 - 02:44:27]  okay, now the next thing is we can send the question okay so we are calling ask here. 

[02:44:27 - 02:44:29] Okay, the ask.

[02:44:30 - 02:44:32]  And here's the question.

[02:44:32 - 02:44:36]  How many pto days do full-time employees accrue?

[02:44:36 - 02:44:37]  Okay.

[02:44:37 - 02:44:40]  And here says use cash true.

[02:44:40 - 02:44:40]  Okay.

[02:44:40 - 02:44:43]  And the model profile.

[02:44:44 - 02:44:51]  Remember, you know, one of the methods we discussed is, you know, using a cheap model or quality model depending on the question. 

[02:44:52 - 02:44:55] Here you can specify if it's cheap or quality.

[02:44:55 - 02:44:57]  I've just specified cheap.

[02:44:58 - 02:45:03]  So you can see the answer coming back and it's telling you that it used a cheap model.

[02:45:04 - 02:45:06]  It has the citations.

[02:45:08 - 02:45:15]  And notice here it says it didn't, the cache hit is false because this was the first time we asked the question.

[02:45:15 - 02:45:21]  So when it checked to see if there was anything in the cache, obviously there wasn't. 

[02:45:22 - 02:45:31] and this is the latency, as I said, is made up, um, So it's some number and this is how much it costs you.

[02:45:32 - 02:45:34]  Okay, and then the model profile. 

[02:45:35 - 02:45:42] now if i run this same exact question again okay. 

[02:45:43 - 02:45:48] Notice what changes essentially cash hit is not true, right?

[02:45:48 - 02:45:52]  Because it's the same question and in the previous em. 

[02:45:53 - 02:46:08] ah example it you know since it couldn't find the answer once it generated the answer it put it in the cache so now this time around it's actually finding it in its cache and saying you know. 

[02:46:08 - 02:46:18] ah the hit is true and there is no cost okay so this is what you see here. 

[02:46:20 - 02:46:24] hero just kind of change things to you know um. 

[02:46:25 - 02:46:33] Check with the quality model, but I want you to notice something because this is a very um. 

[02:46:33 - 02:46:36] Typical example of how you can miss something.

[02:46:37 - 02:46:43]  So you know, you're saying okay, now I want to use a quality model, right?

[02:46:44 - 02:46:48]  Um, but you're saying use cash true. 

[02:46:49 - 02:46:56] So notice that in the answer that comes back, it says model profile is cheap.

[02:46:56 - 02:47:12]  Now, what I wanted you to notice here is what I said in the lecture as well, which is when you use cash answers, you have to be careful whether it's, you know, whether you could provide that answer. 

[02:47:12 - 02:47:15] to the person that's asking it.

[02:47:15 - 02:47:20]  Also, is it is the answer up to date because it's cash.

[02:47:20 - 02:47:32]  So here, although you're saying I want a quality model because you're saying use the cash, it's using the cash and the cash had used the cheap model to answer.

[02:47:32 - 02:47:35]  Okay, so it's something to. 

[02:47:36 - 02:47:37] You know. 

[02:47:37 - 02:47:40] be aware of and keep in mind.

[02:47:40 - 02:47:55]  So now if you change, you know, the same thing to use cash false and keep, you know, model quality or model profile to quality, now you see it says, okay, I didn't find it in the cache. 

[02:47:56 - 02:48:00] Your latency is more because you're using the quality model.

[02:48:00 - 02:48:02]  The bigger model is costing you more.

[02:48:02 - 02:48:04]  And now it changed. 

[02:48:04 - 02:48:06] like the profile. 

[02:48:09 - 02:48:13] Now you can also look at the metrics.

[02:48:13 - 02:48:20]  So this is, you know, you can look it got four requests, right?

[02:48:21 - 02:48:27]  Cash hit rate, 0.5 average latency and total costs.

[02:48:27 - 02:48:28]  Okay. 

[02:48:28 - 02:48:34] So this is some way of keeping track of the metrics. 

[02:48:36 - 02:48:38] and then finally um. 

[02:48:39 - 02:48:41] There is this topology trade off.

[02:48:41 - 02:48:53]  Now, obviously, everything here is kind of, you know, made up, but this shows you exactly how, you know, when you're making decisions, how you should. 

[02:48:54 - 02:48:56] kind of em. 

[02:48:57 - 02:49:02] make sure that you can back up your decisions with data.

[02:49:02 - 02:49:09]  Okay, so it's saying I'm you know the recommended is use router cascade cell phones.

[02:49:09 - 02:49:12]  Okay, it's giving you the reason. 

[02:49:13 - 02:49:18] It's, you know, explaining this pre-fill versus decode, okay?

[02:49:19 - 02:49:26]  It's giving you, you know, these topologies, the numbers, etc, right?

[02:49:26 - 02:49:31]  Again, like here, notice there's the data residency.

[02:49:31 - 02:49:34]  It's saying for this one, like, you know, what the. 

[02:49:35 - 02:49:36] ses em and sla. 

[02:49:38 - 02:49:43] so this is and also it writes a you know to a json file.

[02:49:43 - 02:49:46]  so this is how you know. 

[02:49:47 - 02:49:57] In real production systems, when you're making a recommendation, you can kind of back it up with data and like you know your analysis of why you're recommending something.

[02:49:57 - 02:50:04]  Okay, now another thing that I wanted to show you is. 

[02:50:06 - 02:50:09] So I showed you main, okay.

[02:50:10 - 02:50:19]  Another thing is another like one of these files that is sort of important to take a look at is the inference.

[02:50:20 - 02:50:31]  So this is where you know you're pulling in your configuration, like whether it's say local, you know, or remote, for example, manage API. 

[02:50:32 - 02:50:37] and you can see the main class is this inference client okay. 

[02:50:40 - 02:50:46] So this is the one that we see parts of this code in the lecture as well.

[02:50:46 - 02:50:51]  Okay, so here you can see this thing keeps popping up.

[02:50:52 - 02:50:59]  So here you can see that basically somewhere down here. 

[02:50:59 - 02:51:06] Yep, so you know this is essentially um creating in the generation, right?

[02:51:07 - 02:51:15]  It's uh putting the prompt, the context, which is how many chunks you get in the model profile, okay, that you send. 

[02:51:17 - 02:51:20] Another thing is the inference mode, right?

[02:51:21 - 02:51:27]  So this is where it's reading from the setting up here, right?

[02:51:27 - 02:51:35]  It's importing the setting from the configuration and it's looking whether it's local or remote.

[02:51:35 - 02:51:39]  And as I said, it's very simple to kind of change.

[02:51:39 - 02:51:41]  You know, you all you need to change is. 

[02:51:41 - 02:51:46] You know, in the configuration, specify whether you want local or remote.

[02:51:47 - 02:51:49]  And that's all you need to do.

[02:51:50 - 02:51:54]  And you know, the rest is kind of automatically taken care of.

[02:51:55 - 02:51:55]  Okay.

[02:51:57 - 02:51:57]  So. 

[02:51:58 - 02:51:59] This is the other one.

[02:52:00 - 02:52:05]  And then the last one just to point it out is the cache.

[02:52:06 - 02:52:08]  So this is where the semantic caches are.

[02:52:09 - 02:52:13]  Remember, you saw part of it in the lecture as well.

[02:52:14 - 02:52:14]  So. 

[02:52:15 - 02:52:20] ses essentially, you know, where you em sorry. 

[02:52:21 - 02:52:31] Look at, you know, how close, for example, the query is to what you have already cashed and you really need to tune it, right?

[02:52:31 - 02:52:36]  So this is like the kind of the. 

[02:52:37 - 02:52:40] main part of this um. 

[02:52:40 - 02:52:47] code, which is you really need to tune this score essentially, or sorry, here, the threshold.

[02:52:49 - 02:53:06]  To make sure that, you know, your model is performing well, because if this threshold is not well tuned, then as I said, it's possible that you get two questions that on the surface might look similar, but they are not very similar. 

[02:53:07 - 02:53:12] Like for example, it could be what are the PTO days for full time employees?

[02:53:12 - 02:53:16]  What are the PTO days for contractors, right?

[02:53:16 - 02:53:24]  If you don't tune the threshold enough, you may end up saying, oh, these two questions are the same, and then you give a wrong answer.

[02:53:25 - 02:53:25]  Okay. 

[02:53:27 - 02:53:31] alright with that um. 

[02:53:31 - 02:53:45] we are done and one last thing i want to show you um in case um you are interested because i did um. 

[02:53:46 - 02:53:53] discuss this and let's hope this animation comes through well. 

[02:53:54 - 02:54:04] so the credit obviously goes to ah daily those of d s as you can see, but um i really like this animation.

[02:54:04 - 02:54:08]  it's showing how the g p u works.

[02:54:08 - 02:54:13]  so you know how i was kind of discussing um. 

[02:54:13 - 02:54:21] You know, the flashattention, you have the high bandwidth memory, like memory on chip, all of those.

[02:54:21 - 02:54:23]  This is sort of how it is.

[02:54:23 - 02:54:27]  So on the left hand side, right, it says software.

[02:54:28 - 02:54:31]  This is where, you know, you you can think of this as where you've. 

[02:54:32 - 02:54:38] sort of written your code, let's say in forte, for example, okay, and then. 

[02:54:39 - 02:54:47] don't worry too much, but all you need to know is that when you know kind of the. 

[02:54:48 - 02:54:54] ryan, the software is trying to send the work to gpu.

[02:54:54 - 02:55:02]  it kind of splits it into these blocks, you know, threads, and then that's what gets sent to gpu.

[02:55:02 - 02:55:03]  now, the. 

[02:55:04 - 02:55:09] and more important thing is really this green part, which is your gpu. 

[02:55:10 - 02:55:11] and. 

[02:55:12 - 02:55:15] I don't know how I can hide this piece, um. 

[02:55:17 - 02:55:19] Okay, hopefully this might be a little better.

[02:55:20 - 02:55:25]  But down here, you see it says the global memory or hpm.

[02:55:25 - 02:55:31]  Okay, so this is that memory that is large, but it's not on chip.

[02:55:31 - 02:55:39]  So when you move the model weights on and off, you know, from the chip to hpm, it just takes longer.

[02:55:40 - 02:55:40]  Whereas. 

[02:55:41 - 02:55:51] You see these, you know, small, uh, it says, uh, sm, these are like, you know, the kind of processors on the GPU.

[02:55:51 - 02:55:56]  Um, they have their own kind of memory, like smaller memory.

[02:55:56 - 02:55:59]  There is a shared memory and then the registers.

[02:55:59 - 02:56:04]  So if you make sure that, you know, you. 

[02:56:05 - 02:56:19] Like whatever calculations you're doing, you can just keep the results in this, you know, on chip memory instead of writing it back to the global memory and then pulling it back in.

[02:56:19 - 02:56:20]  That's these things up.

[02:56:21 - 02:56:25]  So the flashattention, for example, just. 

[02:56:25 - 02:56:36] comes up with a very smart way of doing the attention calculation so that it can keep things here instead of going back and forth.

[02:56:36 - 02:56:42]  So now if I do the animation, this is kind of trying to show you. 

[02:56:43 - 02:56:43] um. 

[02:56:45 - 02:56:50] I don't know how easy this to see, but you know how. 

[02:56:51 - 02:57:02] the calculate like the work gets split up gets sent to the gpu and then how each of these small parts is doing a calculation okay. 

[02:57:03 - 02:57:10] So with that, we are at the end and. 

[02:57:12 - 02:57:14] I guess we can go to the questions.

[02:57:15 - 02:57:16]  Let me. 

[02:57:18 - 02:57:19] um. 

[02:57:21 - 02:57:26] or em, I don't know if people want to just ask instead of me scrolling through.

[02:57:26 - 02:57:27]  I'm not sure. 

[02:57:29 - 02:57:30] em which one? 

[02:57:32 - 02:57:44] it's easier okay so in what scenario would you use s g line so s g line um is uh pretty good you know for example um. 

[02:57:45 - 02:58:06] as I said with if you have a structured kind of data but I I have a actually a little cheat sheet that kind of says what's good for what like vllm loma and as she lang I'll post it to the um week three uh material um so you can use it. 

[02:58:09 - 02:58:10] Okay, thank you.

[02:58:10 - 02:58:10]  Sure.

[02:58:12 - 02:58:13]  Decode this memory one.

[02:58:13 - 02:58:17]  Is it only about memory size or memory band?

[02:58:17 - 02:58:21]  So it's really the bandwidth.

[02:58:22 - 02:58:27]  So it's because you have to move things, move the data.

[02:58:27 - 02:58:35]  So when you talk about memory bound, it means you're moving data around and that kind of is the memory bandwidth. 

[02:58:36 - 02:58:37] um. 

[02:58:38 - 02:58:46] Yeah, I think you partially answered the second question on the slides, but you only show like the kind of code approach to it.

[02:58:46 - 02:58:47]  I'm wondering if there is some.

[02:58:49 - 02:58:56]  So honestly, from my own experience, there is no real.

[02:58:56 - 02:59:01]  So actually, I can tell you like, for example. 

[02:59:02 - 02:59:15] You know, in the Amazon, when we were doing this, like we wanted to keep like calling the big vllm for like queries that were kind of more complex, right?

[02:59:15 - 02:59:21]  Like if somebody was asking for an air fryer, you don't want to call them, right? 

[02:59:23 - 02:59:25] to, I don't know, do whatever.

[02:59:26 - 02:59:39]  So a lot of times like it this quote unquote escalation depends on your use case and like sort of working backward from a latency budget.

[02:59:39 - 02:59:45]  Like we we had these very, very, very strict, you know, ses basically.

[02:59:46 - 02:59:58]  So a lot of times it wasn't even a question of you know us deciding, it was more of how much of a vllm can we use before we fall out of that, you know, sla.

[02:59:58 - 03:00:03]  So point being, I I would say it really depends on. 

[03:00:03 - 03:00:09] ses your budget, um, you know, latency budget as well as cost budget.

[03:00:10 - 03:00:16]  Also the quality that you want to sort of guarantee to your end users.

[03:00:16 - 03:00:19]  So it is a mix of all of those. 

[03:00:21 - 03:00:24] So like using your example with with air fryer.

[03:00:24 - 03:00:27]  So let's say that that we use a cheap model.

[03:00:27 - 03:00:36]  We ask like how how big is this air fryer and return some stupid answer that says let's say this is a microwave.

[03:00:36 - 03:00:37]  Yeah.

[03:00:37 - 03:00:39]  How this obviously should be.

[03:00:39 - 03:00:40]  This is a very bad.

[03:00:41 - 03:00:44]  So this is more of a customer. 

[03:00:44 - 03:00:51] kind of uh confidence busting, I would say uh so um. 

[03:00:52 - 03:00:53] we. 

[03:00:54 - 03:01:29] Actually, for things like that, we had guardrails in place so that, you know, like, um, I mean, the example you're giving is a little harder to have that, but do you see what I'm, like, for example, one example I clearly remember is it was about like a milk, and then the model was answering something like, oh, you can keep it outside, you don't need to refrigerate it, which was a very obviously bad answer.

[03:01:29 - 03:01:54]  So we had to put like some guardrails in place of like, you know, Um, if the answer is this or that or that, like, you know, if the type of the um like product that's being queried is, for example, uh from groceries, like don't allow any answer that says something about uh whether it's perishable or not.

[03:01:55 - 03:01:56]  I'm I'm just making things up.

[03:01:56 - 03:01:57]  So. 

[03:01:58 - 03:01:59] Something like that.

[03:02:01 - 03:02:02]  But is that a router problem?

[03:02:02 - 03:02:04]  In this case, you are checking the answer, right?

[03:02:05 - 03:02:06]  Router has to be based on the query.

[03:02:07 - 03:02:08]  If you are, yeah. 

[03:02:09 - 03:02:13]  no, because it's also the answer of the model.

[03:02:13 - 03:02:17]  So there are different kind of ways of. 

[03:02:18 - 03:02:23] doing this, I think what you're talking about is more of an orchestration.

[03:02:23 - 03:02:26]  So you could have like a. 

[03:02:27 - 03:02:36] really a router saying that, you know, if I get question, I'm just making it up, but if I get questions that are for HR, call this model.

[03:02:36 - 03:02:39]  If I get questions that are engineering, call this model.

[03:02:39 - 03:02:44]  That's more of an a real router orchestrator.

[03:02:44 - 03:02:50]  Whereas this cascade routing is, oh, this. 

[03:02:50 - 03:02:54] the model couldn't answer the question because it was very complex.

[03:02:54 - 03:02:58]  So now let's see if a bigger model and can answer it.

[03:02:58 - 03:03:01]  So it's a slightly different thing.

[03:03:01 - 03:03:08]  But what metrics or what mechanism you will use to decide if the answer from the smaller model is not good?

[03:03:08 - 03:03:12]  Is there another model acting as LLM as a judge to decide that the answer from smaller model?

[03:03:12 - 03:03:13]  So that's what I was saying.

[03:03:14 - 03:03:16]  It's very use case dependent.

[03:03:16 - 03:03:17]  I can't like. 

[03:03:17 - 03:03:22] just give you one answer, but like for example you can em. 

[03:03:23 - 03:03:46] have, for example, a golden test set, like, you know, the the queries that you like know, for example, are like going from simple to maybe more complex and then seeing what the small model answers that gives you like a feel for how good it is.

[03:03:46 - 03:03:57]  Like, If it's able to maybe answer 80% of those, then that should give you some confidence that okay, that it seems like it's doing well.

[03:03:57 - 03:04:13]  So when it's, you know, trying to in production, then when you're using it for escalation, maybe one thing is like in the prompt, you can say to the smaller model, if you are not certain about the answer. 

[03:04:13 - 03:04:23] do not answer something like that because a lot of times if you don't specify that the model feels like it has to always answer and it might answer something.

[03:04:23 - 03:04:27]  So these are things you can try in. 

[03:04:28 - 03:04:30] Production, you kind of like a cheaper model.

[03:04:30 - 03:04:35]  Hints that it didn't know the answer or was limited, that we can pick up.

[03:04:35 - 03:04:55]  Okay, yeah, but like I know we had that very explicitly in the prompt saying if you are not certain and if this and if that do not ask, like a lot of if statements in the prompt, so that way like you're kind of forcing the model. 

[03:04:55 - 03:04:56] not to guess. 

[03:04:57 - 03:04:58] when it's not certain. 

[03:05:00 - 03:05:01] thank you sure. 

[03:05:02 - 03:05:07] ah so I think that kind of answers the next question not check the link. 

[03:05:09 - 03:05:17] Um, forte, I'm not quite sure I understand the question of checking the length of the question before trying. 

[03:05:18 - 03:05:27] the eight billion model, I'm meaning I'm not sure which part of the slides this is referring to. 

[03:05:30 - 03:05:43] That was a part of the rto thing where I, that was from the first model and then it was passing the response and then in that needs escalation method was also checking the query length. 

[03:05:44 - 03:05:59] okay, that's just yeah, it's just a check, um, to kind of you know make sure you're not like basically going outside of the context window and the length of that. 

[03:06:05 - 03:06:11] Well, the rate limit, I beg to differ, because. 

[03:06:12 - 03:06:18] Even at Amazon, we couldn't work with bedrock to get exception to their rate limit.

[03:06:18 - 03:06:30]  So if you're so lucky that you can work and you have, you know, that much pool with your provider, sure, by all means, go for it.

[03:06:30 - 03:06:34]  But realistically, I think there's always a cap.

[03:06:35 - 03:06:36]  You just can't. 

[03:06:37 - 03:06:38] em. 

[03:06:40 - 03:06:40] ya no. 

[03:06:41 - 03:06:43] go as high as you want.

[03:06:43 - 03:06:53]  But if your use case, you know, is in a way that as high of a traffic as you get, you can, you know, happily increase the threshold.

[03:06:53 - 03:06:54]  Sure, why not? 

[03:06:56 - 03:07:05] The whole point I was thinking was designing applications that can serve high traffic is itself a very complex distributed problem.

[03:07:05 - 03:07:11]  So you are trading building in-house complexity for buy versus build, right?

[03:07:11 - 03:07:13]  It is a standard buy versus build problem. 

[03:07:14 - 03:07:20] Bill, if your traffic is so high that the rate provider limit are tripping off, chances are you are building a very complex system. 

[03:07:22 - 03:07:31] Well, not necessarily, like, you know, it could just be that, you know, it's the time of the day the traffic could spike, right?

[03:07:31 - 03:07:33]  It's not like a constantly high traffic.

[03:07:34 - 03:07:37]  Yeah, if it's a constantly high traffic, that's a different thing.

[03:07:38 - 03:07:43]  That might mean that, you know, you're just not designing your system right way.

[03:07:43 - 03:07:45]  But if it's just a spike here and there. 

[03:07:46 - 03:07:48] But doesn't.

[03:07:48 - 03:07:50]  If there is a spike, then you auto scale.

[03:07:50 - 03:07:55]  Now, auto scale itself assumes that you have GPU spare lying somewhere that you can scale up.

[03:07:55 - 03:08:01]  So if you're so big organizations that you have GPU lying spare, why not use them all the time rather than keep it lying?

[03:08:01 - 03:08:06]  Because if you're in-house and if you bought GPU, lying them spare doesn't give you any additional revenue, right? 

[03:08:09 - 03:08:12] Again, I wouldn't make a blanket statement.

[03:08:12 - 03:08:17]  I think it's dependent on a lot of different things, but I'm not disagreeing.

[03:08:18 - 03:08:22]  But I'm not also saying that rate limit cannot be a problem.

[03:08:22 - 03:08:24]  I think it. 

[03:08:24 - 03:08:26] Put like everything else go both ways.

[03:08:27 - 03:08:39]  I think if you think about the scenario where you have a cloud, so you'd not necessarily have the GPUs on your own, but you can scale up the easy to instance with GPUs, and this will be out of scaling helping you out, right?

[03:08:39 - 03:08:46]  And it's if you scale, if you have big enough but not too big, you can still manage the bedrock.

[03:08:46 - 03:08:48]  I worry paper request versus if. 

[03:08:49 - 03:08:52] Your traffic is bigger than you want to manage those instances yourself.

[03:08:53 - 03:08:54]  It's usually cheaper, right?

[03:08:55 - 03:08:57]  And then you will get to the point of scaling. 

[03:08:58 - 03:08:59] thank you. 

[03:09:01 - 03:09:08] Um, thanks, um, milos, um, your question on the cash, did I answer that?

[03:09:08 - 03:09:13]  Or I think you, I asked this before you show the slide about the semantic one.

[03:09:13 - 03:09:15]  I think the semantic would answer this, right?

[03:09:15 - 03:09:17]  Okay, yeah, exactly.

[03:09:17 - 03:09:18]  It's a semantic one. 

[03:09:19 - 03:09:26] and the sam again you you have to as i said kind of tune that threshold because you don't want it to just. 

[03:09:27 - 03:09:35] pretty much say everything and anything is you know similar and go through or you can always give the answer I did never.

[03:09:36 - 03:09:36]  Yeah.

[03:09:37 - 03:09:41]  So for the next question that the sale cash uh how you would determine the cash is still.

[03:09:42 - 03:09:43]  So that's interesting.

[03:09:43 - 03:09:51]  Yeah, that um so I mean in the slides I think the example kind of was. 

[03:09:51 - 03:10:00] showing like you know you can use the like the index is using the latest one thing i. 

[03:10:01 - 03:10:05] remember at least you know and amazon like the. 

[03:10:06 - 03:10:20] The engineers essentially had done very, very extensive analysis to figure out like, you know, for buckets of similar, you know, queries, if you will.

[03:10:22 - 03:10:34]  Like, what is a typical time when the answers go stale and kind of based off of that, there was this, you know, refreshing of the cache, if you will. 

[03:10:35 - 03:10:36] So. 

[03:10:37 - 03:10:43] that that's what i saw there at least ah it wasn't you know. 

[03:10:45 - 03:10:48] like you know it wasn't em. 

[03:10:49 - 03:10:53] something that you could just figure out right off the bat, basically.

[03:10:54 - 03:11:10]  But you know, a lot of times it might be that you know, you if you your data, for example, like you know how we had the data version, the index, like making sure that at least the index that you're using is. 

[03:11:11 - 03:11:17] and what's in the cash is like coming from the same version of the data. 

[03:11:22 - 03:11:23] ah so. 

[03:11:25 - 03:11:27] You can ignore the second part.

[03:11:27 - 03:11:30]  We discussed it, but the first part is still valid.

[03:11:30 - 03:11:32]  What is my trigger to pre-scale at 8:45?

[03:11:32 - 03:11:35]  Is it my pattern over last few days that I get a spike?

[03:11:35 - 03:11:36]  How do I know? 

[03:11:37 - 03:11:53] I would say, yeah, you, you kind of have to at least have some probably a running average to see, you know, what is your kind of typical traffic, and then based off of that. 

[03:11:54 - 03:11:56] and to okay, thank you. 

[03:12:05 - 03:12:24] I think I answered the next question, but um, the activation function, um, That is just to make sure that as you're quantizing, you're not like shifting the activation distribution so much.

[03:12:25 - 03:12:31]  But as I said, that by itself doesn't guarantee, you know, the overall quality.

[03:12:31 - 03:12:34]  So that's kind of like an intermediate. 

[03:12:34 - 03:12:46] evaluation you do to you know like you can think of it as a quick and dirty evaluation so that you don't end up with some really off. 

[03:12:47 - 03:12:53] quantized model, but then after that you still need to evaluate over your golden set. 

[03:12:54 - 03:12:55] I was thinking the other way.

[03:12:55 - 03:12:56]  I was thinking like not do that.

[03:12:56 - 03:13:00]  And if I just do evaluate, don't I still get the same result?

[03:13:00 - 03:13:05]  But what I think I'm hearing is that's a quick and easy way rather than doing fully well do that.

[03:13:05 - 03:13:07]  And if that itself fails, don't go to venus, right?

[03:13:08 - 03:13:08]  That's what.

[03:13:08 - 03:13:08]  Right.

[03:13:09 - 03:13:11]  So the reason is think of it this way.

[03:13:11 - 03:13:18]  Let's say you like go to int for all of a sudden and you look at these activation distributions and it's. 

[03:13:18 - 03:13:28] So off from the original model that that tells you you're highly likely to not get good evaluation result.

[03:13:29 - 03:13:31]  In that case, you wouldn't even bother, right?

[03:13:31 - 03:13:34]  Like you don't want to do that addition.

[03:13:34 - 03:13:35]  It's just a quick check.

[03:13:36 - 03:13:43]  Say, okay, is this good enough to go to the next step or should I maybe now try into eight instead? 

[03:13:45 - 03:13:46] thank you. 

[03:13:47 - 03:13:48] 嗯。

[03:13:53 - 03:14:02] So it's true, your next question that quantize is the least complex.

[03:14:02 - 03:14:12]  But the reason you don't want to do it first is because, as I said, pruning, you're kind of changing the structure of the model, right?

[03:14:12 - 03:14:13]  Zeroing things out. 

[03:14:14 - 03:14:18] and then this relation also kind of changes things.

[03:14:18 - 03:14:24]  So you want to save quantization for the end so that essentially your weights have settled.

[03:14:25 - 03:14:29]  So although it's the easiest thing from you know the. 

[03:14:30 - 03:14:36] posterity or making sure that you know the quality is as good as it could be.

[03:14:36 - 03:14:45]  You want to do it at the very end once you've gone through everything you could do with your full weights to improve the model. 

[03:14:46 - 03:14:50] I guess the assumption build there is that you will do all three, prune, distill, and quantize.

[03:14:50 - 03:14:52]  The way I was looking at is you can pick and choose.

[03:14:52 - 03:14:54]  You don't need to do all three, right?

[03:14:55 - 03:14:56]  No, you don't need to.

[03:14:56 - 03:15:02]  But I mean, again, if you end up doing all of them, I'm saying that's order.

[03:15:02 - 03:15:06]  But nonetheless, I would say it. 

[03:15:07 - 03:15:12] stands that you know, if you do prune or distill, you want to do quantization after, not before.

[03:15:13 - 03:15:17]  Or if you just want to do quantization by itself and that's enough for you, then. 

[03:15:18 - 03:15:18] sure. 

[03:15:21 - 03:15:23] okay, um. 

[03:15:28 - 03:15:29] Sorry, sorry. 

[03:15:31 - 03:15:32] um. 

[03:15:34 - 03:15:42] I don't know if the question about the into eight versus in four has your question been answered already or. 

[03:15:43 - 03:15:47] ses ses em there were some answers. 

[03:15:50 - 03:15:50] um. 

[03:15:54 - 03:15:55] ok i guess. 

[03:15:57 - 03:15:59] Okay, forte, p0.

[03:16:08 - 03:16:30] So the question about the speculative decoding you're asking, it's actually even to me, I would have to say, I the very first time I read about speculative, like, or when I read the paper, I I had the same question, because you automatically think that you're going over everything. 

[03:16:31 - 03:16:32] but the thing is that. 

[03:16:34 - 03:16:37] because those tokens are already there.

[03:16:39 - 03:16:53]  You know, if you actually look at kind of the calculations of, you know, the attention and all of those things, essentially, there is no nothing for the model to do for the large model.

[03:16:53 - 03:16:59]  So all it's doing is looking at the numbers it already has, if you will. 

[03:17:00 - 03:17:06] and saying this is good or this is not good, so it's. 

[03:17:07 - 03:17:23] on the surface it feels like well it's doing you know everything so why isn't it working or why is it you know better to have a drafter but it is just really more of a. 

[03:17:24 - 03:17:26] it's just the checking.

[03:17:26 - 03:17:34]  it has everything in a way and it's just saying yes or no instead of having to actually do the calculations to generate that.

[03:17:35 - 03:17:41]  one quick question on that is that what model architectures like jever laia do like instead of going through the whole. 

[03:17:43 - 03:17:48] Decoding process or model token generation process, right?

[03:17:48 - 03:17:52]  It's like Jeff just goes through one pass and gives you all the probabilities.

[03:17:52 - 03:17:58]  So is it kind of like that type of interaction between the. 

[03:17:58 - 03:18:04] I forgot what the name of the model that generates the tokens and the one that checks it, but is that the type of interaction. 

[03:18:05 - 03:18:06] um. 

[03:18:10 - 03:18:14] I don't think it's exactly the same thing, um. 

[03:18:15 - 03:18:19] I'm there was a good um. 

[03:18:20 - 03:18:22] Visualization I found a while ago.

[03:18:22 - 03:18:25]  Maybe if I can dig it up, I can post it.

[03:18:25 - 03:18:35]  But basically think of it as, you know, like, let's say somebody is a writer or author, they're writing a book, right?

[03:18:36 - 03:18:39]  And they hire an assistant.

[03:18:39 - 03:18:45]  So you can think of the drafter as that assistant who is just like, you know, maybe writing a paragraph. 

[03:18:46 - 03:18:49] And giving it to the author, it's not gonna be as good quality.

[03:18:49 - 03:18:53]  But if the author has the content, they can just improve on it, right.

[03:18:53 - 03:18:54]  So it makes it faster.

[03:18:54 - 03:18:56]  It's sort of that kind of an interaction. 

[03:18:57 - 03:19:00] em so if you think from em you know. 

[03:19:00 - 03:19:08] Computer science and data structures and pre perspective instead of spanning the entire tree pruning and then deciding what's the optimal path here.

[03:19:08 - 03:19:10]  You have been given something by the lesser model.

[03:19:11 - 03:19:13]  You're validating whether that path makes sense or not.

[03:19:13 - 03:19:19]  You might do some lookups left and right, but then you can easily, you know, start pruning what you don't like and you stay focused more.

[03:19:19 - 03:19:20]  Is that the idea then? 

[03:19:22 - 03:19:25] yeah, you can sort of think of it that way. 

[03:19:27 - 03:19:37] Because in practice, what I typically do is I use the larger model first for, say, codeagent, and then I have the lesser model do the validation.

[03:19:38 - 03:19:40]  And what you suggested was the opposite.

[03:19:40 - 03:19:46]  So now I'm wondering whether it makes sense to do the lesser model first and have validation done by the larger. 

[03:19:48 - 03:19:49] Ah. 

[03:19:50 - 03:19:52] Sorry, are you talking about speculative decoding?

[03:19:52 - 03:19:53]  Yeah, yeah.

[03:19:53 - 03:19:59]  So in that sense, you know, I often use two vllms every time I work, a larger one and a smaller one.

[03:19:59 - 03:20:05]  But then I tend to get the work done by the larger one first, and then the smaller model.

[03:20:05 - 03:20:07]  And what you're suggesting here is reverse. 

[03:20:08 - 03:20:13] If you want to use speculative decoding for serving, so that's the thing.

[03:20:14 - 03:20:20]  So speculative decoding really comes into play for faster inference.

[03:20:21 - 03:20:28]  So a lot of times, like if you look, you know, the bigger models that people use, they. 

[03:20:29 - 03:20:35] They have a drafter trained for them that works well with that bigger model.

[03:20:35 - 03:20:40]  And so that's what then is used during inference.

[03:20:40 - 03:20:42]  You use those two together.

[03:20:43 - 03:20:44]  So. 

[03:20:45 - 03:20:45] 음. 

[03:20:50 - 03:20:51] sorry, go ahead. 

[03:20:57 - 03:20:58] Okay. 

[03:20:59 - 03:21:00] um. 

[03:21:03 - 03:21:08] I don't know if the next question seems like was answered. 

[03:21:10 - 03:21:11] Yeah, you can ignore it.

[03:21:11 - 03:21:18]  But basically, you were suggesting that what is the benefit of having the weights in the image versus external, right?

[03:21:18 - 03:21:28]  It seemed to me that at some point you have to download the same size, either a smaller image and the weights, or the image plus weight, right?

[03:21:28 - 03:21:31]  You still have to download from S3 or wherever, right?

[03:21:31 - 03:21:34]  So it didn't seem like there was a big difference.

[03:21:34 - 03:21:37]  So I just didn't understand the recommendation. 

[03:21:37 - 03:21:38] right why would you. 

[03:21:38 - 03:21:40]  still do it right. 

[03:21:40 - 03:21:42]  but it's not a big deal either way. 

[03:21:43 - 03:21:52] Yeah, it's just, you know, depending, depends, I would say, and like how much you want your Docker image, like how bloated you want it to be.

[03:21:53 - 03:21:54]  Yeah.

[03:21:54 - 03:21:57]  Yeah, it's the same as config files and other things, right?

[03:21:57 - 03:22:01]  You have like load up images somewhere and then you download from somewhere, right? 

[03:22:02 - 03:22:05] Okay, okay. 

[03:22:07 - 03:22:11] I'm just reading Melvin's question. 

[03:22:20 - 03:22:32] So I think the models now are actually much, I would say a lot better, like especially you know if you're using say sam and react or those.

[03:22:33 - 03:22:36]  I think now. 

[03:22:38 - 03:22:51] that they definitely are good enough that you know at least a similarity should you know you should see kind of a enough difference that you know um. 

[03:22:52 - 03:23:04] so you can tune that threshold, but regardless, you you have to just like let's say maybe create um. 

[03:23:05 - 03:23:15] A set of, you know, examples of things that sound similar or are on the surface similar, but they are not the same thing.

[03:23:16 - 03:23:25]  And I would, you know, just use that, run it through the embedding model and look at, you know, the kind of the cosine similarity. 

[03:23:26 - 03:23:30] Um, and based on off of that, pick the threshold.

[03:23:31 - 03:23:42]  Um, so that you know you've it's kind of a concrete based in real data and you haven't just picked some random threshold. 

[03:23:46 - 03:23:48] You used like exact match and similar, right?

[03:23:48 - 03:23:52]  Exact matches where the cosine similarity is one, or is it something different?

[03:23:52 - 03:23:57]  No, exact matches like literally like a regex think of it.

[03:23:57 - 03:24:03]  So it's like how many PTO days do full-time employees have?

[03:24:04 - 03:24:07]  When you say exact match, the question should be exactly that.

[03:24:07 - 03:24:09]  Even one word wouldn't be different. 

[03:24:09 - 03:24:11] The semantic matches.

[03:24:11 - 03:24:16]  How many itil days do I have?

[03:24:16 - 03:24:20]  And let's just say I'm a full time employee, something like that.

[03:24:20 - 03:24:21]  So that's semantic.

[03:24:21 - 03:24:27]  So there's a little variation in the question, but it's the meaning of it is still the same thing. 

[03:24:28 - 03:24:29] I get that.

[03:24:29 - 03:24:36]  What I was trying to understand was when you build the pipeline, would you use both regex to first decide exact match or semantic match?

[03:24:36 - 03:24:41]  Or you would just have a semantic match, you don't need regex, and as long as the threshold meet. 

[03:24:41 - 03:24:41]  you don't need.

[03:24:42 - 03:24:52]  No, since regex is, you know, really fast, actually a lot of times you have that as the first level to answer, and if that doesn't. 

[03:24:53 - 03:24:53] Pass.

[03:24:53 - 03:24:54]  Then you go to semantic.

[03:24:55 - 03:24:55]  Got it.

[03:24:55 - 03:24:56]  Got it.

[03:24:57 - 03:25:04]  Other one other question i had was you showed the slide where you had triton vllm as g lang, right?

[03:25:04 - 03:25:12]  I was surprised to see triton on the left side more more tuned to classic mlm deep learning.

[03:25:13 - 03:25:17]  You have tried on trt llm which is specifically for nvidia g nvidia gpus. 

[03:25:18 - 03:25:19] On lld, right?

[03:25:19 - 03:25:21]  So I was hoping to see it on the right side.

[03:25:21 - 03:25:29]  Would you like to just help me understand why was it not on the right hand side when you have tlt lld specifically for lld? 

[03:25:31 - 03:25:35] I'm trying to pull it up to understand your question. 

[03:25:36 - 03:25:38] It was somewhere in the first half an hour.

[03:25:38 - 03:25:39]  I assume somewhere.

[03:25:39 - 03:25:40]  Yeah, I know.

[03:25:40 - 03:25:41]  I'm just looking.

[03:25:42 - 03:25:43]  Let me just find it here. 

[03:25:48 - 03:25:57] If I, if my memory serves right, you have tightened on the left hand side upper corner, which was like traditional with large number of models, something like that.

[03:25:57 - 03:25:59]  And I was surprised by that.

[03:25:59 - 03:26:01]  I don't think it was traditional.

[03:26:01 - 03:26:05]  I think what I had there now, why can't I find it here? 

[03:26:05 - 03:26:06] um. 

[03:26:09 - 03:26:14] I know Triton was on the right hand side in there from what I remember. 

[03:26:17 - 03:26:18] Okay. 

[03:26:18 - 03:26:19]  as long as you can.

[03:26:19 - 03:26:20]  Once I find it, I can.

[03:26:21 - 03:26:24]  As long as you think it's on the right hand side, I think we are we are aligned.

[03:26:24 - 03:26:29]  My memory serves that it was on the left hand top, but if you think it should be on the right, we are saying the same thing.

[03:26:29 - 03:26:29]  That's all.

[03:26:29 - 03:26:33]  Yeah, I think I I saw I remember it on the right hand side, so if.

[03:26:33 - 03:26:34]  Okay.

[03:26:34 - 03:26:34]  Yeah.

[03:26:35 - 03:26:35]  Okay. 

[03:26:37 - 03:26:45] the other question was, and i think i get where you are coming from this one, but still want to understand this better.

[03:26:45 - 03:26:52]  your comment was traffic should, the scaling should be correlated to queue depth and not traffic.

[03:26:53 - 03:26:55]  and in my mind, queue depth and traffic would be correlated, right?

[03:26:56 - 03:26:57]  it's a transitive property.

[03:26:57 - 03:26:59]  traffic is high, queue depth will be high.

[03:26:59 - 03:27:00]  you scale on this one. 

[03:27:01 - 03:27:04] But you made a comment that not traffic but Q depth.

[03:27:04 - 03:27:07]  So I was just trying to understand that.

[03:27:07 - 03:27:09]  No, I don't think I said traffic.

[03:27:09 - 03:27:15]  I was talking about the CPU uh load, not not the traffic.

[03:27:15 - 03:27:25]  So what I was saying is that you you know to figure out if your GPU like is the bottleneck and what they like you know look at the signal. 

[03:27:25 - 03:27:32] you don't want to look at the CPU, um, basically, because that's not gonna get overloaded.

[03:27:32 - 03:27:33]  It's the GPU.

[03:27:34 - 03:27:36]  I think that that's what I remember about the common.

[03:27:37 - 03:27:41]  That makes sense because those are different components altogether.

[03:27:41 - 03:27:43]  So, you know, uh. 

[03:27:47 - 03:27:48] Okay.

[03:27:49 - 03:27:51]  I might have just one more question.

[03:27:51 - 03:27:54]  I'm trying to see if I wrote that down somewhere.

[03:27:55 - 03:28:04]  The other thing you talked about runtime and kernels, and I was wondering if you can include some links where we can, or at least I am interested to learn more about those.

[03:28:05 - 03:28:07]  So if you can include some links, that would be awesome.

[03:28:07 - 03:28:11]  I already have the references up. 

[03:28:11 - 03:28:15] Um, let me, uh, I, I put the references.

[03:28:16 - 03:28:22]  I'm just opening it to, I, I think there is a few on kernels, but let me just. 

[03:28:23 - 03:28:24]  yeah, I didn't check that.

[03:28:24 - 03:28:25]  So if it's there, thank you. 

[03:28:27 - 03:28:30] so there is uml perf triton. 

[03:28:31 - 03:28:36] viola lamp agent and she she liked to put on onyx. 

[03:28:38 - 03:28:43] em quantization their memory band with. 

[03:28:45 - 03:28:48] The coding latency compression.

[03:28:48 - 03:28:54]  So do you specifically want on like how kernels work or?

[03:28:55 - 03:28:57]  You mentioned few techniques, right?

[03:28:57 - 03:29:00]  If there is a course which talks about those techniques, that's great.

[03:29:00 - 03:29:03]  Otherwise, I can also Google and figure out, right?

[03:29:03 - 03:29:07]  So the references I'm looking at, they do have those.

[03:29:07 - 03:29:09]  And let me just share my screen.

[03:29:10 - 03:29:11]  This is what I've. 

[03:29:11 - 03:29:14] already um loaded um. 

[03:29:16 - 03:29:19] to the foresight but um. 

[03:29:21 - 03:29:25] So these are the example or sorry, what references?

[03:29:26 - 03:29:33]  Yeah, so like, you know, I would say like there's your dynamic batching there.

[03:29:35 - 03:29:39]  The flash or page attention is right there.

[03:29:40 - 03:29:44]  It's kind of scattered, not all in one place, but. 

[03:29:45 - 03:29:51] em that's fine yeah tm they're here mostly. 

[03:29:53 - 03:30:01] A quick question on those references to, I couldn't really understand too well the concept of prefill and decode.

[03:30:01 - 03:30:04]  Do you have any reference material. 

[03:30:05 - 03:30:10] um in this week's references i can upload one yeah. 

[03:30:12 - 03:30:14] yeah, okay, thank you, thank you, thank you. 

[03:30:16 - 03:30:18] one last question right there, yeah. 

[03:30:20 - 03:30:27] The preference for post quantize, post training quantization over training time quantization is because it is less complex.

[03:30:28 - 03:30:30]  Or what is the main reason for. 

[03:30:30 - 03:30:31]  that?

[03:30:32 - 03:30:51]  It's not so much the complexity is that, you know, when you quantize while you're training, it doesn't like the model doesn't learn as well because you're essentially like, you know, cutting off information in a way during the training.

[03:30:51 - 03:30:56]  That's why it's not typically done.

[03:30:56 - 03:30:58]  It's always post training. 

[03:31:00 - 03:31:01] okay, thank you. 

[03:31:02 - 03:31:07] So when you train like model that the improvements in each iterations could be very, very small.

[03:31:08 - 03:31:12]  And then if your precision is very small, then you will be losing that information. 

[03:31:15 - 03:31:18] em that that's one way of em. 

[03:31:20 - 03:31:32] Tanya, regarding the semantic similarity question, let's say we did like, like it's a good model there is, or maybe it's not that great a model, and you have done some eval side, but. 

[03:31:32 - 03:31:49] You know, there may be something that you haven't considered, maybe in the like the golden set and something gets through, I guess, like about the part-time and full-time question and the wrong answer is presented because of the caching.

[03:31:50 - 03:31:52]  Is there any guardrails that. 

[03:31:54 - 03:32:01] You might have used or something that can prevent this like disastrous situation happening. 

[03:32:05 - 03:32:06] I. 

[03:32:08 - 03:32:10] I mean, I have to think about it, but um. 

[03:32:12 - 03:32:14] astah said at least um. 

[03:32:15 - 03:32:33] for you know the amazon stuff that you know we had to be very careful about what we're putting out um a lot of those guardrails we actually would put it in the prompt very explicitly just to make sure that you know. 

[03:32:33 - 03:32:40] the model um wouldn't say something and then for. 

[03:32:41 - 03:32:51] some of the things that you know are really disastrous, you know, that you absolutely cannot afford to have anything slip through.

[03:32:53 - 03:33:02]  We even sometimes would train a very quick classifier, if you will, on you know those. 

[03:33:02 - 03:33:04] quote unquote bad examples.

[03:33:04 - 03:33:13]  So we would use that then, you know, after the model had put out its response, even put it through that classifier.

[03:33:15 - 03:33:21]  Sometimes like, you know, say with profanity, you know, those kind of things.

[03:33:22 - 03:33:25]  We would even have a regex checking.

[03:33:25 - 03:33:28]  So it was a combination. 

[03:33:28 - 03:33:29] Kind of.

[03:33:29 - 03:33:29]  Okay.

[03:33:30 - 03:33:34]  So like broad classifiers, like broad, yeah, um, some.

[03:33:35 - 03:33:44]  Yeah, kind of like in the prompt, tell the model don't do X, Y, and Z afterward, like, you know, check for classes of like bad things that can happen.

[03:33:44 - 03:33:55]  And then some of the ones that are easier to like, you know, as I said, with profanity or things of that nature that you can check with the regex.

[03:33:55 - 03:33:58]  Like we had, uh, list of. 

[03:33:59 - 03:34:09] I want to say it was like 80 different words that were associated with things that shouldn't be said essentially.

[03:34:09 - 03:34:16]  So we had all of that in a rejects check all the answers that you didn't see any of those 80 words, for example. 

[03:34:18 - 03:34:18] Oke. 

[03:34:20 - 03:34:20] Okay.

[03:34:22 - 03:34:22]  Right.

[03:34:24 - 03:34:29]  Okay, so I will upload material and pre-fill and decode.

[03:34:30 - 03:34:37]  I'll see if I can find something good for speculative decoding so that it's a little easier to understand.

[03:34:38 - 03:34:39]  Anything else? 

[03:34:43 - 03:34:50] And maybe something on the GPU kernels and the methods that you can use.

[03:34:52 - 03:34:53]  Okay, all right.

[03:34:54 - 03:34:56]  So I will see you all next week.

[03:34:57 - 03:34:57]  Take care.

[03:34:58 - 03:34:58]  Bye.

---

## 笔记来源与原文链接

**来源**：得到大脑（biji）笔记 ｜ **note_id**：1930718885176187576 ｜ **原始笔记**：[https://www.biji.com/note/1930718885176187576](https://www.biji.com/note/1930718885176187576) ｜ **原视频**：[https://b23.tv/U608MAX](https://b23.tv/U608MAX) ｜ **创建**：2026-12-24 22:21:23 ｜ **导出**：2027-01-01
