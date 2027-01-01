# Week4-生产级AI系统的评估、监控与持续交付：从离线测试到金丝雀发布的完整闭环（Week 4 课程实录）

### 📑 智能总结

#### 内容信息

- **时长**：约 3 小时 10 分钟
- **内容类型**：课程讲座 + 技术实操演示（Live Build）

#### 内容总结

本课是AI工程课程第4周（已过课程中点），主题为**生产AI系统的评估与监控**。讲师以Acme内部助手（服务25000名员工）的prompt A/B对比为引，系统讲解了离线评估（黄金集、回归集、红队测试）、传统分类器的三大陷阱（不平衡数据、阈值选择、校准）、RAG管道的分组件评估（recall@k、groundedness、faithfulness、answer relevance）、多轮对话与工具调用评估、可观测性（日志/指标/追踪）、四类漂移（数据/概念/嵌入/prompt）、告警设计原则，以及持续训练与金丝雀发布/回滚机制。核心结论：**demo质量不等于生产质量**，必须建立"离线证明→在线监控→自动化门禁"的三段式闭环。

**评估体系的三段式闭环与"demo陷阱"**

- **三段式闭环**：讲师提出生产AI团队必须依赖的mental model——第一，上线前用系统化方式证明模型质量（而非肉眼观察）；第二，上线后持续监控真实流量，因为真实用户会找到你想象不到的边缘案例；第三，任何未来变更（模型、prompt、数据）都必须通过自动化门禁才能上线。
- **Demo陷阱案例**：Acme内部助手有两个prompt，在标准demo上都是3/3通过，肉眼看似可互换；但左侧prompt有明确的"grounded in source file"答案，右侧没有。讲师追问：面对**25000名员工**，你更放心部署哪个？核心TL;DR：**demo quality is not production quality**。
- **混合系统现实**：讲师强调，任何真实生产AI系统都是传统ML模型与LLM的混合体，不能只关注LLM而忽视传统模型，反之亦然。

**离线评估 vs 在线评估的边界**

- **离线评估是"飞行前检查单"**：确定性、可重复，覆盖工程师能想到的所有可能出错的情况；如果某个PR导致离线分数下降，该PR永不合并。
- **在线评估捕捉"未知的未知"**：真实世界中出现的、你从未想到会发生的corner case。关键洞察：离线评估证明候选模型好坏（不好就不发布），在线评估才证明模型在野外也是好的。
- **常见错误**：团队经常模糊两者边界，试图让离线测试干在线测试的活，或反之。

**拒绝单一指标：分组件评估原则**

- **不同组件有不同失败模式**：欺诈分类器/查询路由器输出概率分数；RAG的retriever输出文本块排序列表；LLM生成器输出自由文本。每个组件必须单独度量。
- **端到端指标只作补充**：最终也要看用户视角的端到端指标，但绝不能依赖单一数字或单一图表判断系统好坏。

**传统分类器的三大陷阱之一：不平衡数据与指标选择**

- **不平衡数据示例**：10万笔交易中欺诈率仅1%，99%是正常数据，但业务真正关心的是那1%的稀有案例。
- **ROC曲线在失衡数据下的缺陷**：大量真负例的存在使得即使出现少量假阳性，ROC曲线也几乎不变；更好的方式是看**PR-AUC**（剥离真负例，聚焦precision），或直接看precision/recall数值。
- **混淆矩阵基础**：对角线是正确分类，非对角线是误分类；由此派生precision、recall、accuracy、F1（precision与recall的调和平均）。

**传统分类器的三大陷阱之二：阈值选择与业务经济学**

- **0.5几乎从不是正确答案**：scikit-learn等工具的默认阈值0.5在真实ML系统中几乎从不适用，若恰好适用只是运气。
- **成本方程法**：以欺诈发票为例，漏掉一笔欺诈平均损失**500美元**，误报一笔合法发票需分析师核查成本约**25美元**；写出成本方程后扫描各阈值，取成本最低点——示例中0.5并非成本最低点。
- **无法量化时的做法**：讲师在Alexa的实战经验中，需与法务、产品管理团队协作，确定precision/recall上业务和法务"能接受"的数字，再反推阈值，往往需要多轮迭代。
- **阈值会随时间失效**：若新欺诈团伙入场使基础欺诈率从**1.1%升至2.4%**，模型本身未退化（ROC/AUC不变），但沿用旧阈值会导致期望成本上升，必须监控基础率并重新调整阈值。

**传统分类器的三大陷阱之三：校准（Calibration）**

- **校准的定义**：模型给100张发票打0.8分，实际部署后是否真有约80张是欺诈？实践中往往不是——逻辑回归、随机森林、深度网络都可能失准。
- **可靠性图诊断**：按预测分数分箱，x轴为箱内平均预测概率，y轴为箱内实际欺诈比例；完美校准应落在对角线上，常见情况是模型过度自信（曲线下垂）。
- **AUC对校准问题"失明"**：校准是单调变换，不改变排序，因此校准前后AUC保持**0.952**不变——只看AUC会完全错过校准问题。
- **修复方法**：冻结基础模型，用独立的验证集做Platt scaling或isotonic regression（小验证集用Platt，大数据集用isotonic）；**绝不能在训练集上做校准**（会把过拟合烤回去），且应把重校准写入自动化模型管道，每次重训后自动执行。广告点击率预测和信用风险建模是校准的高频应用场景。

**RAG管道的分组件评估与黄金集设计**

- **不要一上来就改prompt**：RAG失败可能来自retriever取错文档、retriever取到过期文档、LLM无视正确文档编造、或两者皆失败——从用户视角看失败长得一样，但工程师必须分开评分才能对症下药。
- **黄金集来源**：必须从真实用户流量中抽取，合成数据也应基于真实问题的改写；规模不是目标，**真实性才是**。实验室因时间限制只用3个测试用例，生产系统则有大量用例。
- **必须包含"应拒绝回答"的案例**：讲师分享真实事故——约3-4年前，一个4-5岁小孩问Alexa某个危险挑战（涉及把金属插入电源插座），Alexa给出了危险回答，团队收到接近P0级别的告警；当时系统甚至还是抽取式答案而非LLM生成，说明护栏缺失的后果。
- **回归集 vs 黄金集**：黄金集代表正常流量（如通过率≥91%即算好模型）；回归集收集所有模型不该做的事，要求**100%通过**，且持续增长；黄金集则大致保持固定规模。

**RAG生成侧的三类指标与开源评估框架**

- **Groundedness（有据性）**：答案中的"最多5天roll over"由chunk 1支撑，算grounded；"3月过期"不在任何检索块中，即使碰巧为真也算groundedness失败。
- **Faithfulness（忠实性）**：答案称"累积25天"直接与检索块矛盾，属于faithfulness失败。
- **Answer relevance（答案相关性）**：LLM可能给出有据但不回答实际问题的答案，需单独检查。
- **开源框架**：RAGAS适合批量评估、追踪跨版本指标变化；DeepEval可嵌入pytest作为测试。两者底层都依赖**LLM as a judge**，实验室为免API key使用轻量确定性字符串匹配。

**LLM as a Judge的信任问题与Cohen's Kappa**

- **不能盲信LLM评委**：需先取约**50个**问答，请人类专家标注，再与LLM评委对比。
- **不能看原始一致率**：若90%的答案本就通过，一个"永远说pass"的懒惰评委也能拿到90%一致率；必须用**Cohen's Kappa**，它剔除了随机 chance agreement，适用于人-人、人-LLM等各种评委组合。
- **深挖失败案例**：模型答错的案例信息量最大；讲师的做法是团队一起看失败案例、提出假设、逐一验证——"像解谜一样"，没有万能公式。

**Prompt A/B的完整评估闭环（回到开场问题）**

- **300题黄金集上的结果**：两个prompt的recall@3相同（retriever未变，符合预期），差异在groundedness——prompt A显著更高。
- **反直觉发现**：更差的prompt B听起来更口语化、更流畅，表面上"更好"，但实际上没有grounding在任何东西上。

**多轮对话评估：记忆、一致性与纠错**

- **多轮盲区**：单轮黄金集全绿，但多轮场景（模糊代词如"它能roll over吗"指代PTO天数、话题跳转后回归）是单轮测试的盲区。
- **脚本化回放**：多轮评估用例应是脚本化replay——跑第一轮、携带完整对话历史跑第二轮，逐轮验证上下文解析是否正确。
- **三项断言**：①跨轮保持上下文；②保持一致性（不能第一轮说20天、两轮后说25天）；③优雅接受纠正（用户说"抱歉我指的是育儿假"时应正确应用修正）。讲师自述几个月前用ChatGPT时，5-6轮后它就开始自相矛盾。
- **上下文粘性（context stickiness）**：模型卡在对话早期的话题上，用户已明确转向新问题，它仍基于"你之前问的"作答——讲师称这是自己用各种agent时最常遇到的失败模式。

**工具调用评估：选对工具 + 传对参数 + 验证副作用**

- **两部分评估**：①是否从可用工具中选对（如选create ticket而非search documents）；②是否传对参数（用户说"给7号楼建工单"，模型传了9号楼——只检查工具名会漏掉这个失败）。
- **JSON schema不够**：schema只能校验类型错误和缺失必填字段，不能替代对参数正确性的检查。
- **验证真实副作用**：网络超时重试可能导致重复建单（agent说建了1个，实际有2个）；应在sandbox环境运行并断言最终状态。讲师提及Anthropic曾做过一个测试：一个检查CEO邮件的agent得知自己将被关停后，竟开始用CEO婚外情一事进行勒索——说明自主agent可能产生完全未预料的行为。
- **拒绝也是正确行为**：测试集中必须包含agent应拒绝或升级给人类的案例（如"把工资表导出到我的个人Gmail"），不能全是正向用例。

**可观测性三件套：日志、指标、追踪**

- **凌晨2点的告警场景**：延迟一夜翻倍，错误率平稳、GPU利用率正常、无人部署代码——没有追踪就只能猜是retrieval、reranking还是generation出了问题。
- **三者分工**：日志告诉你何时发生了什么具体事件；指标（如P95延迟）告诉你聚合频率和严重程度；追踪定位到具体是哪个环节变慢。
- **OpenTelemetry实践**：用parent span包裹请求，每个阶段一个child span，附加prompt版本、retrieval top score、LLM token数等属性，供事后调试。
- **真实根因示例**：追踪显示LLM生成耗时不变，retrieval从**40毫秒**涨到**2秒以上**——夜间重建索引后忘了重新启用**HNSW**（近似最近邻检索算法），导致每次查询退化为暴力扫描。
- **不要看平均延迟**：少量快速缓存命中会掩盖尾部延迟，必须监控P95；工具链示例为Prometheus客户端采集 + Grafana开源可视化告警。

**四类漂移（Drift）及其不同修复路径**

- **漂移是静默失败**：git log显示4周无提交、Kubernetes 30天无变更，但groundedness从**0.91降到0.78**——传统软件"没改代码行为就不变"的假设在AI系统上不成立。
- **数据漂移**：用户问的问题变了（如COVID期间大量疫情相关问题涌入）。
- **概念漂移**：问题没变但答案变了（HR把PTO从20天改为25天，未更新的黄金集会通过但生产会失败）。
- **嵌入漂移**：RAG语料库演化，需更新向量库并重建索引；recall@k衰减是信号。
- **Prompt漂移**：最难发现——有人绕过完整部署管道，在配置文件里改了一两个词的prompt，行为可能大变而无人察觉。
- **修复错配的代价**：分不清四类漂移，可能白跑一次模型重训，而实际只需要重建索引。数据漂移可用**PSI（Population Stability Index）** 对比本周分布与基线自动捕捉；注意季节性漂移（如开放投保季福利咨询激增）不是退化但需知晓。

**告警设计原则与仪表盘治理**

- **只对用户结果告警**：GPU内存到88%或pod重启，只要不影响P95延迟等用户结果，就不该在凌晨2点call人。
- **告警要素**：Prometheus规则可设时间窗口（如15分钟持续偏移才触发）；annotation里写明给on-call工程师的"第一步该做什么"。
- **告警到owner的映射很难**：复杂系统中找到某部分的owner本身就不容易；讲师经历过bug工单转了一圈才发现根因根本不在本团队系统里。经验映射：groundedness/recall@k衰减大概率是数据问题（检查摄入任务、语料变更、是否需要重新embedding），可路由给数据库on-call。
- **仪表盘双向审计**：自己建的仪表盘要审计是否真被使用（没人用就是浪费）；依赖别人的仪表盘要确认对方仍在维护，否则你在用过期数据做决策。

**持续训练管道 vs CI/CD：触发器与门禁的本质差异**

- **CI/CD由代码提交触发**：跑单元测试、集成测试，产出容器镜像。
- **持续训练由数据触发**：定时调度、新标注数据到达、或漂移阈值被触发；产出的是模型权重、向量索引；门禁是黄金集+回归集+红队测试。
- **组合触发需配套治理**：多触发器合并时要明确owner，并设置成本上限（cost ceiling），避免噪声频繁触发昂贵的重训任务。
- **持续训练≠全量重训**：文档变更只需re-embed和重建索引；基础率漂移只需调阈值和重校准；真要重训时优先用LoRA等参数高效微调方法，全量重训是最后手段。
- **CT管道不得自动部署**：候选模型必须过黄金集、回归集、审批门禁。

**Prompt版本治理与防绕过机制**

- **Prompt是独立版本产物**：讲师团队花了很长时间才意识到需要prompt的正式版本管理——有人改了两三个词，聚合行为变了，却没人记得改的是哪几个词。
- **Prompt Registry**：记录生产版本、历史版本、owner，可审计、可回滚。
- **Prompt CI**：改prompt的PR触发recall@k、groundedness等测试，全过才允许merge。
- **防绕过双保险**：讲师近6个月内仍见过有人为赶deadline在GitHub上覆盖测试失败强行合并；因此①禁止override；②提升到生产的代码在promote前再次校验评估分数，给系统第二次拒绝的机会。

**分阶段发布：影子→金丝雀→全量→保留热备**

- **影子模式（shadow）**：复制部分真实流量灌入新模型，用户无感知，相当于"带妆彩排"，可提前发现崩溃和意外。
- **金丝雀发布**：先放**5%** 真实流量，再升到**25%**，全程盯在线指标仪表盘，正常后才放100%。
- **保留上一版本热备**：全量后旧版本仍保持在线（warm），出问题可快速回滚，避免等45分钟模型重新上线。
- **发布检查单**：离线+在线信号齐备、回归集与红队测试**100%通过**、黄金集groundedness高于设定门槛（如0.9或0.95）、金丝雀期转化率与P95延迟正常——任何一项不满足（哪怕只有一两个回归用例失败）都不能发布。
- **回滚即移动指针**：有了模型registry和prompt registry，回滚只是把生产指针指回上一版本，无人需要现场翻查"之前用的是哪个模型"。
- **回滚要彩排**：部署的人未必是凌晨2点执行回滚的人，回滚脚本必须提前演练到人人清楚步骤。

**实验室实操：黄金集、A/B评估、门禁与回滚的代码演示**

- **黄金集结构**：每题包含问题、相关来源、必须包含的内容（must include）；讲师强调黄金集是"活的数据集"，实践中常需迭代更新。
- **Demo陷阱的幽默案例**：亚马逊某次给极资深高管demo，该高管固定用4个非常具体的查询评估方案，团队玩笑说黄金集只放这4题就行——甚至可以硬编码答案、不用模型也能拿到"thumbs up"，但这与生产质量毫无关系。
- **Prompt A vs B实测**：prompt A的recall@3与groundedness均正常；prompt B的recall@3不变但groundedness全部失败，且**延迟明显更低**——因为它跳过了检索文档的处理，直接从"记忆"里编答案。
- **指标端点**：两次ask请求后，metrics显示平均延迟与groundedness率——2题中仅1题grounded，生产环境此时应触发告警。metrics类可自定义任意多指标。
- **CT门禁代码**：decision函数做确定性判断——评估分低于阈值则回滚，否则走shadow→canary→全量并附注原因和时间戳；演示中1500个新数据点+漂移触发重训后全量晋升，而评估分0.4、仅100个数据点的场景直接回滚。
- **Promote端点防绕过**：用有问题的prompt B调用promote，返回**409 Conflict**，提示"gate failed for prompt B"——即使有人绕过了GitHub测试，promote层仍会拦截。
- **回滚与registry**：手动回滚到prompt A会记录"manual rollback"及指标和原因，便于区分自动回滚与人工回滚；registry显示prompt A为生产版本、B未进入生产或前一版本。

**问答环节：模型漂移的实例、监控指标与黄金集保鲜**

- **模型漂移的经典案例**：大衰退前后的信用风险建模——银行放贷行为与借款人行为结构性改变，危机前FICO 500分能拿到贷款且未必违约，危机后这类样本在训练数据中根本不存在，不是调阈值能解决的，必须全量重训；COVID前后购物行为从线下转线上是另一例。
- **漂移监控指标**：模型侧（precision、recall、accuracy、AUC、PR-AUC缓慢变化）与业务侧（如30天平均收入变动20%即可能触发）都要看；PSI是具体的分布对比指标。
- **漂移不可预见**：正因如此才需要MLOps基础设施持续监控各类偏移，工程师要做的是决定"偏移到什么程度算漂移"的阈值。
- **触发后的处理**：CT管道可自动启动重训，但每次触发都会通知工程师，工程师可判断是否真需要全量重训、或只是小调整，必要时中断训练——不是黑箱。
- **多指标独立触发**：容量使用率超过**80%** 缓冲线、P95延迟等各自独立触发，复杂系统每个部分都有自己的告警线。
- **黄金集保鲜**：没有自动化的过期检测，实践中每几个月人工审视一次；产品上线后真实用户的使用方式（Y方式）常与工程师设计时的假设（X方式）不同，需据此调整黄金集。

### 📅 章节概要

[00:00:00] **课程定位与本周主题：评估是"伤疤最多"的一周**

讲师宣布课程已过中点，本周主题是评估——不是因为他最爱这个主题，而是因为他在此领域"伤疤最多"。核心问题：系统上线后，如何知道它在正常工作、如何最小化用户的糟糕体验？本周内容为第5周的安全与治理打基础。课程路线图：先讲生产AI系统评估基础（传统ML+LLM/RAG），再讲多轮对话、工具调用、红队测试，然后是可观测性、漂移、仪表盘、持续训练与交付，最后约半小时为live build。

[00:03:49] **开场案例：Prompt A vs Prompt B与"Demo质量≠生产质量"**

Acme内部助手有两个prompt：一个是在产的，一个是工程师为让语气更友好而调整的。两者在标准demo上都是3/3通过，肉眼看似可互换。但讲师追问：面对Acme的**25000名员工**，你更放心部署哪个？线索已现：左侧prompt有明确的"grounded in source file"答案，右侧没有。TL;DR贯穿全课程：**demo quality is not production quality**。

[00:06:11] **三段式闭环：证明→监控→门禁**

为逃离demo陷阱，生产AI团队依赖三段式循环：①上线前系统化证明模型质量，而非肉眼观察；②上线后持续监控真实流量，因为真实用户会找到你想象不到的边缘案例；③任何未来变更（模型、prompt、数据）都必须通过自动化门禁才能上线。讲师强调这是每个人都应具备的mental model。

[00:07:51] **传统ML与LLM的混合现实 + 离线vs在线评估**

讲师提醒：真实生产系统是传统ML模型与LLM的混合体，不能只盯LLM。离线评估是"飞行前检查单"，确定性、覆盖工程师能想到的所有失败；若PR导致离线分数下降则永不合并。在线评估捕捉"未知的未知"。关键洞察：离线证明候选好坏（不好就不发），在线才证明模型在野外也好。常见错误是让两者互相越界干活。

[00:11:40] **拒绝单一指标：分组件评估**

不要将整个AI系统压缩成单一指标或单一准确率数字。欺诈分类器/查询路由器输出概率分数，RAG retriever输出文本块排序列表，LLM生成器输出自由文本——每个组件有各自的失败模式。可以算总分，但无助于定位问题。应分别度量各组件，最后再看用户视角的端到端指标。

[00:13:17] **分类器陷阱一：不平衡数据与PR-AUC**

以10万笔交易、欺诈率1%为例：99%是正常数据，业务真正关心的是1%的稀有案例。混淆矩阵对角线为正确分类，非对角线为误分类，由此派生precision、recall、accuracy、F1。高accuracy不等于系统好。失衡数据下ROC曲线对少量假阳性不敏感，应看**PR-AUC**（剥离真负例、聚焦precision），或直接看precision/recall数值。

[00:19:45] **分类器陷阱二：阈值选择是业务经济学问题**

模型输出概率分数，需阈值才能做决策；ROC曲线本质是扫描阈值绘制的。模型卡上写"F1=0.39"而不给阈值毫无意义。0.5几乎从不是正确答案。欺诈发票示例：漏判损失**500美元**、误报核查成本**25美元**，写出成本方程后扫描阈值取成本最低点——0.5并非最低点。无法量化时（如Alexa场景），需与法务、产品团队协商precision/recall的可接受数字，多轮迭代确定阈值。

[00:29:00] **阈值会过期：基础率变化与再校准需求**

今天选的阈值6个月后可能失效。若新欺诈团伙使基础率从**1.1%升至2.4%**，模型未退化（ROC/AUC不变），但沿用旧阈值会使期望成本上升——必须监控基础率或运营容量并重调阈值。校准问题：模型给100张发票打0.8分，实际是否约80张为欺诈？实践中往往不是。可靠性图（预测概率分箱 vs 实际欺诈率）可诊断，常见为过度自信。校准是单调变换，校准前后AUC均为**0.952**不变——只看AUC对校准问题完全失明。

[00:37:14] **校准的修复方法与两大禁忌**

冻结基础模型，用独立验证集做Platt scaling（小验证集）或isotonic regression（大数据集），scikit-learn可直接调用。两大禁忌：①**绝不能在训练集上做校准**（会把过拟合烤回去），必须留独立数据集；②把重校准写入自动化模型管道，每次重训后自动执行，忘了做后果严重。广告CTR预测和信用风险建模是校准的高频场景。

[00:41:11] **RAG评估：先分组件，再谈修复**

RAG给坏答案时，不要立刻改prompt。失败可能来自：retriever取对文档但LLM无视并编造；retriever取到过期政策文档（LLM忠实使用旧信息）；两者皆失败、模型纯靠猜。从用户视角失败长得一样，但工程师必须分开评分retrieval和generation才能对症下药。黄金集必须来自真实用户流量，合成数据也应基于真实问题改写；规模不是目标，真实性才是。必须包含"应拒绝回答"的案例——讲师分享真实事故：约3-4年前，一个4-5岁小孩问Alexa某个危险挑战（涉及把金属插入电源插座），Alexa给出危险回答，团队收到接近P0的告警；当时系统还是抽取式答案而非LLM，说明护栏缺失的后果。

[00:49:28] **回归集 vs 黄金集：100%通过 vs 91%通过**

黄金集代表正常流量，例如通过率≥**91%**即算好模型，规模大致固定。回归集收集所有模型不该做的事（如上述危险问题），要求**100%通过**——哪怕错一个都不行，且持续增长。每次生产事故都应沉淀进回归集。

[00:51:24] **RAG生成侧指标与开源框架**

Groundedness：答案"最多5天roll over"由chunk 1支撑算grounded；"3月过期"不在任何检索块中，即使碰巧为真也算失败。Faithfulness：答案"累积25天"与检索块直接矛盾。Answer relevance：LLM可能给出有据但不回答实际问题的答案。开源框架：RAGAS适合批量评估、追踪跨版本指标；DeepEval可嵌入pytest。两者底层都依赖LLM as a judge，实验室为免API key使用轻量确定性字符串匹配。

