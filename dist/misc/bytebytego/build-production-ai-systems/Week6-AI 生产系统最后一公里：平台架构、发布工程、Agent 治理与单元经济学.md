# Week6-AI 生产系统最后一公里：平台架构、发布工程、Agent 治理与单元经济学

### 📑 智能总结

#### 内容信息

- **时长**：约 2 小时 57 分钟
- **内容类型**：课程讲座（含 Lab 实操演示）

#### 内容总结

本课为六周课程收官，围绕"从能跑的系统到真正上线的系统"这一最后一公里展开：先以 Acme 系统单机 Docker 崩溃场景引出平台化必要性，讲解 Kubernetes 编排、托管 ML 平台买与建、工作流编排器与 GPU 容量规划；再深入蓝绿/金丝雀发布、SLO 与错误预算、回滚与 on-call 原则；随后讨论 Agent 编排、人在回路、权限继承与"何时不该用 Agent"；最后以单元经济学、持续训练归属和推荐/金融/客服三个真实领域案例收束，并完成金丝雀发布与 Agent 审批的 Lab 演示。

**课程回顾与本周定位**

- **六周知识弧线**：第 1 周从 notebook demo 到生产骨架（prototype），第 2 周数据管道与 **RAG** 质量控制，第 3 周推理基础设施优化（更快更省钱），第 4 周监控（漂移检测与评估门禁），第 5 周认证授权、**RBAC**、guardrails、policy registry 与 prompt registry，第 6 周为"最后一公里"——平台化、安全上线、金丝雀发布与单元经济学。
- **本周四部分结构**：Part 1 平台架构与 Claude ML surfaces；Part 2 发布工程与 on-call 基础；Part 3 Agent 编排、人在回路及"何时不该用 Agent"；Part 4 单元经济学、持续训练，并以 Lab 收尾。
- **课程定位**：讲师称全部材料相当于其 **12 到 13 年**实战经验的浓缩，并强调"只要记住几个要点、知道去哪查"即为收获。

**Acme 单机故障场景：为什么需要平台**

- **故障推演**：假设周二早上仅有单机 Docker 部署，Acme 有 **25,000 名员工**，9:00 集中登录后请求排队，约 **10–12 分钟**后单节点因无备用副本而崩溃，全系统中断。
- **发布失控**：9:30 有人手动拉起备份机并推送 prompt 更新，因无 rollout 计划，**25,000 人**同时看到新版本，若出问题无法限制爆炸半径（blast radius）。
- **四项平台能力**：①平台化运行使单节点故障不拖垮全局；②安全发布（新旧 prompt 流量拆分）；③回滚机制；④工具调用需人类审批门禁（tool use 有副作用）；⑤用真实数字为设计辩护，应对管理层与架构评审。
- **核心结论**：单机"手工照看容器"不可持续，生产必须有平台——节点挂了自动重启、部署变成一次合并而非登机器开 session。

**Kubernetes 与托管平台选型**

- **编排层必要性**：六周叠加后系统含 API、数据摄取管道、向量数据库、embedding 模型等多组件，embedding 模型崩溃时无人手动重启，脚本自动化不现实，故需容器编排层。
- **Kubernetes 心智模型**：不是命令式脚本，而是**协调控制循环（reconciliation control loop）**——你声明期望状态（如"我要 3 个副本"），K8s 通过 readiness/health 探针持续监测，少一个就补一个。
- **托管 K8s 选项**：AWS 的 **EKS**、Google Cloud 的 **GKE**、Azure 的 **AKS**；托管方案负责 control plane，但保留 worker node 与 GPU 调度控制权，是"中间地带"；若想完全托管可用类似 Forte 的方案连 worker node 一并交出。
- **Acme 建议**：选托管 K8s，但 GPU 节点与 ML 作业编排保留细粒度自控，不完全交给托管服务。
- **集群物理分离**：CPU 节点池跑无状态服务（API、cache、router、guardrails），GPU 节点池跑 LLM 服务（如 **vLLM**），容量不足时溢出到托管 API；批处理编排器（夜间文档摄取、重嵌入、重索引、评估门禁、指标监控）也在集群内。

**买 vs 建：托管 ML 平台决策**

- **托管 ML 平台清单**：**SageMaker**、**Azure ML**、**Vertex AI** 等把第 2–4 周手工搭建的四个原语打包——托管训练作业（免管 GPU 集群）、内置 model registry、托管持续训练管道、推理端点自动扩缩。
- **权衡**：付费换速度，少自己造轮子；缺点是成本与可控性。
- **决策法则**：讲师引用（记不清出处）的原则——"**买所有公司都需要的，只建让公司与众不同的**"（buy what every company needs and build only what sets your company apart），工程精力应花在差异化产品上。
- **态度**：承认可为此辩论数小时，但这是值得记住的简单法则。

**工作流编排器与批处理陷阱**

- **cron 的盲区**：示例中 2:00 重嵌入、3:00 评估、周日重训；若 2:10 重嵌入失败，3:00 的 cron 仍会"开心地"跑评估（索引存在但未更新），无人知晓——讲师称这是真实生产常见故障。
- **DAG 的价值**：编排器把脚本变成**有向无环图（DAG）**，每步知道依赖；某 worker 失败只重试该 worker 而非全链路；评估指标（如 **recall at K**）过阈值才替换旧索引，否则保留；修 bug 后可回填（backfill）缺失日期。
- **工具谱系**：**Airflow** 是调度批处理 DAG 的"workhorse"；**Prefect** 轻量、Python 友好；**Dexter** 侧重数据版本与血缘（lineage）；**Kubeflow Pipelines** 原生跑在 K8s 上，适合 GPU 训练与持续训练；**Ray** 不是工作流调度器而是分布式计算，可放在任务内部做并行 embedding 或分布式训练。

**GPU 调度、容量规划与配额现实**

- **taints and tolerations**：CPU/GPU 混池时 K8s 不做区分，可能把 FastAPI 调度到 GPU 机器；用 taint 给 GPU 池"上锁"，只有带匹配 toleration 的 Pod 能进入；代码中 resources 红框表示为一个推理 Pod 预留 **1 块物理 GPU**；默认整卡分配，小模型需共享时复杂度陡增。
- **priority classes**：在线 serving 流量优先级高于离线批作业，容量紧张时可抢占（preempt）批作业保在线。
- **GPU 扩缩慢**：加一个 API Pod 只需几秒，但新 GPU 节点要开 VM、拉镜像、加载模型权重，讲师见过最长 **20 分钟**，顺利也要 **5 分钟**；需按流量模式预热（如 9:00 高峰则 8:30 触发），电商类则按事件（圣诞、Prime Day、母亲节/父亲节、毕业季）提前准备。
- **容量计算实例**：9:00 每秒 **7 个问题**、缓存命中率 **70%**，剩约 2 个问题需模型回答；GPU 吞吐基准 **0.7 请求/秒/GPU**，得 3 块 GPU，加 **30% 余量**共 **4 块 GPU**；30% headroom 常由平台基础设施方设定而非自定。
- **配额现实**：总有人超配额或"聪明地"钻系统空子，需强制 quota 并绑定 priority class，防止离线批作业抢占在线服务。

**发布工程：蓝绿 vs 金丝雀**

- **三种选项**：全量发布（快但出事无法收场）、不发布（不现实）、渐进发布（现代发布工程标准做法）。
- **蓝绿部署**：跑两套全容量相同栈，blue 为线上 prompt A，green 跑 prompt B 并用真实流量观察但不暴露给用户，准备好后整体切换，可回滚到 A；缺点：双栈成本高（尤其 GPU），且切换瞬间仍全量暴露，爆炸半径大；更适合基础设施升级而非 prompt 变更。
- **金丝雀发布**：先路由 **10%**（Acme 即 **2,500 人**）或 5%，爆炸半径小；关键是日志必须打标（tagging）区分两个 prompt 版本，否则审计日志与指标混乱。
- **按用户而非按请求分流**：不能对每个请求掷骰子，否则同一用户可能先见 prompt A 再见 prompt B，行为不一致且指标失真；Lab 中用简单 hash 保证同一人（如某 HR 员工）始终见同一 prompt。

**SLO、错误预算与自动回滚**

- **三个 SLO 信号**：**p95 延迟 < 2 秒**、错误率 **< 1%**、答案 groundedness **≥ 0.9**（抽样答案）。
- **错误预算**：如 **99.9%** 月度可用性 ≈ 每月 **43 分钟**故障额度；预算耗尽（如月中已用完）就冻结一切变更，不发布新功能、不引入额外宕机风险。
- **对比基线原则**：每提升一档流量，SLO 必须与**同一时间窗口、同一流量结构的线上基线**比较，而非上周数字（流量已变）。
- **自动回滚**：groundedness 下降即拒绝发布并自动回滚，不等 on-call 点头；Lab 中 promote 前检查评估分与错误率，任一失败返回 ValueError 不改 prompt；示例中金丝雀失败返回 **409**，仅 **2,500 人**见到 prompt B，其余人免受降质影响；失败案例应加入回归测试包（regression pack）。
- **回滚预案**：回滚脚本必须写好、演练过、on-call 可随时取用；讲师亲历某团队变更触发告警却无任何操作说明，花 **4–5 小时**才找到正确团队，事后还要向高层写长篇解释。

**On-call 基础与事故复盘文化**

- **现实**：告警总在凌晨 **2 点**或周末响起，绝少在周一 11:00；工程师本能是跳进诊断，但正确顺序是**先缓解（mitigation）再诊断**，因为用户仍在受影响。
- **缓解路径**：先粗判是模型、检索还是上游 provider 的问题，缓解后再回看日志、追踪单个受影响用户的 trace 做根因分析。
- **复盘原则**：根因后写学习文档分享给管理层与工程师；**不要玩甩锅游戏**（blame game），目标是组织不再犯同样错误。
- **Amazon 的 on-call 工具**：任何涉及生产的团队（哪怕只提供被依赖的 artifact）都必须有 on-call 排班，内部工具可查 primary/secondary on-call 及有用信息；讲师称在其他公司没见过做得这么干净。

**Agent 编排、人在回路与权限继承**

- **Agent 的价值场景**：Acme 助手答完问题后，用户仍需手动把答案拿去开 Jira ticket；Agent 可代劳这一步，但引入"规划—调工具—校验输入输出"的循环。
- **Planner-Worker 模式**：最直白干净——planner 拆解目标，worker 各司其职（一个搜索、一个总结、一个调 ticket API），比让同一 worker 干三件事更可控；Lab 中把三步计划写死以保证可预测、易测试。
- **硬性上限**：生产 Agent 必须设最大步数、最大 token 花费、实际墙钟超时，防止 Agent"追自己尾巴"死循环。
- **不重造栈**：Agent 只是叠在既有服务（数据管道、检索、认证、推理）之上的编排层，副产品是天然获得审计日志；Agent 行为随环境变化、同一请求未必走相同步骤，故 trace 与审计日志比普通系统重要"**一百倍**"。
- **人在回路的判据**：按**读 vs 写**划分——搜索、总结属读操作，错了后果有限；开 Jira、发邮件、导出工资发票属写操作，有副作用且常不可逆（邮件发出几秒后无法撤回），审批门禁应设在读写边界；类比 ChatGPT 操作本地文件时的授权弹窗。
- **fail-close**：除非得到明确 yes，否则默认拒绝下一步动作；Lab 中用户对建 ticket 说 no，动作即被拒绝并记录在 trace。
- **权限继承陷阱**：若 Agent 用共享账号（如 admin 账号）调工具，会绕过 RBAC——工程师让 Agent"总结 HR 文档并开 ticket"，检索工具跳过过滤，把本应 admin 权限才能看的 **HR 请假政策**（chart confidential）带进 top 3 证据；正确做法是 Agent 携带调用者本人的 token 与授权，不得越权；日志需记录工具参数、调用者身份（做 PII 脱敏，不落真实姓名/会员 ID）、审批人是谁。
- **Agent 继承全部既有要求**：超时、重试、幂等键（idempotency keys）、RBAC、guardrails 全部继承，唯一新增的是更多人类审批门禁。

**何时不该用 Agent 与可靠性数学**

- **可靠性衰减**：单步 **95%** 可靠听起来很好，但 5 步连乘只剩 **77%**（约每 4 次失败 1 次），10 步则跌破 **60% 甚至 50%**。
- **应对**：生产 Agent 计划要短，每步后校验输出，任何不可逆动作前设人类门禁。
- **决策流程**：步骤预先已知 → 确定性工作流，不需要 Agent；单次查询即可完成 → 不需要复杂 Agent；只有**动态多步推理**才真正需要 Agent；确定需要后再问"人在回路设在哪"。

**单元经济学与成本归因**

- **设计评审三件套**：跑模型/持续训练的成本、各部分 owner、架构 trade-off（预判"为什么不用另一种方案"的提问）。
- **成本结构示例**：Acme 月度账单中约 **75%** 是自托管 GPU，**900** 为托管 API 溢出，observability 仅 **20** 美元——优化精力应压在 GPU 推理上，而非可观测性。
- **单元经济学**：Acme 有 **25,000 员工**、每人每天 **5 个问题**，折合每千次请求 **1.51 美元**；把 GPU/小时、存储摊到每千次请求，与 p95 延迟等 SLO 并列，才能做苹果对苹果的架构比较，原始总额无法直接对比。
- **成本归因标签**：每个请求打两个标签——**tenant**（工程/HR/support）与 **feature**（agent、re-embed ingestion 等），才能回答财务/高管的"谁在烧钱"；还能暴露闲置容量（如花 750 美元但 GPU 闲置）。
- **闲置 GPU 案例**：某团队以为 GPU 永远不够、训练作业总被踢，上了监控才发现 GPU 利用率仅 **5%**、**95% 闲置**，实为调度器行为异常，大家互相以为别人在用。

**持续训练的归属与成本风险**

- **owner 必须明确**：训练触发（如攒够 **10,000 条**新训练样本触发重训）必须有真实 owner，出问题能追溯数据发生了什么、门禁与回滚如何。
- **成本可能高于推理**：不该触发时触发重训、或数据已损坏仍跑训练，会烧掉大量 GPU 小时且零 ROI。

**三大真实领域案例**

- **推荐与搜索**：候选池可达 **1,000 万 items**，无法用大模型直接打分，故采用"粗召回 → 多级 re-rank"漏斗，每级模型更强、候选更少，最终 **30 个** item 可交给大 LLM 排序并个性化；即 hybrid retrieval/re-ranking。
- **特征新鲜度胜过模型规模**：几分钟前搜过雪地靴的简单模型，能赢过只能用一天前特征的大模型；特征新鲜度与模型复杂度同等甚至更重要。
- **离线指标只是护栏**：几乎所有推荐系统用 A/B 测试；Google、Meta、LinkedIn、Amazon 有专职统计学家团队构建 A/B 框架；实验跑 1–2 周，多个指标（如财务 uplift）需在 **90% 或 95% 置信度**下过阈值才替换生产模型。
- **反馈回路与探索**：v1 只展示 5 个 item、用户点了其中一个，用这些点击数据训 v2 会强化 v1 的盲区（反事实问题）；标准解法是在推荐之上加一点 exploration，掺入额外 item，降低下一轮训练的偏差；Acme 对应做法是保留一小群员工在旧栈作对照组。
- **金融风控**：覆盖信贷承保（个人/批发/房地产）、保险承保、欺诈检测；必须能辩护并记录每个 accept/reject 决策及所用因子，否则审计不过关会被罚款；高风险场景先跑 **shadow mode**（挑战者模型并行跑真实流量约 **1 个月**，类似 A/A 测试）再切换；公平性检查须持续（模型上线时公平、之后可能漂移），按群体监控错误率；治理文档本身是发布门禁，银行受审查远严于高科技公司；日志需含解释、模型版本、policy 版本，一年后申诉仍可回溯。
- **客服聊天机器人**：极易造成信任崩塌——理想是有引用来源且答案正确；无来源时应说"找不到答案"或声明"未基于来源作答，可能有误"；企业级 RAG 中用户第一投诉通常不是延迟（大家已习惯等待长答案），而是错误答案（无论因信息过时还是幻觉）。
- **真实事故**：某公司（转写为"ddd"）更新系统后聊天机器人开始辱骂客户并批评公司；**Grok** 因未授权 system prompt 变更而泄露自身 system prompt；说明 prompt 变更必须像代码一样过全部检查，不能"改个 config 文件"了事。
- **财务陷阱**：先鼓励多用 token，两个月后财务超预算又全员限流；多轮对话上下文不断增长是成本大头，是否每次都传全部上下文本身值得质疑；缓存命中率下降可能是故障信号（多轮对话本应命中率更高），应放进业务仪表盘监控。
- **上下文膨胀**：Lab 中 top-k=3，若改成 **30**，上下文骤增、延迟上升、推理花费增加。

**收尾要点与 Lab 演示**

- **三个易忘要点**：①LLM 存在"沉默杀手"——离线分数好看、线上随时间退化；②embedding 不能过期，文档变就重嵌入，用 recall at K 守质量；③控制上下文增长。
- **三个常见错误**：未完成安全（认证/授权）就扩规模；Agent 不继承调用者授权、不可逆动作无人类审批；只看离线数字、不建实时业务指标仪表盘。
- **Lab 演示**：用 Docker Desktop（Windows 环境）构建 inference 与 API 两个 Dockerfile，起私有网络并启动服务（由 Docker 拉起 uv corn）；health check 显示未索引、prompt 非 canary；摄取 3 段 sample docs 后提问，答案标注 prompt 版本并附引用，confidential 内容被过滤；以 admin 授权启动金丝雀，10% 流量走 prompt B，评估分通过后 promote 成功（生产版本变 B、旧版为 A）；再以 **0.2** 的坏评估分尝试 promote，被拒并返回 **409**，随后 abort canary 回滚；cost/case study 报告含持续训练、回滚、trade-off 分析与建议；Agent 演示中搜索→总结→建 ticket，用户拒绝审批则 ticket 不创建。
- **结语**：讲师邀大家在 LinkedIn 联系（搜索 Tanya Rusais，唯一结果），祝假期与新年快乐。

### 📅 章节概要

[00:00:00] **课程开场与六周回顾**

讲师欢迎学员进入第 6 周暨课程最后一课，祝贺坚持到底的学员。随后按周回顾知识弧线：第 1 周从 notebook demo 到生产骨架，第 2 周数据管道与 RAG 质量控制，第 3 周推理基础设施优化，第 4 周监控（漂移检测与评估门禁），第 5 周认证授权、RBAC、guardrails、policy/prompt registry。本周定位为"最后一公里"：平台化、安全上线、金丝雀发布与单元经济学。

[00:03:00] **本周四部分议程**

讲师给出当日结构：Part 1 平台架构与 Claude ML surfaces；Part 2 发布工程与 on-call 基础；Part 3 Agent 编排、人在回路及何时不该用 Agent；Part 4 单元经济学、持续训练，最后以 Lab 收尾。并预告时长可能短于两个半小时。

[00:04:30] **Acme 单机崩溃推演：平台缺口的具象化**

以 Acme 系统为例：周二早上仅有单机 Docker，25,000 名员工 9:00 集中登录，请求排队，约 10–12 分钟后单节点因无备用副本崩溃。9:30 有人手动拉起备份机并推送 prompt 更新，因无 rollout 计划，25,000 人同时看到新版本，无法限制爆炸半径。由此引出四项平台能力：平台化运行、安全发布（流量拆分）、回滚机制、工具调用的人类审批门禁，以及用真实数字为设计辩护。

[00:09:20] **Kubernetes 编排与托管选型**

六周叠加后系统含 API、摄取管道、向量库、embedding 模型等多组件，embedding 模型崩溃时无人手动重启，脚本自动化不现实，故需容器编排层。K8s 的心智模型是协调控制循环：声明期望状态（如 3 个副本），通过 readiness/health 探针持续监测并补齐。托管选项包括 AWS EKS、GCP GKE、Azure AKS；托管负责 control plane，保留 worker/GPU 调度控制权，是"中间地带"；Acme 建议选托管 K8s 但保留 GPU 与 ML 作业编排的细粒度控制。集群物理分离为 CPU 池（API、cache、router、guardrails）与 GPU 池（vLLM 服务），容量不足时溢出到托管 API。

[00:19:30] **买 vs 建：托管 ML 平台决策法则**

SageMaker、Azure ML、Vertex AI 把第 2–4 周手工搭建的四个原语打包：托管训练作业、内置 model registry、托管持续训练管道、推理端点自动扩缩。权衡是付费换速度。讲师引用一条记不清出处的法则："买所有公司都需要的，只建让公司与众不同的"，工程精力应花在差异化上。

[00:23:40] **工作流编排器：cron 不够用**

示例中 2:00 重嵌入、3:00 评估、周日重训；若 2:10 重嵌入失败，3:00 的 cron 仍会跑评估（索引存在但未更新），无人知晓。编排器把脚本变成 DAG，每步知道依赖，失败只重试该 worker；评估指标（如 recall at K）过阈值才替换旧索引；修 bug 后可回填缺失日期。工具谱系：Airflow 是批处理 DAG 的 workhorse，Prefect 轻量 Python 友好，Dexter 侧重数据版本与血缘，Kubeflow Pipelines 原生跑 K8s 适合 GPU 训练，Ray 是分布式计算而非调度器，可放在任务内做并行 embedding。

[00:31:20] **GPU 调度、容量规划与配额现实**

