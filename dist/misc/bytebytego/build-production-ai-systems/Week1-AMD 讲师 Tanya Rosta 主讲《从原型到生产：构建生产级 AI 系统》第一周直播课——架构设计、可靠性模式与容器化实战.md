# Week1-AMD 讲师 Tanya Rosta 主讲《从原型到生产：构建生产级 AI 系统》第一周直播课——架构设计、可靠性模式与容器化实战

### 📑 智能总结

#### 内容信息

- **时长**：约 3 小时 18 分钟
- **内容类型**：课程讲座 + 代码实战演示 + 学员问答（知识讲解 / 课程讲座）

#### 内容总结

本课由现任 AMD、前亚马逊 7 年经历的讲师 Tanya Rosta 主讲，核心论点是"AI 模型只是生产系统中最简单的一小部分"，真正的难点在于数据、可靠性、可观测性、安全与运维。课程以虚构制造企业 Acme（25,000 名员工）的问答助手为贯穿案例，采用经典 ML 意图分类 + LLM 回答的双轨设计，逐周叠加架构层。第一周聚焦：从笔记本脚本 ask.py 到生产服务的差距、SLO 与延迟指标、可靠性模式（超时/重试/熔断/降级）、配置与密钥管理、结构化日志与健康检查、模型校验和与容器化打包，并通过现场代码演示完整走通"序列化模型→启动服务→调用接口→构建 Docker 镜像"的流程。

**课程定位与讲师背景**

- **讲师履历**：Tanya Rosta 目前就职于 **AMD**，入职约 **8 个月**；此前在 **亚马逊工作 7 年**，更早从事金融与投资银行业；她将在接下来 **6 周**讲授"构建生产级 AI 系统"课程。
- **学员构成与期望**：直播约有 **58 人**参加，部分学员仅以音频方式加入导致看不到聊天窗口；学员期望包括"如何在生产环境扩展 agent 系统"、"从零个人项目走到面向用户的生产系统"、"了解 vLLM 与大模型如何分布到多张 GPU"、"从无 AI 经验到产品落地"。
- **课程形式**：每次课程为幻灯片讲解 + 约 **30 分钟 lab 走查** + 最后 Q&A；代码提前共享，lab 主要使用 **mock** 而非真实 API 调用，学员可自行替换为真实 API。
- **作业政策**：本课程**有意不设作业与 capstone 项目**，原因是学员多为在职人士、直播本身已占大量时间；但若有人自愿做 capstone，讲师愿意辅导，人数足够可在结课时加开一次展示课。

**核心论点：模型是最容易的部分**

- **一句话主旨**：讲师希望学员带走的一句话是"**AI 模型**是整个系统中**最简单的部分**"，**模型**只是拼图中很小的一块。
- **Gartner 预测**：**2024 年** Gartner 分析预测约 **30% 的生成式 AI 项目**会在 POC 之后被放弃，原因包括<u>数据质量差、缺乏风险控制、成本（token 费用）攀升、ROI 难以评估</u>——没有一条是模型质量问题，全是<u>工程、数据与运维</u>问题。
- **Netflix 数据**：Netflix 构建 **Metaflow** 平台时发现其 ML 项目中约 **60% 的代码**与基础设施相关，而非数据科学本身。
- **差异化来源**：由于所有人都能付费访问前沿模型（ChatGPT、Anthropic 等），模型几乎是常量，真正的差异化来自模型周围的检索、权限、访问控制、评估等系统设计。

**课程路线图与 Acme 贯穿案例**

- **逐周问题驱动**：第 1 周解决"模型不知道你的数据"（数据与模型）；随后解决"太慢或太贵"（推理优化）；再解决"没人知道变好还是变坏"（监控与评估）；然后是安全与治理（防止泄露）；最后是扩展与行动能力（Kubernetes、多 GPU）。
- **三段式结构**：课程分为 **why（为何要从原型走向生产）、how（如何构建生产级服务）、shipping（打包容器与运维就绪）** 三部分，最后是 lab 走查。
- **Acme 案例设定**：虚构制造企业 **Acme** 拥有 **25,000 名员工**，拥有 PDM 手册、Jira 工单、Confluence、GitHub 等丰富企业知识库，涉及安全相关流程（出错有真实后果），并存在流量尖峰与不同权限等级的现实约束。
- **双轨设计**：系统同时包含经典 ML **意图分类**模型与 LLM 问答模型，二者共享验证、配置、日志、健康检查、容器化等外围组件，仅模型层不同。

**从 ask.py 到生产：原型的问题清单**

- **原型现状**：ask.py 是一个能在笔记本上正常运行的简单 Python 脚本，但无法直接服务 25,000 人。
- **硬编码密钥**：脚本中硬编码 API key 是真实常见问题；GitGuardian 的"State of Secrets Sprawl"报告显示当年公开 GitHub 上的密钥泄露同比增加 **34%**，自动化扫描器会抓取这些密钥并盗用，费用由密钥所属公司承担。
- **缺少超时与重试**：没有 timeout 和 bounded retry，若上游服务（如 ChatGPT）宕机，服务会无限挂起。
- **单终端 main 函数**：main 函数只适合单用户单终端，无法支持 API 调用与并发。
- **原型 vs 生产的优化目标**：原型优化的是实验速度，生产系统则必须考虑 SLO、回滚、交接（handsoff）等一整套约束。

**SLO、延迟与业务影响**

- **99.9% 的真实含义**：99.9% 可用性听起来接近完美，但折算下来是每月 **43 分钟**的故障时间，对部分业务而言每秒停机都意味着损失。
- **亚马逊延迟数据**：亚马逊 **2006 年**的数据显示，页面加载每增加 **100 毫秒**，会损失约 **1% 的销售额**。
- **LLM 延迟不是单一数字**：需区分 **TTFT（首 token 时间）** 与总生成时间；TTFT 主要受排队与 prompt 处理（prefill）影响，每输出 token 时间（TPOT）主要受显存带宽（decoding）影响。
- **回滚能力**：生产系统必须能回滚到此前可用的版本，这是变更管理的基本要求。

**AI 生命周期与交接纪律**

- **生命周期阶段**：笔记本 → 数据 → 训练 → 评估 → 打包 → 服务 → 监控 → 重训或退役；生产系统要存活数年，往往比最初构建它的团队活得更久。
- **退役是现实**：即使没人以退役为目标上线系统，供应商弃用模型（如 OpenAI 频繁变更）也会迫使团队处理退役，LLM 场景下还需重新评估 prompt 变更。
- <u>**离线指标不等于业务收益**</u>：**2019 年 KDD** 上 Booking.com 对 **150 个生产模型**的分析发现，离线准确率好并不自动带来业务指标提升，二者之间需要代理指标（proxy）做映射，而代理可能选错。
- **交接必须具体化**：数据集应有 digest 与 schema，模型应有 model card（说明预期用途与已知失败案例），平台应发布端点 SLO；否则凌晨 2 点被叫起的 on-call 工程师无从调试。

**训练-服务偏差（Training-Serving Skew）**

- **问题性质**：这是最常见的"静默失败"——系统没崩，但线上准确率与开发者声称的数字不一致；讲师称约 **1 年前**还亲身遇到过。
- **来源一：特征重实现**：数据科学家用 Python 算特征，工程师用 Java 或 SQL 重写，导致特征发散；亚马逊、Uber、Google 等大公司用 **feature store** 作为唯一事实来源。
- **来源二：模型字节不一致**：模型 tag 都叫 v1，不代表字节级内容相同，同名不同物会造成偏差。
- **LLM 特有版本**：新 LLM 的 prompt 模板变化（请求与响应的 JSON 结构改变）会打乱整条链路。

**服务模式选择：批处理、在线与流式**

- **决策来自产品需求**：<u>批处理 vs 在线</u>主要由**产品需求**决定，而非模型本身。
- **批处理省钱**：LLM 批处理模式成本约低 **50%**，适合文档摘要、Jira 工单摘要等非即时场景。
- **在线与流式**：聊天机器人必须在线；流式是第三类模式，事件到达即响应。
- **解耦的价值**：批处理与 API 可用性解耦，ChatGPT 短暂宕机对批处理任务影响较小，但在线服务必须准备 fallback。

**架构原则：先单体，后拆分**

- **从简起步**：优先单体架构（同一代码库），确有需要再拆微服务，不要因为"时髦"（glitzy）而分布式化。
- **Prime Video 案例**：**2023 年**亚马逊 Prime Video 将音视频质量监控服务从**分布式**架构改回单进程，基础设施成本降低 **90%**。
    - "**the kind of tldr is that**..." 的意思是"简单来说/概括一下就是……"，
- **分布式的代价**：每增加一跳都要证明其价值；在 GPU 稀缺、人人争抢的背景下，这一点尤其重要。
    - this becomes even more **relevant**（重要）

**可复用构建块与可靠性模式（**Production building blocks**）**

- **API 网关**：浏览器直连 LLM 会把 API key 暴露给每个浏览器，且无法实现限流、重试、token 成本控制；在中间加一层服务即可获得全部控制权，并可在供应商变更时轻松切换。
- **AI Gateway**：部分公司称其为 AI gateway，额外提供基于 token 的限流（按人、按团队控制成本）。
- **其他构建块**：feature store（时点值、防数据泄漏）、vector database（承载企业知识，需 metadata filtering 与访问控制，HR/工程/市场各有视图）、model registry（记录模型 digest 与生产快照，如 MLflow、Weights & Biases、SageMaker）。
- **可靠性模式顺序**：timeout（限定单次尝试）→ retry（限定尝试次数）→ circuit breaker（包裹重试，服务确认死亡时不再发请求）→ queue（缓冲并缓慢放行）→ graceful degradation（熔断后的优雅降级）。
- **熔断细节**：要确保统计的是"正确的失败"（与供应商宕机相关的失败）；LLM 场景常用**半开（half-open）**熔断，避免因普遍变慢而全量关闭。
- **降级阶梯**：正确答案 → 缓存答案（必须确保不违反权限、不泄露客户 PII，语义匹配还可能答非所问）→ 小模型快速回答 → 明确错误信息 + 返回检索到的相关文档。

**接口、运行时与打包形态（**Interfaces & runtime choices**）**

- **REST vs gRPC**：REST（JSON）易检查、跨团队通用，是公开接口默认选择；gRPC 吞吐更高、多用于内部，但浏览器不能原生"说" gRPC。
- **LLM 服务接口**：OpenAI 兼容的 REST API 是常见形态。
- **流式提升感知延迟**：实际总耗时不变，但用户逐 token 看到输出，感知更好。
    - **感知延迟:** perceived latency
- **同步 vs 异步**：异步（async）让工作线程在等待外部服务时服务其他请求，提升并发；但异步路由内**不能有阻塞调用**，否则会冻结整个服务。
- **打包形态谱系**：VM（输入文件与定义，产出代码与 setup 脚本）→ 容器（输入镜像）→ serverless 函数（输入 bundle 与 handler）→ 全托管端点；共同要求是**版本化与可复现**。
- **混合部署趋势**：LLM 场景常见混合模式——高并发的简单任务自托管，复杂请求走托管 API。

**双轨对比：经典 ML vs LLM**

- **电商排序实例**：搜索购物场景中，召回后的早期粗排可用随机森林、XGBoost 等快速、无需 GPU 的经典模型，最后对少量商品精排时才用更贵的 LLM。
    - funnel：漏斗
- **四个差异维度**：所有权（经典模型多自持，LLM 多调 API）、变更节奏（自控 vs 受制于供应商）、失败模式（自定 vs 必须设计 fallback）、测试（经典模型易测，LLM 即使 temperature=0 也不保证确定性输出）、成本结构（token 成本易失控）。
- **共享层解耦**：验证、配置、日志、健康检查、容器化等与模型无关，换模型不必改全系统。

**架构由业务需求决定，而非时髦**

- **常见误区**：初级工程师常追最新最强模型与最热架构；讲师用"不要用核弹打蚂蚁"比喻（analogy）模型选型要与需求匹配。
- **生产现实**：企业最终目标是赚钱，架构复杂度必须由业务需求驱动。
    - Every missing non-functional requirement becomes a future outage
    - fault injection
    - Anything that can go wrong will go wrong.

**实现层：配置、密钥与边界校验   时间：1:35:00**

- **配置外置**：通过 .env 文件与环境变量注入配置（如 timeout 为 float 类型），同一构建在不同环境行为不同而无需改源码。
- **SecretStr 防日志泄露**：即使不硬编码，若日志中直接打印 API key 仍会泄露；使用 **SecretStr** 类型可让日志与 traceback 中不显示真实密钥。
- **Secret Manager**：生产环境应使用密钥管理服务，负责保管、访问控制与轮换；Docker 构建时若密钥在上下文中会被烤进镜像，因此需要 secret scanning（如提交 GitHub 前扫描）。
- **边界校验**：用类型 schema 校验请求（如 ask 请求的 answer 为 string、request_id 为 string、model_intent 为 dict），并限制 prompt 长度（最少 1 字符、最多 **4,000** 字符），拒绝空 prompt 与超长 prompt。

**重试的正确做法与幂等性**

- **错误重试范围**：示例代码中笼统捕获异常会导致连"坏 prompt"也重试，应只对可重试错误重试。
- **抖动（jitter）**：多客户端同步重试会形成锁步冲击，退避必须加 jitter。
- **供应商自带重试**：OpenAI SDK 默认可能已有约 **2 次**重试，自建重试会叠加尝试次数，需先确认。
- **重试预算**：最多 **2–3 次**，不要 10 次；重试预算用于限制供应商降级期间的额外流量洪峰。
- **幂等性**：读/问答类操作可安全重试；创建工单类写操作必须携带幂等键（idempotency key），客户端每次重试发送同一 key，服务端识别为同一请求，避免重复建单。

**可观测性：日志、请求 ID 与健康检查**

- **日志的目的**：不是为了"有日志"，而是为了在出问题时能**复现错误**；仅有时间戳不够——同一时刻的多个请求无法区分。
- **应记录的内容**：request ID、用户信息（注意 PII 脱敏，亚马逊会对日志做 PII redaction）、prompt 模板版本、检索 chunk ID、文档版本、模型快照信息、输入输出 token 数、延迟、重试次数、是否发生 fallback。
- **请求 ID 贯穿链路**：在边缘（客户端）生成 ID，随请求穿过各层并随响应返回；分布式系统中会扩展为 trace context（trace ID、span ID 等），HTTP header 携带方法、状态等信息供遥测工具分析。
- **结构化日志**：每行一个事件，采用 JSON 格式，便于写入日志库并与 schema 一致。
- **健康检查 vs 就绪检查**：health check 是低成本的"活着吗"探测；readiness check 更进一步，确认所有组件就绪、工件已加载，由服务自身负责。
- **三大实现属性**：可配置（configurable）、可观测（observable）、可安全重启（restartable），最终目的是支撑**自动化**。

**打包：模型校验和、容器与部署一致性**

- **模型版本不等于 tag**：有人改一行代码后用同名保存，字节已变；讲师见过研究者交给 ML 工程师的模型因一个字符改动导致准确率下降、排查良久。
- **校验和流程**：序列化模型产出模型工件 + 元数据（含 **SHA-256** 校验和），生成 model_v1_meta.json（含模型版本、路径、checksum、打包路径）与模型信息 JSON（创建时间、框架、模型类型、版本）。
- **SHA-256 原理**：密码学哈希函数，输入微小变化会导致输出变化，因此可作为模型指纹；重新导出模型后 checksum 变化即可被捕获，避免静默的训练-服务偏差。
- **启动自检**：生产启动时可跑一个极小的端到端测试集并快速打分，确认输出符合预期。
- **容器解决环境漂移**：Python 版本、库、shell 变量、CPU 架构（Apple vs Windows）、CUDA 版本都可能导致"笔记本能跑、服务器不能跑"；镜像是配方（blueprint），容器是按配方建成的房子。
- **LLM 权重问题**：LLM 权重常达数十亿参数、体积巨大，把数 GB 权重烤进镜像会很慢，需考虑将权重存放在对象存储等外部位置。
- **非 root 运行**：容器共享宿主机操作系统，以 root 运行会把 root 权限带入容器，是重大安全风险，必须以非 root 运行以限制被攻破后的损害。
- **一次构建、多环境复用**：同一镜像在 dev、staging、production 间只改环境配置。
- **Knight Capital 事故**：**2012 年** Knight Capital 向 **8 台服务器**部署新代码，**7 台**更新成功、**1 台**仍跑旧代码，在约 **45 分钟**内损失约 **4.4 亿美元**。
- **存活与就绪的部署意义**：LLM 加载耗时长，liveness 检查必须考虑预热窗口，不能因加载慢就重启；readiness 检查确保新镜像已在服务器上就绪，否则不导流。
- **Kubernetes 定位**：第 6 周专门讲；高层概括是 K8s 不改变你给的镜像，负责运行、重启、扩缩容等可靠性逻辑

**回滚 vs 降级**：

- fallback 是服务降级时的优雅降级；
- rollback 是回到此前的模型版本排查问题，依赖模型指纹与 model registry 才能回到"正确的那个状态"（quote unquote state）。

## bio break

"bio break" 是一个英语口语中的固定搭配，意思是"生理休息"，即上厕所、去洗手间的时间。

## TODO

**Lab 实战演示与学员问答**  2:30:18 / 3:18:46

- **代码结构**：压缩包含三个文件夹——before（绝不该上线的 ask.py 坏版本）、序列化与工件生成、app 应用及 Dockerfile；讲师使用 Docker Desktop 在本机演示。
- **演示流程**：运行 train_and_serialize 生成模型工件与含 SHA-256 的元数据 → 启动服务（日志显示监听与热更新）→ 调用 /health 返回 **200** 与模型版本 → 调用 /classify（经典 ML 轨）与 /ask（LLM 轨，返回 mock GPT 响应）→ docker build -t acme-week-one 构建镜像 → docker run 启动容器 → 检查响应 header 中的 request ID、content length、content type、date、server。
- **Windows 提示**：PowerShell 下 curl 不好用，需改用 Invoke-WebRequest；所有命令都写在 run.md 中。
- **Feature store 问答**：学员追问推理阶段 feature store 的用途，讲师以房价预测为例——模型权重是 β1、β2，房屋面积是特征 x，预测新房时需取该房面积特征；亚马逊场景中"用户过去 7 天购买件数"是需定期更新的特征；实现上更接近 DynamoDB 而非配置文件；LLM 场景没有严格对应物，prompt 占位符可类比但属于 prompt 版本管理。
- **同步 vs 异步问答**：学员质疑快速问答场景异步的价值，讲师回应 Docker 镜像可同时支持两种模式，选择取决于系统设计；异步的价值在于多客户端并发时不锁死系统；同步适用的例子是文档摘要类任务（本质上更接近批处理）。
- **框架选型问答**：学员问是否该用 LangChain/LangGraph 等现成框架，讲师表示框架是重要组成部分，应按用例选择（如 vLLM 适合高流量 API 与最大 GPU 吞吐，LangGraph 适合 agent 与工具循环），并提醒注意 license 是否适配；框架 API 弃用是现实风险，但"从零自写一切"往往不值得，应加好护栏尽早发现弃用。
- **平台化问答**：有学员问内部 AI 平台中配置、校验、API 网关、健康检查等组件应统一还是按模型定制，讲师建议尽量做通用，确有需要才定制，否则维护会成为噩梦。
- **Agent 可观测性问答**：学员指出 agent 多输出日志而非 trace/span，日志转指标资源开销大；讲师承认 agent 评估是"一罐蠕虫"，agent 非确定性步骤导致可复现性极难，同一 prompt 也可能措辞微变，多 agent 场景下"该记录什么上下文"会爆炸式增长。
- **后续课程预告**：学员问 KV cache、attention 等主题是否需要 transformer 基础，讲师承诺会加几页幻灯片解释；下次课将提前更早共享 lab 代码（而非开课前 1 小时），方便学员提前搭好环境。

### 📅 章节概要

[00:00:00] **开场：讲师背景与学员期望收集**

Tanya Rosta 自我介绍：现就职于 **AMD**（入职约 **8 个月**），此前在**亚马逊工作 7 年**，更早从事金融与投资银行；将在 **6 周**内讲授"构建生产级 AI 系统"。她说明收集期望的原因：这是第一次课，希望确保学员不浪费时间和金钱。学员约 **58 人**，部分仅音频接入看不到聊天窗口。收集到的期望包括：生产环境扩展 agent 系统、从零到面向用户的生产系统、vLLM 与多 GPU 分布、从无 AI 经验到产品落地。

[00:04:00] **课程形式、作业政策与 Lab 说明**

课程结构为幻灯片讲解 + 约 **30 分钟** lab 走查 + Q&A；lab 使用 **mock** 而非真实 API 调用，学员可自行替换为真实 API，无需为任何云平台或 API 付费开户。课程**有意不设作业与 capstone**，因为学员多在职、直播已占大量时间；若有人自愿做 capstone，讲师愿辅导，人数足够可在结课时加开一次展示课。lab 代码提前共享并附 run script，学员不必边听边跑。

[00:10:00] **核心论点：模型是最简单的部分**

讲师希望学员带走的一句话是"**AI 模型是整个系统中最简单的部分**"。**2024 年** Gartner 预测约 **30% 的生成式 AI 项目**会在 POC 后被放弃，原因是数据质量差、缺乏风险控制、成本攀升、ROI 难评估——全是工程、数据与运维问题，没有一条是模型质量问题。Netflix 构建 **Metaflow** 时发现 ML 项目中约 **60% 的代码**是基础设施而非数据科学。由于人人都能付费访问前沿模型，差异化只能来自模型周围的系统设计。

[00:13:00] **课程路线图与 Acme 贯穿案例**

课程按"每周解决一个问题"推进：模型不知道你的数据（数据与模型）→ 太慢或太贵（推理优化）→ 没人知道变好还是变坏（监控与评估）→ 安全与治理（防泄露）→ 扩展与行动（Kubernetes、多 GPU）。整体分 **why / how / shipping** 三段。贯穿案例是虚构制造企业 **Acme**，拥有 **25,000 名员工**、PDM 手册/Jira/Confluence/GitHub 等知识库、安全相关流程与不同权限等级，系统采用经典 ML 意图分类 + LLM 问答的双轨设计，逐周叠加架构层。

[00:18:00] **从 ask.py 到生产：原型的问题清单**

ask.py 是能在笔记本上跑的简单 Python 脚本，但无法直接服务 25,000 人。问题包括：硬编码 API key（GitGuardian 报告显示公开 GitHub 密钥泄露同比增加 **34%**，扫描器会盗用密钥、账单由公司承担）、缺少 timeout 与 bounded retry（上游宕机时服务无限挂起）、main 函数只适合单用户单终端。原型优化实验速度，生产则必须考虑 SLO、回滚与交接。

[00:25:00] **SLO、延迟指标与业务影响**

99.9% 可用性折算为每月 **43 分钟**故障；亚马逊 **2006 年**数据显示页面加载每慢 **100 毫秒**损失约 **1%** 销售额。LLM 延迟不是单一数字：**TTFT** 受排队与 prefill 影响，**TPOT** 受显存带宽与 decoding 影响。生产系统必须支持回滚到此前可用版本。讲师强调：改动系统中任何一处，其他部分都会受影响；LLM 场景因模型由供应商持有而更甚。

[00:32:00] **AI 生命周期、退役与交接纪律**

生命周期为：笔记本 → 数据 → 训练 → 评估 → 打包 → 服务 → 监控 → 重训或退役；生产系统要活数年，常比构建它的团队更长寿。供应商弃用模型（如 OpenAI 频繁变更）使退役成为现实，LLM 退役还需重跑评估。**2019 年 KDD** 上 Booking.com 对 **150 个生产模型**的分析显示离线准确率好并不自动带来业务收益，二者需代理指标映射。交接必须具体：数据集有 digest 与 schema、模型有 model card、平台发布端点 SLO，否则凌晨 2 点的 on-call 无从调试。

[00:40:00] **训练-服务偏差与特征存储**

训练-服务偏差是最常见的"静默失败"：系统没崩但线上准确率与声称不符，讲师约 **1 年前**还遇到过。来源一：数据科学家用 Python 算特征、工程师用 Java/SQL 重写导致发散，亚马逊、Uber、Google 用 **feature store** 作为唯一事实来源。来源二：模型 tag 都叫 v1 但字节不同。LLM 特有版本：prompt 模板与请求/响应 JSON 结构变化打乱链路。