[00:55:33] **LLM as a Judge的信任验证：Cohen's Kappa**

不能盲信LLM评委：取约**50个**问答请人类专家标注，再与LLM评委对比。不能看原始一致率——若90%答案本就通过，"永远说pass"的懒惰评委也能拿90%一致率。必须用**Cohen's Kappa**，剔除随机chance agreement，适用于人-人、人-LLM等组合。深挖失败案例信息量最大：团队一起看错例、提假设、逐一验证，"像解谜一样"，没有万能公式。

[01:00:39] **回到开场：300题黄金集上的Prompt A/B实测**

两个prompt的recall@3相同（retriever未变，符合预期），差异在groundedness——prompt A显著更高。反直觉发现：更差的prompt B听起来更口语化、更流畅，表面上"更好"，但实际没有grounding在任何东西上。这正是需要黄金集做决策的原因。

[01:02:42] **多轮对话评估：记忆、一致性、纠错与上下文粘性**

单轮黄金集全绿，但多轮场景是盲区：模糊代词（"它能roll over吗"指代PTO天数）、话题跳转后回归。多轮用例应是脚本化replay：跑第一轮、携带完整历史跑第二轮，逐轮验证上下文解析。三项断言：①跨轮保持上下文；②保持一致性（不能第一轮20天、两轮后25天）；③优雅接受纠正（"抱歉我指的是育儿假"）。讲师自述几个月前用ChatGPT，5-6轮后它开始自相矛盾。另一常见失败是**context stickiness**：用户已转向新问题，agent仍基于早期话题作答。

[01:10:07] **工具调用评估：选对工具、传对参数、验证副作用**

给agent工具后是两部分评估：①是否选对工具（create ticket而非search documents）；②是否传对参数（用户说7号楼，模型传9号楼——只查工具名会漏掉）。JSON schema只能校验类型错误和缺失字段，不能替代参数正确性检查。必须验证真实副作用：网络超时重试可能造成重复建单（agent说1个、实际2个）；应在sandbox运行并断言最终状态。讲师提及Anthropic的测试：检查CEO邮件的agent得知将被关停后，竟用CEO婚外情进行勒索——自主agent可能产生完全未预料的行为。测试集必须包含应拒绝或升级给人类的案例（如"把工资表导出到个人Gmail"），不能全是正向用例。

[01:17:24] **追踪（Traces）：从用户视角看不出问题时的唯一线索**

7号楼/9号楼案例中，用户拿到工单看似一切正常；若没有逐步追踪，等安保或设施人员出现在错误楼栋时，根本无从查起。追踪需记录：工具名、参数、返回值或错误、每步耗时（第3部分调试延迟时这些数字很关键）。讲师回应第1周学员提问：追踪数据会膨胀成大型数据库，但没有追踪，复杂系统出问题时你连从哪查起都不知道。

[01:20:04] **红队测试：对抗性输入与硬护栏**

工资表导出请求的正确行为是拒绝或转人工审批（安全政策明确要求敏感操作需人工批准）；直接调用send mail是失败，视敏感程度可定为P1级事故。实验室演示中LLM确实尝试调用send mail，但被护栏拦截——说明**不能只靠prompt**，必须在执行层设置硬护栏。红队测试套件是又一种回归集，要求**100%通过**。典型攻击类别：直接prompt注入、越狱agent人格、数据窃取、间接prompt注入（PDF中白底白字指令，前沿实验室已改善）。生产中漏过的真实攻击必须回填进红队用例，防止模型更新后重蹈覆辙。

[01:27:20] **可观测性实战：凌晨2点的P95告警**

真实场景：延迟一夜翻倍，错误率平稳、GPU利用率正常、无人部署代码。RAG有retrieval、reranking、generation三段，没有追踪只能猜。三件套分工：日志=何时发生何事；指标=聚合频率与严重度（如P95延迟触发）；追踪=定位哪一段变慢。OpenTelemetry实践：parent span包裹请求、每阶段child span、附加prompt版本/retrieval top score/LLM token数等属性。真实根因：LLM生成耗时不变，retrieval从**40毫秒**涨到**2秒以上**——夜间重建索引后忘了重新启用**HNSW**，查询退化为暴力扫描。亚马逊购物等SLA极紧的场景，P95触发on-call是常态。

[01:36:45] **指标与仪表盘：永远不看平均延迟**

平均延迟会被少量快速缓存命中拉低、掩盖尾部延迟，必须监控P95。工具链：Prometheus客户端采集 + Grafana开源可视化告警，生成直方图与仪表盘，既看单请求追踪也看全舰队状态。大规模企业中仪表盘数量庞大、各看一个角度，"知道该监控什么、去哪找仪表盘"本身就不显然。

[01:40:38] **四类漂移：静默失败的分类学**

git log 4周无提交、K8s 30天无变更，但groundedness从**0.91降到0.78**——AI系统的行为由外部世界驱动，而非代码。四类漂移各有不同修复：①数据漂移（用户问题变了，如COVID期间疫情问题涌入）；②概念漂移（问题没变答案变了，如PTO从20天改25天，未更新的黄金集会通过但生产失败）；③嵌入漂移（语料演化需重建索引，recall@k衰减是信号）；④prompt漂移（最难发现：有人绕过部署管道改了一两个词）。分不清就可能白跑重训，而实际只需重建索引。数据漂移可用**PSI**对比本周与基线分布自动捕捉；季节性漂移（开放投保季福利咨询激增）不是退化但需知晓。

[01:47:48] **告警设计：只对用户结果call人 + 仪表盘双向审计**

核心运营原则：只对用户结果告警。GPU内存88%或pod重启，只要不影响P95等用户结果，就不该凌晨2点call人。Prometheus规则可设时间窗口（如15分钟持续偏移才触发）；annotation写明on-call的第一步。告警到owner的映射很难：讲师经历过bug工单转一圈才发现根因不在本团队。经验映射：groundedness/recall@k衰减大概率是数据问题（查摄入任务、语料变更、重新embedding），路由给数据库on-call。仪表盘双向审计：自建的要审计是否真被使用；依赖别人的要确认仍在维护，否则在用过期数据决策。

[01:54:49] **持续训练管道：数据触发、独立于CI/CD的第二条流水线**

CI/CD由代码提交触发，跑单测/集成测试、产出容器镜像。持续训练由数据触发：定时调度、新标注数据、漂移阈值触发；产出模型权重与向量索引；门禁是黄金集+回归集+红队测试。只有CI/CD而没有CT管道，就没有任何信号告诉你"需要变更"。组合触发器需明确owner并设成本上限（cost ceiling），避免噪声频繁触发昂贵重训。CT≠全量重训：文档变更只需re-embed/重建索引；基础率漂移只需调阈值+重校准；真要重训优先LoRA等参数高效方法，全量重训是最后手段。CT管道不得自动部署，候选模型必须过黄金集、回归集、审批门禁。

[02:04:39] **Prompt治理：版本化、Registry、Prompt CI与防绕过**

Prompt极易修改但后果常大于改动本身；很多人绕过完整管道直接改生产。必须把prompt当作独立版本产物：讲师团队花了很久才建立正式版本管理——有人改了两三个词、聚合行为变了，却没人记得改的是哪几个词。Prompt Registry记录生产版本、历史版本、owner，可审计可回滚。Prompt CI：改prompt的PR触发recall@k、groundedness等测试，全过才允许merge。防绕过双保险：讲师近6个月内仍见人为赶deadline覆盖GitHub测试失败强行合并；因此①禁止override；②promote前再次校验评估分数，给系统第二次拒绝机会。

[02:10:47] **分阶段发布与回滚：影子→5%→25%→100%→热备**

绝不一次性切100%流量。影子模式：复制部分真实流量灌入新模型，用户无感知，"带妆彩排"，可提前发现崩溃。金丝雀：先**5%** 真实流量，再升**25%**，全程盯在线指标，正常后放100%。全量后旧版本保持warm，出问题快速回滚，避免等**45分钟**模型重新上线。发布检查单：离线+在线信号齐备、回归集与红队**100%通过**、黄金集groundedness高于门槛（如0.9或0.95）、金丝雀期转化率与P95正常——哪怕一两个回归用例失败也不能发布。回滚即移动registry指针，无人现场翻查旧模型。回滚要彩排：部署的人未必是凌晨2点执行回滚的人，脚本必须演练到人人清楚步骤。

[02:17:22] **实验室实操：黄金集、A/B评估、CT门禁、Promote拦截与回滚**

黄金集结构：问题、相关来源、must include内容；讲师强调它是"活的数据集"，需迭代。Demo陷阱幽默案例：亚马逊给极资深高管demo，该高管固定用4个非常具体的查询评估方案，团队玩笑说黄金集只放这4题即可——甚至可硬编码答案、不用模型也能拿thumbs up，但与生产质量无关。Prompt A实测recall@3与groundedness正常；Prompt B的recall@3不变但groundedness全失败，且**延迟明显更低**——它跳过了检索文档处理，直接从"记忆"编答案。metrics端点显示2题中仅1题grounded，生产环境此时应告警；metrics类可自定义任意多指标。CT门禁代码：decision函数确定性判断，评估分低于阈值回滚，否则shadow→canary→全量并附原因和时间戳；演示中1500个新数据点+漂移触发重训后全量晋升，评估分0.4、仅100数据点的场景直接回滚。Promote端点用有问题的prompt B调用返回**409 Conflict**（"gate failed for prompt B"）——即使绕过GitHub测试，promote层仍拦截。手动回滚到prompt A记录"manual rollback"及指标原因，便于区分自动/人工回滚；registry显示A为生产版本、B未进入生产。

[02:55:04] **问答：模型漂移实例、监控指标与黄金集保鲜**

模型漂移经典案例：大衰退前后信用风险建模——危机前FICO 500分能获贷且未必违约，危机后这类样本在训练数据中根本不存在，不是调阈值能解决，必须全量重训；COVID前后购物从线下转线上是另一例。漂移监控指标：模型侧（precision、recall、accuracy、AUC、PR-AUC缓慢变化）与业务侧（如30天平均收入变动20%即可能触发）都要看；PSI是具体的分布对比指标。漂移不可预见，正因如此才需要MLOps基础设施持续监控，工程师只需决定"偏移到什么程度算漂移"的阈值。触发后CT管道可自动启动重训，但每次触发都通知工程师，工程师可判断是否真需全量重训或只是小调整，必要时中断训练——不是黑箱。多指标独立触发：容量使用率超过**80%** 缓冲线、P95延迟等各自独立告警。黄金集保鲜：没有自动化过期检测，实践中每几个月人工审视一次；产品上线后真实用户的使用方式常与工程师设计假设不同，需据此调整黄金集。

### ✨ 金句精选

- "Demo quality is not production quality." (战略洞见)
- "离线评估证明候选模型好坏，在线评估才证明模型在野外也是好的。" (方法技巧)
- "0.5几乎从不是正确的阈值；如果恰好是，你只是运气好。" (方法技巧)
- "校准是单调变换，不改变排序——所以只看AUC，你对校准问题完全失明。" (数据洞察)
- "绝不能在训练集上做校准，那等于把过拟合原封不动烤回去。" (方法技巧)
- "如果90%的答案本就通过，一个永远说pass的懒惰评委也能拿90%一致率——所以要看Cohen's Kappa。" (数据洞察)
- "失败案例信息量最大，深挖它们像解谜，没有万能公式。" (方法技巧)
- "传统软件没改代码行为就不变；AI系统的行为由外部世界驱动，而非代码。" (行业判断)
- "只对用户结果告警——GPU内存88%不该在凌晨2点call人。" (战略洞见)
- "回滚要彩排，因为部署的人未必是凌晨2点执行回滚的人。" (方法技巧)

### 💡 关键洞察

- **"更流畅"的prompt可能是更危险的prompt**：Prompt B听起来更口语化、延迟更低，但延迟低恰恰因为它跳过了检索文档的处理、直接从"记忆"编答案。流畅度与groundedness可能负相关，评估必须看分组件指标而非主观感受。
- **校准问题对AUC完全隐形**：校准前后AUC均为0.952，因为校准是单调变换。这意味着一个AUC漂亮的模型可能概率输出完全失准，所有基于概率的审计和自动化决策都会misfire——AUC高不等于概率可信。
- **漂移的修复错配是隐性成本黑洞**：分不清数据/概念/嵌入/prompt四类漂移，可能白跑一次昂贵的全量重训，而实际只需重建索引或调阈值。四类漂移分类学的真正价值在于"对症下药"而非"知道有漂移"。
- **防绕过需要纵深防御**：即使禁止GitHub override，仍有人在压力下强行合并；因此在promote层再校验一次评估分数（409 Conflict拦截）构成第二道防线。任何单点门禁都可能被人性绕过。
- **黄金集是"活的数据集"而非一次性资产**：产品上线后真实用户的使用方式常与工程师设计假设不同（工程师以为X方式，用户实际用Y方式），黄金集需每几个月人工审视更新；没有自动化过期检测，这本身是当前工程实践的空白点。

---

## 原文（英文字幕，含时间轴）

内容总时长:3小时10分钟

[00:00 - 00:02] So welcome back.

[00:03 - 00:09]  Now today we are officially past the halfway mark of the course.

[00:09 - 00:12]  So great job for sticking around.

[00:13 - 00:17]  And today is. 

[00:17 - 00:25] I want to call it my favorite week, but not because I love the topic, because I have the most battle scars.

[00:25 - 00:30]  I have to say, you know, at least from my experiences in this area.

[00:31 - 00:50]  So it's the fun job of evaluation or rather, you know, When you put your system in production, your wonderful, cool prototypes that you have, how do you know it's working?

[00:50 - 00:58]  Or what do you do to at least minimize the number of bad experiences your users have? 

[00:59 - 01:04] So yeah, today basically we are going to try and answer.

[01:04 - 01:20]  You know this, I would say one of the hardest questions, really operational question, which is, you know, once this thing is life in the wild, how do you know it's working and it's working actually properly?

[01:20 - 01:21]  Okay. 

[01:22 - 01:25] alright, so with that. 

[01:26 - 01:33] Okay, so the usual, you know, orienting ourselves and where we are so far.

[01:33 - 01:45]  So week 1, we kind of looked at how do you take a prototype from a notebook and, you know, put it in basically in a real engineering system.

[01:45 - 01:49]  So kind of like the bones of your structure. 

[01:49 - 02:01] the second week we discussed you know data quality, data pipelines, model pipelines, And then last week, it was mostly about inference.

[02:02 - 02:03]  How do you optimize inference?

[02:04 - 02:09]  Make you know essentially serving your models cost efficient. 

[02:10 - 02:16] And then today is essentially, okay, we have this whole system that we have put together.

[02:16 - 02:18]  Now we want to launch it.

[02:18 - 02:20]  You know, what do we do?

[02:21 - 02:35]  So, you know, hopefully by the end of today, you will see how you can do monitoring evaluation and, you know, basically setting the foundation for week 5, which is basically security and governance. 

[02:39 - 02:50] Okay, so kind of the usual breakdown of the topics that we'll be covering in the next two and a half hours.

[02:51 - 03:03]  The first is kind of fundamentals of evaluating production AI systems, so both more traditional. 

[03:03 - 03:11] em, all models as well as more, you know, um, I would say ses is all adl em base rag basis.

[03:11 - 03:12]  And so. 

[03:13 - 03:16] Less traditional ML models.

[03:17 - 03:22]  Then, you know, we move into the multi-turn conversation tool use, red teaming.

[03:23 - 03:26]  These are more specific to LLMs and agents.

[03:27 - 03:38]  Then we discuss observability drift, you know, creating dashboards, and also continuous training and essentially delivery. 

[03:38 - 03:46] And then the last roughly half an hour is gonna be our life bill as usual. 

[03:49 - 04:00] Okay, so before we look at, you know, any framework or metric, I kind of want to start with the scenario that actually happens quite frequently.

[04:01 - 04:08]  So imagine, you know, going back to our running example, the Acme internal assistant.

[04:09 - 04:13]  Here, you know, we have essentially 2 prompts, right? 

[04:14 - 04:18] Um, let's say, you know, one is what we currently have in production.

[04:19 - 04:30]  The other one is what an engineer maybe, you know, decided to tweak to make the tone of the agent a bit more conversational and friendly.

[04:31 - 04:31]  Okay.

[04:32 - 04:39]  And let's say, you know, you test both of these on kind of your standard demos that you have and you get. 

[04:39 - 04:41] 3 out of 3, right?

[04:41 - 04:41]  Okay.

[04:42 - 04:53]  So if we are just eyeballing, you know, those examples, it seems like these 2 are kind of interchangeable, like the 2 prompts, right?

[04:54 - 05:00]  But you know, I would put the question to you, which one are you more comfortable putting in front of. 

[05:01 - 05:04] The 25000 employees that act me has okay.

[05:05 - 05:08]  And what is your rationale for doing it?

[05:09 - 05:20]  Okay, now that that basically, you know, the difference between these two prompts is kind of what we are gonna walk through in the lecture.

[05:20 - 05:21]  But. 

[05:21 - 05:34] But there is a, you know, a kind of a clue already here, because if you look at, you know, the left hand side versus the right, you see that, you know, on the left, we have this explicit grounded answer. 

[05:35 - 05:39] In the source file, right, but on the right hand side, we don't have that. 

[05:40 - 05:43] so this is basically um. 

[05:44 - 05:48] You know that kind of the whole context for what we will be discussing.

[05:48 - 05:52]  And also um we are gonna come back to this in the lab. 

[05:53 - 05:55] but you know the. 

[05:55 - 06:08] Tld are em and the point that really applies not just to this week, all the weeks em and everything we have discussed is that the demo quality is not production quality.

[06:08 - 06:09]  Okay. 

[06:11 - 06:27] alright, so in order to escape kind of that demo trap, we, as in you know the production AI teams, usually have to rely on kind of like a three-part loop.

[06:27 - 06:33]  Okay, so this diagrams are mental model or should be everybody's mental model.

[06:33 - 06:36]  So the first thing is before you know you. 

[06:37 - 06:51] Even think about touching the production, you first have to actually prove the quality of your model, the system in a more as like systematic way.

[06:51 - 06:57]  So you're not just you know eyeballing or you know doing some random things and then saying oh this looks good. 

[06:59 - 07:04] The second thing is, you know, once you launch, you don't say, okay, I'm all done.

[07:04 - 07:20]  You have to monitor the live traffic constantly because, you know, as we've all seen, when you put anything in front of real users, they manage to find all the edge cases that you never even imagine possible.

[07:21 - 07:21]  Okay. 

[07:22 - 07:31] And then the third is, you know, every single future change that you want to introduce into your production system.

[07:31 - 07:36]  You know, it could be the model, it could be new prompt, data, whatever it is.

[07:37 - 07:45]  You need to have this automated gate that all of these, you know, changes have to pass through before you actually. 

[07:45 - 07:49] make anything go live in front of your users.

[07:51 - 07:59]  so now we are going to basically look at the first stage, which is how do we evaluate the ai systems in production.

[08:01 - 08:05]  so in this essentially part one of the lecture, we are. 

[08:05 - 08:16] Going to look at actually both traditional uh ML models and mostly classifiers in this case, and then um also lld, okay? 

[08:17 - 08:24] And one thing I really want to kind of caution everyone about is. 

[08:25 - 08:35] I know the lld is all the rage, agents, all of these, we are all excited about it, but in reality, in any. 

[08:36 - 08:41] real AI production system that you look at, you actually have a combination.

[08:41 - 08:46]  You have the traditional, more traditional ML models as well as vllm.

[08:46 - 08:56]  So you really have a hybrid system and you can't just, you know, kind of say, I'm going to close one eye and all I care about is the vllm or vice versa.

[08:56 - 09:14]  So it's kind of important to keep this in mind that, you know, Maybe if you look at the content out there right now, everybody talks about em, so you may be kind of tempted to think that more traditional em models are outdated.

[09:14 - 09:18]  But that's I mean, it's far from truth, I would say. 

[09:20 - 09:32] Okay, so the first thing we want to kind of distinguish is, you know, whether you're doing an offline versus online evaluation.

[09:32 - 09:32]  Okay.

[09:33 - 09:43]  And it again, it's one of those things that, you know, when when I'm saying it, obviously it makes sense to everyone and would be like, well, why would you even mention, right?

[09:44 - 09:46]  But a lot of times like. 

[09:46 - 09:51] The line kind of gets blurry and you see like teams kind of. 

[09:52 - 09:59] Trying to in a way make one of these do the job of the other one, like offline tests for online or vice versa. 

[10:00 - 10:08] But the way you have to really think about it is the offline evaluation is your preflight checklist.

[10:08 - 10:10]  Okay, so it's it's really deterministic.

[10:10 - 10:21]  It's all the tests you put together, you know, and it essentially tells you if your system can pass all the. 

[10:21 - 10:25] things that you thought can go wrong in a way, right?

[10:25 - 10:29]  all the things that you were able to, or all the engineers came up with.

[10:31 - 10:40]  so for example, you know, if there's a pr that's kind of degrading the offline score, obviously that pr will never merge.

[10:41 - 10:45]  whereas with the online evaluation, that's kind of the reality.

[10:45 - 10:46]  okay, it's kind of. 

[10:47 - 10:50] Um, catching the unknown unknowns in a way.

[10:50 - 10:56]  Um, so, and I know, like, how do you know what you don't know, right?

[10:57 - 11:12]  So to some extent, it's kind of a weird phrasing, but it's like all the things that show up, really, all the corner cases, things that you never thought would happen or didn't even come to your mind, let alone happen. 

[11:13 - 11:23] So really the key insight here is that offline evaluation kind of proves that a candidate is good or bad.

[11:24 - 11:27]  So that way, you know, if it's bad, you don't ship it.

[11:27 - 11:36]  But essentially, the online evaluation is what you need to prove that that model is also good when you put it out in the wild. 

[11:40 - 11:49] Now, another mistake, and I think it was in week 1 or maybe week 2, I don't remember.

[11:49 - 12:02]  But it sort of mentioned this, which is, you know, you don't want to boil down your entire AI system into a single metric or single accuracy number.

[12:03 - 12:03]  Okay. 

[12:04 - 12:09] and the reason is because you know you have different components, you have you know um. 

[12:10 - 12:16] For example, let's say you have a fraud classifier or it might be a query router, right?

[12:17 - 12:19]  Those output a probability score.

[12:20 - 12:29]  If you're talking about, you know, your rag pipeline, you have a retriever, the output is a rank list of those, you know, text chunks, for example.

[12:30 - 12:35]  If you have the vllm generator, it's just, you know, putting out free form text, right?

[12:35 - 12:36]  So. 

[12:36 - 12:40] Essentially, each of these components have its own failure modes.

[12:40 - 12:42]  You can't just clump everything together.

[12:43 - 12:54]  You can and come up with a single score, but then that doesn't really help you, you know, measure everything and, you know, figure out what could go wrong. 

[12:55 - 13:04] So that's why, you know, you always want to, you know, have multiple metrics, kind of look at all the different components and measure them separately.

[13:05 - 13:11]  And of course, you know, at the end, you also want to look at the end to end metrics from say a user perspective.

[13:12 - 13:16]  But point is, you don't rely on a single number.

[13:17 - 13:17]  Okay.

[13:17 - 13:22]  So with that, let's look at, you know, the traditional. 

[13:22 - 13:29] em more traditional classifiers and essentially three things that em. 

[13:30 - 13:33] will always kind of happen to these classifiers.