CPU/GPU 混池时 K8s 不做区分，用 taints and tolerations 给 GPU 池上锁；代码中 resources 红框表示为一个推理 Pod 预留 1 块物理 GPU；默认整卡分配。priority classes 让在线 serving 可抢占离线批作业。GPU 扩缩慢：加 API Pod 几秒，新 GPU 节点要开 VM、拉镜像、加载权重，讲师见过最长 20 分钟，顺利也要 5 分钟，需按流量模式预热（9:00 高峰则 8:30 触发）或按事件（圣诞、Prime Day）准备。容量计算实例：每秒 7 个问题、缓存命中率 70%，剩约 2 个问题需模型回答；GPU 吞吐 0.7 请求/秒/GPU，得 3 块 GPU，加 30% 余量共 4 块。配额总有人超或钻空子，需强制 quota 并绑定 priority class。

[00:43:00] **发布工程：蓝绿与金丝雀**

三种选项：全量发布（快但出事无法收场）、不发布（不现实）、渐进发布（现代标准）。蓝绿部署跑两套全容量相同栈，green 用真实流量观察 prompt B 但不暴露给用户，准备好后整体切换，可回滚；缺点双栈成本高（尤其 GPU），切换瞬间仍全量暴露，更适合基础设施升级。金丝雀先路由 10%（Acme 即 2,500 人）或 5%，爆炸半径小；关键是日志打标区分两个 prompt 版本。分流必须按用户而非按请求，否则同一用户行为不一致、指标失真；Lab 用简单 hash 保证同一人始终见同一 prompt。

[00:53:30] **SLO、错误预算与自动回滚**

三个 SLO：p95 延迟 < 2 秒、错误率 < 1%、groundedness ≥ 0.9。错误预算：99.9% 月度可用性 ≈ 每月 43 分钟；预算耗尽就冻结变更。每提升一档流量，SLO 必须与同一时间窗口、同一流量结构的线上基线比较，而非上周数字。groundedness 下降即自动回滚，不等 on-call 点头；Lab 中 promote 前检查评估分与错误率，任一失败返回 ValueError；示例金丝雀失败返回 409，仅 2,500 人见到 prompt B；失败案例加入回归测试包。回滚脚本必须写好、演练过、on-call 可随时取用；讲师亲历某团队变更触发告警却无操作说明，花 4–5 小时才找到正确团队，事后向高层写长篇解释。

[01:06:00] **On-call 基础与事故复盘文化**

告警总在凌晨 2 点或周末响起；正确顺序是先缓解再诊断，因为用户仍在受影响。缓解路径：先粗判是模型、检索还是上游 provider 的问题，缓解后再回看日志、追踪单个受影响用户的 trace 做根因。根因后写学习文档分享；不要玩甩锅游戏。Amazon 的 on-call 工具：任何涉及生产的团队都必须有排班，内部工具可查 primary/secondary on-call 及有用信息，讲师称在其他公司没见过做得这么干净。

[01:13:40] **Agent 编排、Planner-Worker 与硬性上限**

Agent 的价值场景：Acme 助手答完问题后用户仍需手动开 Jira ticket，Agent 可代劳，但引入"规划—调工具—校验"循环。Planner-Worker 是最直白干净的模式：planner 拆解目标，worker 各司其职（搜索、总结、调 ticket API），比让同一 worker 干三件事更可控；Lab 把三步计划写死以保证可预测、易测试。生产 Agent 必须设最大步数、最大 token 花费、墙钟超时，防止死循环。Agent 只是叠在既有服务之上的编排层，副产品是天然获得审计日志；Agent 行为随环境变化，trace 与审计日志比普通系统重要"一百倍"。

[01:22:00] **人在回路、fail-close 与权限继承陷阱**

判据按读 vs 写划分：搜索、总结属读，错了后果有限；开 Jira、发邮件、导出工资发票属写，有副作用且常不可逆（邮件发出几秒后无法撤回），审批门禁应设在读写边界；类比 ChatGPT 操作本地文件时的授权弹窗。fail-close：除非得到明确 yes，否则默认拒绝下一步动作；Lab 中用户对建 ticket 说 no，动作即被拒绝并记录在 trace。权限继承陷阱：若 Agent 用共享 admin 账号调工具会绕过 RBAC——工程师让 Agent"总结 HR 文档并开 ticket"，检索工具跳过过滤，把本应 admin 权限才能看的 HR 请假政策带进 top 3 证据；正确做法是 Agent 携带调用者本人的 token 与授权；日志需记录工具参数、调用者身份（做 PII 脱敏）、审批人是谁。Agent 继承全部既有要求：超时、重试、幂等键、RBAC、guardrails，唯一新增的是更多人类审批门禁。

[01:36:20] **何时不该用 Agent 与可靠性数学**

单步 95% 可靠，5 步连乘只剩 77%（约每 4 次失败 1 次），10 步则跌破 60% 甚至 50%。应对：计划要短，每步后校验输出，任何不可逆动作前设人类门禁。决策流程：步骤预先已知 → 确定性工作流，不需要 Agent；单次查询即可完成 → 不需要复杂 Agent；只有动态多步推理才真正需要 Agent；确定需要后再问"人在回路设在哪"。

[01:41:50] **单元经济学与成本归因**

设计评审三件套：跑模型/持续训练的成本、各部分 owner、架构 trade-off。成本结构示例：Acme 月度账单约 75% 是自托管 GPU，900 为托管 API 溢出，observability 仅 20 美元——优化精力应压在 GPU 推理上。单元经济学：25,000 员工、每人每天 5 个问题，折合每千次请求 1.51 美元；把 GPU/小时、存储摊到每千次请求，与 p95 延迟等 SLO 并列，才能做苹果对苹果比较。成本归因标签：每个请求打 tenant（工程/HR/support）与 feature（agent、re-embed ingestion）两个标签，才能回答"谁在烧钱"，还能暴露闲置容量（如花 750 美元但 GPU 闲置）。闲置 GPU 案例：某团队以为 GPU 永远不够，上监控才发现利用率仅 5%、95% 闲置，实为调度器行为异常。

[01:53:00] **持续训练的归属与成本风险**

训练触发（如攒够 10,000 条新训练样本触发重训）必须有真实 owner，出问题能追溯数据发生了什么、门禁与回滚如何。成本可能高于推理：不该触发时触发重训、或数据已损坏仍跑训练，会烧掉大量 GPU 小时且零 ROI。

[01:55:30] **案例一：推荐与搜索**

候选池可达 1,000 万 items，无法用大模型直接打分，故采用"粗召回 → 多级 re-rank"漏斗，每级模型更强、候选更少，最终 30 个 item 可交给大 LLM 排序并个性化；即 hybrid retrieval/re-ranking。特征新鲜度胜过模型规模：几分钟前搜过雪地靴的简单模型，能赢过只能用一天前特征的大模型。离线指标只是护栏：几乎所有推荐系统用 A/B 测试；Google、Meta、LinkedIn、Amazon 有专职统计学家团队构建 A/B 框架；实验跑 1–2 周，多个指标（如财务 uplift）需在 90% 或 95% 置信度下过阈值才替换生产模型。反馈回路与探索：v1 只展示 5 个 item、用户点了其中一个，用这些点击数据训 v2 会强化 v1 的盲区；标准解法是在推荐之上加一点 exploration，掺入额外 item；Acme 对应做法是保留一小群员工在旧栈作对照组。

[02:11:20] **案例二：金融风控**

覆盖信贷承保（个人/批发/房地产）、保险承保、欺诈检测；必须能辩护并记录每个 accept/reject 决策及所用因子，否则审计不过关会被罚款；高风险场景先跑 shadow mode（挑战者模型并行跑真实流量约 1 个月，类似 A/A 测试）再切换；公平性检查须持续（模型上线时公平、之后可能漂移），按群体监控错误率；治理文档本身是发布门禁，银行受审查远严于高科技公司；日志需含解释、模型版本、policy 版本，一年后申诉仍可回溯。

[02:18:40] **案例三：客服聊天机器人**

极易造成信任崩塌——理想是有引用来源且答案正确；无来源时应说"找不到答案"或声明"未基于来源作答，可能有误"；企业级 RAG 中用户第一投诉通常不是延迟（大家已习惯等待长答案），而是错误答案（无论因信息过时还是幻觉）。真实事故：某公司（转写为"ddd"）更新系统后聊天机器人开始辱骂客户并批评公司；Grok 因未授权 system prompt 变更而泄露自身 system prompt；说明 prompt 变更必须像代码一样过全部检查。财务陷阱：先鼓励多用 token，两个月后财务超预算又全员限流；多轮对话上下文不断增长是成本大头，是否每次都传全部上下文本身值得质疑；缓存命中率下降可能是故障信号（多轮对话本应命中率更高），应放进业务仪表盘监控。上下文膨胀：Lab 中 top-k=3，若改成 30，上下文骤增、延迟上升、推理花费增加。

[02:30:00] **收尾要点与三个常见错误**

三个易忘要点：①LLM 存在"沉默杀手"——离线分数好看、线上随时间退化；②embedding 不能过期，文档变就重嵌入，用 recall at K 守质量；③控制上下文增长。三个常见错误：未完成安全（认证/授权）就扩规模；Agent 不继承调用者授权、不可逆动作无人类审批；只看离线数字、不建实时业务指标仪表盘。讲师称全部材料相当于其 12 到 13 年实战经验，并强调"记住几个要点、知道去哪查"即为收获。

[02:37:30] **Lab 演示：Docker、金丝雀发布与 Agent 审批**

用 Docker Desktop（Windows 环境）构建 inference 与 API 两个 Dockerfile，起私有网络并启动服务（由 Docker 拉起 uv corn）；health check 显示未索引、prompt 非 canary；摄取 3 段 sample docs 后提问，答案标注 prompt 版本并附引用，confidential 内容被过滤；以 admin 授权启动金丝雀，10% 流量走 prompt B，评估分通过后 promote 成功（生产版本变 B、旧版为 A）；再以 0.2 的坏评估分尝试 promote，被拒并返回 409，随后 abort canary 回滚；cost/case study 报告含持续训练、回滚、trade-off 分析与建议；Agent 演示中搜索→总结→建 ticket，用户拒绝审批则 ticket 不创建。最后开放提问，讲师邀大家在 LinkedIn 联系（搜索 Tanya Rusais，唯一结果），祝假期与新年快乐。

### ✨ 金句精选

- "买所有公司都需要的，只建让公司与众不同的。" (战略洞见)
- "你给 Kubernetes 的不是命令，而是期望状态——它通过协调控制循环不断把现实拉回期望。" (方法技巧)
- "cron 不知道上游失败了，它会在 3 点开心地跑评估，而没人知道索引根本没更新。" (数据洞察)
- "GPU 扩缩不是几秒的事——我见过最长 20 分钟，顺利也要 5 分钟。" (行业判断)
- "单步 95% 可靠，5 步连乘只剩 77%——大约每 4 次就有 1 次失败。" (数据洞察)
- "Agent 应该携带调用者的 token，而不是一个共享的 admin 账号——否则你精心设计的 RBAC 被一个 prompt 绕过。" (战略洞见)
- "企业 RAG 的第一投诉通常不是延迟，而是错误答案——错误答案就是信任崩塌。" (行业判断)
- "先缓解，再诊断——因为在你诊断的时候，用户还在受苦。" (方法技巧)
- "复盘时不要玩甩锅游戏，目标是组织不再犯同样的错误。" (思考启发)
- "离线指标只是护栏，不是全部故事——几乎所有推荐系统最终都要靠 A/B 测试说话。" (行业判断)

### 💡 关键洞察

- **"最后一公里"的本质是失败模式工程**：讲师用单机崩溃、cron 静默失败、GPU 闲置 95%、Agent 权限绕过四个真实故障串起全课，说明生产化的核心不是加功能，而是系统性地消除"无人知晓的失败"。这比任何架构图都更值得作为设计评审的检查清单。
- **按用户分流是实验有效性的隐形前提**：金丝雀与 A/B 测试若按请求随机分流，同一用户会看到不一致行为，指标也被污染。这个细节在工程实现中极易被忽略，却直接决定实验结论是否可信。
- **权限继承是 Agent 时代最容易被低估的安全漏洞**：共享 admin 账号让 Agent"合法地"绕过 RBAC，而检索工具跳过过滤把机密文档带进证据——这类漏洞只有靠细粒度 trace 才能被发现，说明可观测性在 Agent 场景下从"运维工具"升级为"安全审计工具"。
- **成本归因标签是技术团队的政治护城河**：tenant + feature 双标签不仅优化成本，更能在财务质疑时精确回答"谁在烧钱"，把模糊的预算争论转化为可辩护的数据对话。
- **可靠性数学决定了 Agent 的设计边界**：95% 单步可靠在 5 步后只剩 77%，这解释了为什么生产 Agent 必须短计划、逐步校验、不可逆动作设人类门禁——不是保守，而是数学必然。

---

## 原文（英文字幕，含时间轴）

内容总时长:2小时57分钟

[00:00 - 00:08] So welcome to week 6 and the last session for our course.

[00:10 - 00:20]  Congratulations, you know, you stuck around and I hope you have at least gotten something out of. 

[00:20 - 00:27] you know the um lectures and um what you know you signed up for. 

[00:30 - 00:31] um. 

[00:33 - 00:36] All right, let's move on.

[00:36 - 00:51]  So um going back to you know our week by week kind of arc that you know we have been looking at um essentially you've pretty much come um. 

[00:51 - 00:52] All the way.

[00:52 - 01:09]  So, you know, in first week, we started, you know, from having a demo essentially in a notebook to em, you know, how you put kind of a skeleton em around it so that, you know, you you prepare it em. 

[01:10 - 01:16] p0an actual production system, kind of like putting the prototype in place.

[01:17 - 01:30]  Then uh in week two, we discuss, you know, building our data pipelines, um, you know, the whole rag concept and how we can put quality controls in place for it.

[01:31 - 01:37]  Then in week three, we discuss um essentially the inference um. 

[01:38 - 01:45] infrastructure, you know, this, you know, how you can optimize, um, make things fast and more cost effective.

[01:46 - 01:50]  Then in week 4, um, we added monitoring.

[01:50 - 01:56]  So that was, um, essentially drift detection and all the evaluation gates. 

[01:57 - 02:10] Then last week we discussed, you know, authentication, authorization, role-based access control, guardrails, having a policy registry, prompt registry, all of those things.

[02:11 - 02:28]  And today is kind of the last mile, which is, you know, All that other pieces you need to make sure that you know, you basically put everything you have in a real platform.

[02:28 - 02:30]  It can ship safely.

[02:30 - 02:40]  You know, you have all the kind of canary rollout we discuss and all those things like how do you put it on a real platform?

[02:40 - 02:54]  And then also, Looking at unit economics, um, and three real world use cases, um, That kind of show you how these concepts apply. 

[02:56 - 03:01] All right, so as usual, this is the kind of the breakdown.

[03:03 - 03:06]  I don't know if it's going to be two and a half hours.

[03:07 - 03:08]  Maybe it will be faster.

[03:08 - 03:09]  I'm not sure.

[03:09 - 03:10]  So we'll see.

[03:12 - 03:20]  But basically, the first part is looking at the platform architecture and also. 

[03:20 - 03:22] The claude ml surfaces.

[03:25 - 03:30]  Then in part two, we'll basically look at the release engineering.

[03:30 - 03:35]  We have kind of discussed this, but you know, going into a bit more detail.

[03:36 - 03:40]  As well as, you know, the on-call basics, which I think. 

[03:41 - 03:53] Most everyone is familiar with, but it's always good to remind ourselves of, you know, what is a good on call kind of principles to have.

[03:53 - 04:00]  Then in part 3, we will, you know, discuss the agents, you know, orchestration, human in the loop. 

[04:02 - 04:14] And also when you may not want to use agents because obviously these days agents are the hot kind of commodity, but it doesn't mean you have to always use them.

[04:15 - 04:25]  And then in part four, we look at the unit economics, continuous training, and then we close with the. 

[04:25 - 04:27] life, ah, lab box. 

[04:30 - 04:39] All right, so going back to our Acme system that you know, it has been our running example.

[04:40 - 04:56]  Essentially, let's say, you know, it's Tuesday morning and you only have a single machine docker set up that you know, you wanted to run everything off of that. 

[04:56 - 05:09] Single machine and it's quite likely that that would really fall apart because you know at 9:00 am, a lot of people essentially log into the system.

[05:10 - 05:12]  We have 25,000 employees.

[05:13 - 05:21]  So you know, if they start asking questions, you're going to have a lot of requests coming in and queuing up. 

[05:22 - 05:40] and since we only have one box, you know, um, essentially, it's pretty conceivable that sometime later, 10, 12 minutes later, that single node would fail because essentially there's no spare backup copy.

[05:42 - 05:48]  and essentially, that one node goes down and everything breaks.

[05:50 - 05:51]  and then. 

[05:51 - 06:06] you know, say at 9:30, someone tries to manually bring up the backup machine and, you know, try to push the updates, but since we don't have, you know, any. 

[06:07 - 06:09] real rollout plan.

[06:10 - 06:26]  Um essentially, you know, if you try to um you know, bring up the machine and also push out this prompt update, uh all the employees, 25,000 of them are going to end up seeing this new relai.

[06:27 - 06:33]  And if something is broken, you know, it's not working properly, Everybody sees it.

[06:33 - 06:43]  So there is no way to kind of gate or at least reduce the blast radius.

[06:44 - 06:59]  So this is essentially, you know, this whole, how do you put this on a platform so that, you know, everything is reliable, controllable, automated, you know, there's proper rollback, et cetera. 

[06:59 - 07:07] that's really em the gap right between a working system and one that is actually em. 

[07:08 - 07:09] operating. 

[07:12 - 07:23] All right, so basically everything, you know, that we're gonna look at in this lecture is going to look at, you know, the exact failure, essentially.

[07:24 - 07:36]  So first thing is, you know, we want to run everything on a platform so that if let's say one of the notes is dead or goes down, that's not going to. 

[07:36 - 07:37] take down the entire system. 

[07:39 - 07:48] Second, you know, we want to have a safe release of updates so that you know we don't. 

[07:48 - 07:53] kind of um release something to everybody at once.

[07:53 - 08:03]  And we have kind of a split um of the traffic between, you know, the new prompt versus the old one.

[08:04 - 08:06]  And also we want to um. 

[08:07 - 08:11] Have a rollback mechanism in place as we have discussed.

[08:12 - 08:34]  The third thing is that, you know, if we are going to let our assistant actually use tools, we really need to have some gates in place like human approval gates so that, you know, whatever the agent is going to do is not going to cause a lot of issues. 

[08:34 - 08:37] Because tool use essentially has side effects.

[08:38 - 08:53]  And then the last piece, the fourth one is we need to defend our design essentially this, you know, the platform we are putting together with real numbers, okay?

[08:53 - 09:03]  So we can't just, you know, say, oh, this is because you always end up having to review these, you know, design decisions with. 

[09:03 - 09:15] Ah management other engineers, so you need to have you know real numbers em that you can show em and kind of architectural trade-offs if there are. 

[09:17 - 09:21] right, so in the first part um. 

[09:22 - 09:37] Our kind of goal is to move off of having a single machine, but there's a laptop virtual machine, a single note to an actual production platform.

[09:37 - 09:50]  So you know, we're going to look at essentially kubernetes, you know, when to use managed cloud ML platform versus, you know, building it yourself. 

[09:51 - 10:01] having you know workflow orchestrators that you know can run the jobs for you and then the GPU scheduling and capacity planning. 

[10:04 - 10:18] Alright, so if you know, you think back to, um, say week 1, when we kind of put the prototype in place, we essentially had one fastapi container.

[10:18 - 10:24]  Okay, so if that's all you have, it's kind of simple, right?

[10:24 - 10:26]  You can imagine. 

[10:26 - 10:30] sort of babysitting your container, if you will, by hand.

[10:31 - 10:43]  But you know, if you look at the entire system we have put together, like every week we added more and more services, you know, on top of the skeleton we put together.

[10:43 - 10:46]  So now we have a lot of moving pieces, right?

[10:46 - 10:56]  You have APIs, you have the data ingestion pipeline, We have our vector database for indexing the embeddings. 

[10:57 - 10:59] retrieval, casual, you name it, right?

[11:00 - 11:02]  We have all these, um. 

[11:03 - 11:06] different processes and moving pieces essentially.

[11:07 - 11:19]  So the question is, if you know any of these kind of fail, let's say, you know, your model, the one that you're using to create embeddings, right?

[11:19 - 11:24]  The one, the embeddings that you put in the vector database.

[11:24 - 11:27]  Let's say that model crashes at some point. 

[11:27 - 11:27] Right.

[11:28 - 11:30]  Who is going to restart it?

[11:30 - 11:38]  Because once you have all these different pieces, an engineer obviously can't sit there and just, you know, look at the system.

[11:38 - 11:39]  So. 

[11:40 - 11:51] The question is, how do we essentially ship this thing without zero downtime or say, you know, add more replicas right before.

[11:52 - 11:55]  For example, we know that the traffic is going to spike.

[11:56 - 12:03]  So that's where we need this container orchestration layer because you're not going to be able to just. 

[12:04 - 12:08] Write a you know script and kind of try to automate all of this.

[12:08 - 12:11]  That that's not going to work in reality. 