[00:44:00] **服务模式：批处理、在线与流式**

批处理 vs 在线由产品需求决定：批处理离线推理、稍后呈现结果，LLM 批处理成本约低 **50%**，适合文档与 Jira 工单摘要；聊天机器人必须在线；流式是第三类模式。批处理与 API 可用性解耦，ChatGPT 短暂宕机影响较小，但在线服务必须准备 fallback。

[00:47:00] **架构原则：先单体，后拆分**

优先单体（同一代码库），确有需要再拆微服务，不要因时髦而分布式化。**2023 年**亚马逊 Prime Video 将音视频质量监控服务从分布式改回单进程，基础设施成本降低 **90%**。每增加一跳都要证明其价值；GPU 稀缺背景下尤其重要。

[00:50:00] **构建块与可靠性模式**

浏览器直连 LLM 会把 API key 暴露给每个浏览器且无法限流、重试、控成本；中间加服务层即可获得控制权并便于切换供应商。AI Gateway 额外提供按人/按团队的 token 限流。其他构建块：feature store（时点值、防泄漏）、vector database（企业知识 + metadata filtering 与访问控制，HR/工程/市场视图不同）、model registry（MLflow、Weights & Biases、SageMaker 记录模型 digest）。可靠性模式顺序：timeout → retry → circuit breaker → queue → graceful degradation；熔断要统计"正确的失败"，LLM 常用半开熔断避免因普遍变慢而全关。降级阶梯：正确答案 → 缓存答案（须确保不违反权限、不泄露 PII，语义匹配可能答非所问）→ 小模型 → 明确错误 + 返回检索文档。

[01:04:00] **接口、运行时与打包形态**

REST（JSON）易检查、跨团队通用；gRPC 吞吐更高、多用于内部，浏览器不能原生使用。LLM 服务常见 OpenAI 兼容 REST API。流式不改变实际耗时但改善感知延迟。异步让线程在等待外部服务时服务其他请求，但异步路由内不能有阻塞调用。打包谱系：VM → 容器 → serverless 函数 → 全托管端点，共同要求是版本化与可复现。LLM 场景常见混合部署：高并发简单任务自托管、复杂请求走托管 API。

[01:14:00] **双轨对比：经典 ML vs LLM**

电商搜索排序中，召回后的早期粗排可用随机森林、XGBoost 等快速、无需 GPU 的模型，最后对少量商品精排才用更贵的 LLM。四个差异维度：所有权（经典模型多自持，LLM 多调 API）、变更节奏（自控 vs 受制于供应商）、失败模式（自定 vs 必须设计 fallback）、测试（LLM 即使 temperature=0 也不保证确定性）、成本结构（token 成本易失控）。验证、配置、日志、健康检查、容器化等共享层与模型解耦，换模型不必改全系统。

[01:20:00] **架构由业务需求决定，而非时髦**

初级工程师常追最新最强模型与最热架构；讲师用"不要用核弹打蚂蚁"比喻模型选型要与需求匹配。企业最终目标是赚钱，架构复杂度必须由业务需求驱动。讲师用"冰山"图比喻：demo 看起来一切正常，水下是大量未被看见的工程问题；建议用**故障注入**（如故意让 LLM 变慢或返回错误）提前测试角落情况。她提到约 **6 个月前**还见过 git 中大量硬编码 API key，删除无用、只能轮换密钥。

[01:26:00] **实现层：配置、密钥与边界校验**

通过 .env 与环境变量注入配置（如 timeout 为 float），同一构建在不同环境行为不同而无需改源码。使用 **SecretStr** 类型可让日志与 traceback 不显示真实密钥。生产应使用 Secret Manager 负责保管、访问控制与轮换；Docker 构建时密钥在上下文中会被烤进镜像，需 secret scanning。边界校验用类型 schema（answer/request_id 为 string、model_intent 为 dict），prompt 限制最少 1 字符、最多 **4,000** 字符，拒绝空与超长 prompt。

[01:37:00] **重试的正确做法与幂等性**

示例代码笼统捕获异常会导致连坏 prompt 也重试，应只对可重试错误重试。多客户端同步重试会形成锁步冲击，退避必须加 jitter。OpenAI SDK 默认可能已有约 **2 次**重试，自建重试会叠加。重试最多 **2–3 次**，重试预算用于限制供应商降级期间的流量洪峰。读/问答可安全重试；创建工单类写操作必须携带幂等键，客户端每次重试发送同一 key，避免重复建单。

[01:46:00] **可观测性：日志、请求 ID 与健康检查**

日志的目的是在出问题时能**复现错误**，仅有时间戳不够。应记录 request ID、用户信息（PII 脱敏，亚马逊会对日志做 redaction）、prompt 模板版本、检索 chunk ID、文档版本、模型快照、输入输出 token 数、延迟、重试次数、是否 fallback。请求 ID 在边缘生成并贯穿各层，分布式系统扩展为 trace context（trace ID、span ID），HTTP header 携带方法、状态等信息。日志每行一个事件、JSON 结构化，便于写入日志库。health check 是低成本"活着吗"探测；readiness check 确认所有组件就绪、工件已加载。三大实现属性：可配置、可观测、可安全重启，最终支撑自动化。

[01:59:00] **打包：模型校验和与容器化**

模型版本不等于 tag：有人改一行代码后用同名保存，字节已变；讲师见过研究者交给 ML 工程师的模型因一个字符改动导致准确率下降、排查良久。序列化产出模型工件 + 元数据（含 **SHA-256** 校验和），生成 model_v1_meta.json（模型版本、路径、checksum、打包路径）与模型信息 JSON（创建时间、框架、模型类型、版本）。SHA-256 是密码学哈希，输入微变则输出变，可作模型指纹，捕获静默偏差。启动时可跑极小端到端测试集快速打分自检。

[02:07:00] **容器：环境漂移、非 root 与部署一致性**

Python 版本、库、shell 变量、CPU 架构（Apple vs Windows）、CUDA 版本都可能导致"笔记本能跑、服务器不能跑"；镜像是配方，容器是按配方建成的房子。LLM 权重常达数十亿参数、体积巨大，烤进镜像会很慢，需考虑存对象存储。容器共享宿主机操作系统，以 root 运行会把 root 权限带入容器，是重大安全风险，必须非 root 运行。同一镜像在 dev、staging、production 间只改环境配置。**2012 年** Knight Capital 向 **8 台服务器**部署新代码，**7 台**成功、**1 台**仍跑旧代码，约 **45 分钟**损失约 **4.4 亿美元**。LLM 加载耗时长，liveness 检查必须考虑预热窗口；readiness 确保新镜像就绪后才导流。Kubernetes 不改变镜像，负责运行、重启、扩缩容，第 6 周专门讲。rollback 是回到此前模型版本，依赖模型指纹与 model registry。

[02:23:00] **休息与 Lab 实战演示**

休息 5 分钟后进入 lab。压缩包含三个文件夹：before（绝不该上线的 ask.py 坏版本）、序列化与工件生成、app 应用及 Dockerfile；讲师用 Docker Desktop 演示。流程：运行 train_and_serialize 生成模型工件与含 SHA-256 的元数据 → 启动服务（日志显示监听与热更新）→ 调用 /health 返回 **200** 与模型版本 → 调用 /classify（经典 ML 轨）与 /ask（LLM 轨，返回 mock GPT 响应）→ docker build -t acme-week-one 构建镜像 → docker run 启动容器 → 检查响应 header 中的 request ID、content length、content type、date、server。Windows 下 curl 不好用需改用 Invoke-WebRequest，所有命令写在 run.md 中。

[02:54:00] **学员问答：Feature store、同步异步与框架选型**

Feature store 问答：讲师以房价预测为例——模型权重是 β1、β2，房屋面积是特征 x，预测新房时需取该房面积特征；亚马逊场景中"用户过去 7 天购买件数"是需定期更新的特征；实现上更接近 DynamoDB 而非配置文件；LLM 场景没有严格对应物，prompt 占位符可类比但属于 prompt 版本管理。同步 vs 异步：Docker 镜像可同时支持两种模式，选择取决于系统设计；异步价值在于多客户端并发时不锁死系统；同步适用例子是文档摘要类任务（本质更接近批处理）。框架选型：应按用例选择（vLLM 适合高流量 API 与最大 GPU 吞吐，LangGraph 适合 agent 与工具循环），注意 license 适配；框架 API 弃用是现实风险，但"从零自写一切"往往不值得，应加好护栏尽早发现弃用。

[03:06:00] **学员问答：平台化、Agent 可观测性与课程预告**

平台化：内部 AI 平台中配置、校验、API 网关、健康检查等组件应尽量通用，确有需要才定制，否则维护会成为噩梦。Agent 可观测性：学员指出 agent 多输出日志而非 trace/span，日志转指标资源开销大；讲师承认 agent 评估是"一罐蠕虫"，agent 非确定性步骤导致可复现性极难，同一 prompt 也可能措辞微变，多 agent 场景下"该记录什么上下文"会爆炸式增长。后续课程：学员问 KV cache、attention 是否需要 transformer 基础，讲师承诺加几页幻灯片解释；下次课将提前更早共享 lab 代码（而非开课前 1 小时），方便学员提前搭好环境。

### ✨ 金句精选

- "如果只能用一句话总结：AI 模型是整个系统中最简单的部分，它只是拼图中很小的一块。" (战略洞见)
- "**30% 的生成式 AI 项目**会在 POC 之后被放弃——原因没有一条是模型质量，全是工程、数据与运维问题。" (数据洞察)
- "Netflix 发现 ML 项目中约 **60% 的代码**是基础设施，而不是数据科学。" (数据洞察)
- "99.9% 可用性听起来接近完美，但折算下来是每月 **43 分钟**的故障。" (数据洞察)
- "亚马逊 **2006 年**的数据：页面加载每慢 **100 毫秒**，损失约 **1%** 的销售额。" (数据洞察)
- "不要用核弹打蚂蚁——模型选型要与业务需求匹配，而不是追最新最强。" (方法技巧)
- "先单体，后拆分；每增加一跳都要证明它的价值。" (方法技巧)
- "日志的目的不是'有日志'，而是出问题时能复现错误。" (方法技巧)
- "**2012 年** Knight Capital 因 **1 台服务器**没更新代码，**45 分钟**损失约 **4.4 亿美元**。" (行业判断)
- "删除硬编码的密钥没有用，它还在 git 历史里——唯一的办法是轮换密钥。" (方法技巧)

### 💡 关键洞察

- **"模型是常量，系统是变量"**：当所有人都能付费访问前沿模型时，竞争壁垒转移到检索、权限、评估、可靠性等外围工程。这解释了为什么课程把 80% 以上篇幅放在模型之外——对求职者而言，这些"脏活"才是真正的差异化能力。
- **静默失败比崩溃更危险**：训练-服务偏差、同名不同字节的模型、日志中泄露的密钥，都不会让系统报错，却会悄悄侵蚀准确率与安全边界。SHA-256 校验和、SecretStr、启动自检这些"小机制"正是对抗静默失败的关键，值得在真实项目中优先落地。
- **可靠性模式的顺序本身就是知识**：timeout → retry → circuit breaker → queue → degradation 的排列不是随意的，每一层都在限制上一层的影响范围。理解"为什么是这个顺序"比记住模式名字更有价值。
- **组织交接的失败会伪装成技术故障**：凌晨 2 点的 on-call 无从调试，往往不是因为系统复杂，而是因为交接时只发了一条 Slack 消息。把数据集 digest、model card、端点 SLO 作为交接工件，本质上是把"人的默契"变成"可审计的证据"。
- **Agent 可观测性是尚未解决的开放问题**：讲师坦言 agent 评估是"一罐蠕虫"，非确定性步骤让复现极难。这提示当前 agent 系统的日志设计不能照搬传统微服务，需要记录更完整的上下文快照，也意味着这一领域存在工具与方法的空白机会。

---

# Week 1

### From Prototype to Production

#### Production Architecture and the AI Lifecycle

- Apply production patterns to two tracks throughout the course: traditional ML systems (fraud detection, recommenders) and LLM applications (RAG, agents).
- Prototype vs production systems; training/serving skew
- AI lifecycle from data to packaging, serving and monitoring
- Handoff artifacts
- Batch vs online inference, monolith vs microservices vs event-driven
- Production building blocks (API gateways, feature stores, vector DBs, model registries)
- Reliability primitives like retries, timeouts, queues, and graceful degradation
- REST vs gRPC; streaming responses

#### Production Services, Packaging, and Containers

- Layered service architecture (API / domain / model adapters)
- Configuration management, secrets separation, request IDs, retry budgets
- Async programming for I/O-bound LLM and retrieval calls
- Structured logging; health and readiness endpoints
- Model serialization: versioned artifacts with sha256 metadata
- Packaging path: notebook → artifact → API → container image
- Docker fundamentals; Kubernetes overview

#### Live Demo: Turn a Python script into a versioned, containerized AI service