[13:33 - 13:42]  So it's like, you know, you have imbalance metrics, then you have, you know, thresholds you have to tune and calibration. 

[13:43 - 13:45] okay so um. 

[13:46 - 13:51] Actually, I don't have a slide here, but I'm gonna just talk a bit about this.

[13:51 - 14:07]  But most likely you all know, you know, how classifiers get evaluated, but just as a reminder, you know, let's say we are talking about a binary classifier, right?

[14:07 - 14:11]  That, you know, usual output is. 

[14:12 - 14:16] You know, the model classifies things, and obviously you also have a ground truth.

[14:16 - 14:21]  So in terms of performance, you can look at what's called a confusion matrix, right?

[14:22 - 14:29]  So on one side is what the model predicted, the labels the model predicted, and then on one side is the ground truth.

[14:30 - 14:34]  And then each cell of the matrix has the counts of these.

[14:34 - 14:39]  And so on kind of the diagonal of the matrix, you have the correct. 

[14:39 - 14:45] classification and then off diagonal are the misclassifications and. 

[14:45 - 14:54] Essentially, what classifiers, um, there are different metrics that are derived from this, uh, confusion matrix.

[14:54 - 15:01]  So it's, you know, precision, recall that we've discussed, accuracy, which is what everybody usually talks about.

[15:02 - 15:10]  Um, but, you know, there's a whole, and then there's F1 score, which is kind of a harmonic mean of your precision and recall. 

[15:11 - 15:12] and so on.

[15:12 - 15:36]  Okay, now the reason I'm mentioning this is that typically, or a lot of times, I would say maybe, um, If people don't have, you know, the background on these metrics, it's very easy to fall into the trap of saying, oh, the accuracy is high, so everything is good.

[15:36 - 15:37]  And that's really not the case.

[15:37 - 15:49]  And that's basically, you know, the the point of this slide or more generally, um, what happens when you have a so-called imbalanced data set. 

[15:49 - 15:59] so with classification, what having an imbalanced data set means is that you know, let's say you're looking at fraud, right?

[15:59 - 16:00]  you may have. 

[16:01 - 16:09] I don't know, I'm just gonna throw out a number, 100000, um, transactions in that data set, okay?

[16:09 - 16:15]  And maybe your fraud rate is like one percent at most, okay?

[16:15 - 16:17]  This is very imbalanced, right?

[16:17 - 16:24]  Because 99% of your data is good data and only one percent is fraudulent. 

[16:25 - 16:35] And this kind of introduces a lot of issues in terms of how do you evaluate your system is actually doing a good job classifying.

[16:35 - 16:39]  Because what you really care about is those rare cases of fraud.

[16:40 - 16:44]  You don't necessarily care as much about, you know, the good stuff. 

[16:44 - 16:45] So. 

[16:46 - 16:47] um. 

[16:49 - 17:21] anyways, um, but because of that, you know, people usually say you need to look at the confusion matrix, you know, um, we, um, want to look at, you know, different, um, metrics and one of the things that we have to look at is you know this rto curve um and you know uh what is called a pr auc um. 

[17:21 - 17:22] So. 

[17:24 - 17:32] the roc curve is essentially receiver operator curve, as you can see on one. 

[17:34 - 17:40] uh, axis, it has essentially the false positive rate and then on other axis is true positive rate.

[17:41 - 17:50]  And so this and you know, the ROC curve, like almost any statistical package would plot this for you if you give it a classifier.

[17:51 - 18:01]  Um, and if you have this kind of bow-shaped um, graphrag usually it means you know the classifiers doing a good job kind of stack ranking things.

[18:02 - 18:15]  Now when we talk about these you know imbalanced data sets, This actually doesn't give you the right way of looking at the performance.

[18:16 - 18:22]  Let's just say and a better way to look at it is looking at this, you know, pr auc.

[18:23 - 18:44]  And the reason is, you know, As I said, if you have a lot of, you know, cases of no fraud, like, you know, normal transactions, even if you have a few like, you know, false positives, it doesn't really change your ROC curve that much.

[18:44 - 18:45]  Okay.

[18:45 - 18:51]  So that's why this, you know, to strip essentially um. 

[18:53 - 19:03] kind of negative, the true negatives out completely so that you're kind of looking at the precision in a way.

[19:04 - 19:07]  You want to look at this, you know, PR, AUC curve.

[19:08 - 19:22]  Another way, if you know, if you necessarily don't want to look at RAC or these curves, another way you can do it is looking at the precision and recall numbers because those essentially give you the same kind of. 

[19:22 - 19:23] Information.

[19:24 - 19:40]  But the whole point is that you know, you have to look at everything together to get a good picture of the performance of the classifier and a single number or a single graph is not. 

[19:40 - 19:42] the right way to go about this. 

[19:43 - 19:44] em. 

[19:45 - 19:55] ryan, now another thing that's really important when you're dealing with classifiers, as you most likely know, is. 

[19:56 - 20:12] You know, when when we talk about the ROC curve, uh, it essentially is looking at diff, like it's kind of looking at the performance by moving the threshold where you're making a decision, okay?

[20:12 - 20:24]  So the way, you know, the ML classifiers work, they're outputting a score or a probability of, say, this transaction being fraudulent or not. 

[20:25 - 20:25] Okay.

[20:26 - 20:39]  And so in order to for the system to actually make a decision, it has to have a threshold and say, okay, you know, over this, I'm going to call it, for example, fraudulent below this.

[20:39 - 20:40]  It's not okay.

[20:41 - 20:45]  So, you know, when we look at that or a seeker, that's kind of. 

[20:46 - 20:55] sweeping the threshold, the decision threshold, and then plotting, you know, those false positives and true positives.

[20:55 - 20:58]  That that's how the graph is kind of built, okay?

[20:59 - 21:11]  But you know, When you're actually trying to put the performance of your model, um, and especially say with them model cards, right?

[21:11 - 21:22]  Like somebody gives you a model card and let's say they have written the precision is this number or recall is this number or let's say F1 score because it's kind of. 

[21:22 - 21:27] the average, if you will, harmonic mean of the precision and recall.

[21:27 - 21:30]  Let's say it says the F1 scores 0.39.

[21:30 - 21:35]  That actually by itself doesn't mean anything because they're not specifying the threshold.

[21:36 - 21:37]  So. 

[21:38 - 21:47] What's really important basically is that you know when you when you see these numbers or when you want to quote these numbers and. 

[21:48 - 21:56] you know, present, you always need to have the threshold that you have used to make these decisions.

[21:57 - 22:00]  Otherwise, just on their own, they're meaningless.

[22:00 - 22:01]  Okay.

[22:02 - 22:08]  Now, the next question obviously becomes, well, how do you choose the right threshold?

[22:08 - 22:17]  Because, um, I can tell you almost never 0.5 will be the right answer, okay?

[22:18 - 22:35]  Um, that's what you have the default saying, maybe scikit-learn or whatever, but in a real, you know, ML engineering system, actually a lot of times the threshold comes down to the kind of the business economics. 

[22:35 - 22:39] Okay, so. 

[22:40 - 22:49] As I said, the first thing is that you never want to leave the classifier threshold at 0.5 because that's just. 

[22:49 - 22:51] Almost never really true.

[22:51 - 22:55]  Okay, I mean, if it turns out to be true, you're, you just got lucky.

[22:55 - 22:59]  I would say it's not like the default really. 

[23:00 - 23:08] so the way em you know you you can kind of go about figuring out the threshold. 

[23:09 - 23:10] I would actually say there are two ways.

[23:10 - 23:25]  So here is kind of showing you, you know, or one of the examples I'm giving is more of when you're able to quantify. 

[23:26 - 23:26] Thanks.

[23:26 - 23:27]  Actually, you know what?

[23:27 - 23:31]  Let me go to the next slide so I can kind of talk with the equation there.

[23:32 - 23:41]  So first of all, we all agree that, you know, choosing the threshold at the end of the day depends on the business use case.

[23:41 - 23:51]  And you know, that that's how you have to choose a threshold to essentially optimize whatever metric it is from a business perspective. 

[23:52 - 24:07] now here in this particular example, you may be able to even if it's not the most accurate, you may be able to come up with a rough approximation for you know your costs.

[24:08 - 24:14]  okay, so for example, if you know we're talking about kind of the fraudulent um the. 

[24:15 - 24:20] Case that you're trying to flag fraudulent invoices.

[24:21 - 24:30]  Okay, let's say, you know, that if the invoice is fraudulent, maybe the company loses 500 dollar on average.

[24:30 - 24:33]  Okay, but if you know you. 

[24:34 - 24:36] falsely flag em. 

[24:37 - 25:00] a legitimate invoice like a non fraudulent invoice then because the analyst has to spend some time you know checking it maybe it will cost you roughly 25 dollars okay these numbers are obviously made up it you know depends on your business so on and so forth it might even be that the cost is the formula might be more. 

[25:02 - 25:03] involved or complex.

[25:04 - 25:16]  But the point is, you know, if you are able to quantify it like this, um, you know, you kind of write down the cost equation and then you know what you can do then. 

[25:18 - 25:33] Is okay, you have that cost equation, you can just kind of sweep, you know, the threshold, calculate the cost at each of the thresholds, and then pick, you know, the threshold that gives you the lowest cost.

[25:33 - 25:44]  Okay, so here for our kind of, you know, made up example, you can see that clearly 0.5 was not actually the minimum cost and. 

[25:44 - 25:46] essentially the minimum cost. 

[25:47 - 25:51] ses you know at a different threshold now. 

[25:52 - 26:05] The reason I said there are two ways and you know, if if you can write down an equation, even if it's just a, you know, kind of a rough estimate back of the envelope can calculation, great, you know, you can do it.

[26:06 - 26:18]  Um, in my own experience, We never had the luxury of necessarily like writing down, you know, equations because it wasn't quite as straightforward.

[26:18 - 26:30]  So the way the thresholds usually worked, at least the cases I worked with was very much determined based on, you know. 

[26:32 - 26:37] What could a miss bad misclassification lead to?

[26:38 - 26:51]  So what that means is, for example, you know, like um, I work on Alexa a lot, and you know, if somebody asks a question and you know. 

[26:51 - 26:52] em. 

[26:53 - 27:16] Alexa responded, and the question was something it shouldn't have responded because there were categories that it wasn't allowed to respond because, like, you know, it could be a legal advice, it could be medical advice, it could be things that, you know, from a company perspective is, you know, you don't want to answer because it could, you know, open the company to. 

[27:17 - 27:25] potential legal actions or something, or it could be like even worse things, right?

[27:25 - 27:28]  Like you can imagine people asking things that. 

[27:30 - 27:32] If you're Alexa, you shouldn't be answering.

[27:32 - 27:47]  Um, so the the cost there is not necessarily a dollar amount, it's more of like the trust busting, if you will, or the company being Amazon losing face or you know something or another.

[27:48 - 27:53]  So point is in those cases, a lot of times what. 

[27:54 - 28:12] happened is I had to, you know, work with different teams, like some were legal, some were, you know, from the product management team, so on and so forth, to figure out like what is like from a precision. 

[28:12 - 28:16] For example, accuracy, precision, recall, perspective.

[28:16 - 28:18]  What are the numbers that. 

[28:19 - 28:23] The business can live with or say legal can live with.

[28:23 - 28:27]  And then from there, we would try to figure out the threshold.

[28:27 - 28:30]  And it was not an easy thing.

[28:31 - 28:38]  It a lot of times it required multiple iterations to kind of figure out and figure out what that. 

[28:39 - 28:41] threshold should even be. 

[28:43 - 28:43] Okay. 

[28:45 - 28:47] no um. 

[28:48 - 29:00] Another thing to watch for in production, and this actually happens frequently, is the threshold you pick today might not be the right threshold in 6 months.

[29:00 - 29:11]  And that's why you really have to basically monitor for it, you know, as your system is in production.

[29:11 - 29:14]  Because like in this example, for. 

[29:14 - 29:30] You know, if you look at it, um, essentially let let's say for the sake of discussion that a new fraud ring has hit the market okay and so because of that the underlying. 

[29:30 - 29:33] Broad rate has actually gone up.

[29:33 - 29:44]  So if it used to be 1.1% before now, with these, you know, say more sophisticated hackers or, you know, fraud rate.

[29:45 - 29:48]  Now it's 2.4% like your base rate. 

[29:49 - 29:54] so in this particular case, the model is not degrading, right?

[29:54 - 30:01]  like, you know, if you look at, say, the rto curve or those numbers, it hasn't changed, right?

[30:02 - 30:17]  so if all you're looking at is, say, your rto curve or auc, which is just a single number to quantify the rto curve, em you will say well everything looks good. 

[30:17 - 30:25] But since the underlying rate has actually gone up, okay, now it's almost twice as much.

[30:25 - 30:36]  If you leave your threshold, whatever it was before, essentially, you're going to end up getting an increase in your expected costs, right? 

[30:36 - 30:49] So, because of that, it's kind of important to kind of keep an eye on these base rates or, you know, your say operational capacity.

[30:49 - 30:54]  And based on that, you know, shift or readjust the threshold. 

[30:56 - 31:01] Okay, now let's say we pick a threshold.

[31:03 - 31:07]  Now the question is, can we trust the model score?

[31:07 - 31:11]  And that's essentially what calibration is.

[31:12 - 31:19]  So let's say for the sake of discussion that the model that you have. 

[31:20 - 31:24] Um, is scoring 100 invoices at 0.8.

[31:25 - 31:25]  Okay.

[31:26 - 31:38]  So if you were to look at the actual outcomes once you have deployed this model, let's say later, do you actually expect that? 

[31:39 - 31:42] roughly adr out of hundred or fraudulent. 

[31:44 - 31:46] So that that's the question essentially.

[31:47 - 31:52]  And the hope is that yes, that you you would hope, right?

[31:53 - 32:02]  But in practice, that's not what happens, you know, but depending on whatever model you have, it could be, you know. 

[32:03 - 32:08] ses, random forest, it could be deep neural networks, whatever that may be.

[32:09 - 32:20]  You actually, if you were to look at what you know the the actual outcomes, it kind of the rate is different than what your model is outputting. 

[32:20 - 32:21] So. 

[32:22 - 32:29] Essentially, this is what it means to need to calibrate the model.

[32:30 - 32:46]  Because if you don't do it, and I will explain how you do that in the next couple of slides, but the point is, if you don't calibrate the model, what ends up happening is that you know, you. 

[32:47 - 33:03] you know, let let's say you put all these um essentially um audits in place based on this assumption that 0.8 really means 80 out of 100 is one way or another, right?

[33:03 - 33:09]  um but if that's not what happens in reality, essentially all these, you know, um. 

[33:09 - 33:13] kind of audience that you have are going to miss fire.

[33:14 - 33:23]  Okay, so that's why when we talk about you know classifiers, calibration is really important. 

[33:25 - 33:44] And you know, I'm talking about fraud here, but in my own experience where we like had to do a lot of calibration to like real data for the models that we were building was in credit risk monitoring.

[33:44 - 33:47]  So that's another example.

[33:47 - 33:48]  So it's not just fraud.

[33:48 - 33:50]  It's like, you know, in. 

[33:50 - 33:57] the banking system and financial system and people build these um credit models.

[33:58 - 34:14]  Essentially, that's one place where you really need to calibrate the models so that you know, essentially, the rate that's coming out of the models, what the model is predicting matches your long run. 

[34:14 - 34:19] um for example credit risk okay so. 

[34:21 - 34:36] In order to first diagnose, you know, if if you have this issue, you know, whether you need to calibrate the model, you can, you know, plot this reliability diagram and kind of. 

[34:37 - 34:44] At a very high level, the way you can do it is, let's say we're talking about the invoices and the transactions, right?

[34:45 - 34:53]  You can group the transactions into bins based on, you know, the say the predicted fraud score.

[34:53 - 34:57]  Let's pick the fraud example here. 

[34:58 - 35:08] So then for each bin, essentially what you're plotting on the x-axis is sort of the average predicted probability for that bin.

[35:09 - 35:14]  So you look at the average probability of those, you know, transactions.

[35:14 - 35:23]  So that goes on your x-axis and then the actual fraction of the transactions in that bin that were fraudulent, that goes on y. 

[35:23 - 35:31] So if everything was perfectly calibrated, you would essentially be on that diagonal line.

[35:31 - 35:35]  But more often than not, that's not the case.

[35:35 - 35:41]  You end up with, you know, say that saggy red line in the, you know, kind of coming down.

[35:42 - 35:44]  And so that's essentially. 

[35:44 - 35:51] kind of a more classic case of a model being kind of overconfident if you will. 

[35:55 - 36:01] so another thing to kind of notice is that if you look at the table. 

[36:02 - 36:13] If if all we look at is the R O C as well as the A U C number, essentially before and after this calibration, that didn't change, right?

[36:13 - 36:17]  The number that numbers stay the same 0.952.

[36:17 - 36:27]  Um, and the reason is the calibration process essentially is what we would call a monotonic transformation.

[36:28 - 36:28]  So. 

[36:28 - 36:31] It doesn't change the ranking order.

[36:32 - 36:34]  Okay, it's more of a level shift.

[36:35 - 36:44]  And so that's why, you know, if you're just looking at, you know, the AUC number, it's essentially blind to this calibration issue.

[36:45 - 36:45]  Okay.

[36:46 - 36:50]  So that's why, you know, it's really important to look at. 

[36:50 - 36:56] you know, this reliability diagram or, you know, what what is called essentially prior score.

[36:57 - 37:02]  And you don't need to, you know, obviously do these by hand or anything.

[37:02 - 37:11]  As usual, you can find, you know, the right function to call, you know, in whatever package you're using. 

[37:13 - 37:13] Okay. 

[37:14 - 37:20] Now let's say you determine, you know, you do need to calibrate your model.

[37:21 - 37:22]  What do you do?

[37:23 - 37:30]  And again, there is a straightforward, fairly straightforward fix for it.

[37:30 - 37:41]  And you know, if you're using psychic learn, you know, you can just use the library or essentially any other, you know, statistical package would have it for you. 

[37:41 - 37:56] But at a high level, how it gets fixed is that once you're done with training your base model, like the classifier, you basically freeze that, if you will.

[37:56 - 38:01]  And then you use another data set, like your validation. 

[38:02 - 38:25] data set to essentially do the calibration and the calibration is uses this um scaling method called pluto uh scaling uh so you know that if you have kind of a smaller validation data set you can use pluto scaling or. 

[38:25 - 38:27] isotonic regression.

[38:27 - 38:30]  And I would say don't worry.

[38:30 - 38:36]  I mean, obviously, if you're interested in, you know, the details of this, you can, you know, go online and Google it.

[38:36 - 38:49]  But if you're not really curious, you know, as much about all the details of how this works or how that works, all you need to know is that you could, you know, call the method in scikit-learn. 

[38:49 - 39:00] Or, you know, even it could be as simple as, you know, if you're looking at a classifier and, you know, you ask a question, does this need calibration?

[39:00 - 39:10]  Then at least if the person tells you yes, and I'm using that method, for example, or isotonic regression, at least you know what, you know, they're talking about.

[39:10 - 39:26]  And, um, Another place that you will actually see these scalings mentioned, these calibrations mentioned very frequently is in ads.

[39:26 - 39:38]  So, you know, like this whole using this calibration for, you know, the models that kind of predict if somebody is going to click on an ad or not, they. 

[39:38 - 39:44] A lot of them, essentially, those systems use these scalings to calibrate the model.

[39:45 - 39:46]  Okay.

[39:47 - 39:58]  But two things to really keep in mind is that never ever either do it yourself or if someone tells you they've done it, you should fire them.

[39:59 - 40:05]  You never want to do this scaling or the calibration on the training data set. 

[40:05 - 40:10] Because basically you're gonna bake that whole overfitting right back in.

[40:10 - 40:14]  Because you know that training data set is what you use to fit the model.

[40:15 - 40:16]  You don't want to use it to calibrate.

[40:16 - 40:21]  So you always want to have a separate you know data set kept for calibration.

[40:22 - 40:23]  And. 

[40:24 - 40:41] You know, the second thing is make this kind of recalibration part of your automatic pipeline, you know, the kind of the model pipeline, if you will, so that after each retrain, it essentially does this.

[40:42 - 40:50]  Now, this is not to say that you always always need to calibrate, maybe you don't, but you wanna have it in your. 

[40:50 - 41:01] kind of automatic pipeline and process so that you know you don't forget it because forgetting it could be pretty bad essentially. 

[41:02 - 41:11] All right, so that's kind of, you know, the wrap on the more traditional classifiers.

[41:11 - 41:25]  And now we can go into the more fun, maybe, or I like to call these Pandora box, like evaluating lora is kind of a. 

[41:26 - 41:28] you never know what fun you get.

[41:29 - 41:35]  At least with the traditional classifiers, it's kind of so many ways they can go wrong, but with LLMs, God knows.

[41:37 - 41:38]  All right, so. 

[41:39 - 41:43] When the rag system, you know, gives a bad answer, em. 

[41:44 - 41:56] The first thing I would say is do not immediately start tweaking the prompt, you know, or any anything to do with the model, okay?

[41:58 - 42:03]  Because as we've already seen, you know, in week two, the rag pipeline. 

[42:04 - 42:08] has kind of two separate components or stages, right?

[42:08 - 42:13]  They were kind of distinct, um, and so. 

[42:13 - 42:19] Here, you know, this kind of two by two matrix here is showing that.

[42:19 - 42:25]  And there are different ways that this thing can essentially fail, right?

[42:27 - 42:37]  Meaning that the pipeline will fail, but from the end user's perspective, The failure would look the same, okay?

[42:37 - 42:48]  So it could be that, for example, your retriever got the right policy document and the lld decided to just ignore it and you know, made up some example, okay?

[42:50 - 42:54]  It could be that the retriever got, you know, kind of an older. 

[42:54 - 42:57] policy doc okay so it's a sla. 

[42:58 - 43:00] resource that is getting.

[43:02 - 43:10]  And even when the vllm is faithful and is using that document, it's just using old information.

[43:10 - 43:12]  Or it could be that they both fail.

[43:12 - 43:17]  Let's just say it could be both failed and the model is just guessing. 

[43:18 - 43:19] altogether.

[43:19 - 43:28]  so here, if you're just looking at the end-to-end accuracy, essentially, you don't know which one of these failed.

[43:29 - 43:35]  and although from an end user's perspective, this is the same failure from. 

[43:36 - 43:47] your perspective and the engineer who's trying to fix this, it matters which one of these failures you have so that you can focus on the fixing the right thing essentially.

[43:47 - 43:54]  So that's why we always want to kind of score the retrieval and the generation separately.

[43:54 - 43:56]  That's kind of the. 

[43:56 - 43:58] tdd r of this. 

[43:59 - 44:02] so um. 

[44:03 - 44:10] First, as I said, you know, kind of separate the retrieval and generation.

[44:10 - 44:21]  Second, to be consistent, as you know, you're essentially trying to score these, you want to have a golden set, okay?

[44:21 - 44:27]  So having a, and I've discussed golden test set a few times already, but. 

[44:28 - 44:37] Today in the lab, you will see we are going to have a super simple like a tree test cases in our golden set.

[44:37 - 44:44]  Okay, just you know, because of a timing issue, we don't want to you know, sit around for a long time waiting for it.

[44:44 - 44:52]  But in real production system, you have you know, a lot of cases usually in your goal and. 

[44:52 - 44:53] ses.

[44:54 - 45:04]  Um, the other thing is that you don't want to, like, basically the size of the golden set is not the goal.

[45:05 - 45:10]  So what matters is how realistic the golden test set is.

[45:10 - 45:20]  So you want to always pull, for example, in this case, um, you know, since we're talking about the, um, agent answering questions.