[12:13 - 12:20] Okay, so that's, you know, where the whole kubernetes concept comes in.

[12:20 - 12:25]  And essentially, what we do here for, you know, our system.

[12:25 - 12:37]  Now, the entire 6 weeks system that we have put together would, for example, be inside one managed kubernetes cluster, okay? 

[12:37 - 12:40] And you know, there are different ones.

[12:41 - 12:48]  You know, Amazon has EKS, that's the managed kubernetes that you can use through Amazon.

[12:48 - 12:50]  Let's say that's what we have here.

[12:50 - 12:58]  Now, one thing you notice here in the diagram is that you actually physically have a separation, right?

[12:58 - 13:01]  On one side, you have your CPU node. 

[13:02 - 13:03] essentially pool.

[13:03 - 13:08]  It's kind of running all the stateless services, right?

[13:08 - 13:13]  Like our API, cache, the router, guardrails, and so on.

[13:14 - 13:18]  And then on the right-hand side, we have our GPU node, right?

[13:19 - 13:25]  And those are essentially for serving the. 

[13:26 - 13:28] hld models that we have.

[13:28 - 13:34]  So it could be, for example, if we use vllm for serving here, okay?

[13:34 - 13:42]  And then we also have this kind of overflow like. 

[13:43 - 13:52] Spilling out, if you will, if if you know, we can't or are dedicated GPU nodes, don't have the capacity.

[13:52 - 14:00]  We kind of provision this, you know, spilling out and overflow through managed API.

[14:00 - 14:01]  Okay.

[14:01 - 14:08]  Now, so this is kind of the separation that we have in our kubernetes cluster and then. 

[14:08 - 14:18] right below this you see you know the kind of a serving here that we have right so you know we have our um. 

[14:19 - 14:20] batch orchestrator.

[14:20 - 14:32]  So that's like, you know, if we have nightly jobs like, um, for example, ingesting new documents, reembedding, reindexing those things, the evaluation gates. 

[14:33 - 14:48] And then, you know, when we discuss continuous training, like let's say we have weekly retraining, or if, you know, for example, we have reached a certain number of, you know, new examples that have come in.

[14:48 - 14:57]  Like, for example, let's say we have 10,000 new training examples that we have gathered that might trigger a retraining.

[14:57 - 14:57]  So. 

[14:58 - 15:02] All of those along with the metrics that we want to monitor.

[15:02 - 15:07]  That's also sitting within this kubernetes cluster. 

[15:10 - 15:11] no um. 

[15:12 - 15:30] If you haven't, you know, seen kubernetes or you haven't had to deal with it, the way you can think of it, like kind of a simplemind model is you can think of it like a reconciliation control loop. 

[15:32 - 15:55] meaning you don't tell kubernetes do this do that right like you know what we are used to in a bash script like writing exactly what should be done so you're not going to tell you know the kubernetes start three containers for me on these three machines okay instead what. 

[15:56 - 16:02] You know, you want to give the kubernetes essentially is the desired state.

[16:02 - 16:06]  So that's what this reconciliation control loop means.

[16:06 - 16:12]  Means you can, for example, tell it, I want to have three replicas, okay? 

[16:13 - 16:17] And then kubernetes constantly monitors.

[16:17 - 16:28]  And if at any point it sees that, you know, instead of 3, let's say it has 2, then it will, you know, bring up a third one, like a replacement for it. 

[16:30 - 16:34] Okay, so like, you know, if something crashes, then the kubernetes restarts it.

[16:35 - 16:41]  So um, and all of this is done through essentially those health checks that we have discussed, right?

[16:41 - 16:55]  It kind of does the readiness health um probes continuously so that, you know, if something um isn't responding, it knows, okay, that the state has changed from what. 

[16:55 - 17:01] the desired state was and I need to restart the ser the service. 

[17:02 - 17:03] 예. 

[17:05 - 17:07] now um. 

[17:07 - 17:13] typically you don't wanna run, you know, the kubernetes yourself um. 

[17:14 - 17:17] Unless you know there is a really good reason for it.

[17:18 - 17:23]  Most of the time people use managed kubernetes.

[17:23 - 17:29]  So as I said, like you know, Amazon has or AWS, I should say, has EKS.

[17:29 - 17:32]  Google Cloud, I believe, is GKE.

[17:32 - 17:34]  Azure has AKS. 

[17:36 - 17:46] So, you know, depending on which one of these em pluto providers you're using, you can, you know, use the managed kubernetes from them. 

[17:47 - 17:51] um and this is really um. 

[17:52 - 18:16] A kind of a good um maybe middle ground uh you can call it because um the claude provider essentially uh takes care of all the control plane stuff for you um but you still have full control over the actual you know worker notes GPU scheduling and you know the kind of the. 

[18:16 - 18:38] broader ecosystem so that um you know if if you want to manage those things yourself you're not really handing that off now that said if you want to even kind of hand that piece off and not deal with it you obviously have that choice so um. 

[18:39 - 18:42] you know there's i think em. 

[18:42 - 18:49] with forte so that you know is essentially that manages everything for you including the worker notes.

[18:49 - 18:53]  so if you kind of want to wash your hands off of. 

[18:53 - 18:56] Dealing with any of that, it can be done.

[18:57 - 19:12]  So for our acme kind of use case, the reasonable thing to do is to, for example, pick the managed kubernetes, but then kind of keep the. 

[19:13 - 19:26] fine grain control for the GPU nodes and you know, um, ML job orchestration, um, ourselves like not giving it completely up to the managed services. 

[19:29 - 19:56] alright, so once you have kubernetes set up, then the next big architectural question is, um, how much you know, um, Of the ML platform, um, do we want to build ourselves on kubernetes, uh, versus, you know, um, basically buying it or paying for it through a cloud provider? 

[19:59 - 20:11] Now, um, you know, needless to say, all the um cloud, you know, providers um also have this bundled ML platform, right?

[20:11 - 20:19]  You know, we have SageMaker, we have uh Azure ML, um Vertex AI, so on and so forth, right?

[20:19 - 20:24]  And um they basically like these um. 

[20:24 - 20:38] Managed ML platforms, what they give you, they kind of package all the things we sort of built by hand from weeks two through four, essentially.

[20:38 - 20:47]  Like you can think of those four primitives that we built each of those weeks, they get packaged into the ML. 

[20:47 - 20:50] um manage uml platform. 

[20:51 - 21:05] ah so you know they you can have your um training jobs like manage training jobs so you don't have to deal with you know the g p u clusters um you know you have the built in model registry so um. 

[21:06 - 21:10] have to deal with yourself um. 

[21:10 - 21:16] then you can, you know, have your managed continuous training pipeline.

[21:16 - 21:23]  And also in terms of the inference, it will deal with, you know, auto scaling, you know, the inference endpoints.

[21:23 - 21:24]  Okay.

[21:24 - 21:25]  And. 

[21:26 - 21:32] The obvious trade off here is that, you know, you use the managed services, you have to pay for it.

[21:32 - 21:42]  But on the positive side, you also don't have to deal with a lot of stuff, which means you can be basically moving much faster, right?

[21:42 - 21:45]  You don't, because you don't have to do everything yourself. 

[21:48 - 21:56] Now, the question is, you know, how do you make a decision between, you know, building versus buying?

[21:57 - 22:03]  And I know that sometimes can turn into more of a religious debate, I feel.

[22:04 - 22:13]  But one rule that I read a long time ago, and I honestly can't remember where, but. 

[22:13 - 22:18] um to me it spoke pretty much um. 

[22:18 - 22:27] The answer was, buy what every company needs and build only what sets your company apart.

[22:27 - 22:29]  Again, I don't know who said that.

[22:29 - 22:33]  I remember reading it and I thought that was a very kind of smart.

[22:34 - 22:36]  It's obvious, but very smart thing to say.

[22:37 - 22:42]  Because there's really no kind of advantage. 

[22:42 - 22:51] or most of the time there isn't a real advantage, you know, building things that you know you can buy.

[22:52 - 23:02]  Like you want to spend your engineering effort where it differentiates your product and sets you apart from your competitors.

[23:02 - 23:04]  So that's kind of the gist of it.

[23:04 - 23:06]  Now I'm sure you know. 

[23:07 - 23:25] We can again have a full debate for hours why it may make sense for your use case to build it, you know, yourself, even though you can pay for it and even though it doesn't differentiate, you know, your company.

[23:26 - 23:28]  But I would say it's a. 

[23:28 - 23:32] Good simple rule to keep in mind, I would say. 

[23:34 - 23:34] alright. 

[23:37 - 23:49] Now, the kind of the kubernetes and the ML platform that's kind of covering the, if you will, the live request serving services.

[23:49 - 23:49]  Okay.

[23:50 - 23:58]  So now the second part essentially of the AI platform is all the offline jobs that we need to run, right?

[23:58 - 24:08]  You know, keeping the models, you know, making sure that in the index ses like in our vector database is fresh and so on. 

[24:11 - 24:12] now, um. 

[24:14 - 24:40] with you know the API the serving API that you know is as I said it's a live kind of service it's up and it has to answer the request um with the bad job you know the job starts it runs does whatever it's supposed to and it exit okay and most of the time you know these kind of like bad jobs offline jobs you know. 

[24:41 - 24:46] engineering teams usually run you know projects right. 

[24:46 - 24:58] Now, one issue could be that, you know, you let let's say, you know, the example on the slide, it says, let's reembed at 2 a.

[24:58 - 25:01] m, run the evaluations at 3 a.

[25:01 - 25:04] m, and then retrain, okay, on Sunday.

[25:04 - 25:13]  Now, if let's say this has worked, but one of these days, um, let's say at 2:10 a.

[25:13 - 25:18] m, um, The reembedding job basically doesn't work.

[25:18 - 25:20]  And this is real.

[25:20 - 25:22]  It's not a made up example.

[25:22 - 25:23]  I've experienced it.

[25:23 - 25:27]  I've seen it, you know, in production services.

[25:27 - 25:33]  I'm sure many of you have also seen it, you know, in your work.

[25:34 - 25:40]  So it's a very common thing that one of these kind of services in. 

[25:40 - 25:46] Like in your chain will essentially error out for some reason, right?

[25:47 - 25:50]  Now, if you have a cron job that doesn't know what happened, right?

[25:50 - 25:52]  So then at 3:00 a.

[25:52 - 26:01] m, it happily goes runs the evaluation job, you know, and it's going to run it just fine because there is an index.

[26:01 - 26:02]  It's just not updated.

[26:03 - 26:05]  And so nobody is going to know. 

[26:06 - 26:08] you know what happened right?

[26:08 - 26:13]  so that's where um the cron job is not enough right?

[26:13 - 26:18]  you basically need to have a better way essentially. 

[26:19 - 26:25] and that's what the workflow orchestrator provides for you.

[26:25 - 26:38]  so it kind of turns those scripts, like things that need to be run, into directed acyclic graph or dag. 

[26:39 - 26:51] Um, so that you know, essentially every step knows what it depends on, so that you know, if something fails, it could retry or say okay, that dependency didn't work.

[26:52 - 26:57]  So you know, if we look at our um acme essentially, um. 

[26:58 - 27:06] rag, uh, refreshed, um, that we just discussed, um, we can see that, you know, for example, at 2:00 a.

[27:06 - 27:23] m, uh, we see that documents changed, uh, then, you know, we have the, um, pan out request so that the embedding, um, you know, gets like for these, uh, documents gets, uh, calculated. 

[27:24 - 27:41] um let's say, you know, one of the worker fails, then, you know, it's the orchestrator would actually automatically retries um so just for that, you know, worker that has crashed, not the entire thing, obviously.

[27:41 - 27:49]  And then once everything has been embedded, then it will, you know, build a new graph and then. 

[27:49 - 27:57] say check uh the evaluation metric for example, you know uh for this we've been using recall at K, right? 

[27:59 - 28:10] And then if that metric passes, you know, whether threshold we have set for it, then you know, it replaces the old index.

[28:10 - 28:13]  Otherwise, it will keep the old one.

[28:13 - 28:13]  Okay.

[28:14 - 28:24]  And essentially, if you know, We say there is a bug and we fix the bug later.

[28:24 - 28:32]  We can always em, you know, go back filled essentially the dates that we didn't have, right?

[28:32 - 28:36]  Then this whole setup makes it much easier to do that. 

[28:40 - 28:42] no um. 

[28:43 - 28:46] when we are you know kind of discussing um. 

[28:48 - 28:51] Kind of this orchestrator.

[28:52 - 29:07]  These are like the names that you typically see coming up and you know, in a lot of architectural reviews, you may hear these as well and they don't necessarily mean the same thing.

[29:07 - 29:11]  So it's kind of good to keep you know that in mind.

[29:12 - 29:13]  So there's. 

[29:13 - 29:19] airflow em which is uh kind of like em the. 

[29:20 - 29:27] workhorse, if you will, for scheduling batch decks.

[29:28 - 29:38]  Then there is the prefect that, you know, if you want something that is kind of lightweight and python based, that's a good one. 

[29:40 - 29:51] There is dexter that essentially helps, you know, models the pipelines you have around the whole versioning.

[29:51 - 30:01]  So, you know, around the data versions so that, you know, it kind of makes it easier to keep track of the lineage.

[30:01 - 30:04]  Essentially provides you with that built-in lineage. 

[30:04 - 30:07] um that we like to have.

[30:07 - 30:10]  Then there is uh cube uh flow. 

[30:11 - 30:12] pipelines.

[30:12 - 30:18]  So that one is native, like it runs natively on kubernetes.

[30:18 - 30:21]  And it's kind of nice in a way.

[30:22 - 30:28]  It's a natural fit if you have GPU training and continuous training that we have discussed. 

[30:29 - 30:36] And then we have ray that is not actually a workflow scheduler.

[30:36 - 30:39]  It's really for distributed computing.

[30:40 - 30:43]  So you can kind of think of it.

[30:44 - 30:55]  You know, once you have your orchestrator that kind of takes care of scheduling, you know, the jobs for you, then you can have ray inside the task. 

[30:56 - 31:05] If, for example, the task requires to have like, you know, distributed training, it could be even for embedding.

[31:05 - 31:11]  You may want to run like multiple parallel embedding processes to make things faster.

[31:12 - 31:15]  So, you know, you can have ray inside the task. 

[31:17 - 31:17] Okay. 

[31:18 - 31:26] Now, let's move on to everybody's favorite topic, which is GPUs.

[31:26 - 31:29]  Or I, for me, it's the least favorite.

[31:29 - 31:38]  I've never enjoyed GPU discussion because there's never enough of it, and there's always a fight over who gets it. 

[31:39 - 31:41] so em. 

[31:42 - 31:47] you know, if you have your cpu and gpu machines essentially in. 

[31:48 - 31:53] the same pool, okay, um, that kubernetes is running on.

[31:54 - 32:07]  If, if both of these, um, like the CPU and GPU machines are undifferentiated, kubernetes is not going to, you know, um, make a distinction for you.

[32:07 - 32:10]  It will just kind of, you know, schedule. 

[32:11 - 32:14] things on the machines without saying oh this is a GPU.

[32:15 - 32:22]  For example, I shouldn't schedule like a fastapi um part on a GPU box.

[32:22 - 32:27]  Okay, uh so to prevent that from happening, um. 

[32:28 - 32:36] We essentially what people do is what's called taints and tolerations.

[32:36 - 32:53]  So you know, tainting is kind of like putting a lock on your GPU pool that says, you know, nobody can touch this unless you, you know, have the right set of keys or the matching keys, for example. 

[32:53 - 32:55] then. 

[32:55 - 33:04] One thing to notice here, you know, on the right hand side in the code, you see the kind of the red box under the resources.

[33:05 - 33:12]  This is essentially telling kubernetes to reserve reserve like one old. 

[33:13 - 33:17] physical gpu for the inference part.

[33:17 - 33:21]  Okay, so that's kind of like earmarking it, if you will. 

[33:23 - 33:30] and also by default kubernetes allocate an entire GPU for a part.

[33:31 - 33:36]  so you know if your models are smaller, you. 

[33:37 - 33:50] would actually try to share, you know, kind of the bandwidth with, say, other processes that require GPU.

[33:50 - 33:54]  But then, you know, things just get more and more complicated from there. 

[33:56 - 33:57] and em. 

[33:58 - 34:15] The other thing is to make sure you have priority classes so that, you know, for example, serving life traffic obviously is more important than, for example, running offline back jobs, right?

[34:15 - 34:16]  So. 

[34:17 - 34:35] By having this priority class, if for whatever reason, you know, the capacity gets tight, you're able to base like use that priority to em, you know, preempt, for example, your offline bad job so that your life serving can run. 

[34:38 - 34:39] Okay. 

[34:40 - 34:54] now, um, another thing to kind of keep in mind in terms of, uh, the operations is that, um, essentially, GPU auto scaling is not fast.

[34:54 - 35:00]  And we sort of have discussed this in previous weeks and alluded to it.

[35:01 - 35:08]  But, you know, just saying that, okay, I want to add, you know, an API pod. 

[35:09 - 35:18] that is you know a few seconds, but if you want a brand new gpu node coming up, that you know um. 

[35:19 - 35:44] provisions a virtual machine like you know gets the container image you know for your model it has to say load all the model weights etc etc that's not going to be a few seconds that's going to take some time and you know depending on the size of the container the weights. 

[35:44 - 35:46] whatever um. 

[35:47 - 35:53] You know, I've actually seen even up to 20 minutes sometimes.

[35:53 - 35:59]  So it's like, if you're lucky, it might be five minutes, but it could even be much longer.

[36:00 - 36:03]  But point being that it's it's not fast, right?

[36:03 - 36:09]  So as we've kind of discussed this, you don't want to wait for the traffic to spike. 

[36:10 - 36:18] until you know you do the auto scaling and you know you kind of em want to have things. 

[36:19 - 36:20] ready in a way.

[36:21 - 36:36]  So, you know, we discussed this kind of trying to have maybe a pre-warm up at some time and figuring out when to kind of trigger the pre-warming up or auto-scaling.

[36:37 - 36:41]  You have to kind of try and look at, you know, the patterns of your traffic.

[36:42 - 36:43]  For example, it. 

[36:43 - 36:45] Here we say, you know, 8:30 a.

[36:46 - 36:46] m.

[36:46 - 36:50]  because let's say we have looked at the traffic and the pattern is at 9 a.

[36:50 - 36:50] m.

[36:50 - 36:54]  when everybody is logging in, we, you know, have a peak.

[36:54 - 36:58]  But for example, let's say you're. 

[36:58 - 36:59] I'm just making things up.

[36:59 - 37:07]  But for Amazon shopping, maybe, you know, the peaks are not necessarily by the hour.

[37:07 - 37:09]  It might be more event-based.

[37:09 - 37:15]  So for example, now that we are getting closer, say, to Christmas, you see a spike in traffic.

[37:15 - 37:25]  So it might be that, you know, if you know you're coming up to an event, whether it's like a prime day, I don't know, mother say, father say, whatever, like. 

[37:25 - 37:36] graduation days, whatever it may be, but you know that you're going to have the spike in your traffic around those events.

[37:36 - 37:38]  You want to be prepared for it.

[37:38 - 37:46]  But the point is that you have to account for the fact that it's going to take time and you need to sort of. 

[37:47 - 37:57] Um, try and uh do the scaling on your essentially on the cute app and um you know not waiting till. 

[37:58 - 38:03] you really need the gpus ready and then try to do the other scale. 

[38:06 - 38:28] Alright, now another thing is that, let's say, you know, you have a very successful, you know, platform, and now everybody else kind of wants to, you know, use your success story, um, and they are also going to need GPUs, right? 

[38:29 - 38:30] and em. 

[38:31 - 38:36] I wish I could say there is enough GPU for everybody in this world, but there isn't.

[38:37 - 38:53]  And so, you know, what happens, again, I've seen this too many times, and I don't, I almost feel like I've seen it once every week, you know, for the last few years.

[38:54 - 39:11]  But, you know, If some researcher, I wouldn't even call it researcher, let's say an engineer, a ML engineer, researcher, whoever, they kick off a big job on a GPU and that kills everything else.

[39:12 - 39:12]  Okay.

[39:13 - 39:30]  And you know, That's why we really have to be cognizant of this, like the capacity planning and kind of try to size the capacity very deliberately.

[39:30 - 39:34]  So, you know, for example, if at 9:00 a.

[39:34 - 39:34] m.

[39:34 - 39:40]  we see these are just numbers here, but let's say we see seven questions per second. 

[39:41 - 39:45] Our cash, you know, hit rate is 70%.

[39:45 - 39:52]  So that essentially leaves us two questions that need to be answered by the model.

[39:53 - 39:53]  Okay.

[39:54 - 39:59]  Then we have this 0.7 requests per second per GPU.

[39:59 - 40:04]  And this is essentially coming this 0.7 from GPU. 

[40:04 - 40:10] Throughput benchmarking, okay, this, this has, this is not the 70% cache hit rate.

[40:11 - 40:20]  Let's say, you know, Our throughput benchmark is 0.7 requests per second per GPU.

[40:20 - 40:29]  So essentially that gives us three GPUs and say we want 30% you know, kind of headroom.

[40:29 - 40:33]  So that is four GPUs for that system.

[40:34 - 40:34]  Okay.

[40:35 - 40:39]  So, you know, we basically need to account for all of these things.

[40:40 - 40:42]  And these are very real calculations.

[40:42 - 40:43]  Again, if. 