![From Prototype to Production diagram](https://get-notes.umiwi.com/morphling%2Fvoicenotes%2Fprod%2F83cb6af3402760246532ad161dfd605a?Expires=1801196040&OSSAccessKeyId=LTAI5tADzX65bw95o2FyzDTU&Signature=322FbFOv77ralkKUFEqphb4CZbg%3D "From Prototype to Production diagram")

---

## 原文（英文字幕，含时间轴）

内容总时长:3小时18分钟

[00:00 - 00:02] So my name is Tanya Rosta.

[00:04 - 00:06]  I work at AMD.

[00:06 - 00:11]  I actually started there a few months ago, about 8 months ago.

[00:12 - 00:15]  Before that, I was at Amazon for 7 years.

[00:15 - 00:18]  And prior to that, I was. 

[00:18 - 00:25] mostly in the finance, um, investment banking industry, um, and. 

[00:26 - 00:34] I will be teaching you em for the next 6 weeks em building production great AI systems.

[00:35 - 00:38]  I'm also hoping to learn something new from all of you.

[00:39 - 00:39]  So. 

[00:40 - 00:44] There's always something interesting to learn em. 

[00:45 - 00:46] so that's about me.

[00:47 - 00:53]  i know teresa put the question why people are taking this class.

[00:54 - 00:58]  it's going to be a bit hard for me to try and look at the chat.

[00:58 - 01:00]  so. 

[01:00 - 01:01] em. 

[01:02 - 01:05] we could maybe try to do a quick. 

[01:06 - 01:09] 30 second going around or triz.

[01:09 - 01:13]  So if you, I don't know if you want to summarize the responses.

[01:14 - 01:23]  Yes, we can read it and we can also ask other participants to raise your hand and then they can tell what are their expectations for the course. 

[01:26 - 01:29] Okay, so I see how to scale agent existing problems.

[01:29 - 01:29]  Okay. 

[01:31 - 01:32] Ah, sure.

[01:32 - 01:36]  Why don't so people just raise their hands and respond. 

[01:42 - 01:47] anyone else who wanted to first or I can also read. 

[02:00 - 02:09] Okay, uh, I mean, I know you're very excited to get started, but it is kind of important for me to understand people's background and expectations.

[02:09 - 02:17]  So since this is the first session, so that we can kind of make sure, you know, you're not wasting your time and money.

[02:18 - 02:21]  So that's kind of the context for why I'm asking the question. 

[02:23 - 02:26] so it would be kind of good to get an idea. 

[02:29 - 02:33] Okay, so em a lot of. 

[02:34 - 02:35] Sorry.

[02:35 - 02:37]  There's no place to chat or raise hands.

[02:38 - 02:42]  So I think you'll have a tough time with like 58 people going through.

[02:42 - 02:44]  Is there a way to add like a chat window to this? 

[02:53 - 02:54] ah Teresa, can you. 

[02:57 - 02:59] answer the question. 

[03:00 - 03:01] taste. 

[03:09 - 03:12] sbar you were racing hero. 

[03:13 - 03:14] Sorry, triz.

[03:14 - 03:15]  I can hear that there are many.

[03:16 - 03:20]  Sorry, looks like there are many people who joined as audio only.

[03:20 - 03:24]  So many of those folks won't be able to see the chat or any other.

[03:24 - 03:26]  So not sure if they need to log out and log back in.

[03:26 - 03:27]  Okay, okay. 

[03:27 - 03:27]  I see.

[03:28 - 03:29]  At least that's what I see in the chat.

[03:30 - 03:31]  Okay, it's okay.

[03:31 - 03:34]  I can kind of quickly summarize what I'm seeing here.

[03:34 - 03:36]  So. 

[03:37 - 03:47] How to scale agent systems in production knowledge, which can help get a new job skills to put it into ai roles.

[03:49 - 03:54]  Go from zero in personal projects to one in user facing production. 

[03:54 - 04:01] Knowledge about vllm, how large models fit into several gpus, taking prototype to production. 

[04:03 - 04:07] learn from ground up with no ai to product experience em. 

[04:09 - 04:15] Okay, well, I'm taking a collab notebook to production, so you're all in the right course.

[04:15 - 04:17]  That's that's good news. 

[04:19 - 04:21] which cloud platform will be used?

[04:22 - 04:25]  so actually that kind of goes to um. 

[04:27 - 04:29] um kind of the. 

[04:31 - 04:36] the way at least i imagine you know the lectures to be so um. 

[04:37 - 04:41] I have, you know, the kind of the slides that I will go through.

[04:41 - 04:46]  And then there's a roughly a 30-minute lab walkthrough.

[04:47 - 04:51]  So the code will be shared with you ahead of time.

[04:52 - 05:02]  And since I didn't want to, you know, make people pay for API calls or, you know, get accounts for, you know, any specific provider. 

[05:03 - 05:06] The labs are mostly they use mock.

[05:06 - 05:10]  So for example, instead of an actual API call, it's a mock answer.

[05:11 - 05:20]  But you know, you can very easily change that to an actual API call if you have it and you know, test with real systems.

[05:20 - 05:22]  So to answer your question. 

[05:22 - 05:27] We are not using you know any of the cloud platforms simply because.

[05:27 - 05:30]  Over here, you're giving a huge target.

[05:30 - 05:33]  If you go up, the target reduces, okay? 

[05:36 - 05:37] Ah, sorry. 

[05:41 - 05:44] was that a question. 

[05:46 - 05:47] ses ignore that that's some cross talk.

[05:48 - 05:50]  I think there was some cross talk.

[05:51 - 05:53]  So that's the answer to that question. 

[05:54 - 05:58] And will the course cover LLM ops and agent ops?

[05:58 - 05:59]  And yes, it will.

[05:59 - 06:05]  So the way the examples, as you will see through the lecture, is kind of a dual track.

[06:05 - 06:11]  So I I have a running example that every week, you know, builds on the previous week.

[06:11 - 06:12]  So things that you know. 

[06:13 - 06:21] As you progress and you're trying to take your prototype to production, you need to, you know, add the building blocks one by one.

[06:22 - 06:28]  The example that I have actually uses both a classical ML as well as an LLM.

[06:29 - 06:37]  So that way you kind of can see in parallel how you need to account for different, either the same things or different things depending on, you know. 

[06:38 - 06:42] hld of what building block it is that we're looking at. 

[06:43 - 06:47] Um, okay, learning from experience.

[06:48 - 06:49]  Sounds great.

[06:49 - 06:52]  So I think, um, well, we have a good idea.

[06:52 - 06:57]  Thanks for sharing, you know, what you like to get out of the class.

[06:57 - 07:00]  It's very helpful for me to kind of have that.

[07:01 - 07:03]  Uh, and feel free to. 

[07:03 - 07:07] you know post your questions in the q and a em. 

[07:08 - 07:13] Part of the course web page, I will definitely look at them and answer.

[07:13 - 07:21]  And I'm available to also chat if you have any kind of specific questions.

[07:22 - 07:29]  One thing we don't have in this class, and it's somewhat intentional, is assignments and a capstone project. 

[07:30 - 07:37] mostly because you know, you already are going to spend a lot of time, you know, during the lecture, like the live session.

[07:38 - 07:41]  So I know a lot of you are working.

[07:41 - 07:46]  I didn't want to like, you know, add too much stress and too many things to your plate.

[07:46 - 07:56]  But if anyone is interested in actually doing a capstone project or project, I'm happy to, you know, work with you.

[07:57 - 07:58]  And also if. 

[07:59 - 08:01] there are enough people who have done it at the end.

[08:02 - 08:07]  maybe we can just have like one additional session so people can present their work.

[08:07 - 08:07]  so. 

[08:09 - 08:11] I'm kind of open in that respect.

[08:12 - 08:17]  So that's the logistics and now we can get started.

[08:18 - 08:31]  And in terms of the lab, I will repeat this again when I do the walkthrough, but just to kind of set the expectation, I have shared the code so you have everything you need. 

[08:33 - 08:39] You don't necessarily need to run it in parallel with while I'm showing you things.

[08:39 - 08:42]  If you want to, by all means, go ahead and do it.

[08:42 - 08:53]  But you don't need to because there is actually like a run script that shows you exactly what commands you need to run in what order.

[08:55 - 08:55]  So. 

[08:56 - 08:59] You know, you can always do that in your own time.

[09:00 - 09:09]  And you don't have to worry about running it, running into some issue while I'm going through the lab and kind of stressing about it.

[09:09 - 09:14]  So that's one thing about the life or the lab walkthrough. 

[09:15 - 09:18] right, so with all of that, let's get started.

[09:18 - 09:19]  um. 

[09:20 - 09:26] And by the way, I don't see the chat while I'm kind of going through the sla.

[09:26 - 09:37]  So if you have questions, please raise your hand and maybe teresa, you can kind of let me know if I don't see it myself to. 

[09:38 - 09:48] ah let's proceed to the let's proceed to the discussions and then let's reserve the ah Q and A at the last part of the session. 

[09:49 - 09:51] Okay。

[09:53 - 09:56] alright, so um. 

[09:57 - 10:10] You know, in terms of like, um, basically the whole premise for this class is that I kind of like you to really walk away from this one line.

[10:10 - 10:18]  If there is one line to summarize everything is the model, the AI model is really the easiest part of everything.

[10:18 - 10:21]  Like that's a teeny tiny part of. 

[10:22 - 10:27] Everything else that goes into actually productionizing these systems.

[10:28 - 10:40]  And you know, right now with all the different like with ChatGPT, you know, anthropic, all of these, everybody is able to, you know, pay and. 

[10:41 - 10:44] basically have access to frontier models, right?

[10:44 - 10:55]  So or even if you are to work with classical ML models, that's really the smallest portion or the. 

[10:56 - 11:05] Part that you really worry about the least and everything else that goes around that is really the problem.

[11:06 - 11:18]  And interestingly enough, Gartner actually in back in 2024, they had done some analysis and they had this prediction that. 

[11:19 - 11:28] about 30% of the generative AI projects would actually be abandoned after, you know, they have a POC.

[11:29 - 11:37]  Mostly because, at least these are the reasons they had that, you know, the data quality is really bad, there are not enough risk controls. 

[11:38 - 11:46] There's escalating costs, which, you know, everybody is complaining about right now, the token costs.

[11:47 - 11:53]  And that actually goes hand in hand with basically the business ROI, right?

[11:53 - 11:59]  Like, okay, you're spending all this money on tokens, but what's the actual ROI?

[11:59 - 12:01]  Because it's kind of hard to evaluate. 

[12:02 - 12:06] So none of these things is really about the model quality.

[12:07 - 12:10]  They're really engineering data and operation problems.

[12:10 - 12:14]  So that that's what we are going to be looking at in this course.

[12:15 - 12:26]  It's kind of looking at, you know, service level level objectives, versioning, failure handling, all of those things that make a system. 

[12:36 - 12:49] Okay, so this is kind of giving you the order that we are going to go and kind of build these real systems, if you will.

[12:51 - 12:54]  And you can think of it in a way as. 

[12:59 - 13:00] okay, um. 

[13:02 - 13:11] So the way you can think about it is that basically each week is answering a problem you may have.

[13:12 - 13:12]  Okay.

[13:12 - 13:19]  So for example, you know, the model can't be called relai, right? 

[13:20 - 13:22] Then it doesn't know your data.

[13:22 - 13:24]  So that's kind of your data and model.

[13:24 - 13:29]  That's secondly, it is either too slow or too expensive. 

[13:30 - 13:33] Then nobody can tell whether it's getting better or worse.

[13:33 - 13:36]  So that's where monitoring and evaluation comes in.

[13:37 - 13:46]  Then is, you know, if you have ever been involved with, you get your security and legal showing up because something has been leaked.

[13:46 - 13:50]  So that would be your security and governance, which is very important. 

[13:51 - 13:57] And obviously, it has to scale and, you know, be able to take actions.

[13:57 - 14:05]  So this is kind of how we are going to progress from one week to another. 

[14:09 - 14:19] Okay, so this is roughly the breakdown in terms of the time that we are going to spend on the lecture.

[14:20 - 14:34]  So the way you can think of this is we have like the three sections basically is the why, how, and then actually shipping.

[14:34 - 14:37]  So what I mean by that is. 

[14:37 - 14:46] You know, why do you need to think about or have this design to go from prototype to production?

[14:46 - 14:50]  And then, you know, the second part is how you do it.

[14:50 - 14:53]  So it's like, you know, building production ready services.

[14:53 - 14:55]  So it's a discussion.

[14:55 - 14:58]  And then finally, the packaging container. 

[14:59 - 15:04] And operational readiness, that's where you ship whatever you've built in step two.

[15:04 - 15:13]  And then the live em em lab walkthrough, it basically covers em everything that we em discuss. 

[15:14 - 15:20] Okay, now as I told you, we are going to have this running example.

[15:20 - 15:24]  It's obviously made up company, Acme.

[15:24 - 15:30]  And it's, you know, it's manufacturing because, you know, it's kind of nice.

[15:31 - 15:38]  The manufacturing company is going to end up having, you know, a lot of different knowledge bases, right?

[15:38 - 15:38]  You know. 

[15:39 - 15:45] Uh, you can have pdm's manual, you know, jira ticket, confluence, github, so on and so forth.

[15:45 - 15:49]  So a very rich enterprise um knowledge. 

[15:51 - 16:16] uh also you know having safety um relevant procedures is really important if you get something wrong there are real consequences uh the 25000 employees is meant to kind of mimic um real world constraints so you know you can have traffic spikes um you actually have different permission levels not everybody is. 

[16:16 - 16:20] allowed to have access to every piece of information and so on. 

[16:21 - 16:23] and so the kind of. 

[16:23 - 16:29] What we are building is this chatbot, this assistant.

[16:29 - 16:42]  And as you will see, we are going to have sort of the, as I said, two tracks, like a classical ML for intent classification, and then the actual like vllm that answers questions.

[16:42 - 16:43]  So that's. 

[16:44 - 16:52] How this acme use case is going to build every week.

[16:53 - 16:53]  Okay.

[16:54 - 17:01]  So the platform like our acme platform is essentially going to, you know. 

[17:02 - 17:08] be evolutionary architecture okay, so we add one layer. 

[17:08 - 17:12] Each week to basically answer need that we have.

[17:13 - 17:14]  Sorry.

[17:14 - 17:22]  So the dependency that we have here, I can see is, for example, when you have retrieval, right?

[17:22 - 17:24]  That's when you need your data.

[17:25 - 17:28]  That retrieval needs to be able to call a service. 

[17:29 - 17:39] Um, when you're doing inference, right, you need or you wanna optimize your inference, uh, you need to have something that's worth optimizing.

[17:39 - 17:43]  Otherwise, it doesn't make sense to just say, I wanna optimize. 

[17:45 - 17:53] then when we discuss, you know, monitoring, we need to have, you know, request IDs, model versions, all of these.

[17:54 - 17:56]  So that's what we add.

[17:57 - 18:01]  Then, you know, we add in the authentication and the guardrails. 

[18:02 - 18:05] So that we can control who's accessing what.

[18:05 - 18:21]  And then finally, for scaling, you know, there's kubernetes and you know, a lot of you said that you're interested in understanding the scalability, how you get, you know, models on multiple things, GPUs and so on and so forth.

[18:21 - 18:23]  So that's really the very last week. 

[18:26 - 18:38] So this one I sort of already discussed, but there's the lecture portion and then the roughly 30 minute lab walk through and then the question and answer. 

[18:41 - 18:43] okay, so um. 

[18:44 - 18:53] we are going to start our example or basically our prototype quote unquote is this ask dot pi.

[18:54 - 18:58]  so this is you know as you will see also in the lab. 

[18:59 - 19:00] that we have the code.

[19:00 - 19:06]  It's just a very simple script, Python script that runs just fine on your laptop.

[19:06 - 19:11]  Okay, and then let's say your manager says, oh, this is great.

[19:11 - 19:15]  Let's now put it in production by Monday morning, right?

[19:16 - 19:20]  And the question is, is your script really ready for prime time?

[19:20 - 19:24]  Can you put it in front of 25,000 people and. 

[19:25 - 19:29] you know, be sure that it's not going to break.

[19:30 - 19:39]  And the answer is no, obviously, you know, it's going to break for one thing, you know, this is just a script sitting on a laptop.

[19:39 - 19:46]  It's not ready, you know, to be shared with that many people have such, you know, large volume of traffic. 

[19:47 - 19:50] and there are many other issues, okay?

[19:51 - 19:55]  so it is not true that we know for a fact.

[19:55 - 19:57]  so now we have to kind of. 

[19:58 - 20:10] See what we need to build step by step so that, you know, we could at least have the right building blocks and kind of the right foundation so that we can go from there.

[20:11 - 20:11]  Okay.

[20:12 - 20:16]  So here you can see there's our ask script. 

[20:18 - 20:22] Then we are going to have the architecture design.

[20:23 - 20:28]  So this is basically is the conversation.

[20:28 - 20:34]  The architecture design is a conversation you're going to have, say, with your platform and security teams.

[20:35 - 20:37]  Then you know, you have. 

[20:38 - 20:50] the fastapi service, which is like creating the APIs, and that's basically whoever deploys and operates it.

[20:52 - 20:53]  Can we. 

[20:54 - 21:03] I get people to mute themselves or em there is some maybe muting em because I I keep hearing em. 

[21:05 - 21:07] some noises in the background. 

[21:10 - 21:11] Yeah, I'm meeting everyone.

[21:12 - 21:12]  Thank you.

[21:14 - 21:14]  Okay.

[21:15 - 21:20]  And then finally, we have, you know, the container, which is where the packaging happens.

[21:21 - 21:27]  So this is, you know, when you want to send it out and, you know, have people use it. 

[21:29 - 21:45] And so at each of these junctions, you know, when you go from one kind of component to the next, you should have like a proper handoff and like a checklist of the artifacts and what you're handing off.

[21:46 - 21:48]  Because as you can imagine, each of these. 

[21:48 - 21:58] parts are a different team, so you cannot, you know, just assume that everybody understands everything and you know they don't need a checklist. 

[21:58 - 22:02] so let's look at what that checklist should be. 

[22:05 - 22:07] so this is that ask uh dot pi.

[22:07 - 22:11]  this is like the very crude version that um. 

[22:12 - 22:22] you know you have on your laptop and you know you can see the issues have been already highlighted and you may think that these are kind of. 

[22:23 - 22:30] funny made up issues, um, believe it or not, they're not, um, it kind of, um. 

[22:32 - 22:42] You know, pains me to say that seeing, for example, a hard-coded API key in a script is not uncommon at all.

[22:43 - 22:44]  And. 

[22:46 - 22:51] Actually, what's interesting, I kind of saw this statistic recently.

[22:51 - 22:56]  The git guardian has a state of secrets sprawl.

[22:56 - 22:58]  It's a report they put out.

[22:59 - 23:09]  And they said that this year compared to last year, there was 34% increase in basically leaks. 

[23:10 - 23:14] like um leaking secrets in a public github comment. 

[23:16 - 23:22] And you know, this is an issue because it's not just that, you know, you're putting a secret out.

[23:23 - 23:29]  If you know, there are automated scanners, obviously people who are trying to scan these reports to get the secrets.

[23:29 - 23:38]  And if they get the API key, they basically use it and your company or you are the one who's going to end up paying for it.

[23:38 - 23:39]  So. 

[23:39 - 23:39] ses.

[23:39 - 23:52]  These are real issues and unfortunately happen way too often when you think that it should be fairly obvious that you don't want to hard code these kind of things in your code.

[23:52 - 23:54]  So that's one thing. 

[23:55 - 24:14] the second issue you see is basically not having a timeout or like a bounded retry um and this could get you in trouble obviously because well you know how long are you gonna wait it could be that the service is down like you know if you're using a say chat g p t. 

[24:15 - 24:22] they're down for whatever reason, then your service is going to just hang there waiting for some response to come back. 

[24:24 - 24:30] then you know the other issue is that you have this main function as you can see.

[24:30 - 24:38]  so this doesn't really allow calls like api calls because this is just for one user on a single terminal.

[24:39 - 24:55]  so these are all issues that when you're building something or prototyping, It might not be as important for you, but once you want to take it to production, each one of these red lines is what you have to think about. 

[24:56 - 24:57] Okay. 

[24:58 - 25:12] So the first thing to kind of note is that when you're building prototypes, what you're optimizing for is just experiment speed, right?

[25:12 - 25:15]  You just want to try different things out, see what works.

[25:15 - 25:22]  And you know, you change something in say your notebook and you know, you test it out quickly.

[25:22 - 25:23]  It doesn't. 

[25:23 - 25:24] em, pac, anything else? 

[25:26 - 25:35] Now, when you take this notebook and let's say you properly put it, you build the system that has to go into production.

[25:36 - 25:40]  You actually have a lot of other things around it, right?

[25:40 - 25:45]  So the very first thing is all these sls, okay?

[25:46 - 25:47]  Because this. 

[25:47 - 26:02] is kind of your contract with the users of your system in terms of like, you know, how quick you're going to respond to them, what they can expect, you know, sort of latency wise, throughput wise, and so on. 

[26:03 - 26:15] So, for example, just to kind of give you an idea, if you say, you know, my service is available 99.9% of the month, right?

[26:15 - 26:25]  That might sound good to you, but if you actually sort of do the numbers, that turns out to be 43 minutes of failure in a month. 

[26:26 - 26:38] Okay, now maybe that's not a big deal for your business, but there are a lot of businesses that actually lose money, you know, even for a second.

[26:38 - 26:47]  And in fact, um, at Amazon, this this is a number from way back in 2006, but just to. 

[26:48 - 27:03] you know, um, give you an idea, um, they had this number that every extra like 100 millisecond extra that it would take for a page to load, it would cost them about 1% of sales.

[27:04 - 27:06]  okay, so. 

[27:06 - 27:19] just because 99.9% looks like oh it's practically you know 100% that actually doesn't translate into real um. 

[27:19 - 27:27] You know, business metrics and you may end up losing a lot in terms of the financials if you're not available. 

[27:28 - 27:43] Okay, then another thing to kind of keep in mind, and we are gonna go back to this more in later weeks is for vllm, it's not a single latency number.

[27:44 - 27:55]  And you know, you you may already be familiar with some of these, but there is the time to first token, that's like how long it takes till you see the very first token that's generated. 

[27:56 - 28:04] And then there is a time, the total generation time, like how long it takes for say, ChatGPT to respond to your question, right?

[28:04 - 28:12]  So as you can see, like, it's not a single latency number, and you have to look at all of these, okay? 

[28:14 - 28:16] And then finally, roll back.

[28:16 - 28:28]  That's also very important in real systems because you know, if something goes wrong, you need to be able to roll back to the previous version that. 

[28:29 - 28:38] was actually working before you made a change, so that's another thing that you need to keep in mind. 

[28:41 - 28:52] Okay, so this is basically reiterating what I started the slides with, which is the model is really the smallest piece of your puzzle.

[28:52 - 28:53]  Okay.

[28:53 - 29:00]  And pretty much everything else is what makes or breaks the system. 

[29:01 - 29:13] And... Also, the other thing that you kind of have to keep in mind is that when you change anything in this system, everything else changes.

[29:14 - 29:22]  Okay, so it's not that you can say, oh, if I just change a little teeny tiny thing in one of these components, it's not going to impact anything.

[29:23 - 29:27]  It you can sort of be certain that changing anything changes em. 

[29:28 - 29:33] So that that's one thing to keep in mind.

[29:33 - 29:49]  And actually, with vllm, this is even like the issues become even more extreme, I would say, than classical em because in classical em, most of the time you own the model and you kind of deploy your own model.

[29:50 - 29:55]  With vllm, more often than not, you're calling an API, right?

[29:55 - 29:56]  Like a ChatGPT. 

[29:57 - 30:03] And so you don't even own the model and somebody else owns the model.

[30:03 - 30:03]  Okay.

[30:04 - 30:07]  And if they change something, it impacts you.

[30:08 - 30:14]  So this change, anything changes, everything is even sort of more pronounced in that sense. 

[30:15 - 30:17] so em. 

[30:18 - 30:34] The thing to take away is that what differentiates basically what you build from others is really not the model, because the model is almost a constant, if you will, between everybody.

[30:35 - 30:43]  And what the real differentiation comes down to is like, you know, how you're designing this system that goes around the model.

[30:43 - 30:48]  So like your retrieval, permissions, like access control evaluation. 

[30:49 - 30:51] All of those things that go around it.

[30:52 - 31:05]  And also, you want to have this picture in mind when you're trying to figure out how long it takes to go from prototype to production.

[31:06 - 31:17]  Because that, like, you know, once you have this component and you know what it is that you have to put around your model, then you can estimate like how many people you need. 

[31:17 - 31:21] em you know what the timeline is that's going to take. 

[31:22 - 31:33] And again, another interesting kind of data point is that Netflix built, you know, this platform, Metaflow.

[31:34 - 31:43]  And when they did that, they kind of found that 60% of the code that they had in their ML projects was actually. 

[31:44 - 31:47] related to the infrastructure, not really the data science piece. 

[31:48 - 31:58] Okay, so that kind of gives you an idea that you know the model is just the easiest part of the puzzle, really.

[31:59 - 32:01]  And then everything else around it. 

[32:04 - 32:09] All right, so now we're going to look at the AI life cycle.

[32:09 - 32:16]  So the kind of this is where you're answering the question of who owns what and for how long.

[32:17 - 32:22]  Okay, so that's sort of what we are going to look at.

[32:22 - 32:29]  So for example, you know, you have a notebook that's on your laptop, maybe it will be living there for a few weeks. 

[32:30 - 32:35] But a production system has to live for years, right?

[32:35 - 32:40]  Like way past whoever em initially started building it, right?

[32:40 - 32:44]  That that these systems outlive the teams that initially built them. 

[32:45 - 32:47] so um. 

[32:48 - 32:50] It's kind of important to keep that in mind. 

[32:53 - 32:57] All right, so here this is kind of like the life cycle, right?

[32:58 - 33:02]  It's very simple on paper, very difficult when you actually have to implement it.

[33:03 - 33:10]  So the notebook, you know, you have your data, you train your model, you have evaluated, okay, everything looks great.

[33:11 - 33:15]  Then you let's say package it, which is going into production. 

[33:16 - 33:27] And then you try to serve it monitor and potentially either read, you know, retrain your model if you're seeing kind of changes as you're monitoring. 

[33:28 - 33:32] the service, or sometimes you may have to retire.

[33:33 - 33:47]  And it's actually, although nobody like, you know, put something in production with the goal of retiring it, it actually is something that you sort of end up having to deal with, right?

[33:47 - 33:56]  Because if you're using vendors, they may deprecate their models, you know, OpenAI, they are constantly changing things, right? 

[33:57 - 34:06] So a lot of times, you know, you kind of have to account for the fact that you actually need to quote and quote retire something.

[34:07 - 34:21]  And with vllm specifically, for example, you kind of have to when when you're retiring something, you have to think about how the prompts are going to change from, you know, the first whatever. 

[34:22 - 34:25] hld you were using to this new version, okay?

[34:25 - 34:33]  So that would require you to kind of run evaluations again and sort of figure things out, right? 

[34:37 - 34:44] Now another interesting thing that I wanted to mention is that em. 

[34:45 - 35:00] As data scientists or maybe research scientists, people are very focused on kind of offline metrics like accuracy, recall, those kind of performance metrics.

[35:00 - 35:09]  But a lot of times those metrics don't directly map to any real business outcome. 

[35:10 - 35:18] And again, there was a paper in KDD back in 2019 that Booking.

[35:18 - 35:24] com had kind of run this analysis on 150 production models.

[35:26 - 35:34]  And what they found is that just because the offline accuracy was good on those models, it didn't. 

[35:34 - 35:37] Automatically improve any business metric.

[35:37 - 35:53]  Okay, now you may be wondering why, or you may already know the answer, but a lot of times, you know, to connect that sort of offline metric for a model like the accuracy to the dollar amount, right?

[35:54 - 35:54]  You have to. 

[35:56 - 35:57] kind of have proxies, right?

[35:58 - 36:01]  So you proxy em like. 

[36:02 - 36:13] You you take a variable and you sort of say, okay, this is my proxy and you know, you try to do the mapping that way, but that proxy might not be the right way of doing things. 

[36:14 - 36:30] So it's really important to keep that point in mind that just because your model has really amazing performance on paper, it doesn't mean that when it goes into production, it's actually going to. 

[36:30 - 36:35] give you a huge lift in terms of your revenue. 

[36:36 - 36:37] em. 

[36:39 - 36:52] Ryan, now, as I said, it's really important as you're building these systems that at each of these kind of stages, you have a proper handing off to do.

[36:53 - 37:02]  Again, this might sound like a logical thing and you would be like, well, yeah, obviously everybody knows that, but. 

[37:03 - 37:06] In my experience, this is actually not true.

[37:07 - 37:15]  Again, it pains me to say it, but I've seen it more than once where, you know, there isn't a proper handoff at each of these stages.

[37:16 - 37:19]  Like, you know, what is the artifact you're handing?

[37:19 - 37:27]  And what ends up happening is that, you know, from one stage to the next, things kind of get, you know, misaligned. 

[37:27 - 37:28] basically.

[37:28 - 37:41]  And you can sort of think of it as it's very similar to, you know, when you have, you know, different teams in an organization and sometimes people just talk past each other.

[37:41 - 37:51]  It's very similar, you know, when you're looking at these components and kind of handing off these artifacts from one stage to the next, sort of the same. 

[37:52 - 37:55] breaks happen there as well. 

[37:56 - 38:00] So you need to kind of make your artifacts very concrete.

[38:00 - 38:09]  So what that means is, for example, with your data, you know, the data set should have like a digest or a proper schema.

[38:10 - 38:15]  Okay, that kind of ses, what the schema is for your data. 

[38:16 - 38:32] If you're handing off a model, it again, it should have, for example, a model card that is very specific about what the intended use of the model is, what's the known failure cases, so on and so forth. 

[38:32 - 38:33] um. 

[38:34 - 38:45] You know, if you're handing off um a platform, um, so what you need to have is, you know, kind of the published ses for your endpoints, okay?

[38:46 - 38:53]  And all of these really matter because if you're the unlucky on call agent at 2:00 a.

[38:53 - 38:53] m.

[38:53 - 38:58]  that gets a pac and that's a very, very real thing, uh, either. 

[38:58 - 39:02] You've been unlucky and experienced it or might have heard it.

[39:03 - 39:10]  If that on call has to deal with something and there is no proper kind of. 

[39:11 - 39:18] you know, documentation, if you will, like a trace of what has been handed off and what is in production.

[39:18 - 39:19]  They have no idea.

[39:20 - 39:23]  Like they can't just say, oh, it seems like the model isn't working.

[39:23 - 39:27]  That's not going to be very helpful for debugging. 

[39:28 - 39:34] so that's why you need to have these proper handoffs at every stage. 

[39:35 - 39:51] And you know, maybe you can, I know we are not having discussions right now, but maybe you can think in your own organization, you know, are you kind of able to pinpoint like how these hands-offs are happening?

[39:51 - 39:55]  Like, you know, do you have a file?

[39:56 - 39:58]  Do you have like a jira ticket?

[39:58 - 40:00]  Do you just send a slack message to someone? 

[40:01 - 40:07] And that, you know, um, if you're sending a slack message, that that's when I would worry really.

[40:07 - 40:08]  So. 

[40:11 - 40:11] okay. 

[40:12 - 40:31] Now, you know, this is just to give you one example of how kind of not having a proper handoff or being able to have, you know, this artifact handoff can lead to issues is this training serving skew. 

[40:32 - 40:36] And this is actually one of the most common things you see.

[40:37 - 40:52]  And it's a common quote unquote silent failure, meaning that it's not like the system is actually breaking, but what you see, the accuracy numbers you see are very different than whatever you know the developer told you. 

[40:53 - 40:58] and again, I wish I could say I haven't seen this.

[40:58 - 41:02]  I've seen this issue as. 

[41:03 - 41:04] I guess em. 

[41:05 - 41:07] early as about a year ago.

[41:08 - 41:20]  So it is a very real issue, and what it is is that, you know, it could have two sources actually, or at least two canonical sources.

[41:21 - 41:25]  One is what is the feature that you've been using for your model.

[41:25 - 41:29]  So a lot of times, you know, the data scientists, they use Python. 

[41:30 - 41:32] When they're building their features, right?

[41:32 - 41:41]  And then the engineers take those features, and a lot of times they have to reimplement them in job or sequel or whatever, right? 

[41:41 - 41:48] And so that's reimplementations would cause divergence because now your features are different.

[41:49 - 42:05]  So what a lot of big companies do like Amazon over, they actually have a feature store and what it does is it basically, you know, keeps the feature that can be then used, you know, by. 

[42:06 - 42:13] both sides, both like the data scientists and engineers so that there's really one source of truth and you don't have that divergence.

[42:14 - 42:26]  The second reason, let's say your features are not the issue, another issue reason that you could have this skew is that you know the model is basically different. 

[42:27 - 42:41] So just because let's say the model tag says v1, that doesn't actually mean that like the byte level value for the models are the same.

[42:41 - 42:41]  Okay.

[42:42 - 42:48]  So you know, that's another reason that you know, the model that's being used in production. 

[42:49 - 42:59] might have a similar tag to whatever the data scientists told you, but in reality, something is different between the two. 

[43:00 - 43:07] Okay, and another thing with vllm again, as we kind of discuss classical and. 

[43:08 - 43:19] M and llms, another llm specific version of this kind of issue is when you have a new llm and the prompt template changes.

[43:20 - 43:31]  I'm sure a lot of you, if you've, you know, use ChatGPT and the apis, you have seen that, you know the prompt template changes and you know, whatever like. 

[43:32 - 43:37] the json structure is like both in the request and in the response.

[43:38 - 43:43]  So a lot of times, you know, that changes and that basically throws everything off. 

[43:44 - 43:44] Yes. 

[43:46 - 43:47] All right.

[43:48 - 43:56]  Now, um, the serving and basically, you know, how you decide um on serving.

[43:56 - 44:06]  Uh, most of the time, the uh decision about, you know, the serving pattern actually comes from your um product requirement. 

[44:07 - 44:09] not so much the model.

[44:09 - 44:13]  So it's more like, for example, let's just look here.

[44:15 - 44:21]  You may decide that having a batch is okay.

[44:21 - 44:37]  And what batch means, you are most likely familiar with it, but if you're not, Um, batch basically means that you know, you are able to run your analysis inference on the model offline.

[44:38 - 44:43]  And then once you have all the results, then you know, at some later time, you can present it to the user. 

[44:44 - 45:04] whereas you know if it's something that requires kind of like an instantaneous answering right that's online version so it's like you know there's a question coming in from the user so you need to answer it right now you can't just answer 24 hours later. 

[45:04 - 45:05] um. 

[45:06 - 45:11] so essentially your product decides you know which one of these two. 

[45:12 - 45:14] uh you have or you can go with.

[45:15 - 45:32]  If you could go with batch, actually that's a great option because most of the time, uh for example, you know, uh with vllms, if you use the batch mode, it's almost 50% less um money that you know, uh you have to pay. 

[45:32 - 45:47] So, you know, a lot of times, if you're just all you're doing, let's say you're summarizing documents or summarizing your jira tickets or whatever it may be that doesn't require like, you know, instantaneous response, you can have those jobs run as batch.

[45:48 - 45:49]  Okay.

[45:49 - 45:58]  Whereas, you know, if it's a chatbot and you know they're trying, you're trying to get an answer, then obviously it has to be online. 

[45:59 - 46:06] And then we have sort of a third mode, if you will, which is kind of streaming, okay?

[46:07 - 46:17]  And that what that means is that, you know, basically as the events happen and as they arrive, you kind of have to respond to those.

[46:17 - 46:19]  So that's sort of a. 

[46:19 - 46:21] third category if you will. 

[46:23 - 46:36] Now, in order to sort of decide, as I said, it's product decision, but you know, these are some questions that could help you, you know, decide whether you should go with batch or online.

[46:37 - 46:44]  You know, like the freshness, do you know the inputs in advance, you know, the cost. 

[46:45 - 46:46] and so on.

[46:48 - 47:04]  Now this last question is actually the one that is, I would say, the most important and maybe people don't give it enough weight because, you know, with batch, you're doing things.

[47:04 - 47:08]  It's kind of decoupled from the. 

[47:08 - 47:12] api available to, for example, so you know. 

[47:13 - 47:20] Maybe if let's say ChatGPT is down for a few minutes, it's not going to impact your back job as much.

[47:20 - 47:24]  But you know, if if you're online, then it does impact it.

[47:24 - 47:31]  So what you need to then keep in mind in that scenario is to have a fallback.

[47:31 - 47:39]  And we are going to discuss fallback, but that's you know what you need to keep in mind for a lot of these online. 

[47:39 - 47:40] inferences. 

[47:44 - 47:44] Okay. 

[47:46 - 47:51] now another thing is um you know you kind of want to. 

[47:53 - 48:02] Think of this as start simple, if you will, and then make things more complicated.

[48:02 - 48:11]  So, you know, if you start with a monolith system, you know, everything is kind of like from the same code base, same thing.

[48:12 - 48:16]  That's always a lot easier, right, to control and. 

[48:17 - 48:25] do things with and only move to microservices and splitting things when you really need to.

[48:26 - 48:33]  don't start like you know the complicated things just because you think you know it's. 

[48:33 - 48:47] ses more kind of popular, that's the right word, but you know it's a glitzy thing to do to say oh i have microservices, but you may not need it, so if you could go with a monolith, go for that. 

[48:48 - 49:00] And again, another data point, Amazon back in 2023, Amazon Prime Video actually they published some. 

[49:02 - 49:16] Article that said, you know, how they move their audio video quality monitoring service from the distributed system that they had initially, like the initial design was distributed.

[49:16 - 49:18]  They moved it back into a single process.

[49:19 - 49:24]  And just by doing that, they were able to cut their infrastructure costs by 90%.

[49:25 - 49:35] Okay, so the kind of tldr is that you know, when you go for distribution, it obviously has more cost.

[49:36 - 49:44]  And so you have to make sure that you know, you're kind of those hops that you're adding in are adding value. 

[49:45 - 49:45] Okay. 

[49:47 - 49:54] And this becomes even more relevant when you start talking about needing gpus and all of those things, right?

[49:55 - 50:01]  Because as we all know, gpus are scarce and everybody is fighting for them.

[50:01 - 50:02]  So. 

[50:05 - 50:14] Alright, so now moving to the building blocks, which are basically the reusable components we are going to be um. 

[50:15 - 50:15] using.

[50:16 - 50:24]  And so, you know, every production great AI platform obviously has these reusable components.

[50:25 - 50:35]  And what you really want to understand is what each, you know, component, what problem it solves for you, and when you should add it to the mix.

[50:35 - 50:35]  Okay? 

[50:39 - 50:48] alright, so for example, we can start by you know our um simple ask um. 

[50:49 - 50:51] that pie that I was discussing earlier.

[50:51 - 51:05]  Um, you can start by saying, well, you know, why don't I just have uh the browser directly call my LLM or, you know, um, Just ask, right?

[51:06 - 51:08]  But that has a lot of issues.

[51:08 - 51:18]  Okay, so the first thing is that if you do that, then the API key should be sent to every browser, and that is a real security.

[51:18 - 51:19]  No, no, right?

[51:19 - 51:22]  You just do not want to do something like that. 

[51:25 - 51:33] Also, you know, another issue is that you're not going to be able to, because it's just a direct call, right?

[51:33 - 51:41]  You're not going to be able to implement any rate limits, retries, all of those, you know, good things.

[51:42 - 51:46]  Like if you're talking about vllm token costs, right?

[51:46 - 51:48]  Like you can't control that either. 

[51:49 - 51:51] em whereas you know if you kind of. 

[51:52 - 52:01] Now break that connection, that connection between, you know, the direct browser calling your uh LLM API.

[52:01 - 52:08]  If you put your service in the middle, now you can add all these other things that gives you control.

[52:08 - 52:12]  And so you don't have to, you know, have the API key being shipped to the browser.

[52:12 - 52:17]  You can control, you know, how many retries you have, like. 

[52:17 - 52:21] How many, you know, how much you want to spend on tokens.

[52:22 - 52:32]  And also, you know, if say, if talking about ChatGPT, if they change their model, you know, under the hood, then in your. 

[52:33 - 52:37] ses it's kind of easy to swap em between the two. 

[52:41 - 52:48] Okay, so this is a very kind of bare bone, if you will, architecture.

[52:48 - 52:53]  And this is sort of like what you will see in the em lab walk through.

[52:54 - 53:07]  Uh, so we kind of start, you know, we have our client, then, you know, uh, we have this API gateway, which, you know, takes care of authentication and implementing the. 

[53:07 - 53:08] Great limits.

[53:09 - 53:14]  And then you kind of have this green part, which is the service.

[53:15 - 53:24]  And that's where your your code and all the rules live there, as well as the codex and all of those things that we'll discuss. 

[53:26 - 53:31] And then you also have your em that component that says vllm adapter.

[53:32 - 53:36]  That basically is, you know, kind of adapter that, you know. 

[53:37 - 53:41] calls your em, vllm API.

[53:41 - 53:48]  So that's the only part that's going to be dependent or it has to be vendor aware in the code.

[53:48 - 54:05]  So when you kind of have this architecture and break things out this way, uh, you only need to worry about like making changes, you know, if something changes with the vendor in your vllm adapter, making those changes and the rest of your system doesn't get impacted. 

[54:06 - 54:07] Okay. 

[54:09 - 54:09] right. 

[54:10 - 54:14] Now, here I have API gateway.

[54:14 - 54:23]  You may have also heard these data is also AI gateway, depending on, you know, your company.

[54:24 - 54:34]  And that's, you know, that that kind of adds in the token based rate limiting, so that, you know, you can control how much. 

[54:34 - 54:43] Whether it's per person, per team, whatever, like if you're trying to control the token cost, you can have that in the AI gateway. 

[54:47 - 54:47] Okay. 

[54:48 - 54:56] So you can kind of see what each of those kind of components are or the building blocks are for.

[54:57 - 54:57]  Okay.

[54:58 - 55:06]  So the API gateway, I kind of already explained, but then you have the feature store. 

[55:06 - 55:19] This I also alluded to earlier, but this is really where, you know, the very large companies, and I said Amazon has it, Uber has it, they all, Google has it.

[55:20 - 55:26]  That's where you basically calculate your features.

[55:27 - 55:30]  And it's essentially storing point in time. 

[55:30 - 55:41] values so that you know you make sure you don't have data leakage and we will discuss this in next week when we discuss data leakage.

[55:41 - 55:50]  But the feature store essentially tries to make sure that you know the features that are used in development and practice are the same thing.

[55:50 - 55:52]  You don't have data leakage on those. 

[55:53 - 55:55] Then you have your vector database.

[55:56 - 56:15]  This is relevant for our example and many other, you know, production systems because for example, with the Acme chatbot, it's going to need to be able to answer questions using the enterprise knowledge database, right?

[56:15 - 56:16]  So. 

[56:17 - 56:27] A vector DB essentially creates, you know, that database and holds, you know, the essentially all the knowledge that's needed.

[56:27 - 56:28]  So. 

[56:29 - 56:50] And also another thing that's really important when you're talking about these vector databases and something that sometimes gets missed is, you know, at enterprise level, you have to be careful who can access what in your database, right? 

[56:51 - 56:55] Not everybody is allowed to have the same view of that database.

[56:55 - 57:09]  Like, you know, if somebody is in HR versus they're an engineer versus I don't know, they're marketing, they each have their own views and, you know, not everybody is allowed access to every piece of information.

[57:10 - 57:15]  So what's really important is to kind of have a metadata filtering. 

[57:15 - 57:19] um and have access control essentially with these databases. 

[57:21 - 57:26] right then you have your model redis sre em which is. 

[57:27 - 57:32] kind of you know keeping track of the model version um you know but. 

[57:33 - 57:38] the model is and like all the models that you have basically had in production.

[57:39 - 57:45]  so you know, if you've used ml flow weights and biases, even sage maker, they all sort of have. 

[57:46 - 57:48] This model register. 

[57:49 - 58:05] and so em it's kind of keeping track of the em model digest, you know, exact it it's kind of like a snapshot of the model so that you know exactly what was put in production. 

[58:09 - 58:09] Okay. 

[58:10 - 58:12] now um. 

[58:13 - 58:19] Here, this is kind of showing you the reliability patterns.

[58:20 - 58:36]  So when there's a remote call happening, right, what's really important is to make sure you have these, you have a timeout, you have retries, you have a circuit breaker queue, and then a degradation. 

[58:36 - 58:47] And the order matters because essentially, you know, the timeout is just trying to bound a single attempt, okay?

[58:48 - 58:53]  Whereas retry is saying how many times, you know, you can try it.

[58:53 - 58:56]  So that kind of is another limit you're putting on. 

[58:58 - 59:04] Then you know the circuit breaker essentially tries to wrap around the re-tries.

[59:04 - 59:15]  And so if let's say a service provider is really dead and that's what's detected, then you know it kind of doesn't send the request. 

[59:16 - 59:27] and then you have the queue, which is sort of, you know, it's basically getting all the requests and essentially slowly sending them to the service. 

[59:28 - 59:30] And then you have the degradation.

[59:32 - 59:39]  When that that's when you know your circuit breaker essentially kind of goes off if you will.

[59:39 - 59:44]  So you want to kind of have a graceful degradation if you will.

[59:45 - 59:58]  So you don't want to just, you know, Ryan error and kind of to the extent possible again, depending on the servicenow use case to the extent possible.

[59:58 - 01:00:02]  You want to have a sort of a graceful. 

[01:00:02 - 01:00:07] degradation and kind of have fallbacks. 

[01:00:08 - 01:00:10] or em when that happens. 

[01:00:11 - 01:00:17] So this is just kind of showing you that circuit breaker again.

[01:00:17 - 01:00:36]  The only thing that I kind of want to note here is that when you're kind of trying to decide when your circuit breaker should essentially trip, you need to make sure you're counting the right failures. 

[01:00:37 - 01:00:52] Um, because as you know, there are different types of failures that you know, you might have and you want to make sure you're counting the right ones, the ones that actually, you know, are related to a service or. 

[01:00:53 - 01:00:55] vendor being down essentially. 

[01:00:56 - 01:01:00] So that that's one thing to keep in mind.

[01:01:01 - 01:01:10]  And then the other thing is that you know sometimes you may have this kind of a half open. 

[01:01:11 - 01:01:30] circuit breaker and that you know you can have it for kind of like for example with lllms right you know a lot of time you have slowness in general um but providers so you don't want to like shut everything down when things are slow so this kind of a half open. 

[01:01:30 - 01:01:32] A circuit breaker helps there. 

[01:01:35 - 01:01:43] Okay, so now this is the graceful degradation I was talking about earlier, but. 

[01:01:44 - 01:01:50] Well, obviously, the best case scenario is that you actually give an answer and a correct one for that.

[01:01:52 - 01:01:57]  But it might be that you're not able to, let's say something is down.

[01:01:57 - 01:02:05]  So the next level or your fallback should technically be a cached answer if possible.

[01:02:05 - 01:02:05]  Okay. 

[01:02:06 - 01:02:17] Now, one thing to keep in mind with the cached answers is that you need to be absolutely sure that the kind of permissions are respected.

[01:02:17 - 01:02:24]  And what I mean by that is, you know, if you have cached an answer that might have personal. 

[01:02:24 - 01:02:34] you know, identifiers for a customer, you don't want to put that as your fallback because you're essentially exposing your customer data.

[01:02:34 - 01:02:43]  So you have to make sure that whatever your cached answers are, they're not, you know, essentially violating any of those kind of. 

[01:02:44 - 01:02:47] permissions, access control, guardrails, and so on. 

[01:02:49 - 01:03:02] And another thing is that, you know, um, for example, if you're using semantic matching to get an answer, sometimes you may actually end up answering a slightly different question.

[01:03:02 - 01:03:05]  So that's another thing to be mindful of. 

[01:03:07 - 01:03:13] then after you know the cached answer, you can potentially have a smaller model.

[01:03:13 - 01:03:26]  so this could be something that you know would give a very quick thing, not not a very complete answer, but it could be just you know something that can quickly answer.

[01:03:26 - 01:03:27]  so at least you don't. 

[01:03:27 - 01:03:32] you know have a pagenote loading altogether. 

[01:03:33 - 01:03:37] and then you know after that is more like. 

[01:03:38 - 01:04:01] just sending a proper error message or it might even be as simple as hey i am not able to generate the answer right now let's say this is our chat but i'm not able to generate the answer right now but these are the retrieved documents that could be helpful okay so that's another fallback so this is kind of you know a. 

[01:04:02 - 01:04:06] Trying to have this graceful degradation. 

[01:04:08 - 01:04:09] right.

[01:04:09 - 01:04:14]  so now moving to the interfaces and the runtime choices. 

[01:04:15 - 01:04:31] And so this is, you know, these choices essentially kind of determine who is able to call the service, you know, what the perceived latency is or perceived progress from a user's perspective.

[01:04:32 - 01:04:40]  And, you know, how efficiently things are basically working. 

[01:04:42 - 01:04:44] so um. 

[01:04:45 - 01:05:01] A couple of options, you know, with serving is one is the rest, which is, you know, like the Jason that is kind of very easy to understand and you know, it's fairly simple.

[01:05:02 - 01:05:04]  And then you have grpc. 

[01:05:06 - 01:05:08] and so you know em. 

[01:05:09 - 01:05:14] basically rest is kind of a very strong um. 

[01:05:14 - 01:05:19] public or maybe cross team default that gets used.

[01:05:20 - 01:05:26]  It's really easy to inspect, you know, it's supported pretty much. 

[01:05:27 - 01:05:34] Broadly, um, grpc is usually more used internally.

[01:05:34 - 01:05:43]  Um, it, but it, the nice thing about it is that it has a for communication, it has a higher throughput.

[01:05:43 - 01:05:44]  Um. 

[01:05:45 - 01:05:48] but you know browsers can em. 

[01:05:49 - 01:05:52] Quote unquote speak native grpc.

[01:05:52 - 01:05:56]  So, you know, using rest usually is the way to go.

[01:05:59 - 01:06:08]  And in terms of a lamps again, a lamp serving, we have the OpenAI with compatible rest api.

[01:06:08 - 01:06:10]  And then, you know, we have. 

[01:06:11 - 01:06:14] etl sla all these um. 

[01:06:15 - 01:06:17] basically, um. 

[01:06:18 - 01:06:21] kind of expose um address the api. 

[01:06:25 - 01:06:25] Okay. 

[01:06:27 - 01:06:32] Now, um, this kind of, um, this slide is. 

[01:06:33 - 01:06:36] talking to a perceived latency.

[01:06:37 - 01:06:46]  Okay, so I kind of alluded to this earlier, especially with vllm, where, you know, when you talk about latency, there's not a single latency number.

[01:06:47 - 01:06:57]  So, you know, with the streaming, um, it what you really need to care about is what is the customer perceiving, okay? 

[01:06:58 - 01:07:15] So that's why, you know, if if possible, you kind of want to stream your answer so that, you know, the customer at least starts seeing one token at a time and they feel like something is happening.

[01:07:16 - 01:07:20]  In reality, as you can see from, you know, the kind of the timeline here. 

[01:07:21 - 01:07:29] it's not any different in reality, but it's more of a perception, um, which is very helpful, right?

[01:07:29 - 01:07:30]  so. 

[01:07:31 - 01:07:45] it's kind of like, you know, at least if you're sitting there waiting for ChatGPT to answer you, it's nicer as it starts like essentially typing the tokens, whereas you just sit there until the whole thing comes on the page.

[01:07:45 - 01:07:51]  okay, so the two metrics that i sort of discussed also is. 

[01:07:52 - 01:08:03] uh time to first token, so that's the ttft that you probably um have heard about and then time per output token or tpo. 

[01:08:04 - 01:08:05] so um. 

[01:08:06 - 01:08:14] they kind of answer different things, if you will, and this is. 

[01:08:14 - 01:08:16] you know kind of. 

[01:08:17 - 01:08:40] If you're not as familiar with vllm or vllm serving, this might not make a lot of sense, but the time to first tao can like that latency that's basically dominated by your, you know, queuing and processing time, processing the prompt time.

[01:08:40 - 01:08:42]  So that's what's called the prefill. 

[01:08:42 - 01:08:43] base.

[01:08:43 - 01:08:52]  And then your uh tdd, the time per output token is mostly dominated by your uh memory bandwidth.

[01:08:52 - 01:08:55]  So that that's the decoding part. 

[01:08:56 - 01:09:03] so basically they they kind of em relate to different things. 

[01:09:06 - 01:09:06] Okay. 

[01:09:08 - 01:09:14] now um another thing um that you know you need to kind of. 

[01:09:15 - 01:09:17] keep in mind when you're um. 

[01:09:18 - 01:09:29] You know, putting these services together and you know, the serving piece is, you know, whether you're gonna have a synchronous or asynchronous processing. 

[01:09:30 - 01:09:38] and usually sla is a much better choice because it's more like you know um. 

[01:09:39 - 01:09:54] Let's say you're in a restaurant or whatever and the help is, you know, the help is able to do something like helping maybe another table while the kitchen is cooking, right?

[01:09:54 - 01:09:56]  So that's sort of the a thing.

[01:09:56 - 01:09:57]  You're. 

[01:09:58 - 01:10:04] Letting the worker serve another request while you're waiting for some say external service. 

[01:10:05 - 01:10:15] So that's why asynchronous is, you know, very helpful and it really kind of improves concurrency.

[01:10:15 - 01:10:31]  Now, one thing to keep in mind as this last bullet is you shouldn't have a blocking call inside your asynchronous route because that still could. 

[01:10:31 - 01:10:35] cause an issue and it ends up essentially freezing everything.

[01:10:36 - 01:10:43]  So that's one thing to keep in mind that you don't want to have these blocking things inside your asynchronous service. 

[01:10:48 - 01:10:48] Okay. 

[01:10:51 - 01:10:53] alright, so. 

[01:10:54 - 01:10:56] ses essentially um. 

[01:10:57 - 01:11:04] kind of the packaging, if you will, that or range of packaging you can have.

[01:11:05 - 01:11:10]  So what you can think of packaging as it's essentially an agreement, okay? 

[01:11:12 - 01:11:15] that you know you have for a runtime service.

[01:11:16 - 01:11:22]  So you know on one kind of end you have um you know the VM.

[01:11:23 - 01:11:29]  So for and that's more like when you're um kind of more local on your laptop.

[01:11:29 - 01:11:36]  So uh for example for the VM the input is files, it gets files and. 

[01:11:36 - 01:11:38] definitions, okay?

[01:11:38 - 01:11:44]  And then, you know, it packages them into the code and the setup script. 

[01:11:45 - 01:11:52] um you know you can have a container which is what we are going to look at in terms of this acme um. 

[01:11:53 - 01:11:55] use case that we will work with.

[01:11:56 - 01:12:01]  So the container essentially is receiving an image.

[01:12:01 - 01:12:10]  Okay, then you can have essentially the serverless function that. 

[01:12:10 - 01:12:21] it receives a bundle and a handler, so that's what input is, and then the output is essentially that handler and ses, what. 

[01:12:21 - 01:12:26] and then finally you have on the other extreme, you have the managed em point.

[01:12:27 - 01:12:28]  Okay, so. 

[01:12:30 - 01:12:42] The common theme I would say in all of these requirements is that you need to have proper versioning and reproducible unit.

[01:12:43 - 01:12:48]  So you always want to make sure no matter which one of these, you know, packaging. 

[01:12:49 - 01:13:02] you have, you always are able to know exactly, you know, what went in, what came out, like, you know, proper checklist thing of all of those things. 

[01:13:04 - 01:13:06] now um. 

[01:13:06 - 01:13:22] Another interesting thing that actually happens these days, I see it more and more is you may not have either like be on either end of the ses spectrum, okay?

[01:13:23 - 01:13:27]  Like, you know, you manage it versus it's managed by cloud.

[01:13:28 - 01:13:34]  With vllm, a lot of, you know, companies, for example, have this more of a hybrid approach.

[01:13:34 - 01:13:52]  So, um, you know, for tasks that are simpler, um, you know, they can maybe, um, self-host, uh, so that, you know, if, if it's a high volume, Kind of simple things that they can manage themselves.

[01:13:52 - 01:13:54]  They can self host that portion.

[01:13:55 - 01:14:03]  And then, you know, for the more complex requests, they may then use a hosted API in the managed service.

[01:14:03 - 01:14:07]  So it's more of a hybrid instead of, you know, one versus the other. 

[01:14:14 - 01:14:20] So now... This is the kind of dual track that I mentioned earlier.

[01:14:21 - 01:14:26]  You're gonna have both the classical em and models as well as you know elements.

[01:14:27 - 01:14:30]  And again, this is very common.

[01:14:30 - 01:14:32]  It's it's not a made up example.

[01:14:33 - 01:14:43]  Um, many times you know you have these simpler models, uml models kind of um doing the. 

[01:14:44 - 01:14:46] things that require like. 

[01:14:47 - 01:14:53] fast processing, um, so for example, just to give you very, um. 

[01:14:54 - 01:15:01] Actually, this next example is sort of for that, but just to give you a very concrete example from my own experience.

[01:15:01 - 01:15:07]  Like, you know, when you're like looking at search for shopping, right?

[01:15:07 - 01:15:09]  Like, you know, the customer puts in a query.

[01:15:09 - 01:15:14]  Now you have to go into this very, very huge database of, you know. 

[01:15:14 - 01:15:28] items, um, and, you know, retrieve and then kind of you retrieve a lot of items, basically products, and then you go through re-ranking stages.

[01:15:29 - 01:15:38]  And then at each stage, you're kind of, it's like a funnel, you're like weeding things out until you get to like the last 12, whatever that comes on the. 

[01:15:38 - 01:15:39] page right. 

[01:15:40 - 01:15:59] so for those like earlier stages after retrieval, like, you know, you can use very kind of simple models, like say random forests or whatever things, xg boost, things that are, you know, ml classical models that are very easy to implement.

[01:15:59 - 01:16:00]  they're very fast.

[01:16:00 - 01:16:02]  they don't require a lot of. 

[01:16:02 - 01:16:04] em, gpus and so on.

[01:16:04 - 01:16:17]  And then, you know, when you get toward the end stages where you only have like a handful of items that you want to rank, then you can look at, you know, llms and things that. 

[01:16:18 - 01:16:21] are going to cost you more and are kind of harder. 

[01:16:22 - 01:16:22] Okay.

[01:16:23 - 01:16:27]  So that's kind of, you know, a very real example.

[01:16:28 - 01:16:44]  And kind of what to keep in mind with both of these tracks and, you know, in your application is the things that they are different or kind of categories of things that these two are different.

[01:16:45 - 01:16:46]  So one is the ownership.

[01:16:46 - 01:16:55]  Most of the time, You know, you own the classical model less with an LLM and most likely you call an API.

[01:16:57 - 01:17:04]  Again, with the classical models kind of changing cadence, it depends on you and your organization.

[01:17:04 - 01:17:11]  Whereas if you're using, you know, Um, an API to call vllm, you're at the mercy of the vendors.

[01:17:12 - 01:17:33]  Um, failure modes with the classical models, again, you know, you you kind of can figure out, you know, how you want um to deal with the failures, whereas, you know, with llms, you kind of have to, you know, think, well, if this vendor isn't available, what am I gonna do? 

[01:17:34 - 01:17:36] What is my fallback mechanism? 

[01:17:37 - 01:17:40] Um, and the other thing is testing.

[01:17:40 - 01:17:46]  So with em, l model, like the classical models, the testing is a lot easier, right?

[01:17:47 - 01:18:00]  Whereas with vllm, even if you know you set the temperature to zero, a lot of times you're not guaranteed to get the same exact answer, right?

[01:18:00 - 01:18:02]  It's not necessarily deterministic.

[01:18:02 - 01:18:02]  So. 

[01:18:03 - 01:18:09] this whole testing um of the model is different between the two scenarios.

[01:18:10 - 01:18:16]  and then obviously the cost structure, which um i don't need to tell anyone, i'm sure you all um. 

[01:18:17 - 01:18:24] ses have seen how the token cost can creep up and eat your budgets. 

[01:18:28 - 01:18:31] okay now um. 

[01:18:33 - 01:18:38] The thing about essentially designing these systems, right?

[01:18:38 - 01:18:43]  You know, AI production rate system is that. 

[01:18:44 - 01:18:46] you know you kind of um. 

[01:18:47 - 01:18:49] Like have these components, right?

[01:18:49 - 01:18:57]  Like what is shared between, you know, like here you see the top and bottom is a shared portions, right?

[01:18:58 - 01:19:07]  So those are things that are not dependent on whether you know you're using an a classical ML model or LLM, okay?

[01:19:08 - 01:19:13]  And if you're wondering what this intent model and classify and ask. 

[01:19:13 - 01:19:16] are here in the lab.

[01:19:16 - 01:19:19]  When I do the walk through, you will actually see it in the code.

[01:19:19 - 01:19:23]  So you know, we have one model that does intent classification.

[01:19:23 - 01:19:27]  So that's what this classify is, is the kind of the rest API call.

[01:19:28 - 01:19:31]  And then the ask is the one that actually asked question.

[01:19:31 - 01:19:32]  Okay, but. 

[01:19:33 - 01:19:41] that's about the only change, whereas everything else around it is kind of. 

[01:19:42 - 01:19:44] you know, decoupled from those, right?

[01:19:45 - 01:19:59]  So, you know, validation, having configuration, logging, health check, containerization, all of these are what is around these two and it's kind of decoupled.

[01:20:00 - 01:20:04]  So that's kind of the beauty of designing these systems is that. 

[01:20:06 - 01:20:11] you don't need to like change everything just because you know you're changing the model in the middle. 

[01:20:12 - 01:20:13] em. 

[01:20:17 - 01:20:17] All right.

[01:20:18 - 01:20:31]  Now, em, one thing to keep in mind is that the architecture is really dictated by your business requirement and product and not what's fashionable.

[01:20:31 - 01:20:35]  So, em, I see this a lot.

[01:20:35 - 01:20:37]  I I would say maybe with. 

[01:20:39 - 01:20:47] More junior folks that start on their first project, they're all excited, right?

[01:20:47 - 01:20:59]  Like you come out of school, there are all these amazing, amazing models that everybody is talking about and all these papers that get published and so on and leaderboard and so on and so forth. 

[01:20:59 - 01:21:02] em and the. 

[01:21:03 - 01:21:10] usually the tendency is to go for whatever is like the most fashionable and the latest and greatest model. 

[01:21:11 - 01:21:21] But reality is kind of different when you're trying to implement these systems, you know, at the end of days for business, right?

[01:21:21 - 01:21:21]  Making money.

[01:21:22 - 01:21:31]  So you do not want to like, you know, this analogy they say like you don't want to use a nuclear bomb to kill an ant, right?

[01:21:32 - 01:21:35]  So you have to kind of make sure you. 

[01:21:36 - 01:21:42] have the right size model if you will, um, for your requirement and. 

[01:21:44 - 01:21:49] aside from that, the architecture as well kind of follows the same thing.

[01:21:49 - 01:22:00]  so you know, you don't want to go for very complex architectures if something simpler, you know, kind of satisfies the needs for the business.

[01:22:01 - 01:22:05]  so this is kind of like maybe a list of. 

[01:22:06 - 01:22:09] you know what requirements dictate um. 

[01:22:10 - 01:22:14] you know what you have in production. 

[01:22:18 - 01:22:18] All right.

[01:22:19 - 01:22:37]  So now this is, um, actually, I love this image because it's unfortunately so true that, you know, that ship is basically, you know, your, um, prototype heading for Monday morning serving traffic and. 

[01:22:38 - 01:22:43] Everything looks great with the answer to the questions or if you're doing classification.

[01:22:44 - 01:22:53]  And what you're not seeing is all of this, you know, stuff that's under the water, if you will.

[01:22:55 - 01:22:56]  And so that's. 

[01:22:56 - 01:22:59] this i would say is. 

[01:23:00 - 01:23:14] What matters the most is, you know, kind of anticipating what are the things that are going to em fail when you, you know, take that leap from a demo into production. 

[01:23:16 - 01:23:34] And... You know, one way, I mean, you have to do a lot of testing, obviously, but one way, you know, to kind of prepare as much as you can for, you know, um, production is trying to do fault injection.

[01:23:35 - 01:23:58]  Okay, so that's, you know, trying to kind of, um, If you have, for example, making the vllm purposefully slow, for example, or returning some kind of an error, so that you're able to kind of test corner cases, like, you know, all the things that could go wrong. 

[01:23:58 - 01:24:05] because as the saying goes, whether that can go wrong will go wrong in production, so. 

[01:24:06 - 01:24:12] you know anything you can think of in terms of forte injection, try it out em before you go to production. 

[01:24:13 - 01:24:15] and em. 

[01:24:15 - 01:24:39] I would be curious to hear maybe at the end of the class, if you know, if you could think of any of these things, any of these items that are actually missing, if you are, for example, working on some project at your work, like what, which one of these are missing? 

[01:24:40 - 01:24:48] Is there anything that you can point your finger at, or to the best of your knowledge, everything is okay? 

[01:24:50 - 01:24:57] And by the way, this key not being present in the code.

[01:24:58 - 01:25:01]  I said this before, but. 

[01:25:02 - 01:25:19] I've actually had, unfortunately, I've seen this as recent as about six months ago, that we had a lot of API keys hard-coded in the git.

[01:25:19 - 01:25:29]  And as you probably are very well aware, just like deleting it doesn't help because it's still in the history, right? 

[01:25:29 - 01:25:34] So the only way you can get rid of it is by rotating the key.

[01:25:34 - 01:25:35]  So. 

[01:25:36 - 01:25:43] em just be very, very, very careful with em any kind of secret in the code. 

[01:25:46 - 01:25:49] okay, so now we are going to kind of um. 

[01:25:50 - 01:25:59] you know, go from architecture into like the code, if you will, like how are you actually going to implement whatever we discussed so far?

[01:26:00 - 01:26:00]  okay. 

[01:26:04 - 01:26:05] Okay, so. 

[01:26:06 - 01:26:08] here this is essentially the things.

[01:26:09 - 01:26:13]  so today what you will see in the um. 

[01:26:14 - 01:26:19] lecture as well as in the lab when I go through the code.

[01:26:20 - 01:26:33]  What we are going to kind of implement around our prototype is, you know, adding in the timeouts and retries so that kind of helps with making the system more reliable.

[01:26:34 - 01:26:41]  Adding request IDs, you know, logs, all of those things, health check for observability. 

[01:26:43 - 01:26:52] then you know we have kind of this layers and adapters um so that you know the the system is more maintainable. 

[01:26:53 - 01:27:00] And then finally, the security, which is making sure that the secrets are not in the code.

[01:27:00 - 01:27:08]  And then later weeks deal with the other pieces like scalability, cost, access control.

[01:27:08 - 01:27:11]  Those things are for the next weeks. 

[01:27:15 - 01:27:15] Okay. 

[01:27:16 - 01:27:18] so em. 

[01:27:20 - 01:27:34] essentially when you're you know kind of going from your architecture to or design to actual um implementation you kind of want to figure out um. 

[01:27:35 - 01:27:45] What each layer needs, like what the interface needs as kind of input and what it is that it outputs, okay?

[01:27:47 - 01:27:57]  And that's important because, you know, as you're kind of designing all of these pieces, you kind of need to make sure that they it's kind of like making legos, right?

[01:27:57 - 01:27:59]  Putting them on top of each other. 

[01:27:59 - 01:28:06] What is coming out of, for example, the API fits correctly as input to your domain layer.

[01:28:06 - 01:28:14]  Okay, so it's kind of very important to make sure that you know the interfaces are designed correctly. 

[01:28:16 - 01:28:18] and um. 

[01:28:20 - 01:28:38] One thing you want to make sure when you're testing is to, in fact, test for all of these things that you know, basically, whether, however, you have defined the interface, you want to test and make sure that you know it works properly. 

[01:28:41 - 01:28:43] eh so. 

[01:28:45 - 01:28:50] This is um, you know, kind of that example that um. 

[01:28:51 - 01:29:04] you know, in terms of how you can, you want to have this modular like API domain, like pulling out the call to the vendor, um, out from inside the call, like making things modular.

[01:29:04 - 01:29:09]  okay, so here on top, you kind of see that, um. 

[01:29:09 - 01:29:16] We very directly are using em OpenAI, you know, client, right?

[01:29:16 - 01:29:20]  And that that's how we're em implementing it.

[01:29:20 - 01:29:31]  Whereas em in the second em part of the code, the em lower part, You can see that, you know, we are actually defining a service.

[01:29:31 - 01:29:37]  And in when we go through the code, you will see the actual code for vllm service.

[01:29:37 - 01:29:46]  But by, you know, defining that vllm service, you're essentially kind of abstracting away the vendor piece.

[01:29:47 - 01:29:50]  So your code isn't vendor dependent now.

[01:29:50 - 01:29:53]  You can just take, you know, the bottom. 

[01:29:53 - 01:29:58] A piece of the code and you know the vendor can change as much as you want.

[01:29:59 - 01:30:00]  It's not going to break anything.

[01:30:01 - 01:30:07]  Okay, so that's kind of the beauty of having these interfaces and so on. 

[01:30:12 - 01:30:12] Okay.

[01:30:13 - 01:30:27]  So this is essentially what I just explained, but you know, since for example, the request that comes in, it's a ask question, so that's the rest of the API.

[01:30:28 - 01:30:45]  And it comes to the LLM service, you know, it calls that the LLM service, in our case, obviously it's mock, we are not really calling OpenAI, but it's very easy if you want, you could in the code actually put in your API key and make real calls. 

[01:30:46 - 01:30:47] em so. 

[01:30:48 - 01:30:58] Here you basically, you know, this vllm service is abstracting away the vendor part from the client.

[01:30:58 - 01:31:00]  So that's what it's doing. 

[01:31:05 - 01:31:05] Okay。

[01:31:08 - 01:31:20] Another thing that's really important to have is basically checking the types of the variables essentially.

[01:31:20 - 01:31:24]  So it's kind of boundary validation, if you will. 

[01:31:26 - 01:31:44] so it it helps with a few things uh when you get a request you want to make sure that you know the the variables are the correct types that you need for you know your model um also you may want to you know have um. 

[01:31:45 - 01:31:54] A limit on the prompt size, for example, you may want to reject empty prompts or prompts over a certain size.

[01:31:54 - 01:31:55]  So. 

[01:31:56 - 01:32:01] That's why having this type schema is very helpful.

[01:32:02 - 01:32:12]  So that way, you know, you can essentially share that schema with anyone and say, this is what, you know, I essentially expect.

[01:32:12 - 01:32:20]  And so by doing that, you can make sure that whoever is calling, you know, your service, they provide the right. 

[01:32:20 - 01:32:23] type and the right schema for the. 

[01:32:24 - 01:32:26] um, forte, ses. 

[01:32:30 - 01:32:37] okay, now um you know we are kind of going from the code. 

[01:32:37 - 01:32:41] boundaries to run time em so. 

[01:32:43 - 01:32:56] But we are kind of interested in here is how does the same build model build behave in different environments, okay?

[01:32:57 - 01:33:03]  Without you needing to actually go and edit the source code for each of these environments.

[01:33:03 - 01:33:06]  So that's where this config and secret files. 

[01:33:07 - 01:33:08] come into play. 

[01:33:09 - 01:33:13] so again, this is from the lab.

[01:33:13 - 01:33:17]  you will see this, you know, you will see the whole code later on.

[01:33:17 - 01:33:20]  but you know, basically what this is. 

[01:33:21 - 01:33:26] Showing you is that the configuration, like a lot of the. 

[01:33:26 - 01:33:35] config that you need for your model and whatever else is coming from that dot m file.

[01:33:35 - 01:33:35]  Okay.

[01:33:36 - 01:33:40]  And then, you know, you basically have these type checks here.

[01:33:40 - 01:33:44]  You can see, you know, timeouts, for example, is a float. 

[01:33:45 - 01:33:51] Then for the API key, obviously you don't want to hard code it.

[01:33:52 - 01:34:00]  Again, that is something that comes in essentially from your config files and the environment variable. 

[01:34:02 - 01:34:14] And also another thing that's kind of important when you're thinking about logging and we will discuss logging is with API keys.

[01:34:14 - 01:34:22]  When you want to log them to log files, you basically want to make sure you kind of. 

[01:34:23 - 01:34:25] define the key with it.

[01:34:25 - 01:34:40]  There's a special secret sre, like secret string type, that if you define it by doing that, then in the logs and tracebacks, it doesn't print the actual API key.

[01:34:40 - 01:34:59]  Because even if you don't hard code it in here, but you have your logging on and you're not defining the API key as secret, sdr you end up basically leaking the um key so that's an important thing to keep in mind. 

[01:35:03 - 01:35:03] okay. 

[01:35:05 - 01:35:07] now um. 

[01:35:08 - 01:35:16] having this uml file obviously on a laptop is okay and it works um but. 

[01:35:17 - 01:35:25] you know more often than not, um, in production you actually want something that is, um. 

[01:35:26 - 01:35:27] you know more. 

[01:35:28 - 01:35:29] kind of. 

[01:35:30 - 01:35:33] ah or it's safer basically that's what em. 

[01:35:35 - 01:35:44] so that you know, you know, you can have, for example, the API key in the dot m file, but that might not be still as safe as it can get.

[01:35:44 - 01:35:45]  Okay, so. 

[01:35:46 - 01:36:02] You want to have kind of this secret manager so that you know it kind of keeps track of you know the API keys, the access control, rotating them, and whatever else that needs to. 

[01:36:03 - 01:36:06] be done it basically takes care of that.

[01:36:07 - 01:36:14]  So like for example when you, you know, when you're creating dockers. 

[01:36:15 - 01:36:24] If you say have your API key somewhere, it is going to end up getting into that image, the docker image.

[01:36:25 - 01:36:32]  So it's important that, for example, the secret manager, if you have the secret manager. 

[01:36:33 - 01:36:46] servicenow, it can do you know secret scanning for example before you do anything or you know before you commit to github, it will scan for secrets. 

[01:36:48 - 01:37:01] so that's kind of a better way of keeping you know all the API keys and everything else that has to be secret um safe is having the secret match. 

[01:37:04 - 01:37:08] Okay, now the next thing is reliability.

[01:37:08 - 01:37:17]  And as you can imagine, especially with vllm, this is a kind of a big issue.

[01:37:18 - 01:37:20]  You know, kind of. 

[01:37:20 - 01:37:23] retires time outs all of those things. 

[01:37:24 - 01:37:35] Because you know, um, for example, I I think OpenAI they had an outage back in 2024, and um, you know, that. 

[01:37:36 - 01:37:45] really um caused a lot of issues for um basically many many um. 

[01:37:45 - 01:37:50] p0 that relai on their ses and. 

[01:37:50 - 01:37:57] You know, the real question isn't that, oh, is the service or is the provider going to fail?

[01:37:57 - 01:37:58]  It it will.

[01:37:59 - 01:38:08]  Um, even last year, um, I don't know if any of you remembers, but AWS was out like for, I don't know. 

[01:38:09 - 01:38:09] How many hours?

[01:38:10 - 01:38:11]  Maybe 24 hours.

[01:38:11 - 01:38:21]  And like it, the news made it around the world because practically like everybody relies on AWS for their website and so on and so forth.

[01:38:21 - 01:38:23]  So like, you know, everything was done.

[01:38:24 - 01:38:30]  So you you can kind of bet that these kind of things can happen.

[01:38:31 - 01:38:35]  And so the real question with reliability is how. 

[01:38:35 - 01:38:41] How is your service going to respond and what is it going to do when things happen? 

[01:38:42 - 01:38:44] Okay, so. 

[01:38:45 - 01:38:57] ses kind of you know in the code um showing you you know like how you can add three tries but it's also showing you um. 

[01:38:57 - 01:39:00] that there are wrong ways of doing things.

[01:39:01 - 01:39:15]  okay, so you know, one issue is that, for example, in this exception part, okay, that basically the way it's written is going to. 

[01:39:15 - 01:39:18] sre, everything.

[01:39:19 - 01:39:23]  Okay, so it's not just going to retry when it doesn't get an answer.

[01:39:24 - 01:39:29]  It even if it's a bad prompt or something, it's going to essentially retry.

[01:39:29 - 01:39:33]  Okay, then you know, you um. 

[01:39:34 - 01:39:38] if you kind of have multiple em. 

[01:39:39 - 01:39:46] Let's say multiple clients that are you know using the service or making the calls.

[01:39:46 - 01:39:50]  If you have the kind of. 

[01:39:51 - 01:40:12] um the backups um that they like the retries and the backups if they're kind of synchronous um and you don't add a little jitter basically what happens is that they all like all the clients will retry and sort of lockstep okay so. 

[01:40:12 - 01:40:30] That's why you also want to like when you do these, you know, back offs, you want to just add a little jitter so that basically every client that's retrying is not going to like do the retry at the same exact time. 

[01:40:31 - 01:40:35] so this is you know kind of em. 

[01:40:36 - 01:40:54] the retry timeouts like kind of thinking through what when should you retry, how should you retry, like another thing to keep in mind is that does the provider itself by default have. 

[01:40:55 - 01:40:56] Um, retry.

[01:40:57 - 01:41:14]  Um, I I'm not 100% sure, but I think like maybe OpenAI's SDK um has maybe a couple of um retries like as a default, like if the first time doesn't work, it automatically has like two retries.

[01:41:15 - 01:41:20]  So if you like, you can't assume that it's not already there.

[01:41:20 - 01:41:23]  And so if you add your own retry on top of. 

[01:41:23 - 01:41:27] There's obviously you're adding a lot more attempts, if you will.

[01:41:27 - 01:41:35]  So these are all um nuances that you need to think about um and kind of um. 

[01:41:35 - 01:41:37] be cautious. 

[01:41:40 - 01:41:40] Okay。

[01:41:42 - 01:41:45] alright now um. 

[01:41:47 - 01:42:01] Another thing to kind of keep in mind is, you know, that the retries, what you're trying to do is making sure that you. 

[01:42:02 - 01:42:04] don't end up spending a lot of. 

[01:42:05 - 01:42:10] budget if you will okay um like you you don't want to have. 

[01:42:11 - 01:42:14] 10 retries, for example, right?

[01:42:14 - 01:42:30]  You want to have maybe two or three at most, because you can imagine if the service is truly out and you keep doing these retries and you have multiple clients, it's just going to add a lot of overhead. 

[01:42:31 - 01:42:38] so you know, you don't want to have too many and also you um. 

[01:42:38 - 01:42:44] you have to think about you know at what layer you have these retries as well.

[01:42:45 - 01:42:47]  okay, so like you know em we. 

[01:42:48 - 01:42:53] discuss a circuit breaker um earlier on right so. 

[01:42:55 - 01:43:14] Essentially, this retry budget, the retry budget limit that you put in, it tries to limit the extra load while the provider that you're, you know, kind of pinging is degrading.

[01:43:15 - 01:43:17]  Okay, so that you just don't have a flood. 

[01:43:18 - 01:43:19] of um. 

[01:43:20 - 01:43:22] traffic going to it. 

[01:43:26 - 01:43:27] Okay. 

[01:43:34 - 01:43:35] So. 

[01:43:36 - 01:43:43] Another thing that's em important to keep in mind with retries is. 

[01:43:43 - 01:43:44] Item potency.

[01:43:44 - 01:44:02]  So what item potency means in case you don't know is that you know if you're doing the same operation more than once, you basically get the same answer, the same kind of effect as. 

[01:44:02 - 01:44:14] doing it only once okay so for example like um if the operation you're trying to do is to create a ticket okay. 

[01:44:15 - 01:44:28] Now, if you don't have em item potency, if you retry every time, it's going to try to create a new ticket, which is not really helpful.

[01:44:28 - 01:44:29]  Okay, so. 

[01:44:30 - 01:44:36] it that's why you know for some of the um. 

[01:44:36 - 01:44:41] kind of operations, like for example, it's creating a ticket.

[01:44:42 - 01:44:58]  You want to have this item potency like key or ID, so that it basically what it is the client sends this key on each retry, so that the server. 

[01:44:59 - 01:45:08] that sees it and is trying to handle this realizes that okay, this is not a new request, it's just a retry.

[01:45:08 - 01:45:15]  So this is kind of really important actually depending on. 

[01:45:17 - 01:45:19] You know what the operation is you're doing.

[01:45:19 - 01:45:23]  So for example, if you're just reading or asking something, right?

[01:45:24 - 01:45:27]  Those are safe in terms of retrys.

[01:45:27 - 01:45:30]  It's not going to cause an issue.

[01:45:30 - 01:45:42]  But if it's the right operation like the creating the ticket, then you know, if you have multiple retrys, it's going to like for the same issue, it's going to um cause. 

[01:45:42 - 01:45:46] cause problems and potentially duplicate tickets and so on. 

[01:45:51 - 01:45:51] Okay. 

[01:45:52 - 01:46:09] Now moving to observability, which is very important, and especially with vllm these days, that's kind of like transparency, observability, all of those are even more kind of. 

[01:46:10 - 01:46:16] ryan and rto and zta and sre. 

[01:46:18 - 01:46:24] discuss in week four, um, kind of all these loggings and everything.

[01:46:25 - 01:46:33]  But, you know, this, this section is sort of the precursor to that or a precondition, if, um, you will.

[01:46:34 - 01:46:42]  Um, because logging is the very first step so that you're able to understand. 

[01:46:42 - 01:46:47] What went wrong or not even necessarily anything going wrong.

[01:46:47 - 01:46:57]  If you're trying to gather any like kind of information intelligence from your system without logging, it's not going to happen. 

[01:46:59 - 01:46:59] So. 

[01:47:00 - 01:47:08] you know, let's say you, well, Let's say you don't have blogs, which would be a really bad thing.

[01:47:09 - 01:47:14]  You know, somebody reports an issue at some time, like 902.

[01:47:14 - 01:47:15]  Okay.

[01:47:15 - 01:47:21]  Now, how do you know what went wrong if you don't have logging?

[01:47:22 - 01:47:29]  Now, again, this might be one of those cases where you go, oh, well, this is obvious, like. 

[01:47:29 - 01:47:34] You know, I don't need somebody telling me you need to have locks to figure out what went wrong.

[01:47:35 - 01:47:41]  But then again, it's something that I have seen over and over.

[01:47:43 - 01:47:50]  And I have certainly made that mistake earlier on my own career that, you know, when you're. 

[01:47:50 - 01:47:58] kind of designing these logs or whatever, you don't always think about what it is you need when something goes wrong.

[01:47:58 - 01:48:03]  Like, you know, for example, you may say, well, I put the timestamp, that's enough.

[01:48:03 - 01:48:06]  But then you realize, well, that wasn't enough.

[01:48:06 - 01:48:13]  You know, if there are multiple requests that came at the same time and have the same timestamp, that doesn't help me.

[01:48:13 - 01:48:14]  So. 

[01:48:15 - 01:48:18] What the real question is, is not I'm logging.

[01:48:19 - 01:48:29]  It's figuring out for your particular use case, your service, what do you need at minimum to be able to reproduce error.

[01:48:30 - 01:48:30]  Okay.

[01:48:31 - 01:48:32]  So. 

[01:48:33 - 01:48:36] That's really the real lesson here.

[01:48:36 - 01:48:44]  So like, you know, for example, things that you could think of logging is having a request ID, the user information.

[01:48:44 - 01:48:51]  Now, sometimes you may not be able to like put user information in the log.

[01:48:51 - 01:48:56]  Certainly, you know, at Amazon, that's the case because, you know, it's a kind of a PII.

[01:48:57 - 01:48:57]  So. 

[01:48:58 - 01:49:07] Like, the logs go through, like, you know, a lot of redacting, if you will, of PII and all of those.

[01:49:07 - 01:49:16]  But nonetheless, there's enough information from the user so that you're able to at least, you know, debug.

[01:49:17 - 01:49:45]  Like, if you're dealing with LLMs, the prompt template version, you know, if you're retrieving what was the chunk ID, If there's a document version, even maybe if there's any information from about the model and snapshot, all of these things, whatever you think might be helpful to reproduce, you know, a bug, you should log it. 

[01:49:49 - 01:49:50] Okay. 

[01:49:52 - 01:50:02] so the in terms of the request id, it's basically you know you you have the same. 

[01:50:02 - 01:50:05] id kind of traveling through.

[01:50:05 - 01:50:28]  Okay, so, you know, if it's coming, if you think through your pipeline, you want to generate, you know, the id at the edge and then at the edge, meaning at the client, and then kind of attaching it to the request as it's kind of passing through different layers in your system and your return. 

[01:50:29 - 01:50:29] Now. 

[01:50:30 - 01:50:44] You know, when we discuss distributed systems, um, these can actually kind of explode to some extent, um, and you know, you end up having these, um. 

[01:50:45 - 01:50:45] sort of. 

[01:50:47 - 01:50:48] triz context.

[01:50:48 - 01:50:56]  So it it's more of a set of identifiers that you have that are traveling with the request because you now you have a distributed system. 

[01:50:57 - 01:51:15] So it's kind of again important to, you know, have the trace ID, I don't know, span ID, quest ID, whatever, if you have multiple IDs like in the trace context. 

[01:51:16 - 01:51:21] So that's kind of really important.

[01:51:21 - 01:51:30]  And also like, you know, with HTTP, like I will also see it in the lab.

[01:51:30 - 01:51:33]  For example, you have the headers that are getting passed, right?

[01:51:33 - 01:51:39]  So the header has a lot of information essentially and kind of like. 

[01:51:40 - 01:51:44] information method tao um what has happened.

[01:51:44 - 01:51:48]  So this helps a lot with you know kind of the. 

[01:51:49 - 01:51:51] telemetry tools to figure out what has happened. 

[01:51:59 - 01:52:06] ryan, so now this is kind of you know trying to um. 

[01:52:07 - 01:52:09] you know, do the logs.

[01:52:09 - 01:52:11]  Sorry, I just realized this. 

[01:52:13 - 01:52:13] Okay.

[01:52:14 - 01:52:21]  So here you can see, you know, and you will again, you will see this when we do the lab.

[01:52:21 - 01:52:30]  But when you're kind of pinging your service, you know, you you kind of get all of these locks, right? 

[01:52:31 - 01:52:32] Now. 

[01:52:33 - 01:52:40] you kind of want to have like one event per line um. 

[01:52:41 - 01:52:46] for each of these, so that it's useful, like you, you essentially don't want to have. 

[01:52:47 - 01:52:59] A lot of characters, if you will, or sentences in your log, but rather you want to have kind of a structured format for your block.

[01:53:00 - 01:53:02]  So like, you know, having a json format. 

[01:53:03 - 01:53:12] And this is really useful because, you know, essentially these logs in real companies, they go into a lock store, quote unquote, right?

[01:53:12 - 01:53:13]  Like a database.

[01:53:14 - 01:53:25]  So it's kind of important to make sure that your the lock, the way you're logging it is consistent with that schema. 

[01:53:26 - 01:53:45] Now, you know, with llms, um, for example, things that, um, As I mentioned, like you have to think about is the prompt template version, maybe even input and output token counts, you know, kind of to get an idea.

[01:53:46 - 01:53:51]  The latency numbers, if you can, like how many retries you have. 

[01:53:52 - 01:54:01] em you know if there was any fallback, all of these things like whatever you can think of, em you can attach it to your law. 

[01:54:08 - 01:54:08] So. 

[01:54:10 - 01:54:14] here um this is the health is actually one of the. 

[01:54:15 - 01:54:20] Um, kind of rest API calls that you will see in the lab.

[01:54:20 - 01:54:34]  But um, basically what it does is it's kind of like pinging the system, if you will, or the platform uh to see, you know, if it's alive, like if there's some response um. 

[01:54:35 - 01:54:36] coming back.

[01:54:36 - 01:54:49]  And this is kind of like the health monitoring is a cheap way to kind of make sure the system is at the very least alive.

[01:54:50 - 01:54:56]  It doesn't mean that, you know, there are no other issues, there's no like, you know, reliability issues. 

[01:54:58 - 01:55:03] but it's more of just a quick kind of check on the health. 

[01:55:04 - 01:55:14] Now there is, you know, another level that you also want to make sure your system has and that's readiness.

[01:55:14 - 01:55:19]  So that's goes a step further instead of just saying, you know, is it alive or not?

[01:55:19 - 01:55:28]  You really want to check like kind of that all the components are up and running if all the. 

[01:55:28 - 01:55:30] artifacts are loaded.

[01:55:31 - 01:55:35]  Um, and this readiness check is, you know, really on your end.

[01:55:35 - 01:55:39]  So it's not like a health check to see if the system is alive.

[01:55:39 - 01:55:48]  It's more of, you know, you're kind of looking if all the components are really in a good. 

[01:55:48 - 01:55:51] kind of state to be brought up. 

[01:55:52 - 01:55:59] so that that's really important as you kind of bring up your service.

[01:55:59 - 01:56:04]  make sure that you have these readiness checks essentially. 

[01:56:09 - 01:56:09] Okay。

[01:56:11 - 01:56:15] So... really the em the only. 

[01:56:16 - 01:56:31] Tldr for all of these things is em, you know, when you're trying to go from like designing from your architecture to implementation, em, you have these three categories.

[01:56:31 - 01:56:39]  First, you need to make sure that it's configurable so that you know you don't have to keep going and surgically changing your code. 

[01:56:40 - 01:56:43] Our codex, it's observable.

[01:56:44 - 01:56:54]  So you know, you have these requests ideas like, you know, span ID, whatever else you need, having structured logs, health checks. 

[01:56:55 - 01:57:04] And also it's you're able to restart your service.

[01:57:04 - 01:57:14]  Okay, so if something happens like you know you're able to restart it and it's not going to. 

[01:57:15 - 01:57:21] Like it's able to come back up safely and like respond to retries.

[01:57:22 - 01:57:26]  Okay, so that's another thing that is really important.

[01:57:27 - 01:57:38]  So if you think about these three properties, they basically what they're trying to do are trying to support automation. 

[01:57:39 - 01:58:09] At the end of the day, okay, so that, you know, if you have all these three components really in your system and in your implementation, at the end of the day, when you have a platform, you know, you're able to kind of check everything, you know, and in an automated fashion and em, you know, check the health behavior, like, you know, started up all of these things then become much easier. 

[01:58:09 - 01:58:15] Ah, you can automate it instead of a person having to go in for every step and making the changes. 

[01:58:18 - 01:58:23] Okay, so now moving to pac packaging.

[01:58:23 - 01:58:30]  So you know, we we did kind of design architecture like how you implement those em.

[01:58:31 - 01:58:33]  And now this is really about shipping it.

[01:58:34 - 01:58:35]  Okay, so. 

[01:58:36 - 01:58:42] you know, when you want to now ship everything you have built, you know, what is it?

[01:58:42 - 01:58:45]  how do you ship that basically?

[01:58:45 - 01:58:48]  and that's the packaging part, you know. 

[01:58:49 - 01:58:51] We are going to discuss.

[01:58:51 - 01:58:58]  And of course, you know, the like discussion about kubernetes and all of those are later. 

[01:58:59 - 01:59:02] weeks um there's only a. 

[01:59:03 - 01:59:06] passing mention of it today, so. 

[01:59:08 - 01:59:19] All right, so the first thing when you're packaging, one thing that is very important is the model version, okay?

[01:59:19 - 01:59:24]  And what that means is not just the name tag, right?

[01:59:24 - 01:59:25]  Because. 

[01:59:25 - 01:59:35] It is quite possible that, you know, that somebody would, you know, go change the model, like maybe as simple as just like one line, right?

[01:59:36 - 01:59:42]  And they end up, you know, saving it with the same name.

[01:59:42 - 01:59:51]  But that doesn't mean, as far as like the bytes are concerned or the model, it's still the same model, okay?

[01:59:52 - 02:00:07]  So this actually causes a reproducibility issue because, you know, how are you sure that this model is really what, for example, how are you sure this is exactly what you handed off to your ML engineer?

[02:00:07 - 02:00:10]  And again, I've seen this in. 

[02:00:11 - 02:00:13] you know, um. 

[02:00:13 - 02:00:34] practice in reality that, you know, a model was handed off, um, you know, from a researcher to the ML engineer and like, you know, there was kind of the accuracy numbers dropped and they couldn't figure out what was going on until someone realized that, oh, yes, like the. 

[02:00:35 - 02:00:49] the model was changed by like one character and you know that had thrown everything off, but you know the name was you know still the same name, so that's why it's really um. 

[02:00:49 - 02:01:00] Important that you know you kind of try and have a proper way of capturing, you know, the the model version, okay. 

[02:01:03 - 02:01:08] okay, so essentially, you know, um. 

[02:01:09 - 02:01:13] In the notebook, you know, you're kind of dealing with it yourself.

[02:01:13 - 02:01:15]  You don't have to worry about.

[02:01:16 - 02:01:28]  But when you want to move that now, you know, kind of go to production, and we will see this, you know, in the lab when I go through the scripts.

[02:01:29 - 02:01:35]  Basically, you know, you have a model artifact, then you know, you run the script that is like. 

[02:01:35 - 02:01:45] basically, serializes the model and the outcome from that is, you know, kind of the model artifacts.

[02:01:46 - 02:01:50]  and it also comes with, you know, the kind of. 

[02:01:51 - 02:01:55] The check, sam, the shot to 56 is kind of like a check, sam.

[02:01:56 - 02:01:58]  So that way you kind of. 

[02:01:59 - 02:02:04] have that check some as a metadata so it goes beyond. 

[02:02:05 - 02:02:06] The model tag.

[02:02:07 - 02:02:14]  So it kind of ensures that you you have a exact, if you will, snapshot of the model.

[02:02:15 - 02:02:15]  Okay.

[02:02:17 - 02:02:28]  So then, you know, the output is and we will look at these, you know, you get the check some metadata, you have the model underscore, we want json. 

[02:02:29 - 02:02:34] and then you know from there um basically um. 

[02:02:35 - 02:02:38] we can call the em. 

[02:02:38 - 02:02:45] docker and containerize, you know, all the artifacts, the images, and. 

[02:02:46 - 02:02:53] so what's really important here is that you know you kind of um. 

[02:02:54 - 02:03:08] want to make sure that you again, this is kind of like the handing off that I was mentioning earlier is you want to make sure that at each of these points you have enough. 

[02:03:09 - 02:03:22] kind of evidence or you're saving enough evidence that when the time comes and somebody has to figure out what went wrong, they're able to backtrack, like you're leaving bread crumbs essentially. 

[02:03:29 - 02:03:29] Okay。

[02:03:35 - 02:03:35] So. 

[02:03:36 - 02:03:36] this one. 

[02:03:37 - 02:03:38] Sorry. 

[02:03:39 - 02:03:52] So this one is just kind of showing you exactly, you know, what's in the model underscore, uh, v1 json, and we'll see it when we run the code.

[02:03:52 - 02:04:02]  But, you know, it has that, um, Kind of the file name, the model version, but what really matters is that check some, right?

[02:04:02 - 02:04:06]  That's kind of like a fingerprint of the model.

[02:04:07 - 02:04:07]  Okay.

[02:04:08 - 02:04:20]  So that that's really what matters the most here is having that check some so that if anything changes, you're able to catch that. 

[02:04:21 - 02:04:35] So, and I think most of you already know, but short of it today is six is just basically like a hash function, like a cryptographic hash function.

[02:04:35 - 02:04:41]  Okay, so it takes an input, it maps it to a unique fixed size string.

[02:04:42 - 02:04:48]  So, you know, if the input changes a little bit, obviously the output changes and that's why it's. 

[02:04:48 - 02:04:51] em fingerprint of your model so. 

[02:04:52 - 02:04:56] that's um really why it's used here. 

[02:04:59 - 02:05:00] Okay. 

[02:05:01 - 02:05:03] now um. 

[02:05:05 - 02:05:09] basically when you um try to. 

[02:05:09 - 02:05:16] containerized, like take this image em and you know load it and. 

[02:05:17 - 02:05:18] So on and so forth.

[02:05:19 - 02:05:31]  It basically loads like the API is going to load the model that is named in that model version.

[02:05:31 - 02:05:32]  Okay.

[02:05:32 - 02:05:40]  It's not going to like just pick a pickle file that you have sitting around. 

[02:05:41 - 02:05:47] Okay, so that's really important, um, and. 

[02:05:47 - 02:06:09] Another thing that kind of to make sure you're using, I mean, aside from obviously all this metadata checks on all of these things, to make sure that everything is running correctly and you have the right kind of model. 

[02:06:11 - 02:06:16] In production, one good practice is that you know when at the start up. 

[02:06:17 - 02:06:32] You can actually have a very small kind of end-to-end test set and run that through and kind of score it very quickly and see if kind of the outputs match what you expected.

[02:06:32 - 02:06:38]  Okay, so that that's kind of a very quick like check to see if everything is good.

[02:06:38 - 02:06:39]  Like. 

[02:06:39 - 02:06:50] you know kind of like a very last step to make sure that there are no issues or like you know that there's no mismatch in the model. 

[02:06:59 - 02:07:18] Okay, now this is just reiterating the point about having this fingerprint of the model or the checksum because if somebody does something and re exports the model. 

[02:07:19 - 02:07:24] Now when the em check sum is calculated again, it has changed.

[02:07:24 - 02:07:29]  And so that's then very easy to catch the issue.

[02:07:29 - 02:07:38]  You're not going to have that, you know, train serving skew that I mentioned earlier, which is a kind of a silent em. 

[02:07:38 - 02:07:47] failure, um, you're able to capture that, you know, using uh this kind of model digest, if you will. 

[02:07:52 - 02:07:56] Okay, now moving to the containers.

[02:07:57 - 02:08:14]  So this is sort of when you make the transition from it's working on my laptop to okay, how can I make sure that it's going to now run. 

[02:08:14 - 02:08:15] I know. 

[02:08:16 - 02:08:24] properly everywhere, um, you know, let's say on a server, so you know. 

[02:08:25 - 02:08:36] you may be wondering, well, if it's everything is running fine, you know, and i have all these checks and balances and this and that, you know, why is it that things are going to. 

[02:08:37 - 02:08:43] you know go lopsided when i go to a server and um. 

[02:08:44 - 02:08:50] there's actually a lot of ways that this can go sideways.

[02:08:50 - 02:08:55]  you know, some are mentioned here, like a python version, right?

[02:08:56 - 02:09:03]  there are a lot of the libraries that, you know, would have used.

[02:09:03 - 02:09:07]  there are like, you know, shell variables, like a lot of. 

[02:09:08 - 02:09:10] environment related things, right?

[02:09:10 - 02:09:17]  there's essentially environmental variations, if you will, and um. 

[02:09:19 - 02:09:20] So. 

[02:09:21 - 02:09:23] You know, that that's one issue.

[02:09:24 - 02:09:32]  The other thing, um, like, you know, some of the hidden issues could be the CPU architecture, right?

[02:09:32 - 02:09:46]  Like, you know, um, if you have Apple, you know, versus, you know, it's a non-Apple laptop, which I'm unlucky to have, and it's a Windows, it's terrible. 

[02:09:46 - 02:09:51] um, so you know, those architectures could actually make a difference, right?

[02:09:52 - 02:09:56]  it's again, um, Another hidden difference.

[02:09:57 - 02:10:05]  It could be, you know, when you're talking about GPUs, it could be the, you know, CUDA version, for example.

[02:10:05 - 02:10:08]  So there's a lot of nuances.

[02:10:09 - 02:10:18]  You can imagine that, you know, that could cause this kind of difference between the laptop and. 

[02:10:18 - 02:10:19] Like on a server.

[02:10:20 - 02:10:30]  And so the solution to make sure you know you don't run into all these issues is essentially to create a docker image.

[02:10:31 - 02:10:31]  Okay.

[02:10:32 - 02:10:37]  And what that does, as you will see, you know, in the lab walk through. 

[02:10:38 - 02:10:56] is em, you know, it basically takes the artifacts that you have and all the dependencies, everything like that matters essentially em from the environment em and it kind of. 

[02:10:57 - 02:11:03] creates this image, you can think of image as kind of like a recipe, okay?

[02:11:03 - 02:11:18]  And then, you know, you when you create a container, it it's like looking at that recipe and creating um you know an actual runtime configuration from that recipe, okay?

[02:11:19 - 02:11:21]  So it it's kind of like, you know, the. 

[02:11:22 - 02:11:40] the image is like the blueprint when you want to create you know a house right and then you take that blueprint and so the container is when you're actually building um you know your house based off of that so. 

[02:11:40 - 02:12:00] you know, that that's how you kind of make sure that, you know, now when you take your model and everything else around it, when it goes to the server, it's going to run because now it it has, you know, kind of it it's in this container, kind of self-sufficient. 

[02:12:01 - 02:12:03] um environment in a way. 

[02:12:05 - 02:12:08] So that's kind of really important.

[02:12:09 - 02:12:29]  Now with vllm's, there are some things that you know you have to kind of think about because you know obviously vllm's like can have a lot of weights, right? 

[02:12:29 - 02:12:33] ryan and rto and uml and tao, they're all you know like they're in 2 digit billions usually.

[02:12:33 - 02:12:37]  so you know trying to um. 

[02:12:38 - 02:12:47] like put like kind of bake all this gigabytes of weight into the image. 

[02:12:48 - 02:12:52] might be very slow, so um. 

[02:12:54 - 02:12:55] There are ways around it.

[02:12:56 - 02:13:02]  Basically, I'm just pointing it out because, you know, we kind of discuss classical ML and vllm.

[02:13:03 - 02:13:14]  And with vllm, that's one consideration to have because, you know, there are ways like, you know, you could. 

[02:13:14 - 02:13:23] potentially have like you know like safe the weights in some objects or for example um. 

[02:13:24 - 02:13:25] so. 

[02:13:27 - 02:13:33] Okay, now with the docker file in the lab, you will see this.

[02:13:34 - 02:13:38]  I'm kind of going through what you will see by the way in the lab.

[02:13:38 - 02:13:40]  So you, you kind of know.

[02:13:40 - 02:13:44]  And so when I'm walking through, it's more like a reinforcement. 

[02:13:46 - 02:13:55] But you will see that when you, you know, have the docker file, this is basically like you you see a set of steps essentially.

[02:13:56 - 02:14:01]  Um, so that that's kind of what you will see there.

[02:14:01 - 02:14:11]  Um, now, ryan, one important thing is again that you have to be aware of. 

[02:14:13 - 02:14:15] you have to make sure when your. 

[02:14:15 - 02:14:35] running, you know, the container, um, you're creating it, you do it as non-root instead of a root, um, because essentially, um, what containers do, they're sharing the kind of the host machines. 

[02:14:36 - 02:14:38] em operating system.

[02:14:38 - 02:14:48]  And so if you run it as root, you're like kind of taking all those root privileges, if you will, into your containers.

[02:14:48 - 02:14:51]  And it it's a huge security risk.

[02:14:52 - 02:15:01]  So it's important to kind of run it as non-root so that em you you kind of. 

[02:15:01 - 02:15:04] try to limit um. 

[02:15:05 - 02:15:12] the damage if there is like if an attack hero actually manages to somehow compromise your application. 

[02:15:15 - 02:15:15] Okay. 

[02:15:16 - 02:15:35] Now, um, the nice thing, you know, about kind of doing this uh image and then, you know, containerizing is that you're able to essentially like, you know, you have this model, right, with its fingerprint.

[02:15:35 - 02:15:40]  And the only thing that changes is basically the environment, right?

[02:15:40 - 02:15:42]  So you could have a. 

[02:15:42 - 02:15:47] A depth stage, just like the development, then you have a lot of companies.

[02:15:48 - 02:15:50]  Obviously, you have staging and then production.

[02:15:51 - 02:16:04]  So you know that what happens is that you know what was really just changing is your environment and you know everything else is essentially. 

[02:16:04 - 02:16:17] built once and you're kind of using it everywhere okay, so that's the nice thing about you know these images is that um. 

[02:16:18 - 02:16:22] You know, you you're essentially able to do this.

[02:16:22 - 02:16:37]  Now, one thing um that you kind of have to be mindful of um is when you're like, you know, um deploying same new code, uh new images.

[02:16:38 - 02:16:43]  Um, like if you have multiple servers, um. 

[02:16:44 - 02:16:50] It it's actually making like the changes, making it the new image, making it to all the servers.

[02:16:50 - 02:17:03]  Uh, so again, like a data point to tell you that these things have real business impact in um 2012 night capital um. 

[02:17:04 - 02:17:17] they they deployed you know some new code and they had 8 servers now the during the deployment um 7 out of 8 got the new code one. 

[02:17:18 - 02:17:37] was still running the old code and because of, you know, the changes and whatnot, for the 45 minutes that, you know, that server hadn't updated with the new code, they actually lost about 440 million dollars.

[02:17:37 - 02:17:38]  Okay?

[02:17:39 - 02:17:43]  So this, this is why it's kind of. 

[02:17:44 - 02:17:52] important that you know you just when you're kind of pushing new code, new images out, you. 

[02:17:52 - 02:17:57] kind of make sure that all the servers are like kind of. 

[02:17:59 - 02:18:04] At the same time, like they pick up the change, they're like working with it, all of these things.

[02:18:04 - 02:18:10]  So you don't have some unfortunate loss like night capital. 

[02:18:15 - 02:18:17] okay now um. 

[02:18:19 - 02:18:20] this is kind of. 

[02:18:21 - 02:18:22] um. 

[02:18:23 - 02:18:25] liveliness um. 

[02:18:26 - 02:18:29] and readiness, if you will, difference.

[02:18:29 - 02:18:34]  and, you know, these are the more like the reliability things.

[02:18:36 - 02:18:42]  you know, as you know, when we have a larger model like with llms, it does take some time to load.

[02:18:42 - 02:18:43]  okay.

[02:18:43 - 02:18:46]  so when you're doing this kind of. 

[02:18:47 - 02:18:51] liveliness check or help check um. 

[02:18:52 - 02:18:59] You need to make sure you account for, you know, that startup, um, like kind of warming up window, if you will.

[02:18:59 - 02:19:05]  Um, and you don't just restart, um, assuming that something is stuck.

[02:19:05 - 02:19:09]  Um, that that's an important thing to, um. 

[02:19:10 - 02:19:22] kind of keep in mind that you know you need to account for some of those things like you know just because you have some time and it takes some time to load. 

[02:19:23 - 02:19:27] you know the container doesn't mean that it's actually not working.

[02:19:27 - 02:19:31]  it might just be you know taking its own sweet time. 

[02:19:32 - 02:19:43] And so that that's one cautionary note about these kind of liveliness.

[02:19:44 - 02:19:59]  And then you have the readiness check, which is what I was actually discussing about the night capital is you want to make sure that the changes. 

[02:19:59 - 02:20:03] The new image has made it to the server has come up.

[02:20:04 - 02:20:08]  And if it hasn't, then you hold the traffic and you don't send any traffic.

[02:20:08 - 02:20:11]  So that's kind of the readiness aspect of it. 

[02:20:13 - 02:20:21] And these, you know, as I said, I'm just gonna have one line about kubernetes because this is week six.

[02:20:21 - 02:20:32]  But basically, a lot of these, you know, restart, triz, like those, the logic of those is what kubernetes handle.

[02:20:32 - 02:20:33]  So. 

[02:20:34 - 02:20:37] All it does, well, it does a lot of stuff.

[02:20:38 - 02:20:45]  I'm oversimplifying, but at a very high level, the kubernetes doesn't change the image you gave it.

[02:20:45 - 02:20:57]  What it does, it kind of does all these, you know, running it, restarting it, scaling it, and all of those things to make sure that, you know, things are relai. 

[02:20:58 - 02:21:01] but you know we're gonna have a whole um. 

[02:21:02 - 02:21:04] class on kubernetes later on. 

[02:21:08 - 02:21:21] Okay, so now we can just close the packaging with you know just the rollback essentially or so this is different than. 

[02:21:22 - 02:21:25] fall back so fall back is you know like if you're. 

[02:21:26 - 02:21:28] Your service is degrading.

[02:21:28 - 02:21:30]  You want to have a graceful degradation.

[02:21:30 - 02:21:43]  But with the rollback, a lot of times is you need to go back to the previous model version to see why something or another has happened.

[02:21:44 - 02:21:46]  Okay, so that's the rollback. 

[02:21:47 - 02:21:57] And you know, since we have that, you know, the fingerprinting of the models, we have our model registry.

[02:21:58 - 02:22:03]  We are able to roll back basically to the previous version. 

[02:22:04 - 02:22:19] So that's really important because you you want to make sure that you roll back to the correct quote unquote state that you were in before and not something that is different. 

[02:22:21 - 02:22:23] okay, um, now. 

[02:22:24 - 02:22:33] we are actually right on time maybe ah we can take um. 

[02:22:34 - 02:22:45] I don't know, four or five minutes break if people want to, um, I don't know, drink water, take a bio break, stretch, um, um, and we come back.

[02:22:45 - 02:22:52]  So I have, um, my time is 7:30, we come back at 7:35, and then I'll do the walkthrough. 

[02:22:53 - 02:22:54] ses worm. 

[02:23:01 - 02:23:01] Okay, good.

[02:23:01 - 02:23:03]  I see a lot of thumbs up.

[02:23:03 - 02:23:05]  So see you in 5 minutes. 

[02:29:51 - 02:29:58] hey, we are back and um there is. 

[02:29:59 - 02:30:02] Let me see how I can do this best with multiple screens.

[02:30:03 - 02:30:16]  So you should have the lab code and basically when you look at it, I gave a zip file, but it basically. 

[02:30:17 - 02:30:20] has three folders.

[02:30:20 - 02:30:28]  So one says before, which is I'm gonna show you in a second, is like the bad version of ask pi.

[02:30:28 - 02:30:31]  This is the one that you never want to ship.

[02:30:31 - 02:30:39]  Then, you know, we kind of go through the other things that we discussed, so like serialized model, create the artifacts.

[02:30:40 - 02:30:40]  We have. 

[02:30:41 - 02:30:46] the app and then you know I will kind of show you. 

[02:30:46 - 02:30:52] uh, you know, all the different components and then, um, create the docker file.

[02:30:52 - 02:31:02]  I already created, uh, the docker file, uh, just because it takes a little bit of time, not a ton, but, um, just to have it.

[02:31:02 - 02:31:11]  um, if you want, uh, to, you know, run it yourself, you can, um, Use the docker desktop.

[02:31:11 - 02:31:18]  That's the one I downloaded for at least my laptop and it seems to work okay.

[02:31:18 - 02:31:19]  So. 

[02:31:20 - 02:31:28] All right, so now the first thing is, as you remember, like this is supposed to be our em.

[02:31:28 - 02:31:30]  Is this big enough for everybody?

[02:31:30 - 02:31:34]  By the way, or should em try to make it bigger. 

[02:31:37 - 02:31:37] oops. 

[02:31:41 - 02:31:44] Okay, I guess it's okay, em. 

[02:31:45 - 02:31:50] So, you know, this is just basically having the API key.

[02:31:50 - 02:31:55]  Obviously, this is not a real one, but this is what you don't want to do, right?

[02:31:55 - 02:31:56]  Hard code anything.

[02:31:57 - 02:32:06]  The second part is, you know, we have basically this main function, which doesn't really work very well. 

[02:32:07 - 02:32:08] em when you want to. 

[02:32:10 - 02:32:11] Have a service, right?

[02:32:11 - 02:32:13]  This is just good for one terminal.

[02:32:14 - 02:32:27]  And as I told you, we kind of have a mock vllm, but needless to say, you can, you know, not in here, but you know, in the app version, you can add your API and. 

[02:32:28 - 02:32:30] actually em. 

[02:32:31 - 02:32:37] figure out like you know how it works with an actual API instead of a mock.

[02:32:38 - 02:32:51]  Now I saw someone was asking, I hope I had answered it in the lecture, but that asked, you know, what is the classify, you know, ask those things.

[02:32:52 - 02:32:58]  Those are basically like here, it's the functions that we call to, you know, ask something.

[02:32:58 - 02:32:59]  So. 

[02:32:59 - 02:33:05] um you will see you know in the API version it's like a classify um. 

[02:33:06 - 02:33:09] I guess the other one is ask those.

[02:33:09 - 02:33:10]  That's what these are. 

[02:33:11 - 02:33:23] Okay, so I already have the environment here and just to kind of show you do not want to type this thing.

[02:33:23 - 02:33:25]  So it is. 

[02:33:27 - 02:33:35] And you have all these commands, by the way, in the run dot md in the same folder.

[02:33:35 - 02:33:37]  So you could run these.

[02:33:38 - 02:33:46]  There's a little bit of, you know, you just have to activate an environment and run pip install requirements, and that's pretty much it.

[02:33:46 - 02:33:47]  Then you. 

[02:33:47 - 02:33:48] would be here. 

[02:33:49 - 02:34:01] Okay, so now you see when I run, you know, this ask pi before we do anything, it does return something obviously, but this is not what we want, right?

[02:34:01 - 02:34:08]  We want to kind of go a step further, obviously, and. 

[02:34:09 - 02:34:10] you know just. 

[02:34:10 - 02:34:17] basically have the right architecture for taking this prototype to production as we discussed.

[02:34:18 - 02:34:27]  So the first thing that we do, and I've already again run this, but I'll show you the command. 

[02:34:28 - 02:34:29] is. 

[02:34:31 - 02:34:35] We run this em, train and serialize.

[02:34:36 - 02:34:45]  So this is basically if you look under the folders, under app packaging and then train and serialize. 

[02:34:46 - 02:34:48] so that's this. 

[02:34:49 - 02:34:51] function here, okay?

[02:34:52 - 02:34:59]  So what this is doing is basically um serializing your um model.

[02:34:59 - 02:35:03]  So you see that it puts out two different files.

[02:35:04 - 02:35:12]  Okay, so there is one, this is one here, Okay, and then there is the metadata that it's writing here.

[02:35:13 - 02:35:24]  Okay, so remember in the lecture, I kind of was discussing that, you know, when you serialize, you have this kind of a fingerprint from the model.

[02:35:24 - 02:35:26]  This this metadata is essentially that.

[02:35:27 - 02:35:33]  Okay, so you see that this digest as the shot 256 right here. 

[02:35:33 - 02:35:34] Okay。

[02:35:34 - 02:35:41] So when you essentially run this command, which I already have, so I won't do it. 

[02:35:44 - 02:35:53] is the end result is that you're going to um actually end up getting this file. 

[02:35:54 - 02:35:58] which is the model v1 meta json.

[02:35:58 - 02:36:01]  so you see this is a metadata.

[02:36:01 - 02:36:03]  so you see there is a model version here.

[02:36:04 - 02:36:06]  there is the path.

[02:36:06 - 02:36:09]  there's a checksum.

[02:36:09 - 02:36:13]  and then, you know, the kind of packaging path that it has. 

[02:36:18 - 02:36:21] and then the second thing, this is the second file that it. 

[02:36:22 - 02:36:23] output.

[02:36:23 - 02:36:25]  so this is kind of like the model information, right?

[02:36:26 - 02:36:28]  we had some very simple stuff, right?

[02:36:28 - 02:36:39]  so um, If you, if we go back here and kind of look, you see that we have these training rules are super simple things.

[02:36:39 - 02:36:43]  It's just for demonstration purposes, but it doesn't change. 

[02:36:44 - 02:36:47] you know the overall outcome.

[02:36:47 - 02:36:55]  so if you had anything that was even more complicated, it would you know basically put that in the json.

[02:36:55 - 02:37:02]  but you can kind of see when it was created, the framework model type model version and so on. 

[02:37:03 - 02:37:09] Okay, so this is what the serialize and train will do for you.

[02:37:09 - 02:37:22]  So this is now we have, you know, the kind of artifacts to that we need essentially to have the model digest and. 

[02:37:22 - 02:37:23] em. 

[02:37:24 - 02:37:29] be able to now with this, we are able to call the model. 

[02:37:30 - 02:37:31] So. 

[02:37:33 - 02:37:37] now i am going to start. 

[02:37:39 - 02:38:02] the service okay so here you can see um it's basically starting the app you can see it um it's kind of giving you information we'll watch for changes in this directory and then you see kind of it's logging the information so this is you know an example of. 

[02:38:02 - 02:38:05] A logging that we discuss, right?

[02:38:05 - 02:38:10]  So like you can see this logging right here, right?

[02:38:11 - 02:38:12]  What it is. 

[02:38:12 - 02:38:17] adr so now if I go. 

[02:38:18 - 02:38:20] and this one. 

[02:38:23 - 02:38:27] em let me clear this with a little less. 

[02:38:28 - 02:38:29] difficult to see.

[02:38:29 - 02:38:33]  So now if I. 

[02:38:33 - 02:38:34] Do. 

[02:38:36 - 02:38:48] And sorry, I'm the reason I'm looking is that Windows PowerShell has like a pain of a command or um curl and it's not running it.

[02:38:48 - 02:38:51]  So basically um. 

[02:38:53 - 02:38:55] if you're on mac, you're okay.

[02:38:55 - 02:38:59]  if not, you just do invoke. 

[02:39:01 - 02:39:04] But tm now of course it doesn't want to come there.

[02:39:04 - 02:39:05]  It is. 

[02:39:05 - 02:39:06] Em, ok. 

[02:39:08 - 02:39:11] It's going to, oh, actually it did work for a change.

[02:39:12 - 02:39:17]  So yeah, you can see that it tried to, you know, call the service.

[02:39:18 - 02:39:20]  It's Acme Enterprise AI.

[02:39:21 - 02:39:23]  There's the model and so on.

[02:39:23 - 02:39:28]  And then on this side, you can see that it got the health.

[02:39:28 - 02:39:30]  You see this slash health.

[02:39:30 - 02:39:32]  So that's essentially the. 

[02:39:33 - 02:39:34] No, come on.

[02:39:35 - 02:39:38]  And the response was 200, okay?

[02:39:38 - 02:39:45]  Okay, so this is an example of a health check that okay, our service is up and running. 

[02:39:46 - 02:39:49] and it kind of gave us some information.

[02:39:49 - 02:39:55]  all right, so now let's look through some of the. 

[02:39:55 - 02:39:57] Other components that we have.

[02:39:58 - 02:40:01]  So we have, you know, the config files.

[02:40:01 - 02:40:12]  So remember, this is kind of the configuration that, you know, we essentially took out of the ask dot pi, right?

[02:40:12 - 02:40:17]  All the things that should be taken out and shouldn't be hard-coded to some extent. 

[02:40:18 - 02:40:26] So, you know, you can see like, you know, the app name, the environment, you know, all of these information.

[02:40:27 - 02:40:36]  The vllm provider, obviously it says mock, but you know, if if you were actually using a real provider, you would put that here. 

[02:40:37 - 02:40:42] so this is you know the config file that we kind of discussed.

[02:40:42 - 02:40:50]  so as you can see, this one doesn't you know have any api key or any secret in it.

[02:40:51 - 02:40:51]  okay. 

[02:40:52 - 02:40:54] The next one is the schema.

[02:40:55 - 02:41:00]  So this is the one that, you know, essentially we have a typed request and response.

[02:41:00 - 02:41:03]  Remember we can do validation, you know.

[02:41:03 - 02:41:18]  So this is essentially saying that, for example, for the ask requests, like the answers, the string request ID is string, there's a model intent, it's a dictionary. 

[02:41:18 - 02:41:23] So you can essentially see that this is kind of doing a type checking.

[02:41:25 - 02:41:35]  Also, for the ask, you can see here, like you can specify that you should at least have one character and maximum 4,000.

[02:41:35 - 02:41:40]  So if you remember, like having these schemas also helps with. 

[02:41:40 - 02:41:45] like, for example, null prompt, like no prompt.

[02:41:45 - 02:41:51]  like you want to catch that, you want to send that, you don't want to send that request.

[02:41:51 - 02:41:54]  so these are where you can put those limits.

[02:41:55 - 02:41:55]  okay.

[02:41:56 - 02:41:58]  then we have the llm. 

[02:42:00 - 02:42:06] ses under the services um if you are looking ses app services lml. 

[02:42:07 - 02:42:18] And so if you look at this one, this is really where the model is kind of living behind your service.

[02:42:19 - 02:42:24]  Okay, so you can see first of all we are logging.

[02:42:24 - 02:42:30]  So this is, you know, sre, the good practice of always making sure we are logging.

[02:42:31 - 02:42:37]  Then we have, you know, our kind of asynchronous that you know we discuss. 

[02:42:39 - 02:42:40] Okay. 

[02:42:43 - 02:42:47] So here is the OpenAI.

[02:42:47 - 02:42:59]  Okay, if you know you actually want to kind of use well for us again, as I said, this is just a mock, but if you want to, you can, you know, change these things here. 

[02:43:01 - 02:43:04] And finally, we have the main.

[02:43:05 - 02:43:08]  So this is again under app main.

[02:43:08 - 02:43:10]  So you can see the folder structure, right?

[02:43:10 - 02:43:15]  So it's like the app and then under the app, we kind of have, you know, all the. 

[02:43:16 - 02:43:19] And parts that we need.

[02:43:19 - 02:43:22]  And then we also have the artifacts.

[02:43:22 - 02:43:27]  So that's where the when we did the serialization of the model, the artifacts went.

[02:43:27 - 02:43:31]  So that's kind of like the logic and the structure. 

[02:43:33 - 02:43:43] Okay, so now we are in main and this is kind of you know fairly simple, um, you know it's not. 

[02:43:44 - 02:43:45] Very complicated.

[02:43:46 - 02:43:51]  So, you know, it's kind of loading the artifact you can see here.

[02:43:52 - 02:43:55]  Okay, then it's adding the request ID.

[02:43:55 - 02:44:03]  So remember, this is important so that we are able to kind of follow the request, you know, as it's kind of going through. 

[02:44:04 - 02:44:06] And at the same time, we are also logging here.

[02:44:06 - 02:44:07]  You see that?

[02:44:07 - 02:44:14]  And this is the part I was saying, like, you know, in the header, you can add the request ID.

[02:44:14 - 02:44:19]  So it kind of adds it as it's going through multiple steps. 

[02:44:20 - 02:44:24] and here is the health check that you know you already saw. 

[02:44:27 - 02:44:32] and then we have um you know the the two tracks right.

[02:44:32 - 02:44:35]  so this classify is. 

[02:44:36 - 02:44:42] You know, for the classical uml, assume you had like a simple classifier, okay?

[02:44:43 - 02:44:52]  And so what you know, this classified does is that, you know, and I'm gonna show you, um, you know, with the commands.

[02:44:52 - 02:44:58]  But basically, uh, I should let me run the command so that it's easier to see it. 

[02:45:06 - 02:45:07] Okay. 

[02:45:08 - 02:45:11] I'm sorry, there's the classified there. 

[02:45:13 - 02:45:19] Okay, so now if I come over here and I do the classify, okay? 

[02:45:22 - 02:45:24] right so. 

[02:45:25 - 02:45:26] You see this invoke method.

[02:45:26 - 02:45:31]  I told you this is because the curl doesn't always work very well here.

[02:45:31 - 02:45:35]  But you see the method says post right here.

[02:45:36 - 02:45:40]  And then this is basically where our um up to here.

[02:45:40 - 02:45:42]  This is where the server is.

[02:45:42 - 02:45:44]  You know, this server that we. 

[02:45:44 - 02:45:45] Brought up.

[02:45:46 - 02:45:52]  And then you have this slash classify and that is this.

[02:45:53 - 02:45:54]  Right here.

[02:45:54 - 02:45:58]  Okay, so you're calling essentially this function, right?

[02:45:58 - 02:46:02]  And what it does it just, you know, puts out something, right? 

[02:46:03 - 02:46:07] so you can see, you know, it's a mock, right?

[02:46:07 - 02:46:13]  so it's just outputting something, but you can essentially see the result, right? 

[02:46:14 - 02:46:17] So that's kind of what those slashes were.

[02:46:17 - 02:46:24]  Now, if I want to call the vllm, which is, you know, the second track, okay?

[02:46:25 - 02:46:26]  I can do the same.

[02:46:27 - 02:46:32]  Essentially, it's kind of the same curl, and the only difference is here.

[02:46:32 - 02:46:35]  So you see, this is now slash ask. 

[02:46:36 - 02:46:45] And if I run this, it kind of returns, you know, some, it says mock GPT, as you can see, because it's a mock.

[02:46:45 - 02:46:53]  But basically what this second invocation did, it it's calling this function.

[02:46:53 - 02:46:56]  So what is getting executed essentially here? 

[02:46:57 - 02:47:02] Okay, so that's what those sla classify, sla ask for.

[02:47:02 - 02:47:06]  So that and this is how we are gonna kind of um. 

[02:47:07 - 02:47:16] Build on this um, kind of examples in each week is you have the classical uml, and then we have the uml. 

[02:47:17 - 02:47:18] Okay。

[02:47:18 - 02:47:24] sre so this is kind of the uh structure um for. 

[02:47:25 - 02:47:31] you know this part now the containerization um. 

[02:47:32 - 02:47:34] as I told you, I've already run it.

[02:47:34 - 02:47:36]  Actually, let me see if I can. 

[02:47:37 - 02:47:37] me.

[02:47:37 - 02:47:41]  I just want to bring in the docker.

[02:47:41 - 02:47:43]  Sorry, just showing you.

[02:47:43 - 02:47:48]  So this is the docker desktop that I have that I'm running.

[02:47:48 - 02:47:55]  So if you want to just, you know, try something out, this has worked well for me. 

[02:47:56 - 02:48:11] saga, so what you need to do, um, again, these are all in the, um, commands and I'm not gonna run it again because as I said, it's gonna take some time. 

[02:48:12 - 02:48:15] But basically, this is the command you would run.

[02:48:16 - 02:48:22]  Okay, so you just say docker build dash t acme week one in here.

[02:48:23 - 02:48:27]  And I don't know if I could, if I still have it now.

[02:48:27 - 02:48:28]  Unfortunately, I don't.

[02:48:29 - 02:48:29]  But. 

[02:48:31 - 02:48:34] you know what, let me actually run this again.

[02:48:34 - 02:48:37]  um, i just want to show you what happens.

[02:48:37 - 02:48:39]  hopefully this is not gonna. 

[02:48:40 - 02:48:41] eye on me. 

[02:48:42 - 02:48:43] Oh. 

[02:48:46 - 02:48:48] this is not a good idea.

[02:48:48 - 02:48:49]  okay, it started.

[02:48:49 - 02:48:59]  so you see when you're building the docker, okay, from that acme week one, all right, you basically see the steps is going through, right?

[02:48:59 - 02:49:04]  so what it's building is this docker file, okay?

[02:49:04 - 02:49:06]  and you will actually see this.

[02:49:06 - 02:49:11]  so when you, you know, when you run it at the end, you're going to actually see a docker file. 

[02:49:12 - 02:49:18] Okay, with this name, and then here I can also show you if I have it up. 

[02:49:23 - 02:49:24] No, sorry, I don't have it up here.

[02:49:24 - 02:49:29]  But anyways, you kind of see all the steps that it's going through, okay?

[02:49:30 - 02:49:37]  And then it basically like there's the manifest, the config, so on and so forth. 

[02:49:38 - 02:49:44] Okay, so this is just basically building the uml docker.

[02:49:44 - 02:49:48]  Okay, now I can run this docker.

[02:49:48 - 02:49:51]  So basically, I can now. 

[02:49:53 - 02:49:58] Again, let me clear this so it's a little less cluttered and you can see.

[02:49:59 - 02:50:02]  So now I can run the docker that I created.

[02:50:03 - 02:50:08]  So instead of, you know, just using. 

[02:50:09 - 02:50:24] the you know the uv corn the way i did it before now i'm just running you know the docker run but you see that essentially it's doing the same thing it's bringing up the application and so on okay now. 

[02:50:24 - 02:50:26] hero on this side. 

[02:50:27 - 02:50:29] if I go back. 

[02:50:29 - 02:50:32] and pink the service. 

[02:50:33 - 02:50:41] Okay, so let me ping it and just so that it's easier to see the response.

[02:50:41 - 02:50:43]  I'm gonna save it.

[02:50:43 - 02:50:55]  Okay, so here what I'm doing is I'm you know, calling that in web request and I'm doing the health check like before, but I'm assigning it to this response.

[02:50:55 - 02:50:57]  So this way it's easier to see. 

[02:50:57 - 02:50:58] um. 

[02:50:59 - 02:51:02] the header okay yes. 

[02:51:02 - 02:51:10] Okay, so now you can kind of see, um, if I do response, whether. 

[02:51:11 - 02:51:13] em em. 

[02:51:14 - 02:51:16] So now there we go.

[02:51:16 - 02:51:17]  So it's easier for you to see.

[02:51:17 - 02:51:19]  This is the header that we have.

[02:51:19 - 02:51:22]  So there is a request ID, okay?

[02:51:22 - 02:51:27]  The content length, content type, okay?

[02:51:27 - 02:51:29]  Date, and what kind of a server, okay?

[02:51:30 - 02:51:34]  And then we can also look at. 

[02:51:34 - 02:51:39] instead of the header, we can look at the content of the response. 

[02:51:40 - 02:51:42] And you can see the contents of status.

[02:51:43 - 02:51:46]  Okay, service is this and so on.

[02:51:46 - 02:51:54]  Okay, so here you could check the model version against, you know, whatever you expected it would be.

[02:51:54 - 02:52:03]  So this is how you could run a health check, you know, if this was a real system and see if it's at least returning what you think it should be returning. 

[02:52:05 - 02:52:05] Okay。

[02:52:06 - 02:52:10] So this is, you know, essentially your docker.

[02:52:12 - 02:52:13]  We can actually do.

[02:52:15 - 02:52:16]  How about we try?

[02:52:17 - 02:52:19]  Let's see if this is willing to work.

[02:52:19 - 02:52:21]  Well, let's try the ask. 

[02:52:23 - 02:52:25] no, that's not. 

[02:52:26 - 02:52:26] Yeah. 

[02:52:27 - 02:52:29] it's okay, it's. 

[02:52:29 - 02:52:31] Going crazy a little bit.

[02:52:32 - 02:52:35]  Alright, so this is um. 

[02:52:36 - 02:52:40] essentially the end of the demo.

[02:52:40 - 02:52:43]  So let me just stop this here as well.

[02:52:44 - 02:52:48]  Um, as I said, you can go through the run.

[02:52:48 - 02:52:52]  Um, While I can actually show you here. 

[02:52:53 - 02:52:54] if ah. 

[02:52:56 - 02:52:56] alright, move it.

[02:52:57 - 02:53:00]  so if you wanna do this, you know. 

[02:53:01 - 02:53:02] your own time.

[02:53:02 - 02:53:05]  this is, you know, the setup.

[02:53:06 - 02:53:09]  and of course, you have to change it to wherever you're putting your things, right?

[02:53:11 - 02:53:20]  and i kind of put, you know, as i said, like the copy item, for example, this is on powershell because that's what i have.

[02:53:20 - 02:53:23]  if you're on mac, linux, you just do a copy. 

[02:53:26 - 02:53:30] um, you know, this is how you can run the wrong example.

[02:53:30 - 02:53:35]  um, then, you know, we did the serialized. 

[02:53:36 - 02:53:43] Run the service, you can call the endpoints, you can see, you know, all the examples that I ran.

[02:53:44 - 02:53:46]  And then this is the Docker.

[02:53:47 - 02:53:49]  These are everything you need here.

[02:53:50 - 02:53:50]  Okay.

[02:53:51 - 02:53:54]  So, and I have some troubleshooting, just. 

[02:53:56 - 02:54:06] In case you run into some issues in this day and age, everybody can ask one of the very helpful elements to troubleshoot for them.

[02:54:07 - 02:54:10]  But you know, it's just a quick thing to have here.

[02:54:10 - 02:54:13]  Okay, so. 

[02:54:13 - 02:54:21] this is the end of the lab mock through and we are actually right on time.

[02:54:21 - 02:54:22]  so. 

[02:54:23 - 02:54:24] em. 

[02:54:26 - 02:54:28] I guess now we can have the questions. 

[02:54:38 - 02:54:40] Hey, Ania, thank you.

[02:54:40 - 02:54:40]  Yes.

[02:54:40 - 02:54:46]  Uh, would you prefer that I type the course or ask just to do what works for you? 

[02:54:47 - 02:54:47] no you can. 

[02:54:47 - 02:54:50]  ask okay ah. 

[02:54:52 - 02:55:00] You talked about feature store and I can see how feature store would be very useful during the training phase.

[02:55:01 - 02:55:07]  What I could not fully grok or understand is the usefulness of feature store during inference phase.

[02:55:07 - 02:55:13]  Would you be able to give a very specific example of what exactly is stored in the feature store. 

[02:55:14 - 02:55:16] How is it implemented?

[02:55:17 - 02:55:22]  Are you thinking of it as a dynamo DB or are you thinking of it as just a config file with flags?

[02:55:22 - 02:55:24]  It is like what I'm studying.

[02:55:24 - 02:55:27]  No, it's more of a, yeah, go ahead. 

[02:55:28 - 02:55:31] What I'm trying to say is more like a dynamo DB.

[02:55:31 - 02:55:35]  So you know, like with classical, you know, ML models, right?

[02:55:35 - 02:55:39]  Like you have a bunch of features that you use for your prediction.

[02:55:39 - 02:55:47]  So essentially, you kind of have those features in, like you're saving them in a feature store. 

[02:55:48 - 02:55:51] Can we take a specific example when you say some of the features, right?

[02:55:51 - 02:55:52]  This is where I'm having a.

[02:55:52 - 02:55:54]  Like. 

[02:55:55 - 02:55:58] I mean, I'm gonna be very like super simple.

[02:55:58 - 02:56:05]  This is probably not something you would have in a feature store, but you know, like if you're trying to predict the price of a house, right?

[02:56:05 - 02:56:07]  It might be the square footage is a feature.

[02:56:07 - 02:56:14]  So like that feature, the square footage is something you would keep in your feature store. 

[02:56:14 - 02:56:21] But obviously in real production systems like, you know, um, like at Amazon, right, for shopping.

[02:56:22 - 02:56:25]  First, they have a lot of different models.

[02:56:25 - 02:56:28]  Second, each model has its own set of features.

[02:56:29 - 02:56:46]  Um, and a lot of times they get updated, like some of them need to be recalculated based on, um, For example, a simple one might be like, what, how many items did this user purchase in the last week, right?

[02:56:47 - 02:56:50]  That may be a feature that they use for prediction.

[02:56:50 - 02:56:53]  So that has to get updated, right?

[02:56:53 - 02:56:55]  Like regular interval.

[02:56:55 - 02:56:59]  So that some, that's a feature that goes into the feature store. 

[02:57:00 - 02:57:05] Okay, so this is some data which is used by the model real time.

[02:57:06 - 02:57:11]  So this is equivalent to a tool usage or rag read in vllm, right?

[02:57:12 - 02:57:21]  Because where i was struggling was once you have a model and the weights done, it should not need anything else to really do the calculation, right?

[02:57:21 - 02:57:31]  But sounds like when you talk about number of items that the user purchased, This is basically a tool output if I want to equate to an element.

[02:57:32 - 02:57:33]  I see.

[02:57:33 - 02:57:35]  Okay, I understand your question.

[02:57:35 - 02:57:39]  So the weights of the model, let's just take like a linear model, right?

[02:57:39 - 02:57:41]  That's the simplest case.

[02:57:41 - 02:57:44]  So you know, you have like. 

[02:57:44 - 02:57:48] I don't know beta one plus beta two times x, right?

[02:57:48 - 02:57:50]  That's your linear regression.

[02:57:50 - 02:57:56]  So the weight of the model is beta one and beta two, but that x is the feature, right?

[02:57:57 - 02:58:03]  So when you want to make a prediction, let's say this was actually that price prediction for a house, right? 

[02:58:04 - 02:58:08] Let's say you train your model, you've gotten some, you know. 

[02:58:09 - 02:58:11] coefficients for beta one and beta two.

[02:58:11 - 02:58:17]  Now when you want to make a prediction for a new house, you get the square footage for this new house.

[02:58:17 - 02:58:18]  That's the feature.

[02:58:19 - 02:58:23]  And then you multiply that by, you know, the weights that you have.

[02:58:23 - 02:58:27]  So that's what the feature store is. 

[02:58:29 - 02:58:30] okay, good. 

[02:58:31 - 02:58:32] Thank you.

[02:58:32 - 02:58:33]  Sure.

[02:58:33 - 02:58:36]  Is there an equivalent concept in em?

[02:58:36 - 02:58:38]  I just can't think of one. 

[02:58:40 - 02:58:43] with em em. 

[02:58:45 - 02:58:49] yeah, off top of my head, I can't think of. 

[02:58:52 - 02:58:56] no, but if anybody on the call has anything. 

[02:58:58 - 02:59:01] that they can think of for vllm with feature store.

[02:59:03 - 02:59:06]  Please either drop it in the chat or. 

[02:59:11 - 02:59:13] so prompt wouldn't be a feature.

[02:59:14 - 02:59:19]  um, it, it does go into version like prompt versioning, right?

[02:59:19 - 02:59:29]  so, but you could think of it as equivalent, but it's not necessarily a feature, um, that you would keep. 

[02:59:31 - 02:59:31] Thank you.

[02:59:31 - 02:59:32]  I will go back to the Q and A.

[02:59:33 - 02:59:34]  Sam, yeah, no worries.

[02:59:35 - 02:59:46]  Actually, I just saw somebody said the link to the report, the zip file was uploaded in the course material. 

[02:59:48 - 02:59:54] so i don't know if teresa if you have the link that you can drop it in the chat. 

[02:59:56 - 02:59:58] thank you em. 

[02:59:59 - 03:00:05] Yeah, actually, uh, uh, Joel and I hope I didn't mispronounce your name.

[03:00:05 - 03:00:18]  Um, yeah, maybe some of the, I mean, I wouldn't again call it feature per se, but you're right that in a lot of prompts you fill in like, you know, yeah, placeholders you need to fill in with specific items.

[03:00:19 - 03:00:21]  Those are things that you may want to. 

[03:00:22 - 03:00:24] keep in a quote unquote feature store. 

[03:00:34 - 03:00:35] Okay, if nobody has.

[03:00:36 - 03:00:41]  Yeah, just to clarify, I think to take your example, just to understand.

[03:00:42 - 03:00:58]  So basically, let's say you have a LLM prompt to predict the price for a house, and then you give like probably more information that this is like the area, zip code, and. 

[03:00:59 - 03:01:01] Like the square footage, like you gave an example.

[03:01:02 - 03:01:11]  So is that a good use case to actually like extract the features from a prompt and store it in the feature store?

[03:01:11 - 03:01:13]  So it's like. 

[03:01:13 - 03:01:14]  someone.

[03:01:15 - 03:01:17]  Yeah, that could be.

[03:01:17 - 03:01:22]  I'm actually trying to see if I can find something visual to. 

[03:01:22 - 03:01:23] Show you. 

[03:01:25 - 03:01:27] Okay, maybe just let let me just share my screen.

[03:01:27 - 03:01:31]  This at least might be a good visual too. 

[03:01:32 - 03:01:33] um. 

[03:01:34 - 03:01:37] so why why not go? 

[03:01:38 - 03:01:39] uh-huh. 

[03:01:40 - 03:01:41] Okay. 

[03:01:42 - 03:01:43] alright, let me move this. 

[03:01:48 - 03:01:48] Here.

[03:01:49 - 03:01:55]  So I mean, this is I just literally ask, give me like an example of a feature store.

[03:01:55 - 03:02:00]  So you see like the feature name, rolling seven days spending, okay?

[03:02:01 - 03:02:03]  Then you have the user ID, feature value.

[03:02:03 - 03:02:06]  So that's like how much they spend as a. 

[03:02:06 - 03:02:13] a certain day, okay, and then the store type, and this could be used to train the model, okay.

[03:02:15 - 03:02:20]  Whereas like for example, you know, this would be. 

[03:02:21 - 03:02:33] If you in real time wanted to see, you know, how much the user spend, you can also query the feature store for this person and see how much they spent today.

[03:02:33 - 03:02:36]  So this is an example of a feature store. 

[03:02:37 - 03:02:38] thank you. 

[03:02:39 - 03:02:39] em. 

[03:02:41 - 03:02:42] So another question, right?

[03:02:42 - 03:02:49]  You were advocating the use of async calls during most of the, if I understood you correctly, during the discussion, right?

[03:02:50 - 03:03:01]  Now, I can understand where if you have a generation task which goes for maybe a minute and above, how a sync would be useful.

[03:03:02 - 03:03:09]  But in a quick request response chatbot kind of scenario, I just could not see the value of async.

[03:03:09 - 03:03:16]  Rather you have to wait for the webhooks or use some sort of request ID to recheck the response from the server, right?

[03:03:16 - 03:03:19]  Which adds a bit of complexity, not huge. 

[03:03:19 - 03:03:30] But sam, so where my mind was, yes, there is a use case for a sync, but it is not default where you should be using a sync, right?

[03:03:31 - 03:03:34]  I just wanted to see your like your input on this one. 

[03:03:36 - 03:03:43] So you have to kind of go back to like, you know, when we created the image, right?

[03:03:44 - 03:03:55]  And the docker, basically, that docker is going to be sitting on different like, you know, servers, like, you know, you can have different clients.

[03:03:55 - 03:04:01]  So the thing is not that like you can't always count on only having. 

[03:04:02 - 03:04:14] you know one client right, so you have to kind of think of it as if you have multiple clients are all using this quote unquote base code right, and then. 

[03:04:15 - 03:04:22] You know, if they do all the retries, everything is synchronized, then it could kind of throw things off.

[03:04:22 - 03:04:31]  That's why you usually want to go for a sync so that, you know, you're like, you don't lock your system down or something. 

[03:04:32 - 03:04:39] I'm not sure I agree though, because the API or methodology you call is different from your Docker image, right?

[03:04:39 - 03:04:42]  A Docker image can support both sync and async call.

[03:04:42 - 03:04:46]  It's not that you lock down a Docker image to only async calls, right?

[03:04:47 - 03:04:48]  Or are you saying that is the case? 

[03:04:49 - 03:04:52] Well, in the code we had it, right?

[03:04:52 - 03:04:54]  Like that, that's how it's getting.

[03:04:55 - 03:04:57]  But is it a best practice is what I'm saying.

[03:04:57 - 03:04:58]  In the codex, I agree with you.

[03:04:58 - 03:05:02]  I wouldn't, I mean, I am not gonna say one is better than the other.

[03:05:02 - 03:05:05]  It really depends on your system and what you're designing.

[03:05:06 - 03:05:18]  Um, I don't, I don't think I made the statement that is the best thing to do, but for this particular example, Um, you know, you, you don't want to have a sink basically.

[03:05:18 - 03:05:20]  So let me replace my question, right?

[03:05:20 - 03:05:23]  When do you recommend sink versus when do you recommend a sink?

[03:05:23 - 03:05:25]  Like let, let me rephrase my question. 

[03:05:26 - 03:05:27] 음. 

[03:05:28 - 03:05:29] when. 

[03:05:32 - 03:05:36] Off top of my head, I actually can't think of any synchronized. 

[03:05:38 - 03:05:43] em, mom and em, do you have anything that you can think of off top of your head? 

[03:05:45 - 03:05:47] Sorry to put you on the spot, but. 

[03:05:50 - 03:05:51] No worries.

[03:05:51 - 03:05:52]  I mean, we can follow up very good.

[03:05:53 - 03:05:58]  I thought I guess one idea is like, oh, you you talked about it like perceived latency, right?

[03:05:59 - 03:06:08]  Like what user will experience is that for chat, obviously, the asking is probably not that good, but like summarization stuff, most of it can be asking, right?

[03:06:08 - 03:06:11]  Or like you just send the document and get a little response back. 

[03:06:12 - 03:06:14] I mean that one is really batch, right?

[03:06:14 - 03:06:17]  I mean that that's a kind of offline thing.

[03:06:17 - 03:06:18]  That's what I'm thinking. 

[03:06:20 - 03:06:21] Sure.

[03:06:21 - 03:06:22]  Go ahead.

[03:06:23 - 03:06:24]  No, no, no, no worries.

[03:06:24 - 03:06:24]  I think that's fine.

[03:06:25 - 03:06:27]  That's a good example, my list, at least.

[03:06:28 - 03:06:31]  The way I would try to think of is one versus many in bad scenarios, right?

[03:06:32 - 03:06:35]  If it is one-off, I would ideally not worry about batch.

[03:06:36 - 03:06:37]  But that's a good one.

[03:06:37 - 03:06:38]  And thank you, Tanya.

[03:06:38 - 03:06:40]  I will again go back to the queue.

[03:06:40 - 03:06:41]  I have a couple of more.

[03:06:41 - 03:06:42]  If nobody comes in, I will come back. 

[03:06:44 - 03:06:44] Okay. 

[03:06:45 - 03:06:50] I guess people can feel free to drop off if they want. 

[03:06:50 - 03:06:53] hld okay, i had a question.

[03:06:53 - 03:06:57]  should i add it into q and a or i can ask right now. 

[03:06:57 - 03:07:01] um sure up to you you can. 

[03:07:03 - 03:07:06] Sure, I think it was mostly about the code example.

[03:07:06 - 03:07:14]  I think it has a lot of like design patterns and best practices practices like having a vllm adapter and things like that.

[03:07:15 - 03:07:31]  I was wondering if you have any opinions or suggestions about frameworks using out of the box frameworks like langchain or langgraph to do this in a standard way, or if you would advise. 

[03:07:32 - 03:07:33] against it. 

[03:07:33 - 03:07:34]  or for it.

[03:07:34 - 03:07:35]  No, definitely.

[03:07:35 - 03:07:40]  I mean, frameworks are a big part, especially with LLMs.

[03:07:40 - 03:07:43]  Like, you know, there are different ones you can choose from.

[03:07:44 - 03:07:46]  You kind of have to think. 

[03:07:47 - 03:07:53] I would say you have to kind of find the right framework to use for your cases.

[03:07:53 - 03:07:56]  Um, and I actually found this.

[03:07:57 - 03:08:08]  I want to see if I can show it to you because on this one, um, let me share my screen so it's a little bit more concrete what i'm trying to say. 

[03:08:11 - 03:08:17] I don't even know where I found this, but I certainly didn't create it.

[03:08:17 - 03:08:24]  I'm not going to take any credit, but I saw this somewhere and I thought it was a kind of a nice way that people had created this.

[03:08:25 - 03:08:31]  But you know, this is, you know, obviously choices of framework and you have other ones too, right?

[03:08:31 - 03:08:42]  But what I mean is based on your use case, figuring out, you know, What makes sense, you can for example see this one, the middle one is vllm, right?

[03:08:43 - 03:08:46]  It's best for high traffic API, for example, right?

[03:08:47 - 03:08:54]  Maximum GPU throughput, whereas SG lang is like good for AI agents and tool loops, right?

[03:08:54 - 03:08:59]  So I would not say, you know, you shouldn't use them.

[03:08:59 - 03:09:01]  I would just say like. 

[03:09:01 - 03:09:09] See which one of the frameworks are best match for you know what your use case and design is. 

[03:09:13 - 03:09:14] em ses ses tm. 

[03:09:15 - 03:09:17] yeah are these em. 

[03:09:20 - 03:09:29] Inference frameworks or are these like I was mostly thinking about as part of like this the software abstraction.

[03:09:29 - 03:09:32]  These are yeah, these are for inference frameworks.

[03:09:32 - 03:09:33]  I was I see.

[03:09:33 - 03:09:38]  I was more I think curious about software abstractions like. 

[03:09:39 - 03:09:44] Basically, LangChain or Vercel has like model agnostic.

[03:09:45 - 03:09:46]  Yeah, you can.

[03:09:46 - 03:09:53]  I actually do like LangChain myself, so I I would not say you shouldn't use it.

[03:09:54 - 03:10:03]  I would the only thing I would say, and this is not about LangChain per se, is like, you know, if you decide to use something, you just need to make sure that. 

[03:10:03 - 03:10:07] the license works for you, your use case. 

[03:10:07 - 03:10:07]  right?

[03:10:08 - 03:10:14]  Yeah, it's mostly like, I think the crux of it is that things are evolving so fast in this space.

[03:10:14 - 03:10:20]  So does like picking a framework become a liability in like production environments, right?

[03:10:20 - 03:10:24]  Where it's harder to change things and frameworks don't keep up.

[03:10:24 - 03:10:27]  So just based on your experience. 

[03:10:29 - 03:10:40] I mean, right now the frameworks I'm dealing with the most are obviously as G Lang and veo, uml, that's kind of like, um, and they don't change obviously much.

[03:10:41 - 03:10:48]  But even with Lang chain, I mean, they do change things and that's. 

[03:10:49 - 03:10:59] I mean, you will run into some of issues with like, you know, APIs maybe or functions being deprecated, but. 

[03:11:00 - 03:11:08] At the same time, you know, sometimes it's just not worth like writing everything from scratch yourself.

[03:11:09 - 03:11:14]  And I personally am a big fan of reusing things whenever possible.

[03:11:15 - 03:11:19]  So I I would go for it. 

[03:11:19 - 03:11:20] em. 

[03:11:20 - 03:11:31] and kind of just try to make sure like you know I put enough guardrails around if something you know gets deprecated or whatnot that you can catch it early enough. 

[03:11:32 - 03:11:34] cool, thank you so much. 

[03:11:35 - 03:11:35] 是。

[03:11:38 - 03:11:39] So I can go myself next.

[03:11:39 - 03:11:40]  So hi, Tanya.

[03:11:40 - 03:11:41]  So and thank you for the session today.

[03:11:41 - 03:11:44]  It was pretty good.

[03:11:44 - 03:11:45]  I liked it.

[03:11:45 - 03:11:50]  So one question I was going through the what to expect for the next sessions.

[03:11:50 - 03:11:55]  So I saw some topics like kv, cash, then attention, etc.

[03:11:55 - 03:11:59]  So for those, we need some good understanding of the transformer architecture itself.

[03:11:59 - 03:12:05]  So would you be helping us, do we helping us to understand that architecture first and then want to do some advanced topics? 

[03:12:06 - 03:12:17] Um, sure, I can make sure that, um, you know, there's at least a few slides that, you know, explain things so that you can, yeah. 

[03:12:18 - 03:12:20] dsh tm. 

[03:12:22 - 03:12:23] um. 

[03:12:26 - 03:12:28] I have a question related to the replatform itself.

[03:12:29 - 03:12:36]  Like, imagine there is an org where we want to build a replatform and. 

[03:12:36 - 03:12:42] and teams bring their models and on board to it when we are working in that space.

[03:12:44 - 03:12:45]  the. 

[03:12:46 - 03:12:47] 呃。

[03:12:48 - 03:12:52] The sheet I'm referring to is 12th one, the presentation one.

[03:12:53 - 03:12:58]  It says there are some components that are they static or they are the moving variables across the model.

[03:12:58 - 03:13:00]  Will that be tailored to a specific model? 

[03:13:02 - 03:13:10] uh so when you're building a platform sorry i i don't know if i quite followed so if you're building a platform. 

[03:13:10 - 03:13:14] In your organization, so people can bring their models to.

[03:13:15 - 03:13:15]  Yes.

[03:13:16 - 03:13:19]  So what's the question there?

[03:13:19 - 03:13:20]  Sorry.

[03:13:20 - 03:13:23]  They bring their models and onboard to our platform.

[03:13:24 - 03:13:39]  When we are building that space, the other things that are other components around the model, like config validation, apgr outs, health checks, will that be a constant one that will be used across models or that should be tailored enough to specific model? 

[03:13:41 - 03:13:59] I would go for the most general, uh, if possible, and then, you know, if there is a real need for something bespoke, then you can change it, because otherwise it's gonna be a nightmare trying to keep track of everything. 

[03:14:00 - 03:14:11] Um, now of course there are, you know, like um software you can use like for model registry and whatnot that make your life easier.

[03:14:11 - 03:14:20]  But if you're kind of building it yourself and it's an internal thing, you you have to think about the maintenance of it. 

[03:14:22 - 03:14:37] Yeah, and on the on the same lens, I observed most of the models that when they come on board, they will be using, they'll be publishing the logs than the traces or the metrics.

[03:14:37 - 03:14:42]  That's when converting the logs to metrics is becoming a challenging and observability space.

[03:14:42 - 03:14:48]  Is that the norm in the AI models emitting its logs, or is it by design? 

[03:14:50 - 03:14:54] that it's hard to get metrics off of the logs. 

[03:14:56 - 03:14:56] It'. 

[03:14:56 - 03:15:01] s generally, it's it's the triz as gives the meaningful metrics like spans, span metrics.

[03:15:02 - 03:15:04]  Those are the auto generated one and the SDK part.

[03:15:04 - 03:15:10]  But when it comes to log, it is heavy and it is it is difficult to to convert them to metrics.

[03:15:10 - 03:15:15]  And and it's it's very resource intensive compared to the spans. 

[03:15:16 - 03:15:22] On the rest API sites or the application sites, we see that most of the metrics are collected through spans.

[03:15:23 - 03:15:30]  But when it comes to this agent space, I see most of these agents are publishing logs than these traces or spans.

[03:15:31 - 03:15:32]  That's where I'm curious about.

[03:15:33 - 03:15:34]  Yeah. 

[03:15:35 - 03:15:38] Yeah, I I see your point.

[03:15:38 - 03:15:47]  And honestly, the agent evaluation by itself is kind of a whole, um, say can of worms.

[03:15:47 - 03:15:48]  Um, okay.

[03:15:49 - 03:15:54]  Yeah, um, because you know, like, um, a lot of times you. 

[03:15:55 - 03:15:57] Like there's a lot going on, right?

[03:15:57 - 03:16:02]  It's not like a software that has like deterministic steps, right?

[03:16:03 - 03:16:08]  Like you know, you may start from the same place and end up in different places.

[03:16:08 - 03:16:11]  So like reproducibility, that's what I'm trying to say.

[03:16:11 - 03:16:13]  It's so much harder with agent. 

[03:16:14 - 03:16:23] kind of ai, so the whole em logging and evaluation for them, it has its own kind of. 

[03:16:23 - 03:16:25] I would say systems.

[03:16:25 - 03:16:36]  It it's definitely a lot more complicated than your good old like you know classical em or like more deterministic stuff. 

[03:16:40 - 03:16:49] because one of the issues is like even with prompts and like just prompting you know llms. 

[03:16:50 - 03:16:56] You don't necessarily even with the same prompt, you don't always get the same exact response.

[03:16:57 - 03:17:01]  There are like slight variations because at the end of the day, they're language models, right?

[03:17:02 - 03:17:04]  It might paraphrase a couple of things.

[03:17:04 - 03:17:09]  So you know, now you can imagine when you have multiple of these as agents. 

[03:17:11 - 03:17:17] What what would you log so that you know exactly what pac the request took, right?

[03:17:17 - 03:17:23]  Because they kind of make decisions based on the context they have.

[03:17:23 - 03:17:31]  So like you need to know enough of the context that went in like so it it I think it actually explodes.

[03:17:31 - 03:17:32]  It's. 

[03:17:32 - 03:17:35] em it's just the nature of the beast. 

[03:17:36 - 03:17:37] Okay. 

[03:17:38 - 03:17:39] em thank you. 

[03:17:40 - 03:17:40] sure. 

[03:17:43 - 03:17:54] Okay, so feel free to put the questions in Q and A on the website as well, and I'll answer.

[03:17:54 - 03:17:55]  And. 

[03:17:56 - 03:17:59] I will see you all in a week.

[03:17:59 - 03:18:14]  And this time I'm gonna also share the labs earlier, um, instead of a, you know, an hour before the session so you, you know, you can set it up and if you want to, you know, kind of follow along, it's easier than today. 

[03:18:15 - 03:18:15] so. 

[03:18:17 - 03:18:18] okay. 

[03:18:19 - 03:18:22] ryan thanks everyone. 

[03:18:23 - 03:18:26] take care and have a good week and weekend.

---

## 笔记来源与原文链接

**来源**：得到大脑（biji）笔记 ｜ **note_id**：1930707994212349760 ｜ **原始笔记**：[https://www.biji.com/note/1930707994212349760](https://www.biji.com/note/1930707994212349760) ｜ **原视频**：[https://b23.tv/KGdOBR3](https://b23.tv/KGdOBR3) ｜ **创建**：2026-12-24 19:32:20 ｜ **导出**：2027-01-01