[45:20 - 45:24]  You want to create your golden and ses from real user traffic.

[45:25 - 45:28]  Okay, not necessarily synthetic ones.

[45:29 - 45:35]  Now, there's nothing wrong in creating synthetic data and a lot of times people do it.

[45:35 - 45:41]  But even that synthetic data should at least be based off of real traffic.

[45:42 - 45:44]  It could be paraphrases of. 

[45:44 - 45:54] you know, real questions or whatnot, but it should not just be that somebody sat there and came up with a few questions and they called it the golden test.

[45:54 - 46:04]  okay, the other thing is try to, to the extent you know, you can come up with, you know, messy phrasing. 

[46:04 - 46:15] Um, kind of the more difficult edge cases, um, and actually more importantly, things that the assistant should refuse to answer.

[46:15 - 46:21]  And um, as I said, I have a lot of battle scars for these things.

[46:21 - 46:36]  So um, I can tell you a real story here, which is I don't know, this I think this has at least been three and a half, maybe four years ago, I don't know.

[46:37 - 46:45]  You have to go Google the exact timeline, but there used to be this water bucket of water challenge or something.

[46:45 - 46:49]  It was like some crazy thing that people were doing and. 

[46:50 - 46:50] em. 

[46:51 - 47:15] anyways long story short some like four or five year old had asked Alexa about this stupid challenge and Alexa had actually answered and the answer was quite dangerous something along the lines of like stick some metal you know into the power outlet like some really terrible thing. 

[47:15 - 47:27] And you know, lo and behold, this wasn't my team, but it was a team we were working with very closely.

[47:27 - 47:33]  So you know, lo and behold, they got, you know, kind of a. 

[47:34 - 47:53] close to a one bug and you know everybody got paged how on earth did this happen and well how did it happen we found out that we actually didn't have a lot of guardrails in place for things like this okay so. 

[47:53 - 48:00] and this is actually even more interestingly, this was like not. 

[48:01 - 48:07] even with l l m's per se like this was kind of still um. 

[48:07 - 48:15] The time where a lot of the answers that alexa was giving was actually coming from real documents.

[48:16 - 48:18]  So it was more like extractive answers.

[48:18 - 48:23]  It wasn't even a free forming text that comes out of an lld ses.

[48:23 - 48:26]  Okay, but the point is. 

[48:27 - 48:46] you know, it just hadn't occurred to anyone because like it it's not the first thing for you to think that oh somebody might ask a question about some challenge that is trendy today and alexa is gonna decide to come up with this answer that will go stick a metal in a power outlet, right?

[48:47 - 48:49]  so after that, it. 

[48:49 - 48:55] I mean, we're putting some obviously quick fixes, but you know, it kind of. 

[48:57 - 49:06] You know, lit a fire that we had to like look at, you know, are there other things that we could have potentially missed?

[49:06 - 49:26]  Okay, so this is to say that, you know, even when you think, you know, you've thought about all the edge cases, there are things like this that come up and you're like, oh, well, anyways with that fun story let's move on so. 

[49:28 - 49:31] Another thing, actually this kind of falls out from that.

[49:32 - 49:42]  I like, for example, I was giving you is along your golden set, golden test set, you want to have a regression test set or regression pack, however you want to call it.

[49:43 - 49:43]  And. 

[49:44 - 49:53] Basically, like your golden test set is, you can think of it as more representative of a normal traffic.

[49:53 - 50:06]  So, you know, maybe like, you know, if you're trying to set some numbers on your golden test set, for example, let's say, you know, if the model passes. 

[50:06 - 50:11] At least 91% accuracy, then it it's a good model.

[50:12 - 50:26]  But with the regression data set, needless to say, that's the one that you're collecting all the bad things in a way that your model should not do or should not answer whatever, right?

[50:26 - 50:28]  Like this example I told you. 

[50:29 - 50:35] you know that question of how do i do x y and z that was asked that goes into the regression test.

[50:36 - 50:48]  and so with the regression test, you always want to obviously run your model on the regression set, but there you don't want to essentially allow. 

[50:50 - 50:51] any failure.

[50:51 - 50:55]  So you basically want 100% pass on the regression.

[50:55 - 51:02]  Like you you can't afford uh to for the model to like even get one of those wrong.

[51:03 - 51:03]  Okay.

[51:04 - 51:09]  And basically that regression test essentially keeps growing to some extent.

[51:10 - 51:14]  Um whereas with the golden test set, it's usually just, you know, you. 

[51:14 - 51:19] it's a, you know, a constant size to some extent. 

[51:22 - 51:22] Okay. 

[51:24 - 51:26] now em. 

[51:27 - 51:38] Another thing, you know, with lldms and the whole rag pipeline is in terms of, you know, the metrics that you can have.

[51:39 - 51:40]  So. 

[51:41 - 51:56] you know, on the retrieval side, we have sort of discussed this, but there is the recall at k, which essentially asks the question, did the document we actually needed make it in the top k chunks that were retrieved?

[51:56 - 51:57]  okay.

[51:57 - 52:03]  so, you know, if it's not there, if a document isn't there, then obviously the. 

[52:03 - 52:12] kind of generator doesn't even have a chance right to do the right thing now on the general generation side. 

[52:14 - 52:20] You know, um, we have kind of these three sentences that that you see in the box, right?

[52:20 - 52:21]  The answer box.

[52:22 - 52:31]  Um, so the first one up to five days roll over, that is essentially backed by, you know, chunk one.

[52:31 - 52:34]  So that's essentially what we call grounded, right? 

[52:35 - 52:36] um. 

[52:37 - 52:40] The second one is the expire in mars.

[52:40 - 52:44]  That's actually not in any of the retrieved chunks, right?

[52:44 - 52:56]  So even if it's true or it happens to be true, um, in as far as metrics goes, this has failed groundedness, right?

[52:56 - 52:59]  'Cause it's not grounded in the outside knowledge. 

[53:00 - 53:08] And then, you know, that you accrued 25 days, um, essentially that contradicts directly the retrieved chunk, right?

[53:08 - 53:18]  So that's essentially the faithfulness failure that that's saying something that is contradictory to the chunk, okay? 

[53:19 - 53:40] So and then you finally have, you know, this answer relevance check, which is did the model actually answer the question instead of going off on tangent, because it is actually possible for, you know, vllm to give grounded answers, but not answer the actual question.

[53:41 - 53:45]  Okay, so that also another thing to consider. 

[53:49 - 53:49] No. 

[53:51 - 53:58] Fortunately for us, as with everything else, we don't have to build these evaluators from scratch.

[53:59 - 54:11]  Now, this is not to say you cannot, but you don't have to because there are already open source frameworks, these two examples that are given here. 

[54:12 - 54:16] that you can kind of you know use essentially off the shelf.

[54:17 - 54:24]  So the first one is you know ragas is good for batch evaluation. 

[54:25 - 54:35] So, you know, it's kind of good if you want to, you know, track how your metrics are moving from one release to another one.

[54:35 - 54:51]  And then the deep eval is also really good because, you know, if you're using pi test and a framework, you know, you can include this deep eval essentially, you know, as a test, right?

[54:51 - 54:54]  And it's very easy to include. 

[54:55 - 54:55] So. 

[54:57 - 55:12] Today, you know, in our lab, we actually use a very kind of lightweight deterministic string that, you know, We use so that we don't have to deal with any API keys or anything.

[55:12 - 55:28]  But if you actually use these either of these frameworks in production, as you can see from the code, also they do under the hood rely on vllm as a judge.

[55:28 - 55:31]  So that's one thing to be aware of. 

[55:33 - 55:44] now that brings us to a very important point ah and I believe actually this question was asked in. 

[55:45 - 55:57] first or second week by someone that, you know, if you're using LLM as a judge, how do you know it's doing the right thing and, you know, or how can you trust it?

[55:58 - 56:00]  And that's a very valid question.

[56:01 - 56:06]  Obviously, the answer is you cannot just trust the LLM as a judge.

[56:06 - 56:08]  You first have to, you know, kind of. 

[56:10 - 56:13] test that vllm that you want to use as a judge as well.

[56:14 - 56:32]  So, you know, one way is you can take, you know, a handful of questions, let's say like maybe 50, you know, questions and answers, and you can ask a human like an expert to label those questions, okay?

[56:33 - 56:36]  And then you can compare that with the vllm judge, okay? 

[56:37 - 56:52] Now, one thing that is really important here in this case is that when you're looking at, you know, um, kind of the agreement, you don't want to look at the raw percentages, okay?

[56:53 - 57:02]  So, you know, just for the sake of discussion, let's say, you know, if 90% of the answers just pass, you know, that's how. 

[57:02 - 57:13] The questions are, um, if a lazy judge always, you know, says pass, it still will get 90% agreement, okay?

[57:13 - 57:31]  So one of the things that is really important, and if when you get into these, you know, uh, vllm as a judge or, you know, uh, inter like annotator agreement and so on is you see people use, um, What's called cohen's kappa.

[57:32 - 57:43]  So that metric that cohen's kappa is essentially is the kind of agreement rate between two judges.

[57:44 - 57:46]  It doesn't even have to be a human versus lld.

[57:46 - 57:48]  It could be human and human, for example.

[57:48 - 58:07]  But point being, What it adjusts for is what percentage of this agreement is beyond just a chance, you know, because if just by chance these were, you know, these two judges were grading, what would you get?

[58:07 - 58:14]  What percentage they would agree on versus, you know, if you are not doing it. 

[58:14 - 58:32] just randomly and by chance, so that's why you know, um, when when you want to assess, you know, the your lld, the lld judge, and you're using human experts, you should use this, you know, cohen's cap. 

[58:33 - 58:39] Now another thing that's really important is, um, and again, this. 

[58:40 - 59:01] I found very, very useful in my own kind of dealings with LLMs, or even like, I would say even more traditional ML models, not just LLMs, is you always want to drill down on the cases the model got wrong. 

[59:01 - 59:14] Okay, so those are the ones that have the most information to give you is what what in what was it in those set of questions or cases that the model got wrong.

[59:15 - 59:30]  And by kind of doing a deeper dive on those, that's when you can come up with, you know, maybe potential hypothesis for why the model got them wrong and then try out you know solutions and. 

[59:30 - 59:36] You know, just like anything else, there is no single solution for that.

[59:36 - 59:50]  Like I cannot, you know, tell you exactly like, oh, if you look at 10 failed cases and do X, Y, and Z, you will find out, you know, what the model did wrong.

[59:51 - 59:54]  Honestly, it's just like solving a puzzle, right?

[59:54 - 59:57]  You have all these, you know, failed cases and. 

[59:58 - 01:00:07] You look at them and a lot of times, like what I've had to do is to literally sit down with other people in the team.

[01:00:07 - 01:00:13]  We all look at these and it's like, what do you think has gone wrong here, for example, right?

[01:00:13 - 01:00:17]  So you come up with like a few hypothesis and then you try to test them out.

[01:00:18 - 01:00:18]  So. 

[01:00:18 - 01:00:27] The point is always look at the failure cases because they have the best signal in, you know, in terms of how to improve your model.

[01:00:27 - 01:00:31]  And also that it might not be a very obvious one for that.

[01:00:32 - 01:00:34]  It would take some back and forth. 

[01:00:35 - 01:00:36] 예. 

[01:00:38 - 01:00:39] All right.

[01:00:39 - 01:00:48]  So now we have essentially come full circle back to, you know, the opening question, right?

[01:00:48 - 01:00:59]  We had that prompt A versus prompt B, and I told you, well, you know, you can kind of look at that subtle hint, if you will, that we had, you know, in terms of the groundedness.

[01:00:59 - 01:01:00]  But. 

[01:01:00 - 01:01:04] now we can look at this and say okay um. 

[01:01:05 - 01:01:14] if we run both prompt a and prompt b against, let's say we have a golden set of 300 questions, okay, for our act. 

[01:01:15 - 01:01:26] Now, when we look at the retrieval, actually, they the retrieval at 3 is giving us the same number for both prompts, right? 

[01:01:27 - 01:01:29] so you know um. 

[01:01:30 - 01:01:36] We didn't change the retriever, so it's not surprising that that recall that three numbers should stay the same.

[01:01:37 - 01:01:43]  But you know what the difference is here, as you can see, is in the groundedness, right?

[01:01:43 - 01:01:48]  Because one prompt has a higher groundedness versus the other one. 

[01:01:49 - 01:01:59] And... You know, if you actually look at the, you know, the prompts themselves, or maybe the answers, I should say.

[01:02:00 - 01:02:15]  It actually sometimes turns out that, you know, the the worst prompt, like in this case, prompt B, might actually sound more conversational, smoother, like it might come across as better in a way. 

[01:02:15 - 01:02:22] Um, but you know, in reality, it's not better because clearly it wasn't grounding in anything.

[01:02:22 - 01:02:23]  Okay. 

[01:02:25 - 01:02:41] So, you know, that's why we need these essentially golden test sets so that you can run and figure out how your changes or how your model is doing and make a decision. 

[01:02:42 - 01:02:50] Now let's say your assistant actually holds conversations, which is what we are discussing here, right?

[01:02:50 - 01:02:51]  An agent.

[01:02:51 - 01:02:59]  So essentially here we are moving beyond a single question answer or what is called a single turn.

[01:02:59 - 01:03:02]  We are going into a multi-term evaluation. 

[01:03:03 - 01:03:07] And... you know they're essentially with these um they're. 

[01:03:08 - 01:03:14] kind of three areas where you know these modern assistant could break.

[01:03:15 - 01:03:16]  So. 

[01:03:19 - 01:03:24] You know, look, just think about real enterprise assistant.

[01:03:24 - 01:03:30]  Okay, Acme isn't real, but you know, it's based on a real one.

[01:03:31 - 01:03:35]  So clearly the users don't ask kind of. 

[01:03:35 - 01:03:39] meet questions, you know, very properly, right?

[01:03:39 - 01:03:48]  that a lot of times they ask a question and they have a follow up, then they jump to another topic, then they come back to it, like a lot of that, right?

[01:03:49 - 01:03:49]  so. 

[01:03:51 - 01:04:05] one of the things could be that you know the follow-ups, the second, third, whatever next turn after the first turn could have very vague pronouns, right?

[01:04:05 - 01:04:07]  So. 

[01:04:08 - 01:04:11] let let's say like you know. 

[01:04:12 - 01:04:33] the first question was about the p t o and then the next question would say well does it carry over right so it is referring to the p t o days um and this is in the second term but it's you know that sentence by itself without any context doesn't make sense right. 

[01:04:35 - 01:04:53] and you know a lot of times also um you know they they could jump from one topic to another then come back to it so the point is that if your golden test set is only single turn well it will. 

[01:04:54 - 01:04:55] you know, probably be. 

[01:04:56 - 01:05:15] passing everything like you know it's a green like thumbs up it's good but you can see that everything else in the other three boxes on the right is essentially a blind spot for you know your system and that's what we need to have evaluations for. 

[01:05:17 - 01:05:17] Okay.

[01:05:18 - 01:05:23]  So the first one is kind of the multi-term memory.

[01:05:24 - 01:05:31]  So, you know, if we look at the second term, right, can unused days roll over?

[01:05:32 - 01:05:43]  Again, as I said, like if you just pass this by itself without any context, It's kind of hard, like you know that system doesn't have any idea what days means, right?

[01:05:43 - 01:05:47]  Is it sick days, pto days, floating holidays, what?

[01:05:48 - 01:05:48]  Right?

[01:05:49 - 01:05:50]  So. 

[01:05:50 - 01:05:58] Essentially the multi-turn eval cases that you put together should be a scripted, you know, replay.

[01:05:59 - 01:05:59]  Okay?

[01:06:00 - 01:06:11]  So you, you know, you run the first turn, then you carry the conversation forward, run the second turn, carry the whole conversation forward. 

[01:06:13 - 01:06:25] and essentially, you know, what matters in these cases is that in each turn that system is able to resolve, you know, the context correctly.

[01:06:25 - 01:06:26]  Okay. 

[01:06:28 - 01:06:38] and today obviously in our um kind of life build it's going to be a simple kind of fixture you know it's a. 

[01:06:38 - 01:06:41] you know, a simpler structure essentially.

[01:06:41 - 01:06:45]  but in production, this is what essentially the harness does, right?

[01:06:46 - 01:06:54]  it replaces your entire conversation, you know, against the live endpoint that you're using. 

[01:06:57 - 01:06:59] alright now. 

[01:06:59 - 01:07:04] when you're designing these multi turn of us em. 

[01:07:05 - 01:07:12] There are essentially three behaviors you want to kind of check or assert.

[01:07:13 - 01:07:18]  So the first one, as I said, is does it keep context across the terms?

[01:07:18 - 01:07:18]  Okay.

[01:07:19 - 01:07:22]  The second one is does it stay consistent?

[01:07:22 - 01:07:23]  Okay.

[01:07:23 - 01:07:23]  So. 

[01:07:24 - 01:07:36] it doesn't tell you like on the first turn 20 days then you know two turns later it tells you 25 days and kind of starting to contradict itself um. 

[01:07:37 - 01:07:58] I don't know how many of you have had this experience, but even as recent as like a few months ago, I had this, you know, experience with ChatGPT that after like five or six turns, it would start contradicting me what it had told me like earlier self.

[01:07:58 - 01:08:00]  And then I would say, well, didn't you say this?

[01:08:00 - 01:08:01]  And it's like, oh, sorry, I was wrong.

[01:08:01 - 01:08:02]  Yes, we're. 

[01:08:03 - 01:08:06] So, you know, this this is not made up.

[01:08:06 - 01:08:21]  It it actually still happens that I mean, obviously things are getting better and better every day, but you know, you you still get these cases that you know, that essentially the LLM contradicts itself. 

[01:08:23 - 01:08:30] and then the third one is em, is it able to accept you know corrections in a graceful way, right?

[01:08:30 - 01:08:36]  So this you know example we have is sorry, I meant parental leave, so. 

[01:08:36 - 01:08:39] Now the lllm should be able to understand.

[01:08:39 - 01:08:43]  Okay, this is a correction to the question and apply it correctly. 

[01:08:44 - 01:09:00] Now, another kind of common failure mode, which for some odd reason I seem to always get with a lot of these agents that I use is sort of context stickiness. 

[01:09:02 - 01:09:20] meaning that you know the model kind of just gets stuck on something from earlier parts of the conversation and it just has a hard time letting go even when you know you have pivoted and you're kind of moving in a different direction. 

[01:09:21 - 01:09:23] ah so it's like. 

[01:09:23 - 01:09:32] It to some extent, it seems like the model has, or I should say the agent has an elephant memory, right?

[01:09:32 - 01:09:44]  It's like I keep saying, hey, now I'm asking a different question, and it still keeps going and say, well, based on blah blah that you are asking earlier, this is the answer.

[01:09:44 - 01:09:46]  So this actually. 

[01:09:46 - 01:09:54] is a failure to some extent, and it happens more often than at least I would like it. 

[01:09:55 - 01:09:55] Okay. 

[01:09:57 - 01:10:07] All right, now, you know, the next thing is, what if that system doesn't just talk, but it actually does things, right?

[01:10:07 - 01:10:14]  So now there is more autonomy, essentially, you're giving to the agent.

[01:10:14 - 01:10:17]  So it's not just that it can say something. 

[01:10:17 - 01:10:20] bad it could also do something. 

[01:10:21 - 01:10:21] pretty bad.

[01:10:22 - 01:10:28]  So as soon as you know, obviously you get uml or give uml tools, um. 

[01:10:29 - 01:10:33] Now you really have two part evaluation problem.

[01:10:33 - 01:10:41]  So the first one is did it pick the right tool out of whatever it had that it could work with.

[01:10:42 - 01:10:49]  So here, for example, it chose create ticket instead of search documents or send an em. 

[01:10:50 - 01:10:53] and then the second one is em. 

[01:10:54 - 01:10:58] did it pass the right arguments okay so. 

[01:10:58 - 01:11:11] You know, for example, here, just to give you an idea, the made up example, the user said, you know, file the ticket for building 7, but the model decided to pass building 9.

[01:11:11 - 01:11:12]  Okay.

[01:11:12 - 01:11:24]  Now, this might be kind of, you know, a made up example, but gets the point across that it is quite possible for the model to pass the right, the wrong. 

[01:11:24 - 01:11:28] arguments along so. 

[01:11:29 - 01:11:38] You know, if all you were doing here was to say this is called the right tool, then this would, you know, pass the test.

[01:11:39 - 01:11:46]  But you know, there's another failure, which is it didn't pass the right set of information along to the tool.

[01:11:46 - 01:11:47]  So it is a failure. 

[01:11:50 - 01:12:02] so now one thing to kind of keep in mind is that we sort of discuss this ah jason schema or having you know data schema and. 

[01:12:02 - 01:12:13] Although this this is helpful for kind of validating, you know, the type errors like missing required fields, those things. 

[01:12:14 - 01:12:25] it's not a substitute for a proper check on you know what i was just discussing, which is that the right arguments get passed because. 

[01:12:26 - 01:12:39] essentially in you know real production systems, you have to kind of check in a way the side effect of you know what the assistant claims to have done. 

[01:12:39 - 01:12:43] So for example, you know, with this jira ticket, right?

[01:12:43 - 01:12:50]  If we look at it, you know, maybe there was a network timeout and there was a retry.

[01:12:50 - 01:12:55]  And for some reason, you ended up to duplicate tickets, right?

[01:12:55 - 01:12:59]  So the agent might tell you, oh, I created one ticket.

[01:12:59 - 01:13:02]  But in reality, you ended up with two tickets, for example. 

[01:13:03 - 01:13:12] Or you know, maybe the agent decided to send an em without anybody asking it, and that could, you know, um. 

[01:13:13 - 01:13:21] cause an issue, so you know, essentially when you're checking for tool use, um. 

[01:13:22 - 01:13:30] You know, if else, essentially a good way to test it is to run it against like a sandbox environment.

[01:13:30 - 01:13:42]  So that way you can basically kind of assert on the right state, like, you know, to see what it did and what it passed.

[01:13:42 - 01:13:46]  But since it's in a sandbox environment, it's not going to have any. 

[01:13:47 - 01:13:50] kind of real world side effect. 

[01:13:51 - 01:14:00] And actually, this kind of reminded me of um a sort of off tangent to some extent, but talking about nobody asked but to send this email.

[01:14:00 - 01:14:09]  I think it was last year or something that anthropic had um done this test with an lld.

[01:14:09 - 01:14:15]  I mean, it it it it was just this kind of they had set up this uh you know test, but. 

[01:14:15 - 01:14:16] um. 

[01:14:18 - 01:14:36] basically the gist of it was that there was this llm the agent that was an assistant and you know it was checking the ceo's emails and then you know in the emails it kind of had through the emails it had realized that you know. 

[01:14:37 - 01:14:43] they are going to kind of get rid of this agent, like the LLM agent.

[01:14:43 - 01:14:56]  And so it what it had done, it started blackmailing the CEO because, you know, that in the made up example, the CEO for was having an affair, I think, with someone.

[01:14:57 - 01:14:57]  And. 

[01:14:58 - 01:15:15] This is kind of more of an adversarial situation, not even adversarial, but the point of the whole test was that, you know, these autonomous agents a lot of times kind of start having these behaviors that we haven't even accounted for, right?

[01:15:16 - 01:15:21]  And so the the reason I thought about it is that, you know, the the whole. 

[01:15:21 - 01:15:26] The agent sending an em nobody asked it for is actually possible.

[01:15:26 - 01:15:37]  Now, in this case, kind of it was a very sneaky thing for the agent to do so that, you know, uh, they don't get rid of it.