[40:43 - 40:48] You have already seen it, you know, at your work.

[40:49 - 40:49]  Great.

[40:49 - 40:53]  If you haven't, I can guarantee you will see it.

[40:54 - 41:01]  You know, you're going to be asked to come up with these numbers to kind of estimate, you know, the capacity.

[41:01 - 41:05]  And also like the 30% headroom, like. 

[41:06 - 41:10] A lot of times those are not even up to you necessarily.

[41:10 - 41:27]  Those are like limits that are set by, you know, like if you're operating within a much bigger infrastructure, it's set, you know, um, say by the other engineers or platform infrastructure owners.

[41:27 - 41:33]  So, um, You just have to know exactly what numbers to use in those cases.

[41:33 - 41:42]  But nonetheless, whatever it is, you have to account for it and also make sure that you know you really enforce kind of the quotas. 

[41:44 - 41:51] and also again making sure that you have priority class um kind of associated with services.

[41:51 - 41:54]  so that you know let's say um. 

[41:54 - 42:15] you you know don't allow an offline bad job uh to kind of preempt the life serving okay um so it's at the end of the day um it's a lot of you know planning kind of accounting water setting. 

[42:15 - 42:28] And no matter how much you do all of these things, there's your guarantee to always end up, you know, getting somebody that either goes over their quota or does something or another or worse yet.

[42:28 - 42:30]  People are very smart.

[42:30 - 42:34]  I've seen this too that they figure out how to game the system.

[42:34 - 42:34]  Okay.

[42:34 - 42:35]  So. 

[42:36 - 42:41] anyways, it's just the realities of using gpus, I guess. 

[42:43 - 42:59] alright, so to kind of, you know, wrap up, um, part one, um, the you know kind of discussing uh what the platform gets for us uh if we don't have a platform right um. 

[43:01 - 43:05] Every kind of deployment becomes really stressful, obviously, right?

[43:05 - 43:08]  Because you have to worry about the restarting of the service.

[43:08 - 43:17]  If something happens, you know, if the node is dead, there is a complete outage and so on and so forth, right?

[43:18 - 43:20]  So it's not sustainable or scalable.

[43:20 - 43:22]  And that's why, you know. 

[43:23 - 43:28] in production, you always need to have a proper platform, okay?

[43:28 - 43:45]  so that, you know, if nodes go down, it automatically gets restarted, you know, um, deployment is a simple merging instead of like having to say as a session to a machine and start a session and so on and so forth. 

[43:47 - 44:05] So with that, let's move to part two, where we are going to now kind of look at how we want to allow the changes to make it to the end users, right?

[44:06 - 44:09]  So we've kind of discussed this. 

[44:09 - 44:12] a few times you know the previous um. 

[44:14 - 44:26] uh weeks, but again, we're going to look at the blue green uh canary traffic splitting, you know, defining the uh sla's rollbacks and so on. 

[44:27 - 44:36] It probably will feel a bit repetitive, but a lot of this stuff is really repetition.

[44:36 - 44:46]  And as I've said many times, you still end up, you know, getting things that happen in production that you're like, well, this was an obvious one.

[44:46 - 44:47]  How did somebody not see it? 

[44:49 - 45:00] All right, so um let's say you know going back to our uh acme system, let's say you know we wanna uh deploy the second prompt, right?

[45:00 - 45:16]  We kind of had this in the previous laps, but let's say prompt B has passed all of our offline evaluations, everything looks good, you know, as well as say the security checks that we discussed last week. 

[45:17 - 45:23] Everything is, you know, at least offline numbers are green, thumbs up, ready to go.

[45:23 - 45:31]  Okay, now how are we going to put this in front of the 25000 employees we have, right?

[45:32 - 45:35]  And obviously there are three options.

[45:36 - 45:37]  One is just. 

[45:38 - 45:41] You know, basically deploy it for everybody.

[45:41 - 45:43]  So they all see it at once.

[45:43 - 45:48]  Obviously, it's fast, but well, what if something goes wrong?

[45:48 - 45:50]  Like some something we don't know, right?

[45:51 - 45:53]  So it's not the best option.

[45:55 - 45:59]  The second one I would say is not even really an option, right?

[45:59 - 46:01]  Like don't ship it.

[46:01 - 46:04]  You wouldn't put a feature out if you didn't want to ship it.

[46:04 - 46:06]  So that's realistically. 

[46:07 - 46:08] not even an option, I would say.

[46:08 - 46:21]  And then the third one is really what everybody does in kind of the modern release engineering, which is sort of doing it gradually.

[46:21 - 46:22]  Okay.

[46:23 - 46:28]  So one is this blue-green deployment.

[46:28 - 46:29]  So. 

[46:29 - 46:36] What you're really doing is you're kind of running 2 identical stacks, okay?

[46:36 - 46:41]  And you're running them full, you know, kind of full capacity.

[46:41 - 46:45]  So blue is em. 

[46:45 - 46:55] the the one like the live traffic on your production prompt which was prompt a and then green is. 

[46:56 - 47:03] essentially running prompt b okay now you kind of you know look at em. 

[47:04 - 47:26] How, you know, the prompt is doing on the traffic, but you're not, you know, like you're not exposing your actual user to it, but you're basically, you know, kind of looking at how prompt is performing on the trap on, you know, the real traffic. 

[47:27 - 47:31] and kind of keep an eye on it.

[47:33 - 47:41]  And when you feel you're ready, everything looks fine, then you can basically. 

[47:41 - 47:44] Flip everybody to use prompt B.

[47:44 - 47:44]  Okay.

[47:45 - 47:53]  Um, and if anything goes wrong, you can always obviously roll back to prompt A.

[47:53 - 48:07]  Now, the issue with this kind of blue-green um deployment is that obviously you're running two full um identical stacks, so cost is higher. 

[48:08 - 48:17] um so if you're using GPU, you're you know obviously using a lot of um money for that um. 

[48:17 - 48:33] And also, you know, the once you like, even when you're feeling confident and you want to kind of flip all your traffic to prompt B, you're still kind of exposing everybody at once.

[48:34 - 48:35]  So. 

[48:35 - 48:38] In a way, your blast radius is still large.

[48:38 - 48:52]  Okay, so usually this kind of deployment is not ideal, like say for the Acme use case, which is like, you know, changing a prompt for, you know, this assistant.

[48:52 - 48:59]  It's typically a better choice when you're doing, you know, kind of infrastructure upgrades. 

[49:00 - 49:11] Um, that sort of makes sense that you know, you would want to once you're comfortable, you would want to move everybody to say the upgraded infrastructure. 

[49:14 - 49:21] Okay, so four things that are more like this prompt release.

[49:21 - 49:28]  That's where you really want to do this canary release, which we'll discuss and we even saw it in the lab.

[49:28 - 49:38]  So instead of moving everybody at once, we are basically say routing 10% or maybe 5% or whatever that percentage is. 

[49:38 - 49:43] So if we do 10% for acne, that's 2500 people.

[49:44 - 49:55]  Um, so you know, it's even if something goes wrong, you're not really like exposing everybody to that issue is the blast radius.

[49:55 - 49:56]  Obviously is uh. 

[49:57 - 50:00] much smaller so. 

[50:01 - 50:22] The only thing, you know, to keep in mind is that, you know, you need to make sure you're tagging exactly like every thing that you're logging because you need to have your audit logs for both kind of prompts.

[50:22 - 50:29]  You need to make sure you're tagging it properly so that, you know, it's clear what version is being. 

[50:30 - 50:43] um, you know, use for that, you know, log, uh, trace, whatever metric is, because without it, things can get really, um, confusing.

[50:44 - 50:44]  Okay. 

[50:45 - 51:07] Now, uh, you will see this, you know, uh, when we go to the lab walkthrough, but you know, if uh you kind of look at the code, you see that we are not um essentially kind of flipping a coin, if you will, or I don't know, throwing a dice um for every request.

[51:07 - 51:08]  Um. 

[51:08 - 51:16] and that's really important, you know, whether you're doing canary release or a b testing, it's um. 

[51:17 - 51:27] really important to keep kind of the user or the unit of the user, if you will, intact.

[51:27 - 51:39]  Okay, because if you just do this split randomly pair requests, then you know it is possible that the same person would ask follow up questions, right?

[51:40 - 51:42]  Or going back to like the. 

[51:43 - 51:47] shopping example or you know, even the ads, right?

[51:47 - 52:02]  Um, like, um, in recommendation system, like if you're looking at the feed, all of these cases, the request itself is, would be multiple requests per user.

[52:02 - 52:08]  So when you're talking about this randomly splitting things, you want to do it. 

[52:08 - 52:11] per user and not by the request.

[52:12 - 52:17]  Otherwise, you know, it's it's going to kind of mess everything up in a way.

[52:18 - 52:22]  Um, because, you know, let let's say going back to our prompt example, right?

[52:22 - 52:33]  If you just did it per request, the same user could get prompt A in one, you know, um, ses and then prompt being the other one.

[52:33 - 52:39]  And that, you know, first of all, from the user's perspective, they get inconsistent behavior.

[52:39 - 52:46]  And also, if you're trying to look at metrics, it also kind of becomes a bit confusing.

[52:46 - 52:47]  Okay.

[52:47 - 52:54]  So that's why here, like, you know, in our lab, we are just doing a simple kind of hash, trying to. 

[52:55 - 53:06] Um, you know, make sure that, um, we kind of allocate, um, by person to, um, um. 

[53:06 - 53:08] What prompt is being used?

[53:08 - 53:20]  Or in this case, like we are doing the canary release, like you know, making sure that for example, this HR person always sees prompt A, for example. 

[53:24 - 53:28] okay now um. 

[53:29 - 53:37] basically splitting the traffic is one side of the coin or half of the story if you will.

[53:39 - 53:44]  the other one is should you even. 

[53:44 - 53:54] kind of open the gate and fully deploy, you know, the say prompt be in our case, or it should just completely be killed. 

[53:56 - 54:04] So that kind of comes from where your SLOs are.

[54:04 - 54:15]  So you know that and usually the ses are the signals that you set from a user perspective.

[54:15 - 54:25]  Like what is it that it could be like the latency or some quality, but it's it's a signal that the users can see or feel. 

[54:25 - 54:35] and so you know, going back to our assistant, we have sort of been looking at actually. 

[54:35 - 54:38] Three signals in a way, three ses.

[54:38 - 54:41]  So we have our p95 latency.

[54:41 - 54:44]  Let's say we want to keep that under two seconds.

[54:45 - 54:52]  The error rate, we want to keep it under one percent, and we want to make sure that the answers are grounded. 

[54:53 - 54:53] Good. 

[54:55 - 55:00] um say at or above point nine um on. 

[55:00 - 55:03] The sample answers we're looking at. 

[55:04 - 55:05] so um. 

[55:06 - 55:17] you know, having these ses, you know, basically what helps you determine if you should, you know, fully open um. 

[55:18 - 55:23] you know the gate or not and also it helps you you know em. 

[55:24 - 55:26] with your error budget, right?

[55:26 - 55:29]  so these error budgets are things that. 

[55:30 - 55:33] every production system has, right?

[55:33 - 55:38]  Like, for example, having 99.9% monthly availability.

[55:39 - 55:49]  So, you know, if that is what you have, that is roughly 43 minutes of failures per month, right?

[55:49 - 55:56]  So you cannot say that, oh, I can just use that entire budget on like one. 

[55:56 - 55:57] failure, right?

[55:58 - 56:08]  usually you want to keep it, hopefully you don't want to use the whole thing, but you know, at least you want to kind of be cognizant that this is over a whole month.

[56:08 - 56:15]  so let's say you've already had an incident and that has taken up some, you know, some of your budget.

[56:16 - 56:19]  so that means that, you know, if. 

[56:20 - 56:33] Your canary release isn't doing well, that that is also going to um you know maybe um cost you another 12 minutes for example a year.

[56:34 - 56:40]  Um and so that only leaves you say 13 minutes um. 

[56:40 - 56:52] and you can maybe in that case, um, keep you know, um, increasing, say, the percentage of traffic that's seeing prompt B.

[56:53 - 57:14]  But once you hit your error budget, meaning you've used all of it, you kind of want to freeze everything and not introduce any changes because let's say you're only halfway through the month and you've already used up your error budget. 

[57:15 - 57:34] You don't want to, you know, release more features or, you know, do anything that could potentially introduce more downtime in your system or, you know, basically take you into a negative. 

[57:35 - 57:35] budget. 

[57:39 - 57:44] alright, so um, you know, going back to um. 

[57:45 - 58:03] Our prompt B, let's say, you know, we kind of step up, we we started at 10 percent, and you know, we can just kind of have this gradual stepping up, and at each step, you know, we look at our SLOs, right?

[58:03 - 58:08]  Like the metrics that we have to see if everything looks okay or not. 

[58:09 - 58:12] Now, one thing that's really important.

[58:12 - 58:19]  And again, it's an obvious point, but you know, it's easy to make these mistakes.

[58:19 - 58:31]  You know, when you have really complex systems is, you know, you want to compare, you know, your SLOs, like when you're looking at these, the. 

[58:32 - 58:41] Stepping up um metrics, you want to compare it to the life baseline in the same time window and traffic you have.

[58:42 - 58:51]  Okay, you don't want to compare it to say last week's numbers because between last week and this week, things have changed between your traffic. 

[58:52 - 58:53] you know, all of these.

[58:53 - 59:04]  so you always want to compare your baseline should be like the life baseline in, you know, the same time window traffic mix that you have. 

[59:06 - 59:14] And you know, look, if we look at the numbers here, you know, for example, at 10%, we are fine.

[59:14 - 59:22]  Um, but you know, let's say, um, groundedness, um, drops, right?

[59:22 - 59:28]  So that failure then means that you don't want to release as we've discussed.

[59:28 - 59:31]  You wanna roll back automatically, obviously. 

[59:32 - 59:39] Um, and then later on, the system can notify, you know, the on-call so that they can look into the issue.

[59:39 - 59:46]  But you don't essentially want the rollback to wait for someone to give it a thumbs up.

[59:47 - 59:47]  Okay. 

[59:50 - 59:59] alright, so now, um, you know, looking at the lab code, you essentially see that, ah, before. 

[01:00:00 - 01:00:12] The promote updates anything right before it updates the production version, like for the prompt, it does, you know, the checks, right?

[01:00:12 - 01:00:17]  It's looking at the evaluation score and also the error rate.

[01:00:18 - 01:00:18]  And. 

[01:00:19 - 01:00:26] You know, if either of these fails, then it, you know, gives a value error and it doesn't change the prompt.

[01:00:26 - 01:00:37]  And so that that's kind of our version of, you know, not allowing the release to go through and kind of rolling back. 

[01:00:38 - 01:00:54] And obviously, you know, um, in production system, um, you know, you're you could potentially have more complex, you know, reasoning evaluations, whatever, um, but. 

[01:00:54 - 01:00:55] the. 

[01:00:56 - 01:01:20] message or the lesson remains that you know you basically want to evaluate you know all the gates against your life baseline and if at each at each step that you kind of like you increase the person of traffic as soon as you know your sla's em. 

[01:01:21 - 01:01:26] are not met, then you want to have essentially the automated rollback. 

[01:01:30 - 01:01:35] Okay, so this is, you know, kind of going back to our example.

[01:01:35 - 01:01:39]  This is kind of how the logic would look, right?

[01:01:39 - 01:01:54]  You know, we start with our prompt at 10 percent, We tried to promote it, it, you know, essentially, uh, failed, and it retain, returned the 409, um, error.

[01:01:55 - 01:02:02]  Um, then we, you know, rolled back and we kept our prompt A, um, in. 

[01:02:03 - 01:02:23] production and so this you know by doing this we essentially only let 2500 people see prompt b and the rest of the population was essentially spared like they didn't have to deal with you know. 

[01:02:23 - 01:02:30] say that a degraded quality or whatever a solo is that is um. 

[01:02:30 - 01:02:37] that is the prompt is not passing, you kind of have really kept um. 

[01:02:38 - 01:02:41] the blast radius small by doing this. 

[01:02:42 - 01:02:43] Okay.

[01:02:44 - 01:03:04]  And also, um, we want to make sure aside from logging everything that I mentioned multiple times is that we also want to make sure uh anything that you know a failure, like all the failed cases, we added into our regression pack as well when it's applicable. 

[01:03:08 - 01:03:13] alright um this again is kind of um. 

[01:03:14 - 01:03:30] A repetitive thing that you know we have already discussed that you do want to make sure like you know you have very clear you know guidelines for rolling back.

[01:03:30 - 01:03:32]  You have tested it.

[01:03:32 - 01:03:37]  You know you have essentially rehearsed it.

[01:03:37 - 01:03:39]  You have very well. 

[01:03:40 - 01:03:43] em written you know em. 

[01:03:44 - 01:03:49] kind of guidelines for the on-call or whoever is responsible.

[01:03:49 - 01:03:54]  So they know exactly what to do if they have to roll back.

[01:03:55 - 01:04:00]  And again, this seems obvious, but. 

[01:04:01 - 01:04:17] like a couple of years ago, I actually got stuck with um you know having to deal with a rollback where there was really no uh explanation of what you were supposed to do.

[01:04:17 - 01:04:18]  So that. 

[01:04:19 - 01:04:40] It because it was you know another team that had put out some change that you know had kind of um broken things in production if you will like you know one of the uh alarms had gone off in terms of the metrics that were um. 

[01:04:40 - 01:04:42] monitoring and. 

[01:04:43 - 01:05:04] I didn't really know what to do because there was no, you know, instructions on what you're supposed to do in that case, which by the time, you know, we finally found, um, you know, the right team and the right, you know, person and all of that, it took like a four or five hour.

[01:05:05 - 01:05:06]  And, um. 

[01:05:07 - 01:05:24] essentially, like, you know, we had to sit down, we as in like the larger team, everybody had to sit down and write a very, you know, long explanation to senior management for why there was no, you know, em. 

[01:05:25 - 01:05:28] process in place, guidelines, etc.

[01:05:28 - 01:05:29]  What had caused the issue?

[01:05:30 - 01:05:31]  When did we notice it?

[01:05:31 - 01:05:36]  Why did this X, Y, and Z, you know, so on and so forth.

[01:05:38 - 01:05:41]  And those are quite painful when you have to go through it.

[01:05:42 - 01:05:47]  So point being that as obvious as it sounds. 

[01:05:47 - 01:06:04] make sure that you know you always have these rollback scripts, you know, well written somewhere that people, the on call can, you know, access so that they can quickly go back to a working version. 

[01:06:07 - 01:06:14] alright um now you know the on call basics which um. 

[01:06:16 - 01:06:17] em. 

[01:06:17 - 01:06:24] yeah i i have p t s d over this thing i think i've mentioned this that you know um. 

[01:06:24 - 01:06:35] As terrible as it sounds, I've actually had the two times or three times, I don't remember, that I got paged for some issue.

[01:06:35 - 01:06:37]  It really was, I don't know, at 2:00 a.

[01:06:37 - 01:06:37] m.

[01:06:38 - 01:06:41]  or some god-awful time on a weekend.

[01:06:42 - 01:06:49]  So, you know, it never happens like Monday at 11:00 a.

[01:06:49 - 01:06:49] m.

[01:06:50 - 01:06:51]  You know, it can be guaranteed.

[01:06:52 - 01:06:57]  So anyways, what are you going to do when that happens?

[01:06:57 - 01:07:07]  Well, first you wake up and you curse the buzzer on your phone for going off until you realize what has happened.

[01:07:08 - 01:07:10]  It's like, oh shoot, you know. 

[01:07:11 - 01:07:13] There is a ses too.

[01:07:13 - 01:07:18]  I need to pull myself together and figure out what to do, right?

[01:07:19 - 01:07:19]  And. 

[01:07:20 - 01:07:34] As engineers, we all are very tempted to like jump into diagnosis and try to figure out what has gone wrong, which is obviously not the right thing to do in production.

[01:07:34 - 01:07:39]  Because you know, while you're trying to figure things out. 

[01:07:39 - 01:07:49] Still your end users are kind of seeing, you know, whether it's a bad answer, whatever the issue is, it's impacting the users.

[01:07:49 - 01:07:50]  Okay.

[01:07:51 - 01:08:00]  So the main thing is, you know, you always want to start, you know, from mitigation and then go into diagnosis.

[01:08:00 - 01:08:10]  So, you know, again, kind of figuring out like what you can do quickly to mitigate the issue.

[01:08:10 - 01:08:25]  and then after that, you know, once things are calm, then you can go into doing a deeper dive in terms of, you know, what really happened.

[01:08:27 - 01:08:29]  And a lot of times it's easier said than done.

[01:08:30 - 01:08:34]  Even mitigation still requires you to do some diagnosis, right?

[01:08:35 - 01:08:51]  But at least what you want to do usually is to try it in a way that you can kind of say, well, Is it likely that say in our ACME assistant, is it the model?

[01:08:51 - 01:08:53]  Could it be the retrieval?

[01:08:53 - 01:08:55]  Is it say. 

[01:08:56 - 01:09:00] upstream provider I'm using or something else, right?

[01:09:01 - 01:09:02]  Um, and. 

[01:09:04 - 01:09:24] hopefully you can at least try us to the point of you know okay this this seems like it's causing it and let's you know see what i can do to mitigate it and once that happens then you know you can go back to your logs and you know um. 

[01:09:24 - 01:09:36] look at say a single user that was, for example, impacted kind of looking at, you know, the traces to try and start your root cause.

[01:09:36 - 01:09:37]  Okay.

[01:09:38 - 01:09:46]  And the other thing, as I said, like, you know, and this was a very standard process.

[01:09:47 - 01:09:49]  I know at Amazon, I'm. 

[01:09:49 - 01:10:15] pretty sure at every other like big corporation is the same that you know when these things happen you once you root cause it you always want to kind of um put a you know put your gather like learnings to you know into some document and um you know either share it with senior management with. 

[01:10:15 - 01:10:22] engineers, whatever, like what is the learning, what went wrong and how we can prevent it from happening, right?

[01:10:23 - 01:10:24]  um but. 

[01:10:25 - 01:10:35] One important thing that I've kind of learned again, one of those things that you think is obvious, but you know, we are all human.

[01:10:35 - 01:10:44]  And when something goes wrong, we, you know, all prefer if the blame doesn't fall on us and we point a finger at other people.

[01:10:44 - 01:10:46]  So if you know, you're ever. 

[01:10:47 - 01:10:58] Um, in one of these meetings where you're discussing, you know, what went wrong, what lessons we learned, don't play the blame game and say, oh, it was that team that did it.

[01:10:58 - 01:11:07]  Because at the end of the day, you kind of want to prevent this from happening and just you don't want it to turn into a blame game.

[01:11:07 - 01:11:14]  you just kind of want to keep a cool head and think about what can we do better as. 

[01:11:15 - 01:11:20] an organization um to not run into the same issue again.

[01:11:20 - 01:11:26]  So I know this is kind of more of a human aspect of it, but um. 

[01:11:27 - 01:11:34] Again, I'm sure we have all seen when you know people start pointing finger at each other in meetings that never ends very well. 

[01:11:37 - 01:11:42] alright, another thing um that um. 

[01:11:43 - 01:11:47] iac actually was very appreciative of em. 

[01:11:48 - 01:11:50] at Amazon and. 

[01:11:51 - 01:12:00] I I wish I could say I've seen it at other places, but I haven't at least in my experience seen it quite as uh cleanly, you know, defined.

[01:12:01 - 01:12:07]  Um, is like, you know, the on call uh schedule for um. 

[01:12:08 - 01:12:27] You know, pretty much every team that even remotely, like even if you don't put something directly in production, but some team that does deal with production uses some feature artifact from your team.

[01:12:28 - 01:12:33]  You know, you're required to have the on call, but having the on call schedule. 

[01:12:33 - 01:12:33] Available.

[01:12:33 - 01:12:35]  It was like just available.

[01:12:35 - 01:12:37]  It was one of the internal tools.

[01:12:39 - 01:12:45]  And you could see exactly like who's on call, like the primary on call and then the secondary on call. 

[01:12:47 - 01:12:50] And I'm again, I'm sure like a lot of high-tech companies have it.

[01:12:50 - 01:12:58]  I'm just saying in my experience, I hadn't seen it quite as nicely done, I have to say, um, as Amazon.

[01:12:58 - 01:13:12]  But it it was very helpful to be able to see like, you know, this is the team, this is their um, you know, primary, this is the secondary, um, you know, and. 

[01:13:12 - 01:13:23] like a lot of times other useful information that you know could help um if you really had to page on call like they had that information.

[01:13:24 - 01:13:24]  So. 

[01:13:25 - 01:13:27] it again, it's kind of. 

[01:13:28 - 01:13:30] helpful to have all those um. 

[01:13:31 - 01:13:35] How logistical things figure out before something goes wrong. 

[01:13:38 - 01:13:38] All right.

[01:13:39 - 01:13:46]  Now moving into more interesting things is essentially the agents.

[01:13:46 - 01:13:46]  Okay.

[01:13:47 - 01:13:55]  So, you know, so far we have kind of discussed that our assistant, you know, reads something, right?

[01:13:55 - 01:14:02]  Like, you know, they try to answer questions and then they, you know, have citation and that's it. 

[01:14:03 - 01:14:08] but you know, let's say we want to give our agent tools, right? 

[01:14:10 - 01:14:14] To do other things besides say just answering question.

[01:14:14 - 01:14:23]  So here, you know, we can kind of look at what are like some of the patterns that you can use.

[01:14:23 - 01:14:27]  You know, when do you want to have a human in the loop? 

[01:14:28 - 01:14:33] and really, when you shouldn't have an agent if you don't need to. 

[01:14:34 - 01:14:35] Okay. 

[01:14:39 - 01:14:40] So. 

[01:14:40 - 01:14:42] let's say you know for. 

[01:14:43 - 01:14:46] Our acme example em. 

[01:14:46 - 01:15:02] You know, one potential use case for actually adding the agent in is, you know, somebody could ask a question and let's say our assistant gets the answer and it gives a good answer.

[01:15:03 - 01:15:12]  But, you know, the person might kind of have to still, you know, do the manual step of taking the answer and trying to file a jira ticket, right? 

[01:15:13 - 01:15:24] And it's kind of nice if you have an agent that can do that for you, like go that extra step so the person doesn't have to do that, right? 

[01:15:26 - 01:15:27] So. 

[01:15:28 - 01:15:36] What is changing now, now that we want to provide, you know, our chatbot with tools, right?

[01:15:36 - 01:15:46]  So instead of just a question coming in, you know, and the lld responds, and you, you know, the chatbot essentially just puts that answer in front of the. 

[01:15:47 - 01:15:53] User, what you have is kind of this loop, right?

[01:15:54 - 01:16:01]  Because you're giving the agent something to do, so it has a goal in a way, right? 

[01:16:02 - 01:16:20] so it has to kind of do the planning, then call the tool, see if the tools inputs and outputs are correct, and kind of continue in that loop essentially until it gets the task done. 

[01:16:21 - 01:16:34] rag now the issue is that when you have these tools, It's not just, oh, well, the answer wasn't great, um, and that's the end of it.

[01:16:35 - 01:16:47]  It, the tools and use, the tool usage does have impact, you know, um, kind of beyond just providing a bad answer.

[01:16:47 - 01:16:49]  And so that's what's. 

[01:16:50 - 01:16:59] in a way I would say scary about agent to some extent um because it kind of has a ripple effect. 

[01:17:00 - 01:17:09] Um, now in terms of the pattern, like obviously, um, I'm sure you can all go look it up.

[01:17:09 - 01:17:13]  But you know, there are different kind of patterns, um. 

[01:17:14 - 01:17:19] that you can have when you're designing agents or agentic systems.

[01:17:20 - 01:17:24]  But kind of this planner worker setup is. 

[01:17:25 - 01:17:47] I would say that most straightforward and cleanest one that you can have because you know the the roles are very um well defined and kind of you know you have this um planner trying to break up the goal into you know these are the steps and components that need to be. 

[01:17:48 - 01:17:49] Um, done.

[01:17:50 - 01:17:57]  And then, um, you know, each of the workers knows exactly what it's supposed to do and does its job.

[01:17:58 - 01:18:06]  It might be, you know, like each, um, each worker only deals with one tool, for example.

[01:18:06 - 01:18:08]  So it's a little bit. 

[01:18:08 - 01:18:13] um more contained if you will so that you know. 

[01:18:14 - 01:18:19] um like you you're not asking the same worker to do three different things.

[01:18:20 - 01:18:29]  so you know, for example, here it says, you know, one worker could do the search, another one can summarize, another one can call say the ticket api.

[01:18:29 - 01:18:30]  okay.

[01:18:31 - 01:18:31]  now. 

[01:18:32 - 01:18:49] You know, in our kind of lab, we have, if you look at the code, we have kind of fixed, you know, the three step plan so that it's predictable and it's easy to test.

[01:18:50 - 01:18:53]  Obviously, in real system with real agents. 

[01:18:54 - 01:18:57] You know, you don't get that predictability.

[01:18:57 - 01:19:01]  So you have more of this dynamic behavior.

[01:19:01 - 01:19:21]  And so what's because of that was really important in production agents is that you want to make sure you have really hard limits on like what is the maximum number of steps that the agent should take, maximum tokens they spend.

[01:19:21 - 01:19:45]  And even like saying, Um, what is the timeout like actual wall clock timeout so that you know if one of the agents kind of goes off tangent and kind of gets really confused chasing his tail, um, it's not you know kind of going in this loop forever and doesn't stop. 

[01:19:46 - 01:19:54] so that's why you kind of want to have these kind of hard limits to get the agent to break out of that loop. 

[01:19:57 - 01:19:59] no um. 

[01:20:00 - 01:20:07] Another important thing about, you know, agent ses and in this case, you know, are kind of um. 

[01:20:08 - 01:20:20] iacme architecture is that we are not really redoing or reinventing the stack, if you will.

[01:20:21 - 01:20:24]  So the agent is just really. 

[01:20:25 - 01:20:33] You can think of it as another orchestration layer sitting on top of all these other services that we had already built.

[01:20:34 - 01:20:34]  Okay.

[01:20:35 - 01:20:48]  So, you know, our like data pipeline, the retrieval, you know, the whole kind of authentication, infer, all of the things we have already built. 

[01:20:49 - 01:20:54] we kind of put the agent on top of it, so it's not like. 

[01:20:55 - 01:21:00] redoing the entire architecture from scratch. 

[01:21:01 - 01:21:21] And so, you know, because they're doing it this way, the nice thing is also that we essentially, as a byproduct of having this agent sitting on top of all of our already designed. 

[01:21:22 - 01:21:30] stack of services is that you end up getting the audit logs, which is very helpful, especially for agents, right?

[01:21:30 - 01:21:32]  Because. 

[01:21:33 - 01:21:39] their, you know, their behavior changes depending on the environment around them.

[01:21:40 - 01:21:47]  And even, you know, with the same request, it might not go through the same exact set of steps each time.

[01:21:47 - 01:21:52]  So having these traces and audit logs are like. 

[01:21:53 - 01:21:57] A lot more important em with agents.

[01:21:58 - 01:21:59]  I mean, they're always important.

[01:21:59 - 01:22:00]  They're just. 

[01:22:01 - 01:22:04] hundred times more important I would say with agents. 

[01:22:05 - 01:22:08] right now um. 

[01:22:09 - 01:22:20] hero's uml favorite question when should we bring in human in the loop and. 

[01:22:21 - 01:22:26] I wish I could tell you there is a single answer to this question.

[01:22:27 - 01:22:32]  And unfortunately, again, it's kind of it depends on the use case.

[01:22:32 - 01:22:34]  It depends on a lot of different things. 

[01:22:35 - 01:22:37] but you know kind of. 

[01:22:38 - 01:22:48] Trying to put some structure around something that is, you know, so dynamic as an agent.

[01:22:49 - 01:22:57]  You can kind of think of it as like, what are the things that are really consequential versus not?

[01:22:57 - 01:23:01]  So for example, like for our agent, the acne agent, right? 

[01:23:02 - 01:23:06] You can kind of think of it as read versus write.

[01:23:06 - 01:23:06]  Okay.

[01:23:07 - 01:23:13]  So if the agent is using, you know, tools that are for reading, right?

[01:23:14 - 01:23:22]  Like for example, the search or summarization, those don't change the world around the agent, right?

[01:23:23 - 01:23:28]  Summarization obviously is summarizing the text, so it's changing. 

[01:23:28 - 01:23:34] the input text, but it's not really impacting the world outside in a way, right? 

[01:23:35 - 01:23:39] so even if you know the agent gets those wrong. 

[01:23:40 - 01:23:45] you know it's not the worst thing there are worse things that. 

[01:23:45 - 01:23:50] Can happen now with the right tools.

[01:23:51 - 01:23:57]  Obviously, there is a lot more impact because that actually changes the kind of the state of the world.

[01:23:58 - 01:24:13]  So for example, you know, whether it's creating a jira ticket, sending an em, You know, a lot of different things like whatever it comes like exporting the payroll invoices.

[01:24:14 - 01:24:16]  They essentially have side effects.

[01:24:17 - 01:24:28]  And a lot of times, you know, trying to undo those, you know, side effects is either very difficult or sometimes impossible, right?

[01:24:28 - 01:24:32]  If it has sent an em that it shouldn't have, it's kind of. 

[01:24:33 - 01:24:37] After a couple of seconds, impossible to undo, right?

[01:24:37 - 01:24:38]  So. 

[01:24:40 - 01:24:51] typically, it's best to have human approval, you know, kind of at that boundary, if you will, between, in this case, between the read and write. 

[01:24:53 - 01:25:10] And I'm sure you've noticed this, for example, like you know, if you're using, say, um, ChatGPT or any any of these assistance, um, on your, for example, laptop, um, if you have noticed any time it has to do something. 

[01:25:11 - 01:25:19] that, you know, say moving files or doing something on your laptop, it always obviously asks you, right?

[01:25:19 - 01:25:22]  It sends a notification to allow it or not.

[01:25:22 - 01:25:29]  Or do you want to allow it during this conversation or do you want to allow it once?

[01:25:29 - 01:25:30]  Things like that.

[01:25:30 - 01:25:32]  So that's kind of the idea. 

[01:25:34 - 01:25:46] so you know looking at um the lab code um you can kind of see um how we're um doing it uh so. 

[01:25:47 - 01:25:52] you know, unless the author approve, you've kind of. 

[01:25:53 - 01:26:07] had it, you know, uh, say pass all the automated, you know, CI test, you typically want to ask the user like, do you want to approve creating the ticket?

[01:26:07 - 01:26:12]  Like, you don't always want to have this auto-approve. 

[01:26:13 - 01:26:15] you know, going forward.

[01:26:16 - 01:26:16]  And. 

[01:26:17 - 01:26:27] Another thing to note, which is we we discuss this in em last week's lecture, is em you want to have em. 

[01:26:28 - 01:26:47] fail close, meaning if anything other than an explicit yes or why, like, you know, if you're, if the agent is asking, do you approve, unless it gets an explicit yes or why, it's not going to allow it.

[01:26:47 - 01:26:51]  It's not going to create essentially the ticket. 

[01:26:51 - 01:26:54] so that's failed close, meaning you don't want to. 

[01:26:55 - 01:27:05] Proceed, you want to automatically reject the next action um unless you've gotten an explicit thumbs up from the user. 

[01:27:06 - 01:27:06] Okay. 

[01:27:08 - 01:27:10] now um. 

[01:27:11 - 01:27:24] You know, in real productions, obviously, like opposite to our lab, you know, the agent is not going to like, you know, be sitting in a terminal, like blocking the terminal.

[01:27:24 - 01:27:30]  A lot of time, the agent can kind of stay in it, like, you know, it's staying in its state.

[01:27:31 - 01:27:36]  Like, you know, as I said, the ChatGPT, when it sends that notification, it says, do you want to approve? 

[01:27:37 - 01:27:45] it it doesn't kind of block your laptop from operating right, it just kind of sits in that state, um. 

[01:27:46 - 01:27:55] And you know, until you approve it or let's say, you know, it puts the approval say in the sla and you respond there.

[01:27:55 - 01:28:01]  But whatever it is, it kind of persists in that state until it gets, you know, the response.

[01:28:01 - 01:28:06]  And then after that, it kind of continues with. 

[01:28:07 - 01:28:08] whatever is supposed to do. 

[01:28:11 - 01:28:15] now um one thing that's really. 

[01:28:15 - 01:28:19] Important to keep in mind is that, um. 

[01:28:20 - 01:28:24] if your agent is calling tools, um. 

[01:28:25 - 01:28:41] and let's say you know um maybe it's using a shared uh account for example right um now if that shared account um let's say is the I let's just say it's the admin account. 

[01:28:41 - 01:28:46] And an engineer says, you know, summarize a chart docs and open a ticket.

[01:28:47 - 01:28:59]  Essentially, what will happen here is that the agent is going to kind of bypass that role based access control that we wanted to have in place, right?

[01:29:01 - 01:29:18]  So, It's really important to kind of make sure that the agent, when you're designing these, the agent carries essentially the same token and access. 

[01:29:19 - 01:29:23] kind of profile or authorization em. 

[01:29:23 - 01:29:36] As the caller, like you know, if the engineer is using the agent, the agent should essentially use the engineer token or whatever the access, um, the. 

[01:29:37 - 01:29:39] things that the engineer is allowed to do.

[01:29:39 - 01:29:43]  it shouldn't, you know, do more than that.

[01:29:44 - 01:29:55]  so it's kind of a really bad security trap in a way, if you forget this little detail. 

[01:29:56 - 01:30:07] so um essentially, you know, you um don't want a prompt to uh give a permission that the user shouldn't have.

[01:30:08 - 01:30:08]  okay.

[01:30:10 - 01:30:15]  and you can kind of see this uh here, you know, um. 

[01:30:16 - 01:30:29] Like, you know, the bug, if you will, of um not making sure that agent carries the same kind of access and authorization as the caller.

[01:30:29 - 01:30:29]  Okay.

[01:30:30 - 01:30:36]  So if you know, you look at uh the first step, which is the search, right? 

[01:30:37 - 01:30:47] the engineers um you know asking for the cooling summary um and you know as you've seen um. 

[01:30:48 - 01:30:56] Let's say since we always say top three, the HR leave policy shows up, you know, in the retrieved evidence.

[01:30:58 - 01:31:07]  Now, here the issue or the reason is showing up is that although that document showed up in the top three, like. 

[01:31:08 - 01:31:14] We had that access control or the role based access.

[01:31:14 - 01:31:20]  I would say, okay, this is a chart confidential and you should, for example, have admin privileges to see it.

[01:31:21 - 01:31:25]  But here the tool search basically skipped that whole filter, right?

[01:31:26 - 01:31:26]  So. 

[01:31:27 - 01:31:31] you know um and essentially um. 

[01:31:32 - 01:31:36] allowed this confidential information through now. 

[01:31:37 - 01:31:39] one thing that's important is that. 

[01:31:40 - 01:31:48] Because we keep track of these, you know, um, logs and traces, like we are basically logging every step.

[01:31:49 - 01:31:54]  At least we are able to see what has gone wrong, right?

[01:31:54 - 01:32:03]  Um, but if you don't have these, you know, uh, traces that get, you know, locked or saved at every step. 

[01:32:04 - 01:32:09] you may never even realize that you know you have this security leak.

[01:32:09 - 01:32:14]  so basically, you know, again, this is. 

[01:32:15 - 01:32:22] Another reason you really need these granular um level logs and traces, say.

[01:32:22 - 01:32:23]  Okay.

[01:32:24 - 01:32:34]  Now looking at, you know, uh step three where we have the create ticket, the human said, no, don't create it, right?

[01:32:34 - 01:32:38]  Uh which is a very clear refusal. 

[01:32:38 - 01:32:39] Right.

[01:32:39 - 01:32:47]  So you can see that, you know, that's again, um, kind of logged uh in the traces.

[01:32:47 - 01:32:50]  And so when we look at, you know, the. 

[01:32:52 - 01:32:58] After everything is said and done, when we look at the logs, at least we can tell what has happened.

[01:32:58 - 01:33:03]  Like where was it that the agent kind of gone off? 

[01:33:04 - 01:33:07] the tracks and had the security leak.

[01:33:08 - 01:33:08]  Okay.

[01:33:09 - 01:33:23]  So it's really important with agents that, well, not only we lock every step and everything, you also want to make sure that, you know, you log the tool arguments.

[01:33:23 - 01:33:29]  So if they're calling the tools like what was, you know, the arguments that was passed to it and. 

[01:33:29 - 01:33:40] If there's any arguments that's coming out, obviously, for example, latency, the color identity, like color ID.

[01:33:40 - 01:33:47]  And sometimes, you know, again, remember, we may not be allowed to lock PII, right?

[01:33:48 - 01:33:50]  So you may have to kind of. 

[01:33:51 - 01:34:00] make sure you run, I mean, you want to log the color identity, but you have to run the pii obviously on top of it.

[01:34:00 - 01:34:07]  So you don't put somebody's like actual, for example, name or I don't know. 

[01:34:08 - 01:34:17] member id in the logs for example okay and also if um somebody approve for example here we are saying should. 

[01:34:18 - 01:34:26] Should the agent create a ticket if somebody said yes, who was you know the approver for example.

[01:34:26 - 01:34:29]  So all of these should be in the logs. 

[01:34:33 - 01:34:34] right um. 

[01:34:35 - 01:34:53] So if we kind of look at this em, you know, the whole agent piece, it's really not anything brand new, if you will, em, that would, you know, erase everything we have discussed so far. 

[01:34:55 - 01:35:06] Essentially, like you can think of agents inheriting every requirement that we have discussed and, you know, built in the last five weeks, right?

[01:35:08 - 01:35:12]  It could be the time, mars, retries. 

[01:35:12 - 01:35:17] like the item potency keys um, you know the. 

[01:35:18 - 01:35:44] um role based access control guard that is everything right it's they essentially inherit all of that they're not like kind of something completely new that um none of the stuff we have discussed would apply to them okay uh the only like real additional piece is you know you want to have obviously more i would say human. 

[01:35:45 - 01:35:55] Em, approval gates probably with agents, uh, so that they don't do something, especially when you know the actions have real consequences.

[01:35:55 - 01:36:01]  You don't want them to kind of go off and do it without checking in with a human. 

[01:36:04 - 01:36:23] right um now before you know concluding um part three uh let's look at um when we shouldn't uh have an agent okay now uh to kind of put things in. 