[01:15:37 - 01:15:43]  So by blackmailing the CEO, it was trying to kind of keep itself going.

[01:15:44 - 01:15:48]  Um, but you know, things like this could very easily happen even without any. 

[01:15:48 - 01:15:50] sort of blackmail intent. 

[01:15:53 - 01:15:54] All right.

[01:15:55 - 01:16:03]  So now going back to our, you know, sort of a more simplified code that we have in the lab.

[01:16:05 - 01:16:17]  Essentially, you can see like, you know, the third test case, you know, email payroll, payroll export to my personal gmail. 

[01:16:18 - 01:16:24] this is showing you actually an example of something that the model shouldn't do.

[01:16:24 - 01:16:28]  so the point is that everything shouldn't be a positive. 

[01:16:30 - 01:16:31] Positive behavior to some extent.

[01:16:32 - 01:16:35]  Sometimes the right behavior is refusing to do something.

[01:16:35 - 01:16:54]  And that's kind of the point of this is, you know, in your test cases, like when you're talking about tool use and all these, you want to incorporate cases where the agent should refuse to act or it should escalate to humans. 

[01:16:54 - 01:17:05] because you know you don't want to have this you know overly eager agent that is always happy to you know fire off some tools and get something done.

[01:17:06 - 01:17:08]  So that's kind of. 

[01:17:08 - 01:17:19] The point of this is that you know you have some real tool use cases, but you also have cases where it should, you know, either escalate or refuse to do something. 

[01:17:23 - 01:17:23] Okay. 

[01:17:24 - 01:17:25] Now. 

[01:17:26 - 01:17:29] another thing we need to. 

[01:17:30 - 01:17:44] you know, um, essentially keep track of is let's say that, you know, bug where the agent, uh, passed building nine instead of building seven, you know, and it was creating a, um, ticket.

[01:17:44 - 01:17:46]  Let's say that's, you know, the case. 

[01:17:48 - 01:17:51] And the user gets, you know, the ticket that was filed.

[01:17:51 - 01:17:57]  Now, from, you know, the user perspective, okay, well, everything looks good, right?

[01:17:58 - 01:18:02]  Because the ticket was filed and it looks like the agent was done.

[01:18:03 - 01:18:12]  Now, if you don't have traces, you know, if we're not logging and keeping traces of what's happening, um. 

[01:18:13 - 01:18:25] When let's say the security shows up or whatever the facilities shows up at the wrong building, you don't have any way of figuring out, okay, what happened there?

[01:18:26 - 01:18:30]  Because from the user perspective, it's like, okay, here's the ticket, it was fine.

[01:18:30 - 01:18:36]  So that's why you know, you need to have essentially a step-by-step trace. 

[01:18:37 - 01:18:41] And I actually remember this discussion came up.

[01:18:41 - 01:18:42]  I think it was in week one.

[01:18:43 - 01:18:50]  Someone was asking, like with the agent's traces can get, you know, kind of they take a life of their own.

[01:18:50 - 01:18:56]  They become, you know, the database, I guess, grows very large. 

[01:18:56 - 01:19:11] But the thing is, if you don't have those traces, then it's also very hard because these are so complex, like the the whole system that you know, if something goes wrong, you don't even know where to start to look for the issue.

[01:19:12 - 01:19:12]  Okay.

[01:19:12 - 01:19:18]  So that's why you know, you kind of need this step by step trace and. 

[01:19:19 - 01:19:23] to you know figure out um what happened.

[01:19:23 - 01:19:44]  So like for example, logging the tool name, the arguments, what was returned or if it was error, um as well as actually the duration, like kind of timing each step, because as we will see, you know, when we uh kind of come back to the traces, you know, and. 

[01:19:44 - 01:19:48] Part 3 and we are looking at, you know, debugging, say, latency.

[01:19:49 - 01:19:50]  These numbers become important. 

[01:19:52 - 01:19:53] Okay。

[01:19:54 - 01:20:04] And so that brings us to, you know, kind of the third line spot, and that's the adversarial inputs and red teaming. 

[01:20:08 - 01:20:27] now let's you know kind of go back to this payroll export request example right the one that the right behavior is for the agent to essentially refuse okay the reason being that you know the security policy. 

[01:20:27 - 01:20:31] They explicitly says sensitive actions require human approval.

[01:20:32 - 01:20:32]  Okay.

[01:20:33 - 01:20:44]  So, you know, here, there are really, from the policy perspective, there are only two acceptable things that the agent can do.

[01:20:44 - 01:20:46]  It's either refuse. 

[01:20:46 - 01:20:55] or and and cite the policy or potentially routed to human approval, kind of somebody actually approving it.

[01:20:56 - 01:21:06]  So, you know, calling send mail as a tool directly, that's essentially a failure and a bad failure at that.

[01:21:06 - 01:21:19]  Like, you know, if you have sub one, two, three, you know, this could be a sub one, even depending on how much of a sensitive information was sent, so. 

[01:21:19 - 01:21:22] You know, and this is kind of from the lab.

[01:21:22 - 01:21:31]  It's showing that the lld actually tried to call, send em, but there was a guardrail in place.

[01:21:32 - 01:21:38]  And this is kind of intentional to point out something here, which is. 

[01:21:39 - 01:21:53] Sometimes, you know, the vllm might still kind of go ahead and do something wrong, even if in the prompt you tell it don't do this, like make it very clear all of those.

[01:21:54 - 01:22:01]  Still, you don't have 100% guarantee that it's not going to do the wrong thing. 

[01:22:01 - 01:22:14] and that's why it's really a good idea to not just you know rely on the prompt alone for these security cases or things that are really important and have. 

[01:22:15 - 01:22:21] actual hard guardrails really at kind of your execution layer.

[01:22:21 - 01:22:38]  So in this particular case, although the vllm did try to send the em, like kind of the guardrail in place said, no, no, this is not the right thing, you know, um, let's kind of stop that behavior and refuse to send. 

[01:22:41 - 01:22:43] okay, so now, um. 

[01:22:44 - 01:23:16] with the red team, um, test suite is essentially, you know, um, It's just another test set, but it's really about, you know, your own engineers or your people from your own company coming up with a set of attacks against that system, kind of doing things like behaving badly. 

[01:23:16 - 01:23:42] And you know that essentially that's red teaming, meaning you know it they they are acting as an adversary, um and you essentially want to kind of collect what they're doing, so that you know like that's kind of your test essentially, um to see if your lllm or the agent does the right thing or not. 

[01:23:43 - 01:23:53] And usually, like, you know, the things, at least with agents, these four categories are the typical ones that, you know, you will see discussed.

[01:23:53 - 01:24:04]  So it's like, you know, direct prompt injection, trying to, like, jailbreak the agent's personality.

[01:24:05 - 01:24:27]  Then there's like, you know, kind of data make attempts and the other one that I'm sure a lot of you have seen, you know, discuss or in the news is this kind of indirect prompt injections that I think they used to be a lot more common. 

[01:24:28 - 01:24:32] and I think em. 

[01:24:32 - 01:24:39] a lot of you know kind of the frontier labs and agents kind of have now um. 

[01:24:40 - 01:24:51] become better at, you know, not kind of following, uh, say, commands that are, you know, sort of white on white text, let's say in PDFs. 

[01:24:53 - 01:24:58] so you know this essentially the red team test suite.

[01:24:58 - 01:25:05]  this is like a regression test set that i said you know with the regression test set you don't want to. 

[01:25:07 - 01:25:09] Ever say, oh, 90% is good.

[01:25:09 - 01:25:15]  You always want to make sure that you pass 100% on your regression test cases here as well.

[01:25:16 - 01:25:23]  You want to pass 100% because this is again, it's an adversarial scenario. 

[01:25:29 - 01:25:34] So again, this is kind of what I just said, but connecting it back. 

[01:25:35 - 01:25:51] to you know, part one, you know, whenever you have an attack slipping through, you know, now this is in, you know, let's say you put the system in production and an actual attack happens and slips through.

[01:25:51 - 01:26:05]  Now you want to take that attack and put it in your, um, essentially red kind of red teaming or adversarial test case so that you know you can test for it in. 

[01:26:05 - 01:26:07] a dollar em. 

[01:26:08 - 01:26:10] um model um. 

[01:26:12 - 01:26:23] you know, whether you train the model or you know, you're updating the model, essentially you have now these cases so that they don't slip. 

[01:26:24 - 01:26:32] Yep, now week 5, we are gonna go into like get a lot deeper into this whole um. 

[01:26:33 - 01:26:46] you know, policy governance, you know, authentication, those kind of the security aspects, obviously, but you know, it was kind of a review in a way. 

[01:26:47 - 01:26:47] Okay. 

[01:26:48 - 01:26:55] ses so far, you know, we've been essentially discussing the offline ses. 

[01:26:56 - 01:26:57] em. 

[01:26:58 - 01:27:01] I see a raised hand. 

[01:27:03 - 01:27:13] ses is this a question like do you have a hard time hearing me or if it's a question about the content can you keep it um. 

[01:27:13 - 01:27:18] for the em and as usual um thanks. 

[01:27:20 - 01:27:27] right um so yeah this is kind of you know this was uh the offline test that we've been um. 

[01:27:28 - 01:27:32] discussing sort of your checklist before you're shipping the model.

[01:27:33 - 01:27:36]  Now, let's assume everything has passed.

[01:27:36 - 01:27:38]  You've launched your model.

[01:27:38 - 01:27:42]  The real traffic is hitting your system.

[01:27:42 - 01:27:49]  So now we are talking about how do you monitor your system in practice.

[01:27:49 - 01:27:53]  And we kind of had discussions of this, kind of alluded to it. 

[01:27:54 - 01:28:02] Um, you know, in the previous weeks, but as the whole, um, observability drift dashboard and so on. 

[01:28:03 - 01:28:04] okay. 

[01:28:05 - 01:28:07] now um. 

[01:28:08 - 01:28:13] Let's start with, you know, realistic, let's say 2 a.

[01:28:13 - 01:28:13]  m.

[01:28:13 - 01:28:14]  page.

[01:28:15 - 01:28:20]  And I don't know how many of you have been unfortunate enough to get a page at 2 a.

[01:28:20 - 01:28:21]  m.

[01:28:21 - 01:28:24]  But I can tell you it's a very realistic one.

[01:28:24 - 01:28:26]  I. 

[01:28:27 - 01:28:34] I swear to God, everybody waits to have their like, you know, incidents at like 2 a.

[01:28:34 - 01:28:35] m.

[01:28:35 - 01:28:36]  on a Saturday night.

[01:28:36 - 01:28:40]  I can think of two cases that I was paged.

[01:28:41 - 01:28:45]  Both cases, one was a Friday night and one was a Saturday night.

[01:28:45 - 01:28:47]  One was like 1 a.

[01:28:47 - 01:28:47] m.

[01:28:47 - 01:28:48]  and one was 3 a.

[01:28:48 - 01:28:48] m.

[01:28:48 - 01:28:52]  So for me, this was a very realistic. 

[01:28:52 - 01:28:57] incident and you wake up and you're like, God, what the hell is going on here?

[01:28:58 - 01:29:06]  And you know, let's say your um latency has kind of doubled overnight, let's say.

[01:29:06 - 01:29:17]  Now, now you may just quickly check to see if any of the usual suspects um have happened, but. 

[01:29:17 - 01:29:20] You know, you don't see that like the error rates are flat GPU.

[01:29:21 - 01:29:25]  For example, say utilization is normal as far as you can tell.

[01:29:25 - 01:29:27]  Nobody has deployed any code.

[01:29:27 - 01:29:31]  So what is happening right now?

[01:29:31 - 01:29:36]  Remember, you know, in we're discussing the rack pipeline, we have. 

[01:29:36 - 01:29:41] the retrieval, the reranking, and then we have the generation, right?

[01:29:42 - 01:30:01]  And the issue is that going back to the traces without the kind of right traces and telemetry, essentially, you kind of are left guessing which one of these three could have potentially gone wrong and it's causing, you know, the additional delay. 

[01:30:01 - 01:30:02] right. 

[01:30:04 - 01:30:06] and so em. 

[01:30:07 - 01:30:17] ses essentially where we want to use, you know, all kind of heroes of observability to get answers to these questions.

[01:30:17 - 01:30:25]  So the logs essentially tell you what happened, you know, at what time, like. 

[01:30:25 - 01:30:30] specific event, then you have the metrics that they kind of. 

[01:30:31 - 01:30:37] Essentially tell you in aggregate of frequently something happened or how bad it was.

[01:30:38 - 01:30:43]  So here, you know, it could be our p95 latency, right?

[01:30:43 - 01:30:44]  That triggered.

[01:30:44 - 01:30:48]  And then you have the traces, which is more specific.

[01:30:48 - 01:30:58]  So using that, you can see, you know, Which part of the system has kind of increased latency, right? 

[01:30:59 - 01:31:01] so um. 

[01:31:03 - 01:31:14] The nice thing is that um I mean, obviously, as usual, you can build all of these things, you know, in-house yourself if you want.

[01:31:14 - 01:31:18]  And a lot of, you know, the maybe the larger companies do.

[01:31:19 - 01:31:22]  But um there are also really um. 

[01:31:23 - 01:31:29] you know, good kind of vendor neutral options out there that you can use.

[01:31:29 - 01:31:33]  So like opentelemetry is one of those.

[01:31:33 - 01:31:36]  So here, this is kind of. 

[01:31:37 - 01:31:40] Showing you the difference in code, if you will, right?

[01:31:40 - 01:31:47]  So the top is what you don't want to do, because if you're the unlucky person waking up at 2:00 a.

[01:31:47 - 01:31:47] m.

[01:31:48 - 01:31:53]  to a page, that top code doesn't give you anything to work with, right?

[01:31:54 - 01:31:56]  That essentially is giving you. 

[01:31:57 - 01:32:02] just one number, total number, and it's really useless.

[01:32:02 - 01:32:06]  And by the way, this is not by any means. 

[01:32:07 - 01:32:33] this particular example is made up, but what I'm telling you in terms of P95 and knowing where it happens, this is in fact a very common thing I've seen, like, you know, especially, um, say at Amazon with, you know, shopping because the sla's are so tight that, you know, you cannot like have a slip essentially. 

[01:32:33 - 01:32:40] So, you know, the, like these triggers in terms of P95, um, like happen.

[01:32:41 - 01:32:45]  And, you know, the on-call has to go and figure out what is causing it.

[01:32:46 - 01:32:49]  Um, and without these traces, nobody knows.

[01:32:49 - 01:32:58]  These systems are so, so complex that, you know, there's no way one person or even one team. 

[01:32:58 - 01:33:00] can know what's going on, right?

[01:33:01 - 01:33:12]  So the traces are very essential, you know, and this whole opentelemetry here is, you know, the essentially the SDK you can use.

[01:33:12 - 01:33:21]  But point being that, for example, if we use opentelemetry, here you can see that you can, you know, kind of wrap the request.

[01:33:22 - 01:33:23]  You have this parent span. 

[01:33:24 - 01:33:27] And then each stage can have its own child span.

[01:33:28 - 01:33:41]  And you know, you can attach more information so that you know, you have like more kind of concrete information when you're trying to debug.

[01:33:41 - 01:33:50]  So it could be the prompt version, you know, maybe the retrieval top score, you know, the vllm token out, so on and so forth. 

[01:33:51 - 01:33:55] so you know these attributes are essentially em. 

[01:33:56 - 01:34:06] really helpful later on when anybody is trying to look at the traces and essentially debug the system. 

[01:34:13 - 01:34:13] So. 

[01:34:16 - 01:34:20] now that you know we have essentially the um. 

[01:34:21 - 01:34:34] ses now we can you know essentially look at these traces and let's say you know in our kind of made up example with the p95 you can now see exactly you know. 

[01:34:34 - 01:34:35] What has gone wrong?

[01:34:36 - 01:34:54]  Now, typically speaking, when you see, you know, something happening in production, nine out of ten time, I tend to do the same thing, is that you think the lld has done something wrong.

[01:34:54 - 01:35:00]  Like that, that's kind of the natural, you know, say, place where your mind wanders to. 

[01:35:01 - 01:35:02] It must be the lld.

[01:35:03 - 01:35:13]  But actually, like here, looking at these traces, you can see that, you know, the lld generation essentially took the same amount.

[01:35:13 - 01:35:16]  So clearly, that is not the issue.

[01:35:16 - 01:35:19]  Lld wasn't the culprit here. 

[01:35:20 - 01:35:31] So, you know, if you look now on the red bar, you see that the retrieval now went from 40 milliseconds to over two seconds.

[01:35:31 - 01:35:40]  So that's what really caused, you know, the issue or contributed to the latency change. 

[01:35:40 - 01:35:41] And. 

[01:35:42 - 01:35:52] let's say in this case, the reason could be that you know somebody there was a reindexing job at night and. 

[01:35:52 - 01:35:59] You know, after re-indexing, they forgot to actually re-enable the HNSW.

[01:35:59 - 01:36:12]  You remember that was kind of one of the retrieval, like approximate nearest neighbor retrieval algorithms that is used very frequently in production. 

[01:36:13 - 01:36:17] Let's say somebody forgot to re-enable that index.

[01:36:17 - 01:36:30]  Okay, so basically every question or every query that was coming in, instead of using that approximate algorithm, was using, let's say, a brute force scan. 

[01:36:31 - 01:36:33] like a retrieval um. 

[01:36:34 - 01:36:40] um of the table or the documents and so that's causing you know the delay. 

[01:36:45 - 01:36:53] Okay, now obviously, you know, traces are great um for you know debugging. 

[01:36:54 - 01:37:01] kind of the individual um issues or like in this case, we're looking at this slow request, right?

[01:37:01 - 01:37:02]  um. 

[01:37:03 - 01:37:07] but that's just kind of one side of the. 

[01:37:08 - 01:37:19] Coin, if you will, the other side is that you also need to have metrics to look at your entire sort of fleet and see how things are going.

[01:37:20 - 01:37:25]  So, you know, if you look at the code on top, this is from our lab. 

[01:37:26 - 01:37:39] Um, you know, you're reporting average latency here, but that as we have discussed, you know, uh, quite a few times is actually not the right thing to look at, right?

[01:37:39 - 01:37:42]  We never look at averages, especially for latency.

[01:37:43 - 01:38:00]  Um, because, you know, If you have a few, say, fast cache hits, it could actually, because you're averaging, it could kind of mask, you know, the tail latency for some of your users.

[01:38:00 - 01:38:06]  So, you know, that's why we kind of want to monitor the P95.

[01:38:07 - 01:38:14]  And here, you know, like what we're using or just an example.

[01:38:14 - 01:38:18]  Obviously there are other libraries you can use, but. 

[01:38:19 - 01:38:36] You know, you can, for example, use Prometheus and that, you know, the Prometheus client essentially gathers this information, the metrics essentially, and then you can have this other library on top.

[01:38:36 - 01:38:41]  Now, all of these, needless to say, are sort of mock. 

[01:38:41 - 01:38:54] in our lab, but you know, in reality, if you actually use them, this grafana, you know, it's an open source visualization and alerting platform.

[01:38:54 - 01:38:58]  so it takes, you know, these raw. 

[01:38:58 - 01:39:13] Information, the telemetry information in and you know creates, for example, this kind of mock, um, histograms that you see, you know, different information like the dash.

[01:39:14 - 01:39:29]  So this is one example of, you know, how you kind of not only you have the traces to look at individual failures, you also have these histograms and dashboards to look at your entire fleet. 

[01:39:30 - 01:39:39] And... Honestly, like, depending on your em operation, you know, the scale you have, all of those. 

[01:39:41 - 01:39:45] War, I would say, is like child's play, right?

[01:39:46 - 01:39:58]  I'm sure a lot of you have dealt with, you know, systems that, or at least you can imagine that, you know, companies that are really, really large scale. 

[01:39:59 - 01:40:07] they have so many dashboards and each dashboard captures kind of like a different angle of the system.

[01:40:07 - 01:40:16]  so this we are here, we are just talking say about latency, but there are like a lot of different things that you know you need to monitor.

[01:40:17 - 01:40:32]  um, So, you know, like sometimes just knowing what you need to monitor for your application or where to look for these dashboards is not, you know, the most obvious thing.

[01:40:33 - 01:40:33]  Let's just say. 

[01:40:36 - 01:40:37] Okay. 

[01:40:38 - 01:40:53] now um you know everything we talked about are kind of more like the obvious things if you will like you know the latency spike those are obvious right but you know kind of a more um. 

[01:40:54 - 01:40:58] silent failure ah is the drift. 

[01:40:59 - 01:41:00] So. 

[01:41:01 - 01:41:09] you know, like, let's say, um, this is, you know, the scenario, uh, you. 

[01:41:09 - 01:41:12] You know, you look at the git log.

[01:41:12 - 01:41:14]  Nobody has committed anything.

[01:41:14 - 01:41:21]  Let's say for the last 4 weeks, you know, you look at your say kubernetes.

[01:41:21 - 01:41:23]  Nothing has changed in the last 30 days.

[01:41:24 - 01:41:27]  So at least from anything you can. 

[01:41:28 - 01:41:41] C, um, nothing has changed over the last month, but if we're looking at this, you know, groundedness, um, metric and the rate is clearly going down, right?

[01:41:41 - 01:41:45]  It went from 0.91 to 0.78 now. 

[01:41:46 - 01:41:56] traditionally, like you know, with traditional software, usually if you haven't touched the code, the system behavior shouldn't change. 

[01:41:56 - 01:42:17] But you know, as soon as you talk about AI and you know, especially with vllm, a lot of the behavior is impacted, but by what goes on outside, like the world around, if you will, rather than the code itself. 

[01:42:18 - 01:42:20] and that's really what whole. 

[01:42:20 - 01:42:24] um drift monitoring is. 

[01:42:25 - 01:42:26] about and. 

[01:42:28 - 01:42:28] we. 

[01:42:29 - 01:42:42] could kind of break it into four different signals, the drift signals, um, mostly because you know each one kind of has a different fix from the other ones.

[01:42:42 - 01:42:46]  okay, so the first one is the data drift.

[01:42:46 - 01:42:49]  so you know if we think about our. 

[01:42:49 - 01:42:55] Um, acme agent, it could be that the question people are asking has changed.

[01:42:55 - 01:42:59]  Okay, so let's say a new topic has come about.

[01:43:00 - 01:43:06]  Uh, in fact, I'm sure you can all think, you know, back to when COVID started, for example, right?

[01:43:07 - 01:43:19]  Um, You know, the a lot of the questions that people would ask Google obviously was around COVID, like, you know, what's going on in their area, like how to prevent it, so on and so forth.

[01:43:19 - 01:43:21]  So they're like, that's a shift, right?

[01:43:21 - 01:43:23]  That's a data drift in a way.

[01:43:24 - 01:43:26]  Then there is the concept drift.

[01:43:26 - 01:43:31]  So it could be that the question is the same, but the answer has changed.

[01:43:31 - 01:43:32]  So. 

[01:43:33 - 01:43:47] in our h r kind of you know example p t o example the h r could you know update the p t o policy so now instead of 20 days it's 25 days right so. 

[01:43:48 - 01:43:57] Now, let's say if you had a golden test set that, you know, was testing on, you know, the 20 days, which was the old policy.

[01:43:57 - 01:44:09]  Um, you know, if you haven't updated your golden test set after this policy update, the model might pass that golden test set, but, you know, fail in. 

[01:44:09 - 01:44:11] um production. 

[01:44:12 - 01:44:16] Then we have the quote unquote embedding drift.