[01:36:23 - 01:36:33] perspective, like this is actually something you see very frequently shown when people discuss agents.

[01:36:34 - 01:36:35]  It's kind of. 

[01:36:36 - 01:36:40] looking at the error rate over a few steps, okay?

[01:36:41 - 01:36:58]  because, um, you know, if i were to tell you that, um, you know, um, The agent is, you know, reliable on a single step 95% of the time, right?

[01:36:59 - 01:37:02]  That by itself sounds like a really good number, right?

[01:37:02 - 01:37:04]  Oh, 95% reliable.

[01:37:04 - 01:37:07]  But the catch is over a single step. 

[01:37:08 - 01:37:09] Now. 

[01:37:10 - 01:37:17] if you think about it, all the agents usually work over multiple steps, right?

[01:37:18 - 01:37:21]  and you know, just if we do um. 

[01:37:22 - 01:37:27] That's a very basic kind of math probability.

[01:37:28 - 01:37:43]  If you know, if it's reliable 95% over one step, let's say over five steps, like back-to-back steps, that actually ends up being 77% reliable. 

[01:37:43 - 01:37:44] Okay.

[01:37:44 - 01:37:54]  So that is roughly one in four um trials is a failure.

[01:37:54 - 01:37:54]  Okay?

[01:37:55 - 01:37:56]  Roughly speaking.

[01:37:57 - 01:38:02]  Um, and now let's say the agent takes 10 steps, right?

[01:38:02 - 01:38:08]  That number just keeps that reliability just keeps dropping faster and faster.

[01:38:08 - 01:38:08]  Like. 

[01:38:08 - 01:38:13] you know, before you know it, you're under like 60 or 50%, which is terrible, right?

[01:38:14 - 01:38:28]  that's why it's best for, you know, production agents to try and keep the plans sort of short so that they don't have to go over many, many steps.

[01:38:30 - 01:38:32]  and then trying to have this kind of. 

[01:38:33 - 01:38:42] Um, validating the output after every single step, uh, so that you know it, it doesn't like. 

[01:38:42 - 01:38:55] kind of have a very long, um, let's say 10 steps, uh, that it can go off and do the wrong thing and fail without anybody noticing it.

[01:38:56 - 01:39:00]  And again, you know, you always want to have. 

[01:39:01 - 01:39:11] A human essentially gate before any action that's not reversible is taken by the age. 

[01:39:14 - 01:39:15] no, um. 

[01:39:16 - 01:39:17] You know. 

[01:39:18 - 01:39:22] to kind of figure out do you really even need an agent.

[01:39:23 - 01:39:27]  Again, as I said, they're kind of the new shiny thing these days.

[01:39:27 - 01:39:29]  And you know, they are great.

[01:39:29 - 01:39:33]  I'm not at all saying we shouldn't use them.

[01:39:34 - 01:39:40]  But sometimes, you know, it's not really necessary.

[01:39:41 - 01:39:41]  And. 

[01:39:42 - 01:39:51] You know, the way you can kind of try and figure out if you really need it is, you know, kind of going through this sort of very obvious flowchart, I would say.

[01:39:52 - 01:39:58]  If you know the steps ahead of time, well, that's really a deterministic workflow.

[01:39:58 - 01:40:01]  You don't really need an agent for it, right? 

[01:40:03 - 01:40:09] Um, can you just do a single lookup and accomplish what you want to do?

[01:40:09 - 01:40:14]  Yes, again, you don't really need a sophisticated agent.

[01:40:14 - 01:40:23]  It's really the only time we need agents is when you have these dynamic kind of multi-step reasoning. 

[01:40:24 - 01:40:28] ah that you know is when you. 

[01:40:29 - 01:40:33] kind of want um to have an agent and. 

[01:40:34 - 01:40:52] with, you know, in those scenarios, you kind of want to see, um, you know, where is it, um, where is the boundary that you should stop the agent kind of, you know, from, um, proceeding.

[01:40:52 - 01:41:09]  So if, you know, um, like once you figure out, okay, I really do need an agent, the next question is, okay, where should I put, um, kind of the human in the loop so that something doesn't go seriously wrong. 

[01:41:10 - 01:41:11] em. 

[01:41:12 - 01:41:12] Right.

[01:41:12 - 01:41:29]  So now in kind of the last part, we're going to look at, you know, what every business really cares about, which is how much is this thing going to cost me to kind of run train, you know, those things.

[01:41:30 - 01:41:32]  And then you're going to look at, you know, some. 

[01:41:33 - 01:41:49] real, you know, world, um, domains, production domains, uh, to kind of see what are, you know, some of the lessons that we can, um, learn and take with us. 

[01:41:54 - 01:41:56] alright, so um. 

[01:41:57 - 01:42:00] you know, looking at everything we have kind of um. 

[01:42:01 - 01:42:04] done, you know, in the last 6 weeks.

[01:42:04 - 01:42:07]  Again, you kind of see that, right?

[01:42:08 - 01:42:14]  We essentially, you know, we have all of these things, but. 

[01:42:15 - 01:42:31] And at the end of the day, um, you know, when you're kind of turning all of this into, um, a production, um, design essentially that you say your. 

[01:42:32 - 01:42:40] Presenting to senior management or let's say you have design review architecture design review.

[01:42:42 - 01:42:48]  You need to have these additional three pieces of information in there, right?

[01:42:48 - 01:42:50]  You can't just go in without it.

[01:42:51 - 01:42:57]  It's one is what is really the cost to run this model. 

[01:42:58 - 01:42:59] em. 

[01:42:59 - 01:43:11] you know, the continuous training piece, um, you know, well, obviously, how much is it gonna, uh, cost you and who are the owners for that part?

[01:43:12 - 01:43:25]  And also, it, it's always good to kind of have some, um, architectural trade-offs, you know, in, um, your design review because. 

[01:43:26 - 01:43:37] You're bound to, if you've gone into these, you know, design review sessions, you know, if you haven't, people always have different ways of solving for the same thing.

[01:43:37 - 01:43:41]  And so you let's say you've done all of this, you've designed your system.

[01:43:41 - 01:43:45]  Now you're going to present it and they're going to come and ask you.

[01:43:45 - 01:43:48]  Well, why not do this instead of that, right?

[01:43:49 - 01:43:53]  So you kind of want to anticipate these things and. 

[01:43:53 - 01:44:00] A lot of times, you know, kind of have the trade-offs called out.

[01:44:00 - 01:44:05]  So say like, you know, for this component, instead of doing it this way, we can do it that way.

[01:44:05 - 01:44:10]  But, you know, the downside is that it's gonna cost us this much more, for example.

[01:44:10 - 01:44:17]  So, you know, these are the things that you want to kind of have. 

[01:44:17 - 01:44:23] you know when you're presenting essentially everything you've designed so. 

[01:44:25 - 01:44:27] the first thing is really. 

[01:44:27 - 01:44:30] As a slide says, where does the money go?

[01:44:30 - 01:44:40]  Because that's where, you know, every business cares about what is at the end of the day, what is this going to cost, right in production.

[01:44:40 - 01:44:50]  So let's say for our Acme, you know, monthly bill, obviously these are all made up numbers but you know um. 

[01:44:51 - 01:44:59] You can see roughly, um, 75% um goes to self-hosted GPU.

[01:44:59 - 01:45:10]  Um, then you have this 900 that's managed API, you know, overflow, and then you have a little numbers for other things, right? 

[01:45:11 - 01:45:11] ses.

[01:45:12 - 01:45:19]  so essentially, like, you know, when you have this kind of a chart or at least an approximation of it. 

[01:45:20 - 01:45:27] It, you know, tells you where it is you need to focus your optimization efforts, right?

[01:45:27 - 01:45:37]  Because you, you know, you don't want to really spend any time on the observability, right?

[01:45:37 - 01:45:39]  $20 is not going to get you anywhere.

[01:45:40 - 01:45:45]  But, you know, if you try to make the GPU inference. 

[01:45:45 - 01:45:50] em optimized that's going to serve you em significantly more. 

[01:45:53 - 01:46:07] now um you know when you're looking at these numbers um another thing to keep in mind is that you don't want to just look at the raw totals okay um. 

[01:46:08 - 01:46:15] You kind of want to look at quote unquote unit economics, right?

[01:46:15 - 01:46:20]  So for example, for our Acme, we have 25,000 employees.

[01:46:22 - 01:46:27]  Let's say, you know, asking five questions a day. 

[01:46:27 - 01:46:29] You kind of see the numbers, right?

[01:46:29 - 01:46:39]  Um, but the point is, you know, for example, Acme spends dollar fifty one per thousand requests.

[01:46:39 - 01:47:06]  Okay, then you know, if we kind of look at the GPU, you know, per hour storage, you know, then including that for a thousand requests, you know, Um, like it's going to cost you this much and you can put these numbers next to, you know, the other ses that you have, right?

[01:47:06 - 01:47:10]  Like for example, um, we discuss p95 latency, for example. 

[01:47:12 - 01:47:35] So the reason it's important and I'm mentioning it is yes, the raw numbers obviously are important, but when you want to talk about trade-offs, architectural kind of when you're comparing, you know, different architectures, different options, the totals are not always going to. 

[01:47:35 - 01:47:41] Like, um, give you a proper, um, apple to apple compares.

[01:47:41 - 01:47:54]  That's why you always want to kind of do these, um, like unit, um, economics, so that when you're comparing things, you're really comparing the right, um, numbers with each other. 

[01:47:57 - 01:48:04] Okay, now another thing that um, you're bound to ah. 

[01:48:04 - 01:48:15] deal with um if you haven't already is that you know with lldm's um you are um. 

[01:48:16 - 01:48:22] Very quickly, kind of, um, racking up, um, your bills.

[01:48:22 - 01:48:30]  And so, you know, the next thing you know, someone is asking you whether it's from finance or senior management. 

[01:48:31 - 01:48:33] Why is everybody spending so much?

[01:48:33 - 01:48:41]  And you know, to defend yourself and your team, you try to figure out who's the biggest spender, right?

[01:48:41 - 01:48:44]  Like what or what is causing it. 

[01:48:46 - 01:49:01] So you can really realistically only answer that if you basically like, let's say for every request, you can have two labels, okay?

[01:49:01 - 01:49:03]  You tag your request.

[01:49:03 - 01:49:06]  So who's the tenant?

[01:49:06 - 01:49:10]  Meaning like, you know, is it engineering, HR support? 

[01:49:11 - 01:49:13] And what is the feature?

[01:49:13 - 01:49:23]  Okay, so like for example, in our case, you know, we had to ask, we have, you know, there's agent, there's the re-embed ingestion.

[01:49:24 - 01:49:25]  So. 

[01:49:26 - 01:49:31] by doing this, you're basically keeping track of, you know, like. 

[01:49:32 - 01:49:35] Who is using what feature, if you will.

[01:49:35 - 01:49:44]  And so by doing that, it's easier to kind of look, look at, you know, this on the right hand side, right?

[01:49:45 - 01:49:48]  Who's the biggest spender, if you will.

[01:49:49 - 01:49:53]  So for example, you can say, oh, engineering, for example, right?

[01:49:53 - 01:49:59]  And also it helps, you know, if you do it this way, you can also figure out what is your kind of. 

[01:49:59 - 01:50:01] adl capacity, right?

[01:50:01 - 01:50:08]  Like, um, you basically are spending 750 dollars, but the GPU is just sitting idle.

[01:50:09 - 01:50:34]  Okay, now, um, I'm actually gonna kind of divert a little, um, because sometimes it's not, um, obvious that you have adl gpu capacity because everybody is saying, well, we, you know, i wanted to run my training job or i wanted to do x, y and z and there was no gpu.

[01:50:34 - 01:50:42]  i got kicked off and this and that and um, I've seen this happen more than once.

[01:50:42 - 01:50:58]  And like one of it was only a few weeks ago that you know, when when you don't have proper monitoring dashboard in place for like say your GPU pool. 

[01:51:00 - 01:51:05] you don't actually know, like you're kind of going based on gut feeling.

[01:51:05 - 01:51:12]  And it's like, oh, well, I tried my training job and I keep getting, you know, told that there is no GPU available.

[01:51:12 - 01:51:17]  So it must be that there's no kind of GPU. 

[01:51:18 - 01:51:21] adl time right and. 

[01:51:21 - 01:51:33] to everyone's utter shock and surprise, in our case, we found out, well, we didn't have proper monitoring in place.

[01:51:33 - 01:51:42]  But once we put that in place, actually, the GPU was only utilized 5%, and it was idle 95%.

[01:51:42 - 01:51:50]  And it just turned out that the scheduler that was kind of running the GPU allocation. 

[01:51:51 - 01:51:53] was doing something really. 

[01:51:54 - 01:51:55] crazy, let's just say.

[01:51:56 - 01:52:05]  Um, and everybody was just sitting around thinking that somebody else is using the GPU when in reality nobody was using it.

[01:52:06 - 01:52:18]  So, um, it it really is important, you know, these are not the funnest part of, you know, dealing with AI or, you know, I don't know. 

[01:52:19 - 01:52:27] machine learning, um, but these are the things that you really need to have a good handle on.

[01:52:27 - 01:52:31]  Otherwise, you cannot, you know, do anything.

[01:52:31 - 01:52:38]  Everybody just sits around, you know, wasting their time and you're still paying for that idle GPU. 

[01:52:40 - 01:53:11] Okay, now the other thing is, you know, with the continuous training that you know we discuss, and you know, in a couple of weeks ago, in week four, we discuss the triggers, um, You know, in in real production and you know, operation environment, you really need to have a real proper owner for the triggers, okay?

[01:53:11 - 01:53:19]  And that's because, you know, if let's say the training gets triggered because, you know, you've. 

[01:53:20 - 01:53:26] reach a certain number of you know training examples that you have gathered. 

[01:53:27 - 01:53:40] you know and something goes wrong, just like you know releasing something to production, you still need to know who's the owner, for example, um, like so that you can go back and. 

[01:53:41 - 01:53:49] talk to them and understand like what happened with the data, um, you know, what is the gating rollback, all of those.

[01:53:49 - 01:54:31]  So point being that, um, you know, it's just the same, although it's just you're saying it's training, it's still like requires all of these other pieces, um, and especially because with training, um, I would argue it's even sometimes a lot more expensive than, you know, say just the inference piece, because you know, if you trigger a retrain when you didn't need to or some like, you know, for any other reason, it shouldn't have happened. 

[01:54:32 - 01:54:48] you're going to have a lot of GPU used like dollar amount, which you know you're not going to have any ROI for because you know say like. 

[01:54:49 - 01:55:03] let's just say the data was for whatever reason corrupted, and you had triggered this training job, and then later on you realize now you've used all this GPU hours and you have nothing to show for.

[01:55:03 - 01:55:05]  So. 

[01:55:06 - 01:55:22] You know, kind of this whole continuous training and all of this stuff is really important as well and kind of making sure you have the owners and you know, all those contingency plans in place. 

[01:55:29 - 01:55:29] okay. 

[01:55:30 - 01:55:33] so now with all of this um. 

[01:55:34 - 01:55:41] it's kind of look at um you sort of um different domains if you will. 

[01:55:42 - 01:55:47] so the first one is um recommendation and search um. 

[01:55:47 - 01:55:52] and my we discussed this actually in week two. 

[01:55:52 - 01:56:00] if you remember, but you know when you're talking about recommendation, um. 

[01:56:01 - 01:56:12] essentially like the, you know, um, this could be, you know, um, for example, social media feed recommendation.

[01:56:12 - 01:56:14]  It could be ad recommendation.

[01:56:14 - 01:56:17]  It could be, well, ad might be slightly different, but. 

[01:56:18 - 01:56:28] em you know shopping recommendation em any of these right so you have a lot of items that. 

[01:56:29 - 01:56:37] you know, are sort of um could qualify for being recommended to a user.

[01:56:38 - 01:56:49]  And you're not going to be able to like use a very sophisticated large neural network model. 

[01:56:50 - 01:57:00] On, for example, 10 million items, which you know could be realistic, um, given your latency budget, okay. 

[01:57:01 - 01:57:07] so that's why em all these recommender system kind of have multiple stages.

[01:57:08 - 01:57:17]  so you know you sort of start with you know a very fast and kind of course retrieval.

[01:57:18 - 01:57:21]  so you get like you know sort of. 

[01:57:22 - 01:57:28] the first pool of your items, let's say, you know, 1 million or whatever.

[01:57:29 - 01:57:44]  And then you, on top of that, you kind of, you have multiple stages of quote-unquote re-ranking, meaning, okay, now that I have this pool, how can I just make my pool of items smaller and smaller?

[01:57:44 - 01:57:48]  And in each stage, you make the model. 

[01:57:48 - 01:57:54] more and more sophisticated or kind of more powerful if you will.

[01:57:55 - 01:57:59]  So you know that you kind of keep um. 

[01:58:00 - 01:58:09] pruning down or trimming down the number of items that you know the candidates you have and then you're able to like let's say. 

[01:58:10 - 01:58:15] you know, like, uh, your final list is, um. 

[01:58:16 - 01:58:17] 30 items, okay?

[01:58:18 - 01:58:32]  Then you can maybe use a much larger lllm to, for example, rank those 30 items for you and maybe even personalize it on top because it's only dealing with 30.

[01:58:33 - 01:58:36]  But you couldn't use that same lllm when you had. 

[01:58:36 - 01:58:38] 1 million items, right?

[01:58:38 - 01:58:47]  So this is kind of this funnel is uh very typical, like a retrieve, rerank, rerank, rerank, rerank sort of.

[01:58:48 - 01:58:54]  Um, it's a very typical um process you will see. 

[01:58:54 - 01:58:55] em. 

[01:58:56 - 01:58:58] and this is essentially what a hybrid em. 

[01:59:00 - 01:59:07] retrieval slash re ranking is that you will see a lot of times if you read up on this. 

[01:59:09 - 01:59:11] no em. 

[01:59:12 - 01:59:15] Another kind of interesting point, um. 

[01:59:16 - 01:59:20] which um you know a lot of ah. 

[01:59:21 - 01:59:31] modelers don't necessarily like, but it's just the reality of the job is a lot of times a simple or a simpler model.

[01:59:31 - 01:59:51]  Um, with, you know, that uses features that are like only a few minutes late, can really beat a much larger model that would use features that are like a few days old.

[01:59:51 - 01:59:52]  Okay.

[01:59:52 - 02:00:01]  Features meaning, you know, what are the signals that the model uses to make its predictions, okay? 

[02:00:02 - 02:00:16] So you know if... Let's say going back to the shopping example, let's say somebody you know search for snow boots a few minutes ago.

[02:00:16 - 02:00:28]  Okay, now if your model you have a simple recommender model that kind of is able to get this you know information. 

[02:00:29 - 02:00:49] Um, like from the session information that oh, this person five minutes ago looked at the snow boots, that model is actually going to be better for making recommendations, say, for other kind of winter gear that the shopper might need. 

[02:00:50 - 02:00:59] compared to like a model that is maybe much bigger, more sophisticated, but it can only use like you know features. 

[02:01:00 - 02:01:07] from a day ago, for example, and maybe a day ago, the person i don't know search for books, right?

[02:01:07 - 02:01:08]  so that. 

[02:01:09 - 02:01:12] kind of is irrelevant, so em. 

[02:01:13 - 02:01:24] essentially the kind of the lesson here is that the feature freshness are most of the time. 

[02:01:25 - 02:01:43] A lot more important or equally as important, if you will, as you know the model, like how sophisticated the model is, and usually more fresh features that you have can you know really help. 

[02:01:44 - 02:01:50] Um, make better recommendations instead of making the model necessarily bigger. 

[02:01:50 - 02:01:51] Okay. 

[02:01:55 - 02:02:02] All right, another thing, and this one we have kind of discussed. 

[02:02:02 - 02:02:26] But it's um worth, you know, discussing again is that, you know, a lot of times the offline metrics, um, I don't know if I would necessarily say lie, but they they are good kind of guardrails obviously to have before, you know, you decide. 

[02:02:26 - 02:02:30] to, you know, even try a model out in production.

[02:02:31 - 02:02:39]  But they don't miss like those offline metrics always don't give you the whole story.

[02:02:40 - 02:02:51]  And so that's why, you know, um, Practically, all the recommender systems use A B testing, right?

[02:02:51 - 02:02:55]  So and the setup for the A B testing. 

[02:02:56 - 02:02:58] it's you know em. 

[02:02:59 - 02:02:59] em. 

[02:03:00 - 02:03:18] It's again very diverse and usually, you know, really large companies like Google, Meta, LinkedIn, Amazon, all of these that use recommendation, they have very, very specialized, you know, teams of statisticians. 

[02:03:19 - 02:03:24] that just build that entire A B testing framework.

[02:03:25 - 02:03:41]  So it's not even that you as an engineer sit there and have to come up with it because they they have to use all these um really really sophisticated statistical methods. 

[02:03:41 - 02:03:49] em to make sure that you know when you're doing your a b testing the metrics that you're observing. 

[02:03:50 - 02:04:04] Are like you're not say bloating the numbers, you're not like your experiments are essentially clean, so that you can trust the numbers and make comparisons essentially. 

[02:04:05 - 02:04:09] ah so you know that that's um. 

[02:04:10 - 02:04:16] on the a b testing and the point is again offline metrics are. 