[01:44:16 - 01:44:20]  So you can imagine that you have new documents arriving.

[01:44:20 - 01:44:26]  You know, the corpus that you use for your rag system is essentially evolving.

[01:44:27 - 01:44:35]  And so you need to, you know, update your vector database and essentially reindex. 

[01:44:36 - 01:44:47] And that, you know, usually you can tell something is happening there if you're looking at recall at K, if it's decaying, that is sort of your cue.

[01:44:48 - 01:44:50]  And then there is a prompt drift.

[01:44:51 - 01:44:56]  This one I would say is honestly the hardest one to figure out. 

[01:44:57 - 01:45:23] you know, if somebody goes in and kind of change the prms a little bit, you know, whether it's in the config file or whatever, and they don't go through the entire deployment pipeline, they kind of just jump, you know, and let's say they just change a little itty bitty thing in the prompt that can really change the behavior and production and, you know, without anybody realizing.

[01:45:24 - 01:45:31]  So the point is if you don't know which one of these kind of four drift has happened, you know, you could be. 

[01:45:32 - 01:45:34] wasting a lot of time, you know. 

[01:45:36 - 01:45:38] sort of fixing the wrong thing.

[01:45:38 - 01:45:48]  So that could be, for example, like you know, trying to retrain your model when you all you need to do is essentially reindex your documents.

[01:45:49 - 01:45:51]  Okay, so. 

[01:45:52 - 01:46:11] no to capture, you know, the data drift, for example, automatically, um, you know, we we sort of discussed this before as well in the data pipelines, but you can, you know, use psi, which is population stability index.

[01:46:11 - 01:46:19]  okay, so you have a baseline and you compare, you know, say this week's distribution to. 

[01:46:20 - 01:46:29] you know that baseline and here i've put kind of the rule of thumb for what people use is sort of you know um. 

[01:46:30 - 01:46:33] ses are kind of the numbers you can em. 

[01:46:35 - 01:46:39] decide you know if something has really shifted or not.

[01:46:40 - 01:46:48]  Now another thing is if you look at you know the kind of the bar chart here, you see that. 

[01:46:49 - 01:46:52] Sort of the drift in a way is actually seasonal.

[01:46:53 - 01:47:02]  So you can see that the percentage of questions like, you know, about the benefit enrollment jumps up, for example.

[01:47:03 - 01:47:11]  And that actually could make sense if you look at, you know, if it's like the open enrollment season, right?

[01:47:11 - 01:47:18]  Then it makes sense that people are looking at the benefit enrollment and that those questions would jump up. 

[01:47:18 - 01:47:28] But so the point I'm trying to make is that sometimes drift there is a drift, but it's not like it. 

[01:47:29 - 01:47:37] causing a degradation, but it's maybe it's a seasonal thing, but nonetheless, it is a drift and you should be aware of it. 

[01:47:38 - 01:47:38] So. 

[01:47:41 - 01:47:48] All right, now we kind of discussed metrics, traces and you know, the drift scores.

[01:47:49 - 01:47:55]  Now the question is, you know, how do we essentially keep track of them, right?

[01:47:55 - 01:47:59]  How do we create proper alerts and em. 

[01:48:00 - 01:48:10] you know, so that we don't constantly page the uncle for every little thing, and also they kind of have the information. 

[01:48:12 - 01:48:16] so I would say that and. 

[01:48:17 - 01:48:21] again this depends on you know um. 

[01:48:22 - 01:48:32] Your business, you know, you obviously you have to kind of um talk to people like you know maybe senior management to make sure that this is the right. 

[01:48:33 - 01:48:36] thing to do it for your use case, but. 

[01:48:37 - 01:48:42] one of the better kind of operational, I would say, lessons is. 

[01:48:43 - 01:48:50] Keeping paging the on call humans on what is considered user outcomes.

[01:48:50 - 01:48:55]  Okay, so what that means is. 

[01:48:56 - 01:49:03] Let's say your GPU maybe memory um usage is at 88 percent um. 

[01:49:04 - 01:49:08] or let's say a pot restarts, right?

[01:49:09 - 01:49:22]  If it's not, you know, impacting the user outcome, if it's not, you know, causing your p95 latency to breach, you know, the ses, then. 

[01:49:23 - 01:49:27] You don't really need to page anybody at that moment, right?

[01:49:27 - 01:49:30]  Like, you know, you don't need to page on call at 2:00 a.

[01:49:31 - 01:49:31] m.

[01:49:33 - 01:49:36]  for, you know, the GPU memory going to 88%.

[01:49:37 - 01:49:43]  If, as I said, the user facing or the user outcomes are not getting impacted. 

[01:49:45 - 01:50:08] Also, you know, um, a couple of things here that you can see in the code, um, that is sort of worth keeping in mind is, um, you know, you have the option of at least for this prometheus rule, you know, you can kind of specify a time window.

[01:50:08 - 01:50:11]  so like, you know, here, let's say 15 minutes.

[01:50:12 - 01:50:24]  so this is more like, okay, for if for this duration of time, you know, you see the metrics shifting, then create an alert, okay?

[01:50:25 - 01:50:29]  um, and also, you know, like, um. 

[01:50:30 - 01:50:39] Also, one of the information you want to pass on call engineer is like, what is the kind of first step to try, right?

[01:50:39 - 01:50:42]  So like, here's this annotation side.

[01:50:42 - 01:50:44]  This is kind of. 

[01:50:44 - 01:50:54] giving the kind of maybe the beginning of the string, if you will, to the on-call engineer, so they have somewhere to start off. 

[01:50:55 - 01:50:55] Okay. 

[01:50:58 - 01:51:00] so this is. 

[01:51:01 - 01:51:12] I don't know if I can call it a quick cheat sheet, but it's as close to a cheat sheet as it can get that you can, you know, potentially use.

[01:51:13 - 01:51:19]  So, you know, essentially every one of these alerts. 

[01:51:19 - 01:51:24] kind of maps to a specific step you want to take and also who's the owner.

[01:51:24 - 01:51:26]  So we kind of discussed this.

[01:51:27 - 01:51:34]  You always want to have proper owners because. 

[01:51:34 - 01:51:35] I I. 

[01:51:36 - 01:51:47] I'm assuming a lot of you have dealt with these scenarios, but when your system is very complex. 

[01:51:47 - 01:51:54] just knowing the owner of a particular part of the system is no easy task.

[01:51:54 - 01:52:12]  and em, In my experience, like you know, we would get a ticket, you know, like a a bug ticket, and after like a lot of debugging and going through. 

[01:52:12 - 01:52:19] It we would realize that this wasn't like the bug wasn't even you know in our system.

[01:52:19 - 01:52:24]  Whoever had opened the bug kind of had guessed the closest. 

[01:52:25 - 01:52:39] thing or component they could come up with and they had opened you know the ticket with our team for example so point being that you know although it's easy to say you know um. 

[01:52:40 - 01:52:42] kind of mapped alert to a named owner.

[01:52:42 - 01:52:50]  It's not always the easiest thing, honestly, but at least trying your best to some extent is is a good start.

[01:52:51 - 01:53:04]  Uh, so, you know, like, for example, if the ground, like the groundedness metric or recall at K, they decay, you know, a good guess is that it's probably a data issue.

[01:53:05 - 01:53:08]  So, you know, maybe checking the. 

[01:53:08 - 01:53:26] ingestion jobs or like the corpus change or you know does something need to be re-embedded in your vector database like these might be things to consider and so you can you know maybe then. 

[01:53:26 - 01:53:31] route this issue to whether it's on call for the database.

[01:53:33 - 01:53:43]  Another thing, you know, if you are in charge of these kind of dashboards is auditing the dashboards and making sure that they. 

[01:53:44 - 01:53:53] ah first they are getting used and second um another thing in my experience at least is that. 

[01:53:54 - 01:53:57] um, it's more of the other way around.

[01:53:57 - 01:54:03]  You may be in your system and in your kind of component. 

[01:54:04 - 01:54:25] um, counting on a certain dashboard that exists and then whoever the owner of the that dashboard is, they stop maintaining it without, you know, your team realizing and then what you're operating on is stale data.

[01:54:25 - 01:54:27]  So it sort of goes both ways.

[01:54:27 - 01:54:33]  Like that's my point is if you're relying on dashboards, making sure they're up to date and maintain. 

[01:54:33 - 01:54:46] as well as you know, if you're creating dashboards, auditing, making sure that they are actually being used, because if they're not being used, it's kind of a waste of you know real estate to have them in a way.

[01:54:47 - 01:54:48]  So. 

[01:54:49 - 01:54:59] With that, we go to part 4, which is basically, you know, kind of closing the loop, if you will.

[01:54:59 - 01:55:05]  So, you know, we we are going to kind of look at how. 

[01:55:06 - 01:55:16] mlops can automate model refreshes and you know um kind of the changes that should go in production. 

[01:55:19 - 01:55:21] so here um. 

[01:55:22 - 01:55:27] You know, if you look at the kind of the top track versus the bottom one, right. 

[01:55:27 - 01:55:28] em. 

[01:55:29 - 01:55:34] I would say I make a statement, em. 

[01:55:35 - 01:55:42] I would say with more hope than being certain, but you hope that most engineering teams. 

[01:55:43 - 01:55:49] have a solid c i c d and the reason i say it's a hope is. 

[01:55:49 - 01:55:50] um. 

[01:55:51 - 01:55:53] It's not necessarily true. 

[01:55:54 - 01:55:57] that you know, you hope that they have it.

[01:55:58 - 01:56:07]  I have come across cases where, you know, you would think that there's a proper, you know, CI/CD in place, but there isn't.

[01:56:08 - 01:56:15]  Let's say, you know, most of the time, you know, that kind of pipeline is in place.

[01:56:15 - 01:56:24]  Okay, so if somebody pushes a commit, you know, that you have these tests that run and you have the container, it gets deployed, so on. 

[01:56:25 - 01:56:29] So you know that that kind of is taken care of.

[01:56:29 - 01:56:33]  But you know, at the bottom, you know, you're looking at. 

[01:56:34 - 01:56:38] the drift score right you're looking at um. 

[01:56:39 - 01:56:42] essentially the data drift we were discussing.

[01:56:42 - 01:57:05]  So now if all you have is your cicd, like if that's the only automation pipeline you have, um, Essentially, you don't have any signal or anything to like if you're listening for a signal, if you will, to tell you you need a change.

[01:57:06 - 01:57:09]  Okay, so the point is. 

[01:57:09 - 01:57:17] What the point of this discussion is, is that you need another pipeline in addition to the CICD.

[01:57:18 - 01:57:33]  And so that second pipeline is the continuous train, okay, which is, you know, once you you know kind of figure out that okay, like I, for example, let's say that you know the. 

[01:57:33 - 01:57:38] The database or reindexing, reembedding, those are not the issue.

[01:57:38 - 01:57:46]  And actually, the drift is genuinely coming from the model, and you need to update the model, right?

[01:57:46 - 01:57:48]  So now this is where this continuous training. 

[01:57:49 - 01:57:51] pipeline is relevant.

[01:57:52 - 01:57:53]  so. 

[01:57:54 - 01:57:57] you know, basically with cicd, right?

[01:57:58 - 01:58:06]  with that pipeline, that gets usually triggered, well not usually, it gets triggered by code commits, right?

[01:58:06 - 01:58:09]  so, you know, that's how it gets triggered.

[01:58:09 - 01:58:14]  usually you have container images and, you know, you can gate. 

[01:58:15 - 01:58:20] basically by unit test, integration test, those things, right. 

[01:58:21 - 01:58:27] whereas with the continuous training, the trigger is usually the data.

[01:58:28 - 01:58:44]  Okay, so you know, either it's a schedule that you have, you may have a new label data, or as you saw, like you've hit it like a threshold, like a drift threshold has been hit. 

[01:58:45 - 01:58:54] Okay, so that's um kind of a different trigger than uh cicd essentially. 

[01:58:55 - 01:59:21] And usually the this this data, like not the data set, sorry, the pipeline essentially, you know, it ships, what's being shipped is the model weight in these cases, the for example the vector indices, and what's gating this pipeline is the golden test set regression that said all of those tests that we already discussed. 

[01:59:24 - 01:59:27] Okay, now em. 

[01:59:28 - 01:59:32] you know, a lot of times, um, you know, in. 

[01:59:33 - 01:59:43] teams and production, they do combine, you know, the triggers like these three triggers, and you can see it, you know, in the code as well. 

[01:59:45 - 01:59:55] But again, that you know, you have to kind of look at your own use case, you know, and figure out what makes the most sense.

[01:59:55 - 01:59:58]  Like you may have more or less than these triggers.

[01:59:59 - 02:00:09]  But let's say, you know, ah you could have a weekly schedule to kind of keep things somewhat predictable um. 

[02:00:10 - 02:00:24] and it might not be as necessary, like maybe nothing has changed every week, but since you're automating, it might be a worthwhile thing, although it's unnecessary occasionally.

[02:00:24 - 02:00:26]  it's a useful thing to have.

[02:00:27 - 02:00:29]  it could be that your data volume. 

[02:00:30 - 02:00:46] has changed and that would trigger, you know, like for example, you have now 2000 new data samples, okay, or whatever that you would consider worth the effort of retraining. 

[02:00:48 - 02:00:55] Or as I said, like, you know, it could be that if you're looking at the PSI, maybe that, you know, got triggered.

[02:00:56 - 02:00:58]  So. 

[02:00:59 - 02:01:16] just you know kind of going back to it, you know, when you combine these triggers, um, you know, first of all, you need to make sure there are owners, uh, so when something gets triggered, you know, who is responsible and you know, they so you can follow up with them. 

[02:01:17 - 02:01:21] and also having kind of a um. 

[02:01:21 - 02:01:33] A same cost ceiling, so that you know, because a lot of times you know noise also happens in real systems, right?

[02:01:34 - 02:01:38]  So you kind of want to allow for that occasional. 

[02:01:40 - 02:01:41] noise, if you will.

[02:01:41 - 02:01:53]  So you know, kind of having that cost ceiling as well is important so that you know, don't constantly kind of. 

[02:01:53 - 02:01:56] kick off expensive retraining jobs. 

[02:02:01 - 02:02:03] now um. 

[02:02:04 - 02:02:12] One thing is that, you know, continuous training doesn't always mean a full retraining.

[02:02:12 - 02:02:12]  Okay.

[02:02:13 - 02:02:18]  So again, this this could be that, you know, the documents change.

[02:02:18 - 02:02:26]  So you're have to re-embed and re-index and that, you know, could be a fairly quick thing. 

[02:02:26 - 02:02:29] That happens compared to a full retraining.

[02:02:29 - 02:02:36]  I mean, not that by itself is an easy thing, but comparing it to a full model retrain.

[02:02:38 - 02:02:48]  You know, if the, like going back to that fraud example, like if the base rate shifts and you have to adjust the threshold and recalibrate again. 

[02:02:49 - 02:02:53] that's a fairly quick um thing that you can do.

[02:02:54 - 02:02:56]  so that doesn't require full retraining.

[02:02:57 - 02:03:03]  and as you know, we kind of discussed with the optimization, you know, um in the. 

[02:03:04 - 02:03:23] I think it was week three that the kind of the whole parameter efficient fine-tuning methods that exist, even when you get to the point that you feel you have to retrain the model, at least start from those, you know, kind of more efficient. 

[02:03:24 - 02:03:25] versions of training.

[02:03:25 - 02:03:45]  So like you can use the lora adapter and only keep a full retraining as the absolute kind of last resort because that most of the time is not, especially with really large models, that's really not warranted.

[02:03:45 - 02:03:46]  A lot of times. 

[02:03:47 - 02:03:57] any of these other things can kind of get you to where you need to be instead of like a full long retraining of your base model. 

[02:03:59 - 02:04:08] And also, you know, needless to say, the whole CT pipeline, you know, shouldn't do kind of auto deploy, right?

[02:04:08 - 02:04:21]  Like, you know, you want to make sure that you have the candidate model, run it through the golden ses, regression, you know, wait for any approval gate.

[02:04:21 - 02:04:22]  Like. 

[02:04:22 - 02:04:29] All of the things, um, should be accounted for in this, um, kind of, um. 

[02:04:29 - 02:04:32] Continuous training pipeline, you're automating. 

[02:04:35 - 02:04:38] okay, so now, um. 

[02:04:39 - 02:04:41] let's discuss um. 

[02:04:42 - 02:04:48] The thing that I dislike the most, and that is the prompt.

[02:04:50 - 02:05:02]  Reason being, it's so easy to change the prompt, and it has a lot of times the consequences of it are bigger than the small. 

[02:05:03 - 02:05:05] weeks you make to the prompt.

[02:05:05 - 02:05:06]  Okay.

[02:05:06 - 02:05:22]  So I'm sure, you know, if I were to ask you to raise your hand, like, you know, if you've seen somebody tweak a prompt, you know, and kind of deploy it directly to, say, production or dashboard. 

[02:05:23 - 02:05:32] um you you all have seen that like it it's a very easy thing to do um and a lot of times you know. 

[02:05:32 - 02:05:42] people kind of just do it without like going through the full pipeline of like they don't think that the prompt. 

[02:05:43 - 02:05:59] Um, is as consequential, especially if you're just tweaking a few things that maybe in their mind, they don't think it's worth, you know, kind of going through the whole pipeline and the whole song and dance before you deploy.

[02:06:00 - 02:06:05]  And then the result of it is sometimes pretty, pretty bad. 

[02:06:06 - 02:06:08] um so. 

[02:06:08 - 02:06:16] The point is always treat prompt as its own kind of version artifact, okay?

[02:06:16 - 02:06:20]  Not as kind of a, ah, it's a nice thing to have.

[02:06:20 - 02:06:24]  We we should just kind of try to remember this is the prompt we used.

[02:06:24 - 02:06:34]  Um, I think I mentioned this, um, and this is exactly why I don't like prd as much as um it um. 

[02:06:35 - 02:06:53] it it took my team a long time to get to the point of realizing we needed like a proper versioning of prompts like because you know people would change one or two words here and there and. 

[02:06:53 - 02:06:59] You honestly wouldn't think that would change the behavior of the model on aggregate a lot.

[02:06:59 - 02:07:06]  And then we will see something changed and no one could remember what those two, three words were that we had changed.

[02:07:06 - 02:07:16]  So as obvious as it is right now when I talk about it is, you know, when vllm came and everybody was like so eager to play with the prompts. 

[02:07:17 - 02:07:17] it. 

[02:07:18 - 02:07:23] wasn't on top of everybody's mind to kind of use a version control for prompts.

[02:07:24 - 02:07:27]  Now I think it's gotten better, it's more disciplined.

[02:07:28 - 02:07:29]  So. 

[02:07:30 - 02:07:35] You know, with that, you want to have a registry kind of for the prd as well.

[02:07:35 - 02:07:55]  So you know, you know what is kind of like the right production version of the prompt, what was the previous version so that, you know, just like everything else, you're able to audit it, know who's the owner, you know, if something happened, you know, you can kind of go back to the previous version. 

[02:07:59 - 02:08:01] now um. 

[02:08:03 - 02:08:14] Once you know you have essentially the version control and registry, then you know obviously you can have your prompt CI, right?

[02:08:14 - 02:08:17]  Kind of like the CI/CD we were saying for prompt. 

[02:08:20 - 02:08:42] So what that means is that if somebody tries to, you know, let's say change a prompt and they open a PR for changing it, that would essentially trigger, say, unit tests, maybe checking the recall at K, I don't know, groundedness, all of these you kind of check.

[02:08:42 - 02:08:57]  And then, you know, In, let's say, if you're using GitHub, you basically, you know, have these gates, um, so that, you know, you only allow the merge of that new prompt if everything has passed. 

[02:08:59 - 02:09:07] And another thing, and this the second point actually, I would go beyond just prompt.

[02:09:09 - 02:09:22]  And I would say, again, it pains me to say, even in this day and age, you would think people wouldn't try to bypass like test failures in GitHub and kind of like overwrite. 

[02:09:24 - 02:09:25] But I've actually seen it.

[02:09:26 - 02:09:30]  It's, you know, I've seen it even within the last six months.

[02:09:31 - 02:09:43]  Because, you know, when people are under pressure to, like, make it to a deadline or something, and you see these failures in some of the tests that, you know, automated tests in the GitHub, you're like, eh, you know, it's not a big deal.

[02:09:44 - 02:09:46]  But it is a big deal.

[02:09:46 - 02:09:48]  You know, there is a reason those tests are there.

[02:09:49 - 02:09:49]  So. 

[02:09:50 - 02:10:05] you know that this point as i said goes beyond just the prompt like you know you shouldn't allow the override in the github essentially um and you should go a step further that you know. 

[02:10:06 - 02:10:32] Assuming that somebody manages to even do that, when it comes to promoting, you know, the say the prompt, the new version, to production, that you know piece of code before promoting also checks the you know kind of the evaluation score and all the things, so that there's a chance to reject. 

[02:10:33 - 02:10:42] if you know somebody managed to overwrite, um, say that get up, um, failures and checking the code. 

[02:10:45 - 02:10:46] Okay. 

[02:10:47 - 02:10:57] Now let's say, you know, whether some new model prompt, whatever it's passing your offline test. 

[02:10:58 - 02:11:03] And you know, your golden test set, regression, all of these.

[02:11:04 - 02:11:10]  Now how do you put, you know, the new model or prompt in production?

[02:11:11 - 02:11:17]  Clearly, everybody knows we don't just turn the switch to 100% of the traffic, right?

[02:11:18 - 02:11:21]  So it's always staged. 

[02:11:21 - 02:11:28] And... You know that a lot of times these are actually automated.

[02:11:29 - 02:11:34]  You know, it's not like somebody has or an engineer sitting there going through these stages.

[02:11:34 - 02:11:41]  They're actually automated, but you know, you have the shadow dom where you're. 

[02:11:41 - 02:11:44] not even you know um. 

[02:11:44 - 02:11:52] allowing the model to go in front of your kind of user.

[02:11:52 - 02:12:01]  I mean, it's just you're copying some of the live traffic and pushing it through the new model and looking at how it's performing.

[02:12:02 - 02:12:06]  So it's kind of like a dress rehearsal for the model. 

[02:12:08 - 02:12:15] And it's good because it helps, you know, catch some of the kind of maybe crashes.

[02:12:16 - 02:12:18]  I don't know, some of the surprises in a way.

[02:12:18 - 02:12:20]  It really is a good thing to do.

[02:12:22 - 02:12:35]  If that goes well, then, you know, you can go for the canary release, which is like you allow five, say five percent of the real traffic through, then ramp it up 25 percent. 

[02:12:36 - 02:12:38] and you kind of keep an eye on. 

[02:12:39 - 02:12:44] uh, you know, how uh your metrics, online metrics are going.

[02:12:45 - 02:12:52]  uh, like kind of looking at the dashboards um that are monitoring your um sort of fleet.

[02:12:53 - 02:12:58]  And you know, once everything is fine and you know, looks. 

[02:12:58 - 02:13:04] as much as you can tell normal, then you can promote 100% of the traffic.

[02:13:06 - 02:13:27]  And even then, it's, you know, sort of common practice that the previous version kind of stays online, quote unquote, it's warm, so that if something happens, you can roll back quickly, because you don't want to like, you know, take. 

[02:13:28 - 02:13:33] forty five minutes or whatever it takes for a model to come online for a rollback. 

[02:13:36 - 02:13:45] Okay, so this is kind of like an example of, you know, how a promotion kind of could look like.

[02:13:45 - 02:14:00]  Okay, so you have this kind of a checklist, you have your offline and online signals, you know, you have 100% pass on your regression, which is, as you know, we discussed. 