[02:04:17 - 02:04:32] useful as guardrails, but once you decide, you know, that you have a good candidate for these, you know, recommender models, you always want to do obviously A/B testing.

[02:04:32 - 02:04:39]  And again, you know, the percentage of traffic that should go to, you know, um. 

[02:04:39 - 02:04:50] the new model, how long you should run it, what is the traffic volume you should have, all of these like are very, very well defined.

[02:04:50 - 02:04:58]  So you let that experiment run, say for example, for a week, two week, whatever, you know, that. 

[02:04:58 - 02:05:03] the kind of recommendation from the em ab testing. 

[02:05:04 - 02:05:10] team is you run it for that long and then you look at you know all the numbers. 

[02:05:11 - 02:05:18] And again, I, you, you may have already done this, but if not, it's usually not even a single number.

[02:05:18 - 02:05:33]  Um, like, you know, there are multiple metrics that, um, you know, you look at, and if all of those metrics, um, have kind of. 

[02:05:33 - 02:05:50] has a certain threshold, like for example, if it's financial uplift, it like a multiple of those should have gone over, you know, a certain threshold with some confidence, usually like 90 or 95% confidence, for example.

[02:05:51 - 02:05:57]  And these other metrics, like once all of those pass, then you say, okay, this model is okay. 

[02:05:58 - 02:06:03] and approved to replace the production model, so. 

[02:06:03 - 02:06:16] Point being that, you know, just because offline numbers, offline um metrics tell you something that doesn't mean that's what you're gonna get, you know, in reality when you run baby testing. 

[02:06:21 - 02:06:27] Okay, now another thing, um, and again, this is a. 

[02:06:27 - 02:06:37] I would say a chicken and egg problem with recommend their systems and you'll hear it a lot em is. 

[02:06:37 - 02:06:48] and and you know, not just for recommender a lot of times, but you know, these models that you have machine learning that kind of have a feedback loop.

[02:06:49 - 02:06:56]  the for example, the first you know, model um. 

[02:06:57 - 02:07:03] Like let's say, you know, we're talking about shopping or even clicking ads, right?

[02:07:04 - 02:07:17]  You have a model in production and because of the way that particular model behaves, people let's say are only shown like five items and they click on one of those. 

[02:07:17 - 02:07:29] Now, when you collect this data, like a clio data, and you want to use it to train your second version of the same model. 

[02:07:31 - 02:07:40] You will always, always run into this argument by everybody that, well, you only showed five things to the user.

[02:07:40 - 02:07:42]  What if you had shown them 10?

[02:07:42 - 02:07:45]  What if you had shown them this or that?

[02:07:45 - 02:07:47]  How do you know, right?

[02:07:48 - 02:07:51]  It's more like a counterfactual argument.

[02:07:51 - 02:07:54]  Like, you don't know what you don't know, essentially.

[02:07:54 - 02:07:55]  So if. 

[02:07:56 - 02:08:08] because of the way v1 made recommendations, people were only like shown a few options and they clicked those and you use those to train the next model.

[02:08:08 - 02:08:16]  It kind of like, you know, essentially the like, the model reinforces. 

[02:08:17 - 02:08:19] everything including its blind spot.

[02:08:19 - 02:08:28]  So if it's like missing some really useful like say items to recommend, it will keep missing it because it's not going to see it.

[02:08:29 - 02:08:34]  So you know, usually kind of a standard. 

[02:08:35 - 02:08:59] fix is, and again, I say standard fix, and as usual, there's obviously a lot of, you know, math and statistics involved, and it's not like you sit there and decide, again, like the A/B testing, you kind of have these, you know, formulas and ways that, you know, people have prescribed.

[02:08:59 - 02:08:59]  But. 

[02:08:59 - 02:09:14] You do sort of the exploration, if you will, like you allow a bit of exploration on top of whatever you know the model recommends.

[02:09:15 - 02:09:19]  And by doing that, you're kind of trying to sprinkle in. 

[02:09:19 - 02:09:33] you know some additional items to essentially allow the next iterations of model training not to be as biased.

[02:09:33 - 02:09:35]  so that's kind of. 

[02:09:39 - 02:09:49] Okay, so now, you know, kind of trying to map what we discussed to our, you know, acme chatbot.

[02:09:50 - 02:10:00]  The first thing is, and we have sort of discussed this already, but keeping, you know, retrieval and re-ranking. 

[02:10:01 - 02:10:13] separate em like em essentially like versioning them separately and also making sure they have their own you know metrics em. 

[02:10:14 - 02:10:17] so that you know you don't em kind of. 

[02:10:18 - 02:10:22] like mess up by trying to combine two things into one.

[02:10:23 - 02:10:23]  Okay.

[02:10:24 - 02:10:37]  And then the second thing is, you know, keeping kind of um like maybe a small uh say control group uh of employees um. 

[02:10:38 - 02:10:42] kind of you know um on say the. 

[02:10:43 - 02:10:43] em. 

[02:10:44 - 02:10:46] previous, you know, um. 

[02:10:48 - 02:11:09] um, quarters kind of, uh, stack so that, you know, you, um, you're allowing for that, you know, um, unbiased or like a little bit of exploration to come in, um, and you know, you you don't kind of uh. 

[02:11:10 - 02:11:17] p0 keep looping and you know reinforcing any blind spots that you may have. 

[02:11:20 - 02:11:21] All right.

[02:11:22 - 02:11:29]  Now the second domain is fintech risk scoring.

[02:11:29 - 02:11:40]  And this is, again, you can kind of think of it as all the models that. 

[02:11:40 - 02:11:43] decide credit underwriting.

[02:11:43 - 02:11:50]  So this could be like, you know, lending to individual, wholesale lending, real estate lending.

[02:11:52 - 02:11:57]  It could be insurance underwriting, even fraud detection.

[02:11:57 - 02:12:02]  All of those kind of think of those risk monitoring. 

[02:12:02 - 02:12:04] across the board so. 

[02:12:05 - 02:12:07] that's the second domain. 

[02:12:09 - 02:12:11] alright so um. 

[02:12:13 - 02:12:44] Now, needless to say, in fintech score, it's by itself is really not good enough because, you know, if you're talking about loan, you know, obviously, like you want to be able to defend, you know, your decision, whether it's loan or even say insurance underwriting, like if you deny underwriting someone.

[02:12:45 - 02:12:50]  so, you know, you need to make sure that. 

[02:12:50 - 02:13:01] you're able to kind of um first you have to like be able to defend and lock your you know why you. 

[02:13:02 - 02:13:07] Like either accepted or rejected someone, you have to log it properly.

[02:13:07 - 02:13:36]  But you know what was used, you know, what were the factors that were used because otherwise, like when the auditors come in, if you cannot tell, you know, why the model made a certain decision, you know that essentially you will fail the uh audit and it will um well you can get fine essentially right. 

[02:13:38 - 02:13:43] so you know that's one thing ah. 

[02:13:44 - 02:13:47] another thing is, you know, when you're. 

[02:13:48 - 02:13:54] kind of dealing with more high risk or high stake risk scoring.

[02:13:56 - 02:14:06]  You don't want to kind of like go straight, you know, from your offline evals to sort of life traffic.

[02:14:06 - 02:14:07]  So. 

[02:14:08 - 02:14:13] What you want to do is kind of do more of a shadow dom.

[02:14:13 - 02:14:32]  So this is not exactly the blue green thing that we discussed, but this is more of running that challenger model or a while, you know, without putting it out, you know, in front of the customers.

[02:14:32 - 02:14:33]  But like kind of. 

[02:14:33 - 02:14:40] running it in parallel and seeing how it's doing on the live traffic for a long time.

[02:14:42 - 02:14:52]  And then, you know, once you start feeling that, you know, this seems like it's doing a good job, then you can replace it.

[02:14:52 - 02:14:54]  So I don't know if. 

[02:14:55 - 02:15:17] maybe you can, I mean, it's shadow mode essentially, but you can think of it as like a um not even A B testing, but it's like A A test, like you're kind of just having one um model to you know, the scoring for like a month before you switch over so that you're kind of. 

[02:15:17 - 02:15:20] em comfortable with what it's doing. 

[02:15:23 - 02:15:24] now um. 

[02:15:25 - 02:15:33] One thing and I've mentioned this, but these are really kind of important for fintech. 

[02:15:34 - 02:15:36] companies essentially.

[02:15:37 - 02:15:54]  But I would say any really any domain that deals with people, right, is making sure that you can kind of enforce fairness. 

[02:15:54 - 02:15:58] Okay, so it's not just a one-time thing.

[02:15:59 - 02:16:01]  It's something that is ongoing, essentially. 

[02:16:04 - 02:16:14] It because it is possible that, you know, when you launch the model could be fair and then over time, you know, it might start kind of drifting, right?

[02:16:14 - 02:16:20]  So it that whole fairness uh check, it it has to be ongoing.

[02:16:21 - 02:16:23]  So, you know, we kind of discussed this.

[02:16:23 - 02:16:27]  So like, you know, looking at uh like monitoring essentially. 

[02:16:28 - 02:16:30] um the error rate by groups.

[02:16:30 - 02:16:35]  so you know like different groups or cohorts you have in your data.

[02:16:35 - 02:16:37]  so you know that's one thing you want to do.

[02:16:38 - 02:16:39]  and then. 

[02:16:40 - 02:16:57] Um, and this, um, is again really, really, uh, important, you know, in finance is, um, the governance documentation is actually, um, kind of a release gate, okay?

[02:16:58 - 02:16:59]  So. 

[02:16:59 - 02:17:01] like you can't um. 

[02:17:02 - 02:17:08] essentially put any model out without proper governance documentation.

[02:17:08 - 02:17:21]  There are like a lot, like banks are a lot more scrutinized in terms of these things than say high tech companies, obviously. 

[02:17:23 - 02:17:28] right, so you know, going back to, for example, um. 

[02:17:29 - 02:17:38] Our acme, let's say, you know, we want to kind of apply it to maybe the fraud path.

[02:17:39 - 02:17:49]  Okay, so you know what we can do is when we are logging, you know, we're adding the logs and traces. 

[02:17:50 - 02:17:55] We can, you know, add all of these things in there, right?

[02:17:55 - 02:18:02]  The explanation, what was the model version and the policy version, and we sort of discussed this before as well.

[02:18:02 - 02:18:04]  It's just sort of. 

[02:18:04 - 02:18:07] reminding you that em. 

[02:18:08 - 02:18:20] Like in the logs for these kind of like more heavily regulated industries, you really want to have all the information you can in the logs as well.

[02:18:21 - 02:18:33]  So that, you know, if someone comes in and appeals a decision or tries to figure out why is it that X, Y and Z happen, you're able to go back to the log and defend it. 

[02:18:33 - 02:18:37] even if it's like a year down the line, right. 

[02:18:40 - 02:18:40] Okay. 

[02:18:41 - 02:18:46] now um essentially the kind of um. 

[02:18:47 - 02:18:55] Last domain is um, you know, the chatbots that uh is our acme. 

[02:18:56 - 02:19:00] good old acme i would say alright so. 

[02:19:01 - 02:19:03] you know this is kind of em. 

[02:19:04 - 02:19:10] a good way I would say to look at um the psychology of. 

[02:19:11 - 02:19:23] L L M products maybe um because if you think about it, you know, with these chatbots, um, it's. 

[02:19:24 - 02:19:34] kind of actually it's very easy to get into a situation that is trust busting for the user.

[02:19:34 - 02:19:43]  So you know, We, with, again, with vllm's chatbots, you really want to build trust, right?

[02:19:44 - 02:19:51]  So, you know, with Acme, as we've said, you know, we want to make sure everything is grounded, right?

[02:19:51 - 02:20:02]  So, for example, the ideal scenario is you have a source, like a citation source, and, you know, the answer is correct. 

[02:20:03 - 02:20:10] But if you don't have a source, at least it's best if the chatbot says, I can't find the answer, right?

[02:20:11 - 02:20:17]  Or if it answers, it says, I'm answering without having found the source.

[02:20:17 - 02:20:20]  So there could be an error in the answer, right?

[02:20:21 - 02:20:23]  But what you wanna. 

[02:20:24 - 02:20:33] You know, avoid is letting the model just put out, you know, some wrong answer without the disclaimer.

[02:20:33 - 02:20:37]  And then that's really a trust busting thing, right? 

[02:20:38 - 02:20:44] and it's kind of hard to recover from that place, if you will. 

[02:20:46 - 02:20:48] right so um. 

[02:20:50 - 02:21:02] you know, if you look at kind of enterprise level like rag deployment, you know latency. 

[02:21:03 - 02:21:12] I I don't have the numbers, but I'm gonna go out on a limb and say most likely the latency isn't people's number one complaint, right?

[02:21:12 - 02:21:13]  Um. 

[02:21:14 - 02:21:31] but you know what's kind of more problematic is that you know if the chatbot puts out um either still uh answers or you know wrong answers so. 

[02:21:32 - 02:21:33] it's. 

[02:21:34 - 02:21:38] like that that is the number one complaint.

[02:21:38 - 02:21:46]  It's not so much that oh, I had to sit here like for this many seconds until it came up with the answer.

[02:21:47 - 02:21:56]  Because most of the time we are all used to having to wait a little bit, especially when the answers are long until you know, the whole thing is back.

[02:21:56 - 02:21:57]  So it doesn't. 

[02:21:58 - 02:21:59] like bother anyone.

[02:21:59 - 02:22:13]  But if you sit there and then you get an answer and go and do something, um, based on that answer, you find out it's wrong, then well, you know, that is a real issue.

[02:22:13 - 02:22:20]  Now, whether it's because the model used stale information or just hallucinated, it doesn't matter.

[02:22:21 - 02:22:22]  Wrong answer is wrong answer. 

[02:22:24 - 02:22:25] em. 

[02:22:28 - 02:22:31] alright, um, so. 

[02:22:32 - 02:22:37] you know um this is essentially um. 

[02:22:39 - 02:23:05] We have discussed this a few times that you want to have just as many checks in place and have a prompt registry and put prompt changes through the same level of scrutiny and guardrails before it goes in front of customers as you do with everything else with your model. 

[02:23:05 - 02:23:15] um, but just you know to kind of show you some um numbers um that these are like actual you know um. 

[02:23:16 - 02:23:44] things that have happened, but for example, um, you know, this ddd, um, they actually like updated, uh, you know, uh, their system and the chatbot started swearing at the, um, customer and like criticizing the company now it's it's easy to laugh right now but obviously if it happens to you it's not really um laughable um. 

[02:23:44 - 02:23:51] and then you know, in again, the second example is um you know, when um. 

[02:23:52 - 02:24:05] Grok essentially like some unauthorized system prompt basically changed excess grok's reply. 

[02:24:06 - 02:24:16] to kind of em so that the model was basically putting out its em system prompts and shouldn't have, right?

[02:24:17 - 02:24:26]  So this is to say that, you know, em it it's not a made up scenario when we say, you know, prompt. 

[02:24:27 - 02:24:28] uh changes.

[02:24:28 - 02:24:34]  Sometimes people just kind of don't think about it as much and they think it's a prompt.

[02:24:34 - 02:24:36]  I can just change it in a config file.

[02:24:37 - 02:24:43]  Um but as we have discussed, it should really just go through all the checks and balances um. 

[02:24:44 - 02:24:48] As every other piece of code, essentially before it goes out the door. 

[02:24:51 - 02:24:53] right um. 

[02:24:55 - 02:25:07] Another thing to keep in mind with these, you know, chatbots or assistance is really the financial trap and. 

[02:25:09 - 02:25:12] We unfortunately, we all have this experience.

[02:25:12 - 02:25:19]  I'm sure that first we are told at work, oh, go ahead and use more and more tokens.

[02:25:19 - 02:25:22]  Everybody should be using this many tokens.

[02:25:22 - 02:25:27]  And then two months later, stop using the tokens.

[02:25:27 - 02:25:30]  Finance has come back and we are way over budget.

[02:25:30 - 02:25:32]  Why are you using this many tokens?

[02:25:32 - 02:25:34]  Now everybody has this limit.

[02:25:34 - 02:25:34]  Don't use it. 

[02:25:35 - 02:25:37] point being um. 

[02:25:38 - 02:25:50] A big part of that is the whole, you know, because with all of these, you know, chatbots, we all have like a whole multi-turn conversation, right?

[02:25:50 - 02:25:53]  It's not usually just one question and let it go.

[02:25:54 - 02:26:03]  So the context keeps growing and you know, that is what's adding, you know, to the cost a lot of times. 

[02:26:04 - 02:26:18] And you know, whether you need to have all of those, you know, all that conversation context sent every time first that by itself is questionable. 

[02:26:20 - 02:26:22] So you know. 

[02:26:24 - 02:26:31] But aside from that, another thing is, uh, you also want to like look at the cash hit rate.

[02:26:31 - 02:26:50]  Okay, so when we have these multi-turn conversations, um, you know, if you see that the cash hit rate is really going down, um, that could, you know, point to an issue in a way, because, you know, when you have. 

[02:26:50 - 02:26:52] multi-turn conversations, right?

[02:26:52 - 02:26:57]  Like you would, you tend to have higher cash hit rates.

[02:26:57 - 02:27:09]  So, you know, if you have, you see that it's going down, it might be that something actually has broken and you need to kind of look at it.

[02:27:09 - 02:27:14]  And that's why, you know, looking at cash hit rate. 

[02:27:14 - 02:27:22] Like on the business dashboards, if you will, that people are monitoring the token usage and all those.

[02:27:22 - 02:27:30]  That's kind of a useful thing to have so that you know you sort of see what's happening there. 

[02:27:33 - 02:27:35] okay, um. 

[02:27:37 - 02:27:43] So you know, um, just again putting um everything um. 

[02:27:44 - 02:27:57] essentially together is, you know, with these chatbots, having citation, groundedness is really good to have.

[02:27:58 - 02:28:23]  And now this is a design choice to some extent that if it cannot find an answer or cite the source, Um, if you wanna allow the chatbot to answer, at least have that, you know, uh disclaimer that you know the model is answering, say, from its own knowledge, that it's not you know grounded in any actual source.

[02:28:23 - 02:28:27]  Um, so that you know you you kind of. 

[02:28:27 - 02:28:33] are putting that kind of informed disclaimer out.

[02:28:35 - 02:28:41]  The second thing is making sure that the kind of. 

[02:28:42 - 02:28:42] um. 

[02:28:43 - 02:29:20] schedule, whether it's nightly, whatever your cadence is, to re-embed the new documents and build the index, you know, making sure that you have, say, the recall at K metric as a gate, so that, you know, First, you make sure that you do refresh, you know, your vector database, and also make sure that once you refresh, you're not losing the quality.

[02:29:20 - 02:29:26]  So you want the freshness as well as, you know, the good retrieval quality, both of those.

[02:29:26 - 02:29:28]  And. 

[02:29:29 - 02:29:42] essentially every prompt um change should you know follow the same kind of um process as everything every other kind of code change that you have. 

[02:29:43 - 02:29:44] 네. 

[02:29:45 - 02:29:47] No. 

[02:29:48 - 02:29:52] that's kind of um. 

[02:29:52 - 02:30:00] they're almost at the end, em, so you know this is kind of, em. 

[02:30:01 - 02:30:06] ryan to like tell you if you're going to just remember a few things.

[02:30:06 - 02:30:09]  these are probably the kind of. 

[02:30:10 - 02:30:14] things to keep in mind is that em. 

[02:30:15 - 02:30:26] It is quite possible, obviously, with, you know, uml models that you would have this, you know, kind of silent killer, if you will.

[02:30:26 - 02:30:33]  So the offline scores would, you know, look good. 

[02:30:34 - 02:30:42] Whereas, you know, like online over time, you kind of see that things are degrading, okay?

[02:30:42 - 02:30:46]  So that it's possible to have that, okay?

[02:30:47 - 02:30:57]  The second thing, you know, with since we've been talking about the rag systems, obviously, and they are used in a very, very large number of. 

[02:30:58 - 02:31:08] domains and ML applications, you want to make sure that your embeddings don't go stale.

[02:31:08 - 02:31:11]  So if there's document change, you re-embed.

[02:31:12 - 02:31:19]  You kind of keep track of the quality with recall at K. 

[02:31:20 - 02:31:23] ah and then you know um. 

[02:31:24 - 02:31:30] essentially the context um low up okay so. 

[02:31:31 - 02:31:37] for example, if like in our lab we um. 

[02:31:38 - 02:31:40] we had top cake called the three right like. 

[02:31:41 - 02:31:45] Like how many chunks would you retrieve now?

[02:31:45 - 02:31:53]  If you change that, that could really make your context a lot larger, right?

[02:31:53 - 02:32:00]  Like for the sake of argument, let's say from from 3 you go to 30, right? 

[02:32:00 - 02:32:05] Um, now all of a sudden, you know, your context gets a lot larger.

[02:32:05 - 02:32:15]  So, you know, the latency goes up and, um, you know, you end up, you know, spending, say, more on inference.

[02:32:15 - 02:32:23]  So all of these, you know, can essentially add up to, um, you know your cost.

[02:32:23 - 02:32:32]  So that's another thing to keep in mind is like how much you allow this context to grow. 

[02:32:32 - 02:32:33] Okay. 

[02:32:36 - 02:32:48] And um, this is, these are just um reiterating that, you know, the um three domains we uh looked at.

[02:32:48 - 02:32:54]  So the recommendation, uh the fintech and uh the customer assist.