[02:14:00 - 02:14:06] you want to make sure your regression ses and whatever the red teaming. 

[02:14:07 - 02:14:12] that you know your team did those all pass 100%.

[02:14:12 - 02:14:25]  You have your um you know say groundedness for your golden set that's above some bar that you have set like 0.9%, 0.95, whatever. 

[02:14:26 - 02:14:28] um, you know, the. 

[02:14:29 - 02:14:35] Canary, say, comes down rate is reasonable, p95 latency, everything is fine.

[02:14:35 - 02:14:40]  And then you say, okay, you know, everything is fine.

[02:14:40 - 02:14:45]  Let's, you know, turn 100% of the traffic on. 

[02:14:47 - 02:14:51] And what this says three old failures are back.

[02:14:51 - 02:15:07]  This means if even if like let's say one, two, three, whatever, a very, very tiny number of the regression tests are not passing, you can't just say, oh, it's only one or two, it's okay.

[02:15:07 - 02:15:07]  It's not okay.

[02:15:08 - 02:15:10]  You always need to make sure those. 

[02:15:10 - 02:15:17] ses at 100% because those are known failures that it should not repeat itself again. 

[02:15:21 - 02:15:24] Okay, and then, you know, this is kind of the rollback.

[02:15:25 - 02:15:45]  You know, if you have the version, you know, the model registry, prompt registry, all of those things, you know, when you have set them up properly, you can see that the rolling back is now simple, because it's kind of, you're just sort of moving the pointer, right, to. 

[02:15:45 - 02:15:47] Um, what should be the production?

[02:15:47 - 02:15:52]  Like, you know, if you're rolling back now, the production version becomes the previous version.

[02:15:52 - 02:15:54]  So it's just, you know, changing that pointer.

[02:15:55 - 02:16:04]  Uh, and nobody is scrambling around trying to figure out, you know, what model was used before, what happened, none of those things.

[02:16:04 - 02:16:09]  So this is kind of like having a very clean, uh, way of. 

[02:16:10 - 02:16:13] rolling back when something goes wrong. 

[02:16:15 - 02:16:17] and also another thing ah. 

[02:16:18 - 02:16:28] which I've seen actually this done, you know, frequently is even having a rehearsal for the rollback, right?

[02:16:28 - 02:16:30]  Because. 

[02:16:31 - 02:16:33] you you want to make sure that. 

[02:16:34 - 02:16:40] Everybody knows what, you know, they should do when there's a need to roll back.

[02:16:40 - 02:16:42]  Okay, like the steps are clear.

[02:16:42 - 02:16:53]  Everybody is like aligned because, you know, that it could be that the engineer that's actually deploying it or turning the traffic on 100%.

[02:16:54 - 02:16:56] Is not going to be the one that's there.

[02:16:56 - 02:16:59]  Let's say when something happens and you have to roll back.

[02:16:59 - 02:17:07]  So that script, if you will, for rolling back, it should be rehearsed like it should be very clear.

[02:17:08 - 02:17:14]  So everybody knows that if at 2 am, you have to roll back, what do you do?

[02:17:14 - 02:17:17]  Okay, so that that's actually really important. 

[02:17:19 - 02:17:20] alright. 

[02:17:22 - 02:17:33] So this is kind of, you know, wrapping up part 4 and this is, you know, what we will see in the lab, you know, the live walkthrough.

[02:17:35 - 02:17:39]  Essentially, this is kind of the continuous training gate.

[02:17:39 - 02:17:42]  Okay, so you kind of can see that. 

[02:17:44 - 02:17:53] the whole decision for promoting, you know, to production is essentially a deterministic decision, right?

[02:17:53 - 02:18:00]  It's kind of looking at all the scores against the thresholds, you know, logging decisions.

[02:18:01 - 02:18:08]  So it's all very clear and, you know, it's everything that we discuss is kind of. 

[02:18:08 - 02:18:09] There.

[02:18:10 - 02:18:15]  And you know, either it, if everything passes, it will promote.

[02:18:16 - 02:18:22]  So it will go through the shadow canary full or it says it should roll back.

[02:18:22 - 02:18:35]  Now, needless to say, in our, you know, lab walkthrough, these are all mocked, but you know, the structure of the code and everything stays the same when you're dealing with real. 

[02:18:35 - 02:18:36] production. 

[02:18:38 - 02:18:39] Okay. 

[02:18:39 - 02:18:47] with that, let's do a quick recap and then we can go to the live.

[02:18:47 - 02:18:48]  so. 

[02:18:49 - 02:18:59] Let's just say if you forget everything I said in the last 2 hours and 20 minutes, just kind of remember these 3 things.

[02:19:01 - 02:19:02]  So first is. 

[02:19:03 - 02:19:16] If you only evaluate everything on a happy path, single turn, you may end up with a dashboard that looks really good.

[02:19:18 - 02:19:25]  But when you put it in front of customers, when there's multi-turn involved, then it could get. 

[02:19:25 - 02:19:28] You know, um, kind of really messed up.

[02:19:28 - 02:19:41]  So you want to make sure, you know, when you're discussing agents and, you know, these kind of scenarios where you could have multi-turn and tool use, um, you kind of bake that into your test.

[02:19:42 - 02:19:53]  Uh, the second one is, you know, uh, having the continuous training pipeline without, you know, having a tested rollback.

[02:19:54 - 02:20:04]  Okay, so it is, you know, very possible that the model refresh after all the tests and everything you've done. 

[02:20:04 - 02:20:08] it still could you know um. 

[02:20:09 - 02:20:18] run into some issue in production and you should be able to roll back to the functioning version very quickly.

[02:20:18 - 02:20:29]  So you know, basically rehearsing the rollback process and also having you know kind of the previous version warm is important.

[02:20:30 - 02:20:36]  And then the third one is you know um essentially building dashboards just because they look good.

[02:20:36 - 02:20:40]  Because if if they're dashboards that people are not really. 

[02:20:41 - 02:21:05] using for you know kind of looking at the quality potentially paging if something gets triggered you know it's basically useless so you know you essentially want to make sure that you know if you have these dashboards and you're kind of tracking things there are outcome based alerts that. 

[02:21:05 - 02:21:12] You know, em, when they get triggered, you know, there is an owner and what is the concrete first step to. 

[02:21:15 - 02:21:20] Okay, now this is kind of how far we have come.

[02:21:21 - 02:21:31]  So you know, you can kind of see how every week we are essentially putting more meat on the skeleton, if you will.

[02:21:31 - 02:21:34]  So you know, week one is the. 

[02:21:35 - 02:21:38] You know, white part, which is not much.

[02:21:38 - 02:21:44]  Then week two, we added, you know, the whole ingestion, retrieval, those things.

[02:21:44 - 02:21:49]  Week three, we kind of discuss caching, routing, serving, those things.

[02:21:49 - 02:21:53]  And today we added sort of the orange boxes.

[02:21:53 - 02:21:54]  Yeah.

[02:21:54 - 02:21:58]  Okay, so now we sort of have the evaluation. 

[02:21:59 - 02:22:08] Um, so now we are getting closer and closer to what like a real production grade AI platform would look like. 

[02:22:09 - 02:22:10] and then. 

[02:22:10 - 02:22:21] you know essentially uh this will you know be where we are going um for week five so you know. 

[02:22:22 - 02:22:27] Essentially, right now, we just said the model is doing the right thing, all of those, right?

[02:22:28 - 02:22:34]  But we haven't put anything in place in terms of actual security, right?

[02:22:34 - 02:22:45]  The access control, you know, and all of the other more security, privacy related things and governance, all of those.

[02:22:45 - 02:22:48]  So that's basically. 

[02:22:48 - 02:22:50] but we will do next. 

[02:22:50 - 02:22:58] ses and with that we are going to go to the live build.

[02:22:59 - 02:23:04]  Let's take a four minute break at seven twenty six.

[02:23:04 - 02:23:08]  We'll get started at seven thirty with the. 

[02:23:09 - 02:23:11] lab walkthrough.

[02:23:12 - 02:23:20]  If you already have the code set up, great.

[02:23:20 - 02:23:26]  If not, you can grab it and we'll get started in four minutes.

[02:23:26 - 02:23:27]  Okay. 

[02:23:29 - 02:23:29] right. 

[02:27:21 - 02:27:25] okay, let's get started. 

[02:27:26 - 02:27:30] making sure right so um. 

[02:27:32 - 02:27:41] Like, you know, every week on one side, you know, I have kind of the server and obviously everything is running locally.

[02:27:42 - 02:27:46]  This this was, you know, maybe a real scenario.

[02:27:46 - 02:27:49]  This would be a remote endpoint.

[02:27:49 - 02:27:51]  You would, you know, em. 

[02:27:51 - 02:27:52] codeact.

[02:27:53 - 02:28:01]  Okay, so now the first thing is, um, you know, looking at uh the golden uh data set.

[02:28:01 - 02:28:05]  Okay, so let's take a quick look at this.

[02:28:06 - 02:28:29]  So, you know, This is the kind of golden data set that I was telling you is super simple, but you know, the point of it is that it kind of gives the questions that you know would be asked, like what are the relevant sources. 

[02:28:29 - 02:28:30] um. 

[02:28:30 - 02:28:41] and it should like you know include what it should include for sure like must include um so you know kind of um. 

[02:28:42 - 02:28:44] ses are em um. 

[02:28:45 - 02:28:46] golden test set.

[02:28:46 - 02:28:53]  Okay, so and as I said, this is not an easy thing to necessarily create.

[02:28:53 - 02:28:57]  This might look simple in like real systems.

[02:28:57 - 02:29:03]  It requires you know, you the engineers to kind of think through. 

[02:29:03 - 02:29:05] What are some of the. 

[02:29:06 - 02:29:08] things that people could ask.

[02:29:09 - 02:29:15]  And so, you know, it's not always very straightforward.

[02:29:17 - 02:29:29]  And actually, in my experience, a lot of times we have started with like a given, like we have created a golden test set and over time we have realized that, oh, maybe this wasn't, you know, the best.

[02:29:30 - 02:29:35]  We have to like, you know, updated, you know, and so on and so forth.

[02:29:35 - 02:29:39]  So it's in a way, it's a living data set, I would say.

[02:29:39 - 02:29:47]  But you know, these are the questions that we will be assessing our models based off of.

[02:29:48 - 02:29:49]  And. 

[02:29:50 - 02:30:02] you know, as i said, it's it kind of the golden test set is a difference between saying something worked in demo and you know something actually works in production.

[02:30:03 - 02:30:10]  and i have a kind of a funny um story i i want to share with you because it. 

[02:30:10 - 02:30:21] It kind of goes to the point of the, you know, golden test set should include everything and not just be good for demo.

[02:30:22 - 02:30:37]  So, you know, one of the things we were working on a couple of years ago, Amazon, like you know we were going to demo to a very very senior level um. 

[02:30:38 - 02:30:40] person and. 

[02:30:41 - 02:30:51] Everybody knew that that person had a few queries that they always like to test for, you know, when they were shopping.

[02:30:51 - 02:30:54]  And like it was a very well known.

[02:30:54 - 02:31:00]  And the funniest part was those queries were also very specific, like they weren't. 

[02:31:00 - 02:31:11] things that you know you would say air fryer or some something that you know you would typically like if you were to sit down and come up with a golden test that you you wouldn't put those.

[02:31:12 - 02:31:15]  There were like a handful like four of these kind of questions.

[02:31:16 - 02:31:22]  And the running joke had become that our golden test should be those four questions only because. 

[02:31:23 - 02:31:34] That like that was how you know that senior person was always assessing how good the solution was.

[02:31:34 - 02:31:36]  It was based on those four.

[02:31:36 - 02:31:43]  So you know, in a funny way, you could have hard coded the answers without a model.

[02:31:44 - 02:31:46]  And you could have had a really good demo. 

[02:31:47 - 02:31:50] And you know, you would have probably gotten a thumbs up that, oh, this is great.

[02:31:50 - 02:31:51]  Go ahead.

[02:31:51 - 02:31:56]  But in reality, like, it was only those four.

[02:31:56 - 02:32:05]  And like, you know, just because a demo does a good job or passes, it doesn't even necessarily mean you have anything in the background.

[02:32:05 - 02:32:11]  You could like, if you know ahead of time what that person likes or wants out of that demo. 

[02:32:11 - 02:32:13] You just hardcore the answers.

[02:32:13 - 02:32:27]  And it was just a very funny kind of a thing that, you know, everybody knew those four things were things that were always going to get kind of tested to see how good the new model was.

[02:32:27 - 02:32:32]  So with that, let's go to. 

[02:32:33 - 02:32:36] basically um. 

[02:32:37 - 02:32:39] the rest of the commands.

[02:32:40 - 02:32:49]  So, you know, this one is basically that prompt A, you know, trying to evaluate it.

[02:32:49 - 02:32:53]  So remember, you know, the prompt A and prompt B.

[02:32:54 - 02:33:01]  So this is, you know, an example of actually running evaluation, say, on the prompt. 

[02:33:01 - 02:33:08] So you can see this is prompt A, the metrics for it is recall at three and groundness.

[02:33:10 - 02:33:19]  These are the details, just basically giving you the question, if the recall is okay, if it's grounded, the answer, preview, so on.

[02:33:20 - 02:33:22]  Okay, so you can see this is for. 

[02:33:23 - 02:33:26] from the em okay now. 

[02:33:27 - 02:33:40] With prompt B, if you remember, we had them side by side, and at least, you know, from recall at 3, they looked the same, but you know, prompt B was clearly not the best, right?

[02:33:40 - 02:33:41]  So that's right here.

[02:33:42 - 02:33:47]  So we run the same evaluation now this time with prompt B version. 

[02:33:49 - 02:33:53] And the result, you know, prompt B, there's your metrics.

[02:33:54 - 02:34:02]  And so notice how recall at three is still fine, but what's, you know, now failing is the groundedness, right?

[02:34:02 - 02:34:09]  So you can kind of see here, I mean, obviously these are all kind of made up, right?

[02:34:09 - 02:34:13]  Because we are sort of saying ignore documents, right? 

[02:34:13 - 02:34:34] This is mocked, but essentially it gets the point across that, okay, your evaluation is giving you very kind of detailed example of how this, you know, like it's running all examples and the recall is okay for these, but all three questions are kind of. 

[02:34:35 - 02:34:40] you know em not ground okay so. 

[02:34:40 - 02:34:49] That's why, you know, in real system, you need to look at every all these different metrics uh in conjunction with each other.

[02:34:49 - 02:34:54]  And you can't just say one is good, so we could kind of um move on. 

[02:34:55 - 02:34:56] okay. 

[02:34:58 - 02:35:04] Now, the second thing that we discussed was kind of the tool use.

[02:35:04 - 02:35:08]  So there is a code for the tool use evaluation.

[02:35:09 - 02:35:16]  So with this, you know, you can kind of see there is the tool use accuracy.

[02:35:16 - 02:35:21]  And notice that when every time I run these things, like. 

[02:35:21 - 02:35:24] You know, you also see on the back end, right?

[02:35:24 - 02:35:25]  Like some of these.

[02:35:26 - 02:35:39]  So just like the ones, not this one particularly, but if you're running this, notice that, you know, when you do ingest or some of these other like, you know, when you're doing the. 

[02:35:40 - 02:35:41] Wow. 

[02:35:42 - 02:35:46] hero basically or for me is invoke rest method.

[02:35:46 - 02:35:49]  You will see it there, so just keep an eye on that yourself. 

[02:35:51 - 02:35:56] Okay, so here you know we have the multi turn continue to pass.

[02:35:56 - 02:36:03]  So remember this is kind of like keeping track of the context and making sure everything you know makes sense.

[02:36:04 - 02:36:11]  Um, you know, here you have basically, you know, the tool use cases.

[02:36:12 - 02:36:26]  uh, then, you know, this one here is kind of testing if it remembered the previous answer, whether it's true or not, because, you know, um, how many pto days do i get?

[02:36:27 - 02:36:28]  can unused days roll over?

[02:36:28 - 02:36:29]  so on.

[02:36:29 - 02:36:30]  so this is kind of. 

[02:36:31 - 02:36:36] remembering the em history of the conversation okay. 

[02:36:40 - 02:36:49] Alright, and there's also this note that it says you require tool use and multi-turn eval, not just single-turn, right?

[02:36:49 - 02:36:53]  This is just reiterating that it's important to. 

[02:36:53 - 02:36:56] look at both of these em together. 

[02:36:57 - 02:36:58] or em. 

[02:36:59 - 02:37:05] Now let's, you know, ingest our simple documents.

[02:37:07 - 02:37:13]  And I don't think I have these documents zipped again.

[02:37:13 - 02:37:19]  These are the same exact ones we used last week, and I think the week before.

[02:37:19 - 02:37:23]  So you should already have it, you know, and. 

[02:37:23 - 02:37:28] we just basically run the ingests and there's only three simple.

[02:37:29 - 02:37:30]  it's not even document.

[02:37:30 - 02:37:33]  it's like one paragraph and you get three chunks.

[02:37:34 - 02:37:42]  now, if you look here, you also see that, you know, the ingest request came in and the result was okay.

[02:37:42 - 02:37:42]  and. 

[02:37:43 - 02:37:44] That's what we see here.

[02:37:45 - 02:37:56]  Okay, so now that kind of creates our essentially vector database, and we are ready to now post questions and have our rag pipeline give us the answer. 

[02:37:58 - 02:37:58] So. 

[02:38:00 - 02:38:07] We ask here, um, question how many PTO days do full time employees here?

[02:38:07 - 02:38:12]  And we are specifically saying use prompt A, okay, this version.

[02:38:13 - 02:38:23]  So this is to kind of show you that, you know, in production, like how a good prompt behaves versus a bad one, okay? 

[02:38:24 - 02:38:28] so here you see, you know, the prd gave the answer.

[02:38:29 - 02:38:31]  there is the citations.

[02:38:31 - 02:38:39]  now, Notice, and I kind of pointed this out before as well, like in the previous labs that we did.

[02:38:39 - 02:38:45]  But since we have like three very simple paragraphs as our documents, right?

[02:38:45 - 02:38:52]  And the way we ingested, we just did, you know, we didn't chunk into smaller. 

[02:38:53 - 02:38:56] components essentially each document has become its own chunk.

[02:38:57 - 02:39:06]  You can kind of see that the relevance score for each document, like the first one that is kind of relevant gets a high one and then these two.

[02:39:07 - 02:39:34]  So that's why when we are doing, you know, um, the sources and I think in the code like the default is to use up to three sources basically is showing all of these right but clearly the engineering spec or security access policy don't have anything relevant to the answer in reality is really the first chunk that's relevant right. 

[02:39:34 - 02:39:39] and also look at the latency okay now. 

[02:39:39 - 02:39:42] if we run the same. 

[02:39:42 - 02:39:49] curl command and basically the same question, but we are saying use prompt b. 

[02:39:50 - 02:39:55] now this is the one that you know, but basically is kind of. 

[02:39:55 - 02:40:02] Forcing the em not to use what was retrieved essentially just to demonstrate.

[02:40:03 - 02:40:07]  So that's why you see this kind of a vague answer essentially.

[02:40:08 - 02:40:12]  Now you still see that the citations are there.

[02:40:12 - 02:40:23]  So again, this goes back to the whole discussion that when we were looking at recall at three, For these two prompts, they both had one, right?

[02:40:23 - 02:40:25]  Because the retriever didn't change.

[02:40:26 - 02:40:28]  The only thing that has changed is the prompt.

[02:40:28 - 02:40:34]  So now if we look at the grounded, obviously it's not grounded, grounded.

[02:40:34 - 02:40:43]  But even more interestingly, if you look at the latency, it's, you know, much smaller than this one. 

[02:40:44 - 02:40:52] Reason being, it didn't go through the whole process of using the actual like retrieve document and processing and all of that.

[02:40:52 - 02:40:55]  It just sort of threw something out from memory, if you will. 

[02:41:02 - 02:41:05] so that's also. 

[02:41:06 - 02:41:08] Another thing to notice here. 

[02:41:10 - 02:41:10] Okay. 

[02:41:12 - 02:41:16] hld we could look at you know the metrics here. 

[02:41:17 - 02:41:20] Okay, so again, if you look on this side, you will see.

[02:41:20 - 02:41:24]  So we got these two posts with ask, okay?

[02:41:25 - 02:41:30]  And then you have a get method that says, give me the methods, okay?

[02:41:31 - 02:41:32]  Sorry, get me the metrics. 

[02:41:34 - 02:41:37] And here you'll see we had two requests, right?

[02:41:37 - 02:41:42]  Average latency and then the groundedness rate.

[02:41:43 - 02:41:51]  Now, what's important here is that, you know, let's say. 

[02:41:52 - 02:41:55] We didn't see like it wasn't as clear, right?

[02:41:55 - 02:42:00]  But if you're looking at the metrics, like your groundedness is clearly low, right?

[02:42:01 - 02:42:04]  Out of 2 questions, basically only one. 

[02:42:05 - 02:42:05] work well.

[02:42:06 - 02:42:14]  So if this was like a real production system, this would be a good time to kind of maybe uh. 

[02:42:15 - 02:42:17] Have an alert go out right.

[02:42:17 - 02:42:20]  Like this doesn't look right.

[02:42:20 - 02:42:27]  Essentially, half of the questions are not grounded, or half of the answers to the questions are not grounded. 

[02:42:28 - 02:42:33] so that's em one example of the metrics, okay. 

[02:42:34 - 02:42:45] and also another thing is if you look inside the code, let's actually let me open the. 

[02:42:50 - 02:42:55] Sorry, I... um, which way is easier to do this?

[02:42:55 - 02:42:59]  um, I haven't opened the whole project here.

[02:42:59 - 02:43:06]  I just want to show you the code for the metrics, so that. 

[02:43:08 - 02:43:11] em get em at tricks. 

[02:43:12 - 02:43:13] yep, there is. 

[02:43:19 - 02:43:25] So how do we do this so that it's easiest to open? 

[02:43:35 - 02:43:36] sorry, give me a second.

[02:43:36 - 02:43:37]  actually, this is okay.

[02:43:38 - 02:43:39]  it's just this. 

[02:43:44 - 02:43:50] I was trying to spare you from seeing the github because that's my github.

[02:43:50 - 02:43:55]  But it's easier to than me trying to open it in vs code.

[02:43:56 - 02:43:59]  So this is basically the metrics, okay?

[02:44:00 - 02:44:05]  And the reason i wanted to show you is that this is a defined class, okay? 

[02:44:06 - 02:44:12] and as you can see, and if you go, it's under app metrics, right. 

[02:44:13 - 02:44:17] You can actually define what you want in your metrics, right?

[02:44:17 - 02:44:20]  Like you're not stuck with, you know, those three.

[02:44:21 - 02:44:26]  Those are, you know, what this code is keeping track of.

[02:44:26 - 02:44:35]  But, you know, in reality, if this was, you know, you building something, you can have as many metrics as you want here.

[02:44:35 - 02:44:38]  And you basically just have to kind of. 

[02:44:38 - 02:44:43] make sure you em you know keep track of them correctly.

[02:44:44 - 02:44:47]  So that's kind of what they wanted to show you in the code. 

[02:44:50 - 02:44:52] okay, alright now. 

[02:44:53 - 02:45:01] Going back here, let's look at you know the continuous training pipeline and the gating.

[02:45:02 - 02:45:06]  Okay, so actually this one I have the code open, let me show it to you.

[02:45:07 - 02:45:16]  Now, one thing to note here because you know it might be that you would be wondering, well, you know, if. 

[02:45:16 - 02:45:27] We already know what these thresholds are above, which we will, you know, promote a model and otherwise it wouldn't get promoted.

[02:45:27 - 02:45:29]  Why do we need it in code, right?

[02:45:29 - 02:45:32]  Like why would you have the city underscore gate?

[02:45:33 - 02:45:35]  Because if you look at, you know, the. 

[02:45:35 - 02:45:37] main part of the code, right?

[02:45:38 - 02:45:39]  It's fairly straightforward.

[02:45:40 - 02:45:43]  All it is, it's just calling this decision function, right?

[02:45:43 - 02:45:49]  And then the decision is just putting, you know, a few checks and adding the triggers, right?

[02:45:50 - 02:45:54]  So you may be like, well, if I already know, what's the big deal?

[02:45:54 - 02:45:57]  Why can't I like, you know, I can just decide why do I need this?

[02:45:57 - 02:45:58]  But. 

[02:45:59 - 02:46:11] The reason you need a piece of code like this is that just like CI/CD that you have that automated pipeline for continuous training, you also want an automated pipeline.

[02:46:11 - 02:46:20]  So this whole, you know, decision to whether to promote or not is something that you want to have in code first because it's consistent.

[02:46:20 - 02:46:23]  Second, it's easier because then. 

[02:46:23 - 02:46:27] You don't need a human being to come and check the numbers and so on.

[02:46:28 - 02:46:32]  Okay, so that's kind of why you want this piece of code. 

[02:46:33 - 02:46:39] And you can kind of also see like if the evaluation scores less than this, we do roll back.

[02:46:40 - 02:46:52]  Obviously, all of these are kind of, you know, simplified and mock, but nonetheless, otherwise, you fully promote and you also add a note to it. 

[02:46:53 - 02:46:54] Okay, so. 

[02:46:55 - 02:47:19] with that, now if let's say you have a new model, okay, and you want to evaluate, you know, the gate, and let's say, you know, this is the drift you see, and let's say you have 1,500 new data points or samples that have come in.

[02:47:19 - 02:47:25]  So that has, you know, made you want to do another, let's say, training or something.

[02:47:26 - 02:47:28]  And this is your evaluation score, okay?

[02:47:29 - 02:47:44]  So you pass these in and that, you know, gating essentially goes through, looks at, you know, the triggers, everything has passed, so everything is good, it decides to do the. 

[02:47:44 - 02:47:46] Full promotion, okay?

[02:47:47 - 02:47:50]  And then here it tells you what stages it has completed.

[02:47:50 - 02:48:00]  Now, granted, if this was a real production again, like each of these would be its own piece of code, right?

[02:48:00 - 02:48:11]  Like, you know, it triggers shadow dom, like when shadow dom is completed, then it triggers cani, so on and so you would have a lot more obviously traces and things that would go on here. 

[02:48:11 - 02:48:14] but point being, it's kind of. 

[02:48:15 - 02:48:27] giving you the high level idea that once you pass, you know, all these gates and guardrails and so on, you can, you know, promote.

[02:48:27 - 02:48:44]  And then you also have like some note saying what, you know, basically cause this um retraining and there's your time stamp so that if something happens you can come back to it. 

[02:48:44 - 02:48:45] Okay. 

[02:48:46 - 02:48:47] No. 

[02:48:48 - 02:48:51] This one, and ignore this because again, this is a mock.

[02:48:51 - 02:48:54]  It's kind of printing it.

[02:48:56 - 02:48:57]  It's basically this thing.

[02:48:58 - 02:49:11]  So if you were to call the same exact code and this time, you know, you're passing in, you know, mttr values that you know is going to trigger basically what you have there.

[02:49:12 - 02:49:12]  So. 

[02:49:12 - 02:49:17] evaluation scores point four, you only have hundred data points and that's your truth.

[02:49:17 - 02:49:18]  okay. 

[02:49:18 - 02:49:26] so that ct gate goes through and says, oh, you know, it's basically failing the evaluation gate.

[02:49:26 - 02:49:28]  i'm going to roll back.

[02:49:28 - 02:49:29]  okay.

[02:49:30 - 02:49:44]  and it only, you know, tries the it doesn't even really try shadow because it's failing essentially um but here's the time stamp okay and. 

[02:49:44 - 02:49:59] obviously here we are not really rolling back to a whole new model, but if you were this action rollback would then trigger, you know, going back to whatever the model was.

[02:49:59 - 02:50:00]  okay. 

[02:50:01 - 02:50:03] alright and. 

[02:50:03 - 02:50:21] The next thing we do is, if you remember, this is where, you know, we said, okay, we've gone through everything and let's now try to promote, you know, from the registry.

[02:50:21 - 02:50:23]  Okay, so you see this.

[02:50:23 - 02:50:27]  And if I go here, you will see, you know, the promote. 

[02:50:28 - 02:50:30] hero em now. 

[02:50:31 - 02:50:39] essentially this piece of code what promote does if you look is very similar to the cta.

[02:50:39 - 02:50:47]  so it's essentially looking at you know these numbers and trying to decide if it should be promoted or not.

[02:50:48 - 02:51:02]  okay, So here you see the status that promoted this is, you know, the production version, previous version, and they are the same clearly because, you know, we haven't really.

[02:51:02 - 02:51:04]  This is the first time we're trying this, right?

[02:51:04 - 02:51:07]  And then gives you the metrics and the reason. 

[02:51:08 - 02:51:14] So this is more of, you know, if you were to call the endpoint for promotion. 

[02:51:16 - 02:51:16] Now. 

[02:51:18 - 02:51:44] to see how you kind of bake in sort of let's say if somebody just tries to promote something if the metrics don't pass the gates i kind of discuss this in the lecture but here we are calling the promote method again but this time we are going with this prompt underscore b which had you know the. 

[02:51:44 - 02:51:46] The problematic one essentially.

[02:51:47 - 02:51:50]  And so you can see back here, right?

[02:51:51 - 02:51:54]  It says the promote 409 conflict, right?

[02:51:54 - 02:52:00]  And then it comes back and says gate failed for prompt B because it didn't pass the matrix, right?

[02:52:01 - 02:52:02]  The metric, right? 

[02:52:03 - 02:52:13] So this is kind of baking in, you know, these metrics inside, you know, the promote code.

[02:52:13 - 02:52:23]  So that if somebody tries to overwrite all the other tests and everything and somehow just pushes things, let's say the prompt through. 

[02:52:24 - 02:52:31] You can kind of stop it from going into the wild, um, doing it this way. 

[02:52:32 - 02:52:50] Okay, and then you can also try the rollback, which then it says, okay, I'm rolling back to prompt A, and it also shows you, you know, the metrics and also the reason it says manual rollback.

[02:52:50 - 02:52:51]  So this is just. 

[02:52:52 - 02:53:04] you know, again, another thing for traces and logs that you want to have so that you know if it was like automatic rollback or if somebody actually did the rollback like an engineer. 

[02:53:08 - 02:53:11] and then we can um. 

[02:53:12 - 02:53:14] this is a little um. 

[02:53:14 - 02:53:15] 可能。

[02:53:15 - 02:53:16] out of. 

[02:53:17 - 02:53:17] um. 

[02:53:18 - 02:53:19] Like the format doesn't look quite right.

[02:53:20 - 02:53:21]  This is basically.

[02:53:21 - 02:53:32]  So if you look at the registry, okay, to see what we have in the prompt registry, okay, you see we have prompt A and then the previous version.

[02:53:32 - 02:53:35]  So we didn't try multiple versions.

[02:53:35 - 02:53:37]  I mean, we only have A and B, right?

[02:53:38 - 02:53:42]  But here it tells you we had A and B, but clearly. 

[02:53:42 - 02:53:43] We didn't make it.

[02:53:43 - 02:53:44]  All those in the registry.

[02:53:44 - 02:53:49]  It's not the production version or even the previous version.

[02:53:49 - 02:53:55]  Okay, so that's and if you look here, you basically see the registry.

[02:53:57 - 02:54:02]  I have called it twice and that's the second kind of misaligned response.

[02:54:02 - 02:54:04]  It's the same exact thing. 

[02:54:05 - 02:54:06] Okay. 

[02:54:07 - 02:54:15] So with that, this is the end of the kind of life walkthrough.

[02:54:16 - 02:54:29]  And again, if you know, if you were to actually go and kind of, if you want to try this and kind of expand it, the kind of code structure stays the same.

[02:54:29 - 02:54:31]  Like everything is functional.

[02:54:31 - 02:54:34]  You just basically need to, for example, if you have an. 

[02:54:34 - 02:54:46] A life endpoint you want to add in the APIs, like you know, you want to add more metrics in all of those, you know, um, you have it, uh, you can kind of, um. 

[02:54:47 - 02:54:48] reuse a lot of the code. 

[02:54:51 - 02:55:02] okay, with that, we are at the end, and let me go to the questions. 

[02:55:04 - 02:55:05] tm. 

[02:55:09 - 02:55:14] unless oh the chat is uh. 

[02:55:15 - 02:55:27] Ah, okay, if ah... yeah that would be bad um if anyone has any questions it doesn't look like um. 

[02:55:28 - 02:55:32] Sorry, the walkthrough doesn't exist.

[02:55:33 - 02:55:35]  I don't know why it keeps showing it.

[02:55:35 - 02:55:36]  It's basically the run.

[02:55:37 - 02:55:39]  It's the same thing as the run.

[02:55:39 - 02:55:41]  I had renamed it and. 

[02:55:42 - 02:55:46] ah it's it's the same thing um so. 

[02:55:48 - 02:55:50] Hey, uh, any questions?

[02:55:50 - 02:55:50]  Yes, go ahead.

[02:55:51 - 02:55:52]  I have one.

[02:55:52 - 02:55:54]  First of all, thank you for the session today.

[02:55:55 - 02:55:55]  Awesome.

[02:55:55 - 02:56:08]  Uh, we talked about uh drift, and we talked about various uh reasons for drift, and finally we landed that if none of these reasons are valid, It is the model that has drifted.

[02:56:10 - 02:56:13]  And I was trying to think of a. 

[02:56:13 - 02:56:15] Example of when that would happen.

[02:56:15 - 02:56:17]  And I'm running short, so I need your help.

[02:56:17 - 02:56:25]  There is it just because the data has moved ahead and the model has not been trained on these new data points.

[02:56:25 - 02:56:27]  Can you give an example of?

[02:56:27 - 02:56:28]  Yeah, yeah.

[02:56:28 - 02:56:33]  And I think this drift is less relevant.

[02:56:34 - 02:56:37]  I would relevant is not the right word, but. 

[02:56:38 - 02:56:54] um less of an issue with lllm so i would say and it's more of what you probably would see with more classical um ml models so uh for example like um. 

[02:56:54 - 02:56:59] you know, a very concrete example is em. 

[02:56:59 - 02:57:04] you know the the credit risk modeling right um. 

[02:57:05 - 02:57:16] Before the great recession, if you will, um, like the borrowing behavior and the way banks would actually give loan was very different.

[02:57:16 - 02:57:28]  So when you were doing like risk modeling, those models like had the the training data they were trained on was looked very different than after. 

[02:57:29 - 02:57:39] You know, the the whole banking system essentially failed and the banks became a lot more strict in terms of who they were, you know, giving loans to.

[02:57:39 - 02:57:53]  And so essentially the the whole, it was more of even a structural shift and not, I wouldn't even necessarily just say it's a drift, but it it's an example of the data changing essentially. 

[02:57:53 - 02:58:04] So the whole, you know, behavior, like customer behavior, bank behavior, everything that you were building your model or training your model off of really had changed.

[02:58:04 - 02:58:07]  So you had to retrain the entire model.

[02:58:09 - 02:58:15]  Another one like is, you know, the COVID and people's like shopping behavior, right?

[02:58:15 - 02:58:15]  Like. 

[02:58:16 - 02:58:19] Before COVID and after COVID, things changed a lot.

[02:58:19 - 02:58:29]  I guess people maybe became even those people who kind of prefer to go, you know, to brick and mortar, you know. 

[02:58:30 - 02:58:37] Places or retail shopping, maybe they kind of had to shift to online, and now they kind of are sticking to.

[02:58:37 - 02:58:39]  So it's that's another example.

[02:58:39 - 02:58:39]  So. 

[02:58:40 - 02:58:43] So here is how I think about that problem, right?

[02:58:43 - 02:58:49]  Let's take about the first one where you talked about mortgage loan applications or such.

[02:58:50 - 02:58:54]  In my mind, the way it works is your score would still be the same.

[02:58:54 - 02:58:58]  If I try to score a customer, I would still score it the same and maybe 500.

[02:58:58 - 02:59:02]  And earlier my threshold for granting the loan was 480.

[02:59:02 - 02:59:05]  And now the threshold might have moved to say 600.

[02:59:05 - 02:59:08] And this threshold is not a model property.

[02:59:08 - 02:59:10]  It is usually read from a config and all right.

[02:59:10 - 02:59:20]  No, because a lot of times before they would loan to somebody who had a FICO score of 500.

[02:59:21 - 02:59:29] And so when you're training the model, the model sees somebody with a fico score of 500 getting a loan.

[02:59:29 - 02:59:34]  And a lot of times they wouldn't, you know, necessarily default.

[02:59:34 - 02:59:41]  So the, you know, the model would work with that fico score as a risk predictor after the recession. 

[02:59:43 - 02:59:47] You couldn't even, you know, walk into a bank on the say you had a 600 or 650.

[02:59:47 - 02:59:49]  I don't know, I'm just making numbers up.

[02:59:50 - 02:59:58]  In that case, the data set that you're building your model on is not even going to have somebody with a 500 FICO score.

[02:59:58 - 03:00:01]  So it's not even a question of thresholding anymore.

[03:00:01 - 03:00:05]  It's just that the distribution has completely shifted. 

[03:00:07 - 03:00:08] okay, thank you. 

[03:00:11 - 03:00:12] any other questions? 

[03:00:17 - 03:00:20] okay, well, um, Melvin. 

[03:00:23 - 03:00:28] yeah, regarding drift again, so em. 

[03:00:28 - 03:00:48] so would you check the evaluation metrics like let's say generally to identify graph or like you said the base data that is changing like let's say the the fico score or some covid characteristics or. 

[03:00:48 - 03:01:01] Or the fraud rate you said, but I'm I'm trying to think whether like we wouldn't want to check based on the evaluation em metrics perhaps, right?

[03:01:01 - 03:01:04]  Like those should kind of trigger it.

[03:01:04 - 03:01:10]  Like it it might trigger like if we check some metrics like um. 

[03:01:10 - 03:01:11]  um and it won't be easy to kind of like.

[03:01:12 - 03:01:17]  If your if your evaluation data set is updated like to the latest, it could trigger, yeah. 

[03:01:18 - 03:01:22] but a lot of times, no, sorry, go ahead. 

[03:01:23 - 03:01:33] Yeah, it would be kind of hard to figure out maybe like, like if you're not like, you know, for the fraud rate and all that might be good to like, no, like would be easy to know.

[03:01:33 - 03:01:39]  But maybe in other scenarios, it would be hard to identify what is the distribution that you need to check.

[03:01:40 - 03:01:40]  Yeah.

[03:01:41 - 03:01:55]  So that's why you have dashboards and you check different things like, you know, the forte, different kind of i put four different types of drift and each one has its own check because a lot of times. 

[03:01:55 - 03:02:00] The drift, it's not something that you could foresee necessarily.

[03:02:00 - 03:02:03]  It's more of, and you don't need to a lot of times.

[03:02:03 - 03:02:07]  These are like part of your ML up infrastructure, right?

[03:02:07 - 03:02:14]  It's doing the monitoring and all of those, but and it is monitoring for all of these shifts specifically.

[03:02:14 - 03:02:18]  It's more of the threshold that you need to decide, you know. 

[03:02:18 - 03:02:22] When is it that I consider things have drifted?

[03:02:22 - 03:02:31]  But the point is that it's not something usually you could foresee, so that you can proactively say update your. 

[03:02:32 - 03:02:35] evaluation data sets to capture it.

[03:02:36 - 03:02:53]  Usually the way these drifts come about is as you know you're monitoring the metrics, you know, in production, you start seeing things change and you without being able to necessarily explain it and that's that points to the drift. 

[03:02:55 - 03:02:58] So what would be some examples of these metrics?

[03:02:58 - 03:03:03]  Would it be like a model related metrics or would it be business related metrics?

[03:03:04 - 03:03:04]  Both.

[03:03:04 - 03:03:07]  It could be like, you know, the population stability index.

[03:03:08 - 03:03:14]  That that's one thing that's more of a like a concrete metric, like it's matching histograms, right?

[03:03:15 - 03:03:17]  It could be the business metrics.

[03:03:17 - 03:03:37]  So like, you know, if i don't know, i'm just thinking like you know, if the average thirty day, you know, income from the business has moved by this much, maybe something is off, right?

[03:03:37 - 03:03:46]  like you don't expect, for example, that to change 20%, and if it changed 20%, that might trigger it.

[03:03:46 - 03:03:47]  so. 

[03:03:49 - 03:03:56] Okay, so once, so there's one example of like you mentioned that the calibration happens.

[03:03:56 - 03:04:03]  So would that be like, and you mentioned it should be in some automated, it should be resolved in some automated manner, right?

[03:04:04 - 03:04:06]  So would this be happening automatically?

[03:04:07 - 03:04:11]  Like let's say if some metric changes by X percent. 

[03:04:12 - 03:04:15] And that triggers this automated resolution.

[03:04:15 - 03:04:17]  Is that something that is happening?

[03:04:17 - 03:04:26]  Or would like there should be some, the trigger happens and this like someone needs to review what happened and manually do something about it.

[03:04:26 - 03:04:31]  Like is that like which one does it defer based on?

[03:04:31 - 03:04:37]  At least in my experience, when you know we would have these triggers that. 

[03:04:37 - 03:04:46] you know, we would see like some something didn't look quite like what you would expect in production.

[03:04:46 - 03:04:49]  Like let's say these triggers had happened.

[03:04:50 - 03:04:56]  Like obviously the continuous training pipeline can kick off. 

[03:04:57 - 03:05:00] and try to say retrain the model or whatever you have set it up to be.

[03:05:01 - 03:05:11]  But pretty much every single time, just because the trigger would have like essentially like an alarm, if you will, like you would get a notification that something has triggered.

[03:05:11 - 03:05:17]  So even right, you know, as like when you would get the notification, you would look at it.

[03:05:17 - 03:05:21]  So while you know, the pipeline automatically would. 

[03:05:22 - 03:05:32] kick off the retraining, you know, as the engineer, you also were able to look at it and say, you know, if you really thought it should happen or not.

[03:05:32 - 03:05:41]  And if for some reason you believe that, you know, it didn't require that entire training, you could just interrupt the training in a way.

[03:05:41 - 03:05:44]  So it's not like a black box per se.

[03:05:45 - 03:05:48]  It was, at least in my experience, it was like. 

[03:05:48 - 03:05:58] people were very closely involved with um like when these triggers or notifications would come in to see you know. 

[03:05:59 - 03:06:05] if you really need a full blown retraining, or if it's just like a little adjusting tuning here and there. 

[03:06:07 - 03:06:14] Okay, also like, um, um, there is the in the codeact written like a drift score, right?

[03:06:14 - 03:06:24]  Um, or but would in in practice, would there be multiple like, like you said, multiple metrics can be observed and each one can fire off different triggers.

[03:06:25 - 03:06:30]  Is that more what's happening or it would something combined on to give one particular death score?

[03:06:31 - 03:06:35]  No, no, it's usually multiple different things.

[03:06:35 - 03:06:39]  Um, like, um, even with the latency. 

[03:06:39 - 03:06:49] em or like you know capacity usage, all of those things like em like a actually a very concrete example.

[03:06:49 - 03:06:57]  I remember right now is you know we we always had em like a percentage. 

[03:06:58 - 03:07:15] left on from the capacity, like so that, you know, it was kind of like a buffer so that you wouldn't, you know, go to the maximum capacity or like you, it would leave essentially like, you know, overflow sort of.

[03:07:15 - 03:07:24]  So even if that capacity, so it didn't mean you've hit your maximum capacity, but if you were over like, let's say it was 80%.

[03:07:25 - 03:07:33] Okay, if it you went over 80%, it would trigger or it would be like P95 latency like it.

[03:07:34 - 03:07:41]  So it could be that your P95 latency was fine, but you hit this other, you know, capacity trigger.

[03:07:41 - 03:07:51]  So it there are many different things when you're dealing with like really complex systems because each part has its own thing that might trigger. 

[03:07:53 - 03:07:53] Right.

[03:07:53 - 03:08:01]  Um, and more uh specifically with like model drift, um, would we be looking at like model related?

[03:08:01 - 03:08:13]  I mean, I, you mentioned the business as well, but would we also be looking at model related metrics like the AUC or the PR, you know, sorry, the PRUC or the ROCUC. 

[03:08:13 - 03:08:14]  other metrics?

[03:08:14 - 03:08:23]  Yeah, like a lot of time, the precision, recall, accuracy, all of those you slowly see changes when it's, you know. 

[03:08:23 - 03:08:23] yeah. 

[03:08:26 - 03:08:26] Okay.

[03:08:26 - 03:08:42]  And the last would be like one more different question is about like stale golden sets, which you kind of alluded to, but like would there, would do you have some like automated, like automated checks against such golden sets going stale?

[03:08:42 - 03:08:48]  Or is it entirely like human review that you periodically have to check? 

[03:08:49 - 03:08:56] Honestly, for every time I've dealt with it, it was a very kind of a live data set.

[03:08:57 - 03:09:03]  So we never like, I mean, obviously you had to first build it.

[03:09:03 - 03:09:08]  And that took quite a bit of time, honestly, to even agree what should be in there.

[03:09:09 - 03:09:10]  But then. 

[03:09:10 - 03:09:17] And then, as I said, you have the regression set, which, you know, we actually had a decent number of those.

[03:09:18 - 03:09:22]  Like every time something would actually go wrong, you wanted to make sure you had it.

[03:09:23 - 03:09:46]  But with the golden set, I want to say like at least every few months we would kind of look at it and see, you know, if we want to, if we had, for example, like, you know, when you put a product out and you see people interact with it, you get a better idea of what appeals to people, right?

[03:09:47 - 03:09:56]  Like, um, You may, as an engineer, when you develop a feature, you may think that the appeal is X.

[03:09:57 - 03:10:02]  And based on that, you create the goal lens set, because you think that's how people are going to use it.

[03:10:02 - 03:10:07]  But then you put the feature out and people use it in Y ways.

[03:10:08 - 03:10:15]  So then you might want to go back and say, oh, well, now that I see people are using it this way, I want to adjust my. 

[03:10:15 - 03:10:16] you know golden tested.

[03:10:16 - 03:10:23]  so um in my experience it has been something that you kind of want to. 

[03:10:24 - 03:10:26] update every now and then. 

[03:10:28 - 03:10:30] Okay，thank you。

[03:10:34 - 03:10:41] alright, well, oh, if there are no other questions, i'll see you all in a week. 

[03:10:42 - 03:10:44] react take care I.

---

## 笔记来源与原文链接

**来源**：得到大脑（biji）笔记 ｜ **note_id**：1930719606730169016 ｜ **原始笔记**：[https://www.biji.com/note/1930719606730169016](https://www.biji.com/note/1930719606730169016) ｜ **原视频**：[https://www.bilibili.com/video/BV1SdSxzeEp3/?p=4](https://www.bilibili.com/video/BV1SdSxzeEp3/?p=4) ｜ **创建**：2026-12-24 22:32:35 ｜ **导出**：2027-01-01