[02:32:54 - 02:32:58]  So all of these you essentially see um. 

[02:32:59 - 02:33:02] you know, if if you wanna kind of. 

[02:33:03 - 02:33:07] Build a project for yourself or capstone.

[02:33:07 - 02:33:08]  These are all you.

[02:33:08 - 02:33:12]  You can kind of take building blocks from all of these examples.

[02:33:12 - 02:33:18]  They they kind of cover a very wide range of applications.

[02:33:19 - 02:33:28]  So like, you know, the kind of bits and pieces from all of these are things that you essentially will need. 

[02:33:28 - 02:33:30] or your use cases. 

[02:33:32 - 02:33:37] em and actually that's pretty much it we can. 

[02:33:38 - 02:33:41] let's just go so um. 

[02:33:42 - 02:33:47] no, this is the sort of the mistakes, if you will.

[02:33:49 - 02:33:52]  so, you know, trying to. 

[02:33:52 - 02:34:04] Essentially, um, you know, trying to scale your operations, um, before you make sure that you have, you know, secured everything.

[02:34:04 - 02:34:16]  So we need to make sure everything from last week around, you know, authorization, authentication, all of those things is properly in place before we start scaling up. 

[02:34:17 - 02:34:19] So that's, you know, one thing.

[02:34:20 - 02:34:38]  The second thing is if you decide to have agents, you want to make sure that, you know, that the agent carries the same authorizations essentially or the tools that they use the same authorization as whoever is calling the agent. 

[02:34:39 - 02:34:40] em. 

[02:34:40 - 02:35:00] as well as you know making sure that if they're gonna and or the agent is gonna do something um that is not really reversible or the consequences of it are um severe uh you do include human in the loop or the human approval. 

[02:35:01 - 02:35:03] and then em. 

[02:35:03 - 02:35:05] you know, kind of, um. 

[02:35:06 - 02:35:15] making sure that you don't just um ignore, you know, these uh kind of silent business uh metric failures.

[02:35:15 - 02:35:15]  Okay.

[02:35:16 - 02:35:26]  So um you know, just trusting your offline numbers um without, you know, checking what's going on in production.

[02:35:26 - 02:35:32]  So always having, you know, the um a dashboard that kind of monitors. 

[02:35:32 - 02:35:42] Um, you know, all the business metrics you care about in real time, so that if something is drifting, you can catch it quickly. 

[02:35:44 - 02:35:49] Hey, um, and this is where we have come.

[02:35:49 - 02:35:58]  So you know, now we have all the um building blocks in place and um. 

[02:35:58 - 02:36:00] hopefully um. 

[02:36:01 - 02:36:13] you walk away with, you know, Um, some useful information that you can apply, you know, in your next project, next role. 

[02:36:14 - 02:36:15] and em. 

[02:36:16 - 02:36:21] With that, we can stop here.

[02:36:23 - 02:36:27]  I don't think we have enough time for a 5 minute break.

[02:36:27 - 02:36:29]  I actually went. 

[02:36:29 - 02:36:31] over by about 10 minutes.

[02:36:31 - 02:36:37]  so let's get started with the lab.

[02:36:37 - 02:36:38]  okay. 

[02:36:39 - 02:36:42] let me pull up the lab here. 

[02:37:33 - 02:37:35] okay, hero em. 

[02:37:38 - 02:37:39] 음. 

[02:37:40 - 02:38:01] So let me, um, I actually have run everything, so, um, this should make it slightly faster to go through this, but, um, for the lab, um, for today, we are going to run the docker again. 

[02:38:02 - 02:38:03] so em. 

[02:38:04 - 02:38:10] I mentioned this, but you know, I'm using this move it here. 

[02:38:12 - 02:38:34] so you see which one i'm using so i'm using docker desktop that's the one so you know because i have windows this was working the best for me and it took a little bit of time but i mean you can see you know how long it took but basically you know. 

[02:38:34 - 02:38:49] when you run this command, it, you know, um, essentially, you know, builds, as you can see, it's kind of going through, uh, step by step, you know, in terms of what to, um, do.

[02:38:49 - 02:38:53]  and if you look, let me just show you these here. 

[02:38:54 - 02:38:57] so the okay. 

[02:38:57 - 02:38:58] Sorry.

[02:38:59 - 02:39:01]  See if I can open.

[02:39:02 - 02:39:02]  There we go.

[02:39:03 - 02:39:08]  So, um, you know, these are the, oh god, no, really, sorry.

[02:39:08 - 02:39:11]  I was gonna try to open this one on the side.

[02:39:11 - 02:39:11]  There we go.

[02:39:12 - 02:39:18]  Um, so basically it's using these two Docker files, the inference and the API.

[02:39:19 - 02:39:24]  Okay, so these are kind of the steps that goes through and tries to build the Docker. 

[02:39:24 - 02:39:27] ses, you have both of these. 

[02:39:29 - 02:39:42] And... so if i come back here, you kind of see the docker file inference docker file api okay, and once this is built, um. 

[02:39:43 - 02:39:46] You can kind of see, it's just come down here.

[02:39:47 - 02:39:57]  And then, you know, it's built, built, then it, you know, creates this kind of private network, if you will, and then starts the server.

[02:39:58 - 02:39:58]  Okay.

[02:39:58 - 02:40:02]  So you see, it basically started.

[02:40:02 - 02:40:11]  And if you remember, we always run this uv corn ourselves, but this time, you know, the docker kind of kicked that off, right? 

[02:40:12 - 02:40:15] so that's that and then. 

[02:40:16 - 02:40:20] you can look at you know the yaml file as well.

[02:40:20 - 02:40:25]  okay, if you want, it's essentially the same set of information here. 

[02:40:27 - 02:40:27] adr.

[02:40:28 - 02:40:32]  So now with that um. 

[02:40:34 - 02:40:40] You can see we can um you know do the usual um health check, okay?

[02:40:41 - 02:40:49]  So the health check response, you know, we um it it's okay, nothing has been indexed yet.

[02:40:50 - 02:40:55]  The prompt is this one, it's not canary, okay?

[02:40:55 - 02:40:58]  Because it it's just sending all of these back. 

[02:40:58 - 02:41:04] so that we can kind of um you know see when we get to the um. 

[02:41:05 - 02:41:12] the part that's, you know, we want to do the canary, you know, you can kind of see what's the percentage and what's happening.

[02:41:13 - 02:41:19]  Okay, so then we do our usual ingestion.

[02:41:19 - 02:41:24]  Okay, so it's, you know, our good old sample docs.

[02:41:24 - 02:41:30]  We really just have three paragraphs and, you know, we do that ingestion. 

[02:41:32 - 02:41:39] So and you can see, by the way, if you look on this side, you kind of, for example, get the health. 

[02:41:40 - 02:41:41] Check here, right?

[02:41:42 - 02:41:44]  And then we get the ingestion.

[02:41:44 - 02:41:51]  So, you know, every message you sent here, there's, you know, the equivalent on the other side.

[02:41:52 - 02:41:56]  So I'm just going to make this a little larger so it's easier to see. 

[02:41:58 - 02:42:11] All right, so once we do the ingestion now, um, if you look, you know, our um engineer, sorry, ask the question. 

[02:42:12 - 02:42:16] you know the um engineering question. 

[02:42:19 - 02:42:19] and then. 

[02:42:20 - 02:42:26] be in the prompt in the answer you see it says prompt em what's the role. 

[02:42:27 - 02:42:36] and then it provides the answer right as well as um you know whatever the citation here's the citation okay. 

[02:42:37 - 02:42:42] so you can kind of see em that um you know this is. 

[02:42:43 - 02:42:52] kind of um similar to what he had seen actually last week that it said this is filtered out because it was um. 

[02:42:53 - 02:42:54] confidential, right?

[02:42:55 - 02:43:02]  So, um, this is sort of just repeating what we have seen, nothing really new here.

[02:43:03 - 02:43:10]  Then, you know, the next step is, um, we have. 

[02:43:11 - 02:43:13] Here, it's easy to see.

[02:43:14 - 02:43:21]  But basically, we say, okay, let's do a canary.

[02:43:22 - 02:43:26]  And the authorization is the admin, okay?

[02:43:27 - 02:43:37]  Because let's say, based on our governance, we don't want to, you know, allow anybody else to. 

[02:43:38 - 02:43:42] um, kick off the um. 

[02:43:43 - 02:43:44] you know canary.

[02:43:45 - 02:43:53]  so you can see here it says okay we have prompt a you know um and it hasn't really started anything yet.

[02:43:54 - 02:44:02]  it gives you the base um metrics okay so that's basically what we are gonna use um or what. 

[02:44:03 - 02:44:11] In theory, should be used at every stage as you're increasing kind of. 

[02:44:11 - 02:44:15] the person agent of traffic right as we discussed. 

[02:44:16 - 02:44:25] Okay, so then here, can see again uh so we say okay now start. 

[02:44:25 - 02:44:28] rag so this is starting the. 

[02:44:29 - 02:44:41] um, canary release and you can see saying 10% from B and there's the evaluation score.

[02:44:41 - 02:44:41]  Okay.

[02:44:42 - 02:44:48]  So now this went through because clearly, you know, that evaluation. 

[02:44:49 - 02:44:49] um. 

[02:44:50 - 02:44:52] Metric that passed.

[02:44:52 - 02:45:02]  Okay, so remember we have those built in kind of metrics that it should be over this and over that, you know, all of those paths.

[02:45:02 - 02:45:05]  So it has actually started.

[02:45:05 - 02:45:11]  Okay, so now you can see it says this is the status and then we have 10%.

[02:45:12 - 02:45:13] Ah. 

[02:45:14 - 02:45:17] of the traffic that's going for it.

[02:45:17 - 02:45:24]  And if you look here, you see there's an area, and then this is where we are starting it, right? 

[02:45:26 - 02:45:26] okay. 

[02:45:28 - 02:45:31] alright, so now. 

[02:45:34 - 02:45:41] All right, so now again, we can kind of look at, you know, our numbers.

[02:45:41 - 02:45:44]  This is kind of like just checking what the numbers are.

[02:45:44 - 02:45:58]  Okay, so here is saying production is prompt A, canary is prompt B, 10% of the traffic, and then it's showing you like the last SLO.

[02:45:58 - 02:46:00]  Okay, so this is kind of. 

[02:46:00 - 02:46:08] Now what does you know, what are the numbers essentially that we have here. 

[02:46:09 - 02:46:10] okay. 

[02:46:11 - 02:46:17] All right, so let's say everything is good, and then you want to promote.

[02:46:17 - 02:46:26]  So the first thing is notice that, you know, we have been using this token admin to do the promotion, okay?

[02:46:27 - 02:46:31]  Because that's essentially, you know, the authorization that we need. 

[02:46:32 - 02:46:34] Okay, so now. 

[02:46:34 - 02:46:42] if you look here and actually again, if we look on this side, you see the canary remote.

[02:46:42 - 02:46:48]  so that's this one and it says it's okay, everything looks fine. 

[02:46:49 - 02:46:49] Sorry. 

[02:46:50 - 02:47:01] and so um it says okay it's promoted now the production version is prompt b the previous version is prompt a okay. 

[02:47:03 - 02:47:04] All right.

[02:47:04 - 02:47:10]  Now let's try, you know, with kind of another number.

[02:47:10 - 02:47:14]  And this time, let's just give it like some really bad.

[02:47:14 - 02:47:16]  I can kind of see this.

[02:47:16 - 02:47:16]  Sorry.

[02:47:17 - 02:47:18]  Make it a little.

[02:47:19 - 02:47:19]  0.2.

[02:47:20 - 02:47:23]  Okay, so let's say this is a bad evaluation score.

[02:47:24 - 02:47:27]  So we don't really. 

[02:47:28 - 02:47:40] you know want this to go out the door right because it's a kind of not a good number okay so if we sent this right here. 

[02:47:41 - 02:47:43] Okay, this one.

[02:47:44 - 02:47:50]  Okay, so it says canary started, prompt B, em, 10%.

[02:47:50 - 02:47:58]  Okay, now if we try to promote this one, which is with the bad numbers, right?

[02:47:58 - 02:48:00]  That should not be promoted. 

[02:48:01 - 02:48:13] You can see that, you know, essentially it says the detail, the evaluate failed, evaluation scores too low, and it essentially rejects it.

[02:48:13 - 02:48:19]  Okay, so when you look on this side, on the server side, you see it says 409.

[02:48:19 - 02:48:22]  Okay, the canary doesn't allow the promotion to go through. 

[02:48:24 - 02:48:28] And these are very similar to what we did, you know, last week already.

[02:48:28 - 02:48:36]  This is just showing you now if you want to do the canary release, how it works.

[02:48:36 - 02:48:46]  And if I come here, if you go to app and then canary dot pi, you can kind of see all of these, right? 

[02:48:47 - 02:48:55] So this is the class essentially, and then here you can see the choosing the version, right?

[02:48:55 - 02:49:02]  So you can kind of see it's checking all of these kind of you know numbers here.

[02:49:03 - 02:49:11]  And if you remember like this this part about which user goes where essentially so that you know each request. 

[02:49:13 - 02:49:14] Doesn't randomly get assigned.

[02:49:14 - 02:49:16]  It's kind of by user.

[02:49:16 - 02:49:17]  Okay.

[02:49:17 - 02:49:21]  And then you see the promote right here.

[02:49:21 - 02:49:21]  Okay.

[02:49:21 - 02:49:27]  So you can kind of see exactly what's happening in the code if you want to look. 

[02:49:27 - 02:49:36] And the code structure is in a way that obviously you can change it and adapt it to your own use case.

[02:49:36 - 02:49:50]  Although, you know, we a lot of the numbers are kind of more hard-coded because we are not really calling any actual API or any like, you know, provider or anything else.

[02:49:51 - 02:49:52]  Like the structure is. 

[02:49:53 - 02:49:54] uh solid.

[02:49:54 - 02:50:03]  So if you want to take it and apply it for your own use case, um, you should have like very minimal changes uh that need to go through.

[02:50:04 - 02:50:04]  Okay. 

[02:50:06 - 02:50:10] All right, so now, you know, that kind of threw an error.

[02:50:10 - 02:50:15]  So now here you can see we will say, okay, then let's roll back.

[02:50:16 - 02:50:22]  And then the response is okay, we aborted canary because it wasn't good.

[02:50:22 - 02:50:29]  And we still have production version is prompt B because, you know, we had promoted before.

[02:50:29 - 02:50:30]  So. 

[02:50:30 - 02:50:30] That's sad. 

[02:50:32 - 02:50:36] now the other pieces that you know. 

[02:50:36 - 02:50:43] Are added kind of um this week on top is you know the cost and case study.

[02:50:43 - 02:50:56]  So this is obviously a made up cost analysis, but this shows you what you essentially the report you need to have when you want to have these kind of. 

[02:50:56 - 02:50:58] design discussions, right?

[02:50:58 - 02:51:03]  So, you know, kind of everything we saw in the lecture with the numbers.

[02:51:04 - 02:51:08]  Okay, so this is, you know, continuous training, the rollback.

[02:51:08 - 02:51:18]  Like if you have done any trade-off analysis, these are kind of like your trade-off analysis and, you know, What's the scenario?

[02:51:18 - 02:51:22]  What you know, what should be or what did you try, etc.

[02:51:23 - 02:51:24]  And then what is the recommendation?

[02:51:25 - 02:51:29]  Okay, and then it writes all of these to a agent.

[02:51:30 - 02:51:31]  All right. 

[02:51:34 - 02:51:53] now the other part is um you know trying um to have an agent run now if you remember this is kind of we hard coded it so the agent isn't like you know dynamic like it it will you know follow the same. 

[02:51:53 - 02:51:55] thing the same path.

[02:51:55 - 02:51:58]  So, you know, we can reproduce the behavior.

[02:51:59 - 02:52:10]  But essentially, if you run it and give it a goal, okay, so it's saying draft um pulling incident summary for building block and then give it the documents, right?

[02:52:11 - 02:52:18]  Um, It's sort of showing you, you know, that okay, it's getting the information.

[02:52:19 - 02:52:24]  It's trying to um, you know, break down the goal into what it has to do.

[02:52:24 - 02:52:27]  So it does a search, okay?

[02:52:27 - 02:52:30]  And then it calls a summarize tool. 

[02:52:31 - 02:52:41] There is your output and then there is, you know, this create ticket, which it doesn't have to call this right because it's em. 

[02:52:42 - 02:52:45] At least for this one, you're just summarizing, right?

[02:52:46 - 02:52:46]  Um. 

[02:52:48 - 02:52:55] But then you know, if you actually, I think I rerun it again here, you see. 

[02:52:57 - 02:52:59] Yeah, actually, you can see it.

[02:52:59 - 02:53:01]  Let me just rerun it to show you. 

[02:53:03 - 02:53:04] itil sla adl. 

[02:53:06 - 02:53:18] Okay, so you can see here is asking, you know, um, if it can approve or if I approve the gate, um, not gate creation, ticket creation.

[02:53:19 - 02:53:22]  And previously I said yes, but now I'm gonna say no.

[02:53:22 - 02:53:32]  And then you can see it says, okay, for creating the ticket, Um, it actually got rejected by the human.

[02:53:32 - 02:53:36]  Uh, it wasn't approved, so nothing, um, happened.

[02:53:37 - 02:53:42]  So this is kind of, um, trying to show you that, you know, the discussion. 

[02:53:43 - 02:54:01] Of you know, when you allow the agent to use tools, at least one way you can determine if you should have a human in the loop or not is whether the tool they're using is more of reading or is it writing, like making changes to a system.

[02:54:01 - 02:54:02]  And when it. 

[02:54:02 - 02:54:06] does have side effects in kind of the environment.

[02:54:06 - 02:54:15]  You want to make sure you have a human approver and the kind of the checks and balances in place.

[02:54:15 - 02:54:16]  Okay.

[02:54:17 - 02:54:22]  And that is the last part. 

[02:54:22 - 02:54:24] And with that, em. 

[02:54:25 - 02:54:34] We are at the end, so we can open it to questions.

[02:54:35 - 02:54:38]  I can actually let me just look at. 

[02:54:39 - 02:54:48] the chat to see if there's any questions there and feel free to ask your questions.

[02:54:48 - 02:54:52]  I guess I don't see anything here, but. 

[02:54:52 - 02:54:55] if you have any questions, um. 

[02:54:57 - 02:54:58] Please come. 

[02:55:01 - 02:55:02] and ask. 

[02:55:08 - 02:55:11] People have been very quiet for the last couple of weeks.

[02:55:11 - 02:55:11]  So. 

[02:55:17 - 02:55:19] Is everyone awake?

[02:55:19 - 02:55:20]  Just checking. 

[02:55:26 - 02:55:27] Okay, good. 

[02:55:28 - 02:55:30] and I saw people um. 

[02:55:32 - 02:55:41] oh thank you for um you know attending and um you know staying till the very last class um. 

[02:55:41 - 02:55:52] Feel free to connect with me on LinkedIn and um you know um reach out um with questions or anything.

[02:55:53 - 02:55:58]  Um if I can be of help, I would uh love to stay in touch. 

[02:56:02 - 02:56:02] alright. 

[02:56:07 - 02:56:08] Oh, I'm sorry.

[02:56:09 - 02:56:16]  I know six weeks, honestly, I'm gonna go on record and say this for all of this material, it's a lot.

[02:56:18 - 02:56:48]  I, if I have to say, I think it has been at least 12 to 13 years worth of, you know, me doing these things to learn everything I talked about and I'm constantly learning more and more as I've been telling you like I'm literally learning every week so it is a lot of material um but as long as you know you either picked up a few points or at least you know where to go to look you know when you need to. 

[02:56:49 - 02:56:50] em. 

[02:56:50 - 02:56:54] implement something that that's really what um. 

[02:56:55 - 02:56:57] you need to take away right. 

[02:57:01 - 02:57:03] okay, alright, well, um. 

[02:57:04 - 02:57:05] Nice.

[02:57:06 - 02:57:11]  Well, I haven't met all of you, but sort of virtually meeting all of you.

[02:57:11 - 02:57:16]  And good luck in your next endeavors, right?

[02:57:16 - 02:57:19]  And happy holidays, happy new year, take care.

[02:57:20 - 02:57:27]  Oh, actually, just if you search for Tanya Rusais, where I'm the only one, I don't think there are. 

[02:57:27 - 02:57:29] em let me just look here. 

[02:57:34 - 02:57:34] yep. 

[02:57:37 - 02:57:38] thank you. 

[02:57:40 - 02:57:43] All right, here is linkedin.

[02:57:44 - 02:57:46]  Yep, happy holidays to everyone.

[02:57:48 - 02:57:56]  Hope you get some time off from work, school, whatever you're doing and get some relaxation times.

[02:57:57 - 02:57:58]  All right, take care everyone.

[02:57:59 - 02:57:59]  Bye.

---

## 笔记来源与原文链接

**来源**：得到大脑（biji）笔记 ｜ **note_id**：1930719620688812728 ｜ **原始笔记**：[https://www.biji.com/note/1930719620688812728](https://www.biji.com/note/1930719620688812728) ｜ **原视频**：[https://www.bilibili.com/video/BV1SdSxzeEp3/?p=6](https://www.bilibili.com/video/BV1SdSxzeEp3/?p=6) ｜ **创建**：2026-12-24 22:32:48 ｜ **导出**：2027-01-01
