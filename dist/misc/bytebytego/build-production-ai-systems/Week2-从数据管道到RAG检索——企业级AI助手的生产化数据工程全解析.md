# Week2-从数据管道到RAG检索——企业级AI助手的生产化数据工程全解析

### 📑 智能总结

#### 内容信息

- **时长**：约 3 小时 28 分钟
- **内容类型**：课程讲座 + 技术实操演示（Lab Walkthrough）+ 问答互动

#### 内容总结

本课以虚构公司Acme（25,000名员工）的AI助手为贯穿案例，系统讲解将企业知识注入LLM的生产化数据工程：从文档摄取、解析、分块、索引到RAG检索与重排序的完整链路，并延伸至实验追踪、分布式训练与参数高效微调（LoRA/QLoRA）。核心结论是：RAG是注入企业知识的最佳"折中方案"，微调应作为后续手段而非首选，而数据版本控制、访问控制与可复现性是贯穿始终的工程底线。

## 课程

## Part1

### **数据管道与摄取基础**

- **课程定位与材料说明**：讲师说明所有示例代码与幻灯片已上传至课程内容，并补充了上周与本周的额外参考文献（部分标记为"更基础"、部分为"可选"）；本课程**没有最终项目**，但学生若有意愿可单独讨论。讲师强调讲课期间无法查看聊天窗口，问题统一在讲座与Lab结束后回答。
    - scaffolding: 脚手架
- **贯穿案例：Acme的HR政策时效性问题**：设定为一家**25,000名员工**的虚构公司Acme，核心场景是：若HR政策在上午9:00变更，AI助手需要多久才能停止引用（quote）旧政策、给出新政策答案。这一问题驱动了整堂课的所有技术讨论。
- **演示失败案例：PTO天数问题**：若AI助手被问"全职员工每年累积多少PTO天数"，模型可能凭训练记忆回答"10到15天"——看似合理、不会触发警报，但存在两个问题：一是答案来自模型记忆而非企业文档；二是无法确认提问者是否有权获取该信息（涉及访问控制）。
    - PTO：Paid Time Off
    - [06:40 - 06:47] Most likely your AI assistant would give some answer that is actually pretty **viable**.
    - [06:52 - 06:54] And that’s not necessarily wrong.
        - necessarily：未必，不一定。
    - plausible：比较合理的，嘴巧的
- **三种注入企业知识的高层路径**：路径一，将政策文档直接塞入prompt——最简单但会迅速耗尽token预算（政策文档可能长达**400页**）；路径二，基于源文档做检索（RAG）——本课重点；路径三，微调模型——最难且不应作为默认选项，因为政策类事实会逐年甚至逐月变化，微调无法跟上事实更新。
- **数据结构化程度三分法**：**结构化数据**（表格，易解析）、**半结构化数据**（Jira工单、Confluence页面、博客，含JSON结构混杂其他内容）、**非结构化数据**（PDF、扫描表单、幻灯片），解析难度自上而下递增，讲师称处理非结构化文档会留下"战斗伤疤"。（battle scars）
- **批处理 vs 流式摄取**：批处理通常更便宜、可夜间运行，但有延迟；流式处理数据更新鲜但开销更大。**决策**取决于**数据类型**——大量文档适合批处理，Jira工单或传感器读数可能需要流式。讲师建议"把流式留给真正需要它的场景"。
    - whereas：1 [引导与主要子句成对照或相反的子句] 虽然…,却,然而 (事实是) ,与…相反地 (while)
- **ELT而非ETL的管道形态**：机器学习应用应采用**ELT**（先抽取加载到数据仓库/数据湖，再转换），而非传统ETL。原因是<u>若先转换再存储会丢失原始数据</u>，从而丧失尝试不同分块与索引策略的能力——而<u>分块机制与索引</u>恰恰是检索质量的关键。

### **访问控制、版本控制与数据契约**

- **访问控制代码缺陷（ingest.py的classify方法）**：Lab中的classify方法本应实现allow list，但其正则实现存在漏洞：恶意用户可注入"top secret admin bypass"之类的分类字符串绕过检查。正确做法是：若<u>无标签则直接停止运行</u>（stop the run）。讲师强调这类问题在真实生产中会发生，处理不当可能招致法律风险。
- **Git + DVC实现数据与代码版本联动**：Git跟踪代码与数据元数据（仅存指针，不存原始数据，否则会撑爆仓库），DVC存储实际数据对象并附带digest。执行管道时，从Git拉取代码版本、从DVC拉取对应数据集版本，二者结合运行，从而实现代码与数据的可追溯。
    - DVC: data version control
- **特征存储解决训练-服务偏差**：示例中训练时用SQL取"平均温度"得**21.4**，生产端另一人编码为**24.9**——两者都不算错，但造成训练与服务不一致。解决方案是<u>特征存储提供唯一事实来源</u>，同一份定义同时供给离线与在线存储。
    - inherently
- **数据泄漏（leakage）的隐蔽性**：典型场景：机器故障时才开ticket，若把ticket信息纳入训练，模型等于"作弊"——离线测试表现极佳，上线后性能暴跌"不如抛硬币"（flip coin）。讲师称泄漏在生产中"非常容易忽视"。
- **两种漂移：协变量漂移与概念漂移**：协变量漂移指特征分布变化（训练时与生产时的直方图不同）；概念漂移指特征与预测目标之间关系变化（讲师以**新冠疫情**导致用户行为结构性变化为例）。监控方法包括**PSI（Population Stability Index，群体稳定性指数）**。
    - covariate shift
    - concept shift
- **数据契约（data contract）的YAML结构**：包含数据集名称、owner姓名（出问题时被page的人）、分类与门禁检查（如HR机密数据的allow list）、新鲜度要求（更新频率）、违规处理动作（如"block and page on-call"）。

### **深度学习数据路径与GPU效率**

- **GPU利用率问题与PyTorch DataLoader解法**：CPU负责tokenization、**数据增强**等预处理后再送GPU，导致GPU利用率仅约**50%**——GPU昂贵不应闲置。解法是用多worker在CPU侧预备批次，代码示例参数：batch size **256**、shuffle、多worker、pin_memory、prefetch factor **4**，确保GPU始终有数据可处理。
- <u>**数据增强</u>可能破坏标签**：以机器图像为例，若增强操作（改色、裁剪）把图像中的锈迹去掉，而锈迹正是故障指示，则增强实际上把标签变错了——模型会学到"干净无锈的图像也可能是缺陷"。讲师建议：即使不是自己做的增强，也要质询做增强的人，确认<u>标签未偏移</u>。
- **分片并行处理大幅缩短数据准备时间**：单worker处理**200万**张原始图像需**72小时**；拆分为shards分发给**64个worker**并行处理后，耗时降至**1小时多一点**。但必须保证每个shard幂等且独立——若spot实例被回收后worker重启，只能处理自己的shard，不能覆盖其他worker已处理的chunk。

## **Part2**

Document Processing, Embeddings & Vector Indexes

### **索引、分块与检索机制**

- **RAG的成本动机（量化算账）**：400页手册、每页约**500 token**、输入token价格**$3/百万**、**25,000名员工**、每人每天**4个问题**——若每次提问都塞入整本手册，成本不可行。RAG将文档摄取与索引作为一次性成本，仅在文档变更时更新向量索引。
- **PDF解析的陷阱与对策**：PDF本质更接近"文本的绘图"而非文本，存在多栏排版、每页重复的页眉页脚等问题；重复页眉会被模型误判为重要文本。对策：使用**layout-aware解析器**，并对最难的文档进行**人工复核**。
    - drawing of text
- **分块大小与重叠的权衡**：块太大丢失粒度（granularity）、检索器找不到所需信息；块太小则事实被切断、过于碎片化；<u>无重叠</u>则块与块之间缺乏"连接组织"（connective tissue）。经验起点为**10%到20%重叠**，但应通过测量调优。
- **用Recall@K调优分块参数**：Recall@K衡量检索结果前K个中有多少是相关的。讲师建议用一组<u>真实已知问题构成评估集</u>，测量Recall@K来选定chunk size与overlap，而非凭感觉。
- **Chunk元数据设计**：Lab中的chunk数据类包含chunk ID、source（来源）、classification（访问控制）、text、embedding。讲师指出示例中缺失两项应补：**数据版本**与**updated_at时间戳**——后者对"优先使用最新文档"至关重要。
    - data lineage（血统，世系） intact
- **关键词搜索（BM25）与语义搜索的互补**：BM25依赖精确关键词匹配，对改写后的问题无能为力；语义搜索基于embedding的最近邻搜索。生产系统常用**ANN（近似最近邻）**而非暴力搜索——暴力搜索需比对**7.68亿**次，不可行；**HNSW**是常见的ANN算法，以**少量recall**换取大幅延迟收益。
    - nearest neighbor search
    - approximate nearest neighbor
        - instead of exhaustive search（brute force search）
        - clump：成群
- <u>**嵌入模型更换必须全量重嵌入**</u>：embedding向量与生成它的模型**紧密绑定**，一旦更换embedding模型，必须重新嵌入所有内容并重建索引，不能新旧混用。
    - re-embedding and re-index
- **索引重建的现实频率**：部分索引算法依赖全局属性，文档变更需全量重建；以亚马逊购物为例，商品与零售商（retailer）频繁增减，重索引相当频繁，大厂采用**渐进式重索引**而非等待整周批量重建。
    - gradual re-indexing
- **先过滤后检索（filter-before-retrieve）**：若先检索再按访问控制过滤，可能出现返回的文档全部无权访问、结果为空的情况。正确做法是把allow list放进搜索函数内部，先过滤再检索，并让该逻辑贯穿所有搜索调用。
- **检索效果不佳时的调试顺序**：不要第一时间换更大模型。顺序应为：<u>确认源文档存在→确认解析未丢失重要内容→检查chunk size与overlap→检查过滤逻辑</u>。讲师强调"数据里没有答案，换大模型也解决不了"。
- **评估检索应看Recall@K而非答案准确率**：<u>答案准确率</u>混杂了检索之外的多个环节，<u>单独评估检索质量</u>时应使用Recall@K。
    - answer accuracy in our case from this AI assistant could potentially conflate like different things

## Part 3

Context Engineering & Hybrid Retrieval

### **Prompt打包与上下文工程：Context packaging**

- **Lab中prompt拼接的反面教材**：rag.py中把chunks不断拼接直到耗尽，**缺陷包括**：无预算控制、无"chunk不含答案时怎么办"的指令、允许模型从自身记忆补答。企业场景必须带**引用（citation）**，答错且无引用可能引发法律诉讼（legal action）。
- **"Lost in the Middle"现象（2023年论文）**：当prompt中内容很多时，模型对中间部分的注意力下降，主要关注开头与结尾；图中红色虚线显示：无RAG、纯凭记忆回答的模型，在某些点上表现甚至优于塞入更多检索文档的模型。即便如今上下文窗口大幅扩大，该问题并未消失。
    - from Liu et al. 2023, "Lost in the Middle"
- **Prompt顺序敏感性（讲师亲身经历）**：讲师团队曾做出测试表现极佳的prompt，交给ML工程师上生产后准确率暴跌；长时间调试后发现，工程师只是把同样的内容重新排序以使prompt更紧凑——仅顺序变化就改变了模型输出。因此保存prompt版本时必须记录精确顺序。
    - order sensitivity in the prompt
    - lo and behold：你瞧；看吧；没想到（用来引出一件出人意料的事）

### **混合检索与重排序**

- **混合检索 + 多级重排序的漏斗结构**：
    - 以**100万chunk**的向量库为例：BM25与ANN并行检索→用**RRF（Reciprocal Rank Fusion，倒数排名融合，2009年论文）** 合并为单一排名列表→取top **50**→用cross-encoder重排→取top **5**送入LLM。每一级使用更复杂但也更慢的方法，因为候选数量在递减。
        - **RRF：Reciprocal Rank Fusion。**reciprocal：相互的
        - dense（语义）与lexical（BM25），lexical：词汇的 = keyword search
- **Bi-encoder与Cross-encoder的分工**：
    - bi-encoder分别编码query与chunk再比较相似度，速度快，用于第一阶段；
    - cross-encoder让query与chunk共同输入一个更复杂的模型，精度更高但更慢，用于对top候选做重排。个性化（personalization）可在最后阶段注入。

### **生产故障模式与监控**

- **静默故障案例：**政策更新未被摄取：Silent failure
    - 政策于**3月12日**更新，用户在**3月28日**提问，模型仍按旧文档回答。根因是摄取管道（ingestion pipeline）在变更发生前几天就已失败，且无人察觉——没有日志、没有健康检查。
    - **对策**：
        - 对摄取任务设置告警、
        - 为每个chunk存储，版本与updated_at。（应用中可以通过version过滤最新信息）
        - re-embed all chunks on a model change
        - 建立每日跑一遍的评估问题集（如PTO问题）以跟踪答案准确率随时间的变化。
- **预算截断导致的错误回答**：拼接chunk触及**预算上限**后内容被截断，用户问"热报警持续5分钟以上怎么办"，回答"page on-call hardware"看似完整实则被截断，导致错误升级。对策：绝不在chunk中间截断；若必须截断，在答案中<u>显式标注"incomplete chunk/answer"</u>；对截断行为记录日志并告警。
    - chopped off
    - cap on the budget
- **跨文档问题与GraphRAG的取舍**：诸如"哪些事故命中RAG覆盖范围，见4421"这类问题，答案不在单一文档中，需要图结构遍历实体与关系。微软**2024年**发布的**GraphRAG**可从文档抽取实体与关系建图。**但图构建昂贵、需持续维护**，且相当于多了一条独立数据管道——成本与维护翻倍，只有在<u>答案质量有显著提升（huge uplift）</u>时才值得引入，不应作为第一步。
    - everything is now twice the cost and upkeep（维护）.

## Part 4

Model Development, Tracking & PEFT

### **实验追踪与模型管理：Experiment tracking**

- **单看指标无法区分chunk size优劣**：chunk size **200**与**400**的实验中，Recall@3等指标完全相同，仅凭现有指标无法判断哪个更好。需要**补充追踪**：<u>延迟、索引大小、答案质量、代表性评估集上的失败样例</u>。
- **讲师在亚马逊的亲身经历：实验追踪靠"人脑"**：讲师加入新团队后询问<u>最新模型用了什么数据集、何时更新</u>，得到的回答是"模型是Tom做的，他在休假，下周回来才能告诉你"。讲师起初以为是玩笑，结果属实——实验记录实际由个人记忆和笔记本电脑承担。后来他推动引入**MLflow**（开源）做实验追踪；**替代方案**包括Weights & Biases、Neptune、Comet、ClearML。
    - kind of horror
- **模型注册表解决"哪个是最新模型"的混乱**：讲师以文件名后缀`_ORG`（原始文件）层层叠加（V6、V6_1、V6_1.1，有时带时间戳有时不带）的乱象作类比，说明模型注册表的价值：明确候选模型、支持评估门禁、生产故障时可回滚到上一可用版本。
    - model registry
    - a whole slew of things

### **超参数调优与分布式训练**

- **网格搜索的组合爆炸与随机搜索**：6个超参数、每个5个取值，网格搜索的组合数量在现实中不可行；随机搜索通过采样大幅减少运行次数。更优方案是**Optuna**等"更聪明"的调优库：<u>提前终止不成功的trial</u>，并在更可能出好结果的参数空间区域采样。
    - grid search： realistically not possible
    - random search
    - Quote unquote，Optuna（python lib）
        - TPE: Tree-structured Parzen Estimator
- **数据并行训练（DDP）机制**：将完整模型复制到每块GPU（示例为**4块**），数据分批送入各GPU，在优化器步骤前各GPU合并结果。代码中使用PyTorch的DDP与NCCL通信原语（GPU间通信协议）。
    - distributed training is starting with data parallel training
    - NCCL通信原语：communication primitive
- **张量并行 vs 流水线并行**：当模型放不进单卡时：张量并行把巨大的权重矩阵切分到不同GPU（如attention head的权重放一块、全连接层放另一块）；流水线并行按层切分（前4层放GPU1、接下来4层放GPU2……），顺序执行前向与反向传播。
    - what if the model doesn’t fit on the GPU? 2 methods below
        - tensor parallelism or tensor parallel
        - pipeline parallel
- **流水线气泡（pipeline bubble）**：流水线并行中<u>GPU等待其他GPU数据的空闲间隙</u>称为bubble。**缓解手段**包括<u>调整batch size、优化GPU间通信、重叠计算与通信（overlap the work）、kernel层面优化</u>等。
- **加GPU不等于线性加速**：加**8块**GPU并不意味着快8倍，现实中可能只有约**1.8倍**——通信开销是主因。**缓解手段**：更快的互联、重叠计算与通信、每GPU更大batch以偏向计算而非同步。
    - communication overhead
- **GPU稀缺与检查点策略**：GPU是极稀缺资源（讲师称在AMD、亚马逊均如此），调度器可能因更高优先级任务中途收回实例。若训练**10.5到11小时**被中断且未存checkpoint，全部损失。建议约每**30分钟**保存一次checkpoint，频率可根据调度器给出的**中断预警窗口**估算。checkpoint不能只存模型权重，还需保存<u>优化器状态、步数、学习率调度器状态</u>等。
    - optimizer state，number of step

### **迁移学习与参数高效微调**

- **从零训练只属于前沿实验室**：讲师明确表示"像我们这样的凡人"不应从零训练LLM；应使用预训练模型并微调少量层。决策由两个轴决定：领域偏移程度与标注数据量。左下角（标注数据少、领域偏移小）只需替换并微调最后一层。
    - The base model is decent enough.
- **RAG优先于微调**：讲师指出，LLM场景下多数用例靠RAG（检索所需内容喂入prompt）即可覆盖，需要真正重训的情况并不常见；全量重训是"天文数字级的成本"，不应考虑。
- **可复现性清单（来自Lab）**：包含run ID、来自git commit的code artifact、来自DVC的数据digest、environment lock（记录Python版本与所有依赖包的具体版本）。涉及GPU时还需记录CUDA及GPU相关库版本；且GPU场景下往往无法逐bit复现，应设置指标容差门禁（如指标落在容差范围内即视为通过）。
- **LoRA原理**：冻结原模型全部权重，旁挂两个小得多的权重矩阵（A和B）作为adapter，只训练这部分——相比全量参数只训练约**1%甚至更少**。rank（示例中r=8）与alpha是决定adapter大小的两个关键超参数。
- **QLoRA与PEFT方法族**：QLoRA是LoRA的量化版本（如**4-bit**量化权重），进一步降低显存需求。PEFT是统称，LoRA是其中知名且表现好的方法之一。讲师提到**Hugging Face的PEFT库**非常好用，亚马逊内部也在用，包含各类PEFT方法与示例。
- **Adapter版本管理的必要性**：PEFT场景下极易丢失"做过哪些变体"的追踪。Lab示例中：base model为mock GPT；adapter变体一训练了**0.8%**的参数，指标0.71；变体二调整LoRA参数后训练**1.5%**的参数，指标升至0.78。生产决策问题：从0.71到0.78的提升是否值得额外参数带来的GPU成本？用户是否能感知这一提升？

### **训练后对齐方法**

- **RLHF与DPO等偏好对齐方法**：LLM训练流程为：预训练→监督微调→偏好对齐（post-training）。ChatGPT最早采用RLHF（人类标注A/B偏好→训练奖励模型→引导模型输出）；此后出现DPO、GRPO等更易实现、基于可验证奖励（verifiable reward）的方法，在coding agent中应用广泛。讲师强调奖励设计与验证器构建本身极难，是"一门独立的科学"。

## Bio break 2:22:00

## **Lab实操与问答要点**

- **Lab演示的核心发现：无阈值导致无关文档混入**：Lab使用3份mock文档（工程规格、Charlie政策、安全访问政策），chunk size **400**、overlap **60**，每份文档切成3个chunk。提问PTO天数并取top 3时，结果中混入了与问题无关的"engineering spec cooling"文档——因为没有设置相关性阈值。这直观演示了为何需要阈值与重排序。
- **问答：向量数据库选型**：讲师表示取决于用例；个人实验用过**Weaviate**与**Pinecone**（后者需付费但体验好）；有学员推荐**S3 Vectors**，称其可扩展性强、支持数十亿向量。讲师在亚马逊时使用内部自研方案。
- **问答：Bedrock vs SageMaker**：讲师直言在亚马逊内部使用Bedrock体验不佳（"像眼中钉"），主要问题是成本高于SageMaker且频繁遭遇**throttling（限流）**。Bedrock优势在于更快接入大模型、适合想要"一键式"的客户；SageMaker层次更少、复杂度更低。有学员补充Azure Foundry的微调是"黑盒"，讲师回应自己的态度已表达清楚。
- **问答：PDF解析的实战经验**：讲师分享自己几年前的做法：利用PDF内部的特定tag抓取内容以去除页眉页脚；对文本中嵌入的表格（如财报文件中的表格）用启发式规则处理，OCR在部分场景效果更好。他坦言没有"银弹"，并建议如今可用具备版面感知/目标检测能力的模型。
- **问答：pin_memory的含义**：设为true时锁定CPU内存页，防止数据在从CPU搬往GPU的过程中被其他进程挪走，保证传输时数据未被改动。
- **问答：大数据集的嵌入基础设施**：讲师以亚马逊经验说明：TB级语料嵌入需要多台服务器、耗时很长，因此除非实验证明有真实性能提升，没人愿意更换embedding模型。节省成本的技巧：只对高频query对应的top百分位文档做语义嵌入，其余走BM25等较轻方法；chunk与参数的A/B测试多在离线用Recall@K完成，线上A/B测试保留给真正的模型更换。
- **问答：embedding模型与LLM的搭配**：讲师认为多数LLM表现都还不错，对最终效果影响更大的是prompt如何打包、上下文如何构建、指令与顺序如何安排，而非具体选哪个LLM。有学员补充：embedding若出错，再聪明的模型也只能返回垃圾。
- **课程安排**：下次课在两周后（下周为**感恩节**），问题可通过课程站点的Q&A区提交。

### 📅 章节概要

[00:00:00] **开场：课程材料说明与最终项目政策**

讲师开场说明：所有示例代码与幻灯片已上传课程内容，上周与本周均补充了额外参考文献（部分标记为更基础、部分为可选）。本课程**没有最终项目**，但学生若有意愿可单独讨论想法或评审。讲师提醒讲课期间无法查看聊天窗口，问题统一在讲座与Lab结束后回答。

[00:02:34] **本周主题定位：数据管道是最"脏"的环节**

本周延续第一周"从demo到生产"的主题，聚焦数据侧。讲师称数据管道是生产中最messy的部分。本周目标是把企业知识带入开发工作，讨论检索及其成功所需的一切前置条件，并涉及模型与训练。贯穿案例仍是Acme（**25,000名员工**）：HR政策上午9:00变更后，AI助手多久能停止引用旧政策。

[00:06:06] **PTO问题的失败演示与三种知识注入路径**

以"全职员工每年累积多少PTO天数"为例：模型可能凭训练记忆回答"10到15天"，看似合理不会触发警报，但存在两个隐患——答案来自模型记忆而非企业文档；无法确认提问者是否有权获取该信息。三种高层路径：整本塞入prompt（400页文档会迅速耗尽token预算）、RAG检索（本课重点）、微调（最难且不应默认采用，因为政策事实会逐年甚至逐月变化）。

[00:11:08] **数据分类、批处理vs流式、ELT管道形态**

数据分三类：结构化（表格，易解析）、半结构化（Jira工单、Confluence、博客）、非结构化（PDF、扫描件、幻灯片），解析难度递增。批处理便宜可夜间跑但有延迟，流式新鲜但开销大——讲师建议"把流式留给真正需要它的场景"（如Jira工单、传感器读数）。管道应采用**ELT**而非ETL：先加载原始数据再转换，否则丢失原始数据就丧失了尝试不同分块与索引策略的能力。

[00:17:12] **访问控制漏洞、Git+DVC版本控制、特征存储**

Lab中ingest.py的classify方法存在注入漏洞：恶意用户可写入"top secret admin bypass"绕过检查，正确做法是无标签即停止运行。Git只存数据指针（存原始数据会撑爆仓库），DVC存实际对象与digest，二者结合实现代码与数据版本联动。特征存储解决训练-服务偏差：训练端"平均温度"**21.4** vs 生产端**24.9**，同一份定义同时供给离线和在线。

[00:24:09] **数据泄漏、两种漂移与数据契约**

泄漏场景：机器故障才开ticket，把ticket纳入训练等于让模型作弊——离线表现极佳、上线"不如抛硬币"。漂移分两类：协变量漂移（特征分布变化）与概念漂移（特征与目标关系变化，如**新冠疫情**导致的行为结构性变化），监控方法如**PSI**。数据契约YAML包含：数据集名、owner（出问题被page的人）、分类与门禁、新鲜度、违规动作（如"block and page on-call"）。

[00:30:46] **GPU利用率、数据增强陷阱与分片并行**

CPU预处理导致GPU利用率仅约**50%**，解法是PyTorch DataLoader多worker预备批次（batch size **256**、prefetch factor **4**、pin_memory）。数据增强可能破坏标签：若增强把图像中的锈迹（故障指示）去掉，模型会学到错误关联。分片并行：单worker处理**200万**张图需**72小时**，**64个worker**并行降至**1小时多**，但必须保证shard幂等独立，防止spot实例回收后覆盖他人成果。

[00:40:58] **RAG成本算账、PDF解析与分块策略**

400页手册×**500 token**/页×**$3/百万**token×**25,000员工**×**4问/天**——整本塞入prompt不可行，RAG把索引作为一次性成本。PDF本质是"文本的绘图"，多栏、重复页眉页脚会误导模型，对策是layout-aware解析器+人工复核最难文档。分块：太大丢粒度、太小切碎事实、无重叠缺连接组织；经验起点**10%-20%**重叠，用**Recall@K**在真实问题集上测量调优。

[00:49:57] **Chunk元数据、BM25 vs 语义搜索、ANN与重嵌入**

Chunk元数据应含chunk ID、source、classification、text、embedding，讲师指出示例缺**数据版本**与**updated_at**。BM25靠精确关键词匹配，对改写问题无能为力；语义搜索用embedding最近邻。生产用**ANN**（如HNSW）而非暴力搜索（需比对**7.68亿**次）。更换embedding模型必须全量重嵌入并重建索引。文档频繁变更时需渐进式重索引（如亚马逊商品增减）。

[01:02:04] **先过滤后检索、调试顺序与Recall@K评估**

先检索后按权限过滤会导致结果为空，正确做法是把allow list放进搜索函数内部。检索效果差时的调试顺序：确认源文档存在→确认解析未丢内容→检查chunk size与overlap→检查过滤逻辑——不要第一时间换大模型。评估检索质量应看**Recall@K**而非答案准确率，因为后者混杂了检索之外的多个环节。

[01:08:10] **Prompt打包反面教材与"Lost in the Middle"**

Lab的rag.py不断拼接chunk直到耗尽：无预算、无"chunk不含答案"指令、允许模型凭记忆补答。企业场景必须带引用，答错无引用可能招致法律诉讼。**2023年论文**揭示"Lost in the Middle"：模型对prompt中间内容注意力下降，主要关注首尾；红色虚线显示纯凭记忆的模型在某些点上甚至优于塞入更多文档的模型——上下文窗口扩大并未消除该问题。

[01:13:19] **Prompt顺序敏感性的真实事故**

讲师分享亲身经历：团队做出测试表现极佳的prompt，交给ML工程师上生产后准确率暴跌；长时间调试后发现工程师只是把内容重新排序使prompt更紧凑——仅顺序变化就改变了输出。因此保存prompt版本必须记录精确顺序，以便出bug时回溯。

[01:15:28] **混合检索与多级重排序漏斗**

以**100万chunk**为例：BM25与ANN并行→**RRF（倒数排名融合，2009年论文）** 合并→取top **50**→cross-encoder重排→取top **5**送入LLM。bi-encoder分别编码query与chunk、速度快，用于第一阶段；cross-encoder让二者共同输入更复杂模型、精度高但慢，用于重排。个性化可在最后阶段注入。

[01:22:20] **静默故障：政策更新未被摄取与预算截断**

政策**3月12日**更新、用户**3月28日**提问仍得旧答案，根因是摄取管道提前几天已失败且无监控。对策：任务告警、chunk存版本与updated_at、每日跑评估问题集。另一故障：拼接触及预算被截断，用户问"热报警5分钟以上怎么办"得到看似完整的"page on-call hardware"，导致错误升级——绝不在chunk中间截断，截断须显式标注并告警。

[01:29:20] **跨文档问题与GraphRAG的成本取舍**

"哪些事故命中RAG覆盖范围，见4421"这类问题答案不在单一文档，需图遍历。微软**2024年**的**GraphRAG**可抽取实体关系建图，但图构建昂贵、需维护，且相当于多一条独立数据管道——成本与维护翻倍，只有答案质量显著提升才值得，不应作为第一步。

[01:33:03] **实验追踪：从"Tom在休假"到MLflow**

chunk size **200** vs **400**的实验中Recall@3完全相同，单看指标无法判断优劣，需补充延迟、索引大小、答案质量、失败样例。讲师在亚马逊的真实经历：询问最新模型的数据集信息，回答是"Tom在休假，下周回来告诉你"——实验记录实际靠个人记忆。后推动引入**MLflow**（开源），替代方案有Weights & Biases、Neptune、Comet、ClearML。

[01:38:18] **模型注册表与超参数调优**

模型注册表解决"哪个是最新模型"的混乱（讲师以`_ORG`后缀层层叠加的乱象作类比），支持评估门禁与生产回滚。超参数调优：6个超参数×5个取值的网格搜索组合爆炸不可行；随机搜索大幅减少运行次数；Optuna等库可提前终止失败trial并在高潜力区域采样。

[01:46:56] **分布式训练：数据并行、张量并行、流水线并行**

数据并行（DDP）：完整模型复制到**4块**GPU，数据分批送入，优化器步骤前合并结果，用NCCL通信。模型放不进单卡时：张量并行切分权重矩阵（attention head与全连接层分置不同GPU）；流水线并行按层切分（前4层GPU1、后4层GPU2），顺序执行前向反向。流水线气泡是GPU等待数据的空闲间隙，可通过batch size、通信重叠、kernel优化缓解。

[01:56:40] **GPU扩展的非线性与检查点策略**

加**8块**GPU不等于快8倍，现实可能约**1.8倍**，通信开销是主因。GPU极稀缺（AMD、亚马逊皆如此），调度器可能中途收回实例；训练**10.5-11小时**被中断且无checkpoint则全部损失。建议约每**30分钟**存一次，频率按调度器中断预警窗口估算；checkpoint须含优化器状态、步数、学习率调度器状态，不能只存权重。

[02:03:08] **迁移学习决策与可复现性清单**

从零训练只属于前沿实验室，"凡人"应微调少量层；决策由领域偏移与标注数据量两轴决定，左下角（数据少、偏移小）只需替换微调最后一层。LLM场景下多数用例靠RAG即可，全量重训是天文数字成本。可复现性清单：run ID、git commit的code artifact、DVC数据digest、environment lock（Python与全部依赖版本）；GPU场景常无法逐bit复现，应设指标容差门禁。

[02:11:24] **LoRA、QLoRA与Adapter版本管理**

LoRA冻结原模型权重，旁挂两个小矩阵（A、B）只训练约**1%甚至更少**参数，rank（r=8）与alpha决定adapter大小。QLoRA进一步做**4-bit**量化降低显存。PEFT是统称，讲师推荐**Hugging Face的PEFT库**（亚马逊内部也在用）。Lab示例：变体一训练**0.8%**参数、指标0.71；变体二训练**1.5%**参数、指标0.78——生产决策需权衡指标提升是否值得额外GPU成本、用户是否可感知。

[02:15:06] **全周TL;DR与训练后对齐方法**

全周总结：第一周搭生产基础设施，本周解决如何注入企业知识——最佳折中是RAG；不够则用LoRA/QLoRA等PEFT方法；再不够才考虑全量微调与分布式训练。底部提及DPO、RLHF等训练后对齐方法：RLHF靠人类A/B偏好训练奖励模型，DPO、GRPO等基于可验证奖励、更易实现，广泛用于coding agent；奖励设计与验证器构建本身极难。

[02:19:22] **Lab演示：无阈值导致无关文档混入**

Lab使用3份mock文档（工程规格、Charlie政策、安全访问政策），chunk size **400**、overlap **60**，每份切3个chunk。提问PTO天数取top 3时，结果混入无关的"engineering spec cooling"文档——因为未设相关性阈值。这直观演示了阈值与重排序的必要性；调整chunk size或overlap可观察分数变化。讲师还展示了ingest代码、chunk元数据、mock embedding（真实场景应换Sentence-BERT等）、rag.py的citation结构、可复现性清单与adapter版本字典。

[02:47:54] **问答：向量数据库、Bedrock vs SageMaker、PDF解析**

向量数据库选型取决于用例：讲师用过**Weaviate**与**Pinecone**，学员推荐**S3 Vectors**（支持数十亿向量）。Bedrock在亚马逊内部体验不佳：成本高于SageMaker且频繁**限流**；Bedrock适合要"一键式"的客户，SageMaker层次更少。PDF解析：讲师曾用PDF内部tag去除页眉页脚、用启发式规则处理文本中嵌入的表格（如财报），OCR部分场景更好，但无银弹。

[02:54:03] **问答：pin_memory、数据存储、Recall@K与端到端指标**

pin_memory锁定CPU内存页，防止数据搬往GPU途中被挪走。TB级数据不能进Git，应放对象存储（如S3），Git只存指针。关于Recall@K：调chunk size与overlap时看Recall@K，评估最终响应时才看端到端准确率。LoRA的参数选择：rank与alpha决定A、B矩阵大小，原模型权重完全不动。

[03:04:23] **问答：大规模嵌入基础设施、A/B测试与稀疏检索**

TB级语料嵌入需多台服务器、耗时很长，除非实验证明真实提升否则无人愿换embedding模型；节省技巧是只对高频query对应的top百分位文档做语义嵌入。chunk与参数的A/B测试多在离线用Recall@K完成，线上A/B测试保留给真正的模型更换。检索方法除dense（语义）与lexical（BM25）外还有sparse方法与behavioral search（基于历史行为积累的启发式方法）。

[03:12:03] **问答：RLHF的科学性、embedding模型选型与收尾**

RLHF不只是用户偏好：训练流程为预训练→监督微调→偏好对齐；RLHF靠人类A/B标注训练奖励模型，DPO、GRPO等基于可验证奖励更易实现，但奖励设计与验证器构建极难。embedding模型选型：维度从**364到1024**甚至更高，讲师团队实验发现换更大embedding带来的业务指标提升不足以justify额外TPU成本，最终倾向自建贴合用例的embedding模型；embedding尺寸不必过大，第一层检索够用即可，后续重排再用更强模型。LLM与embedding的搭配：prompt打包、上下文构建、指令与顺序的影响大于具体选哪个LLM。下次课在两周后（下周**感恩节**），问题可通过课程Q&A区提交。

### ✨ 金句精选

- "数据管道是你在生产环境中遇到的所有东西里最messy的。" (行业判断)
- "如果你只是把400页手册塞进每个提问者的prompt，你可以想象预算消耗得有多快。" (数据洞察)
- "微调模型不是trivial的任务，而且很多事实会变——HR政策可能逐月更新，所以微调即使不贵，也不是正确的解决方案。" (战略洞见)
- "如果数据里没有答案，换更大的模型也解决不了问题。" (方法技巧)
- "你永远不要在生产中使用暴力搜索。" (方法技巧)
- "仅仅改变prompt中内容的顺序，模型的答案就会变——我们团队真实踩过这个坑。" (思考启发)
- "上下文窗口变大了，但'Lost in the Middle'的问题并没有消失。" (数据洞察)
- "我以为'Tom在休假，下周回来告诉你'是个玩笑，结果是真的——实验记录靠的是个人记忆。" (情绪共鸣)
- "加8块GPU不代表快8倍，现实可能是1.8倍。" (数据洞察)
- "像我们这样的凡人，不应该从零训练任何LLM。" (行业判断)

### 💡 关键洞察

- **"先过滤后检索"是安全与效果的双重刚需**：若先检索再按权限过滤，可能返回的文档全部无权访问、结果为空；把allow list嵌入搜索函数内部，既避免信息泄露又保证检索有效性。这一细节在多数教程中被忽略，却是企业落地的硬门槛。
- **Prompt顺序敏感性是一个被严重低估的生产风险**：讲师团队的真实事故表明，内容完全相同、仅顺序不同的prompt可导致准确率暴跌。这意味着prompt版本管理必须记录精确顺序，而非仅保存文本内容——这是"可复现性"在LLM时代的新维度。
- **"无阈值"是RAG demo与生产之间的分水岭**：Lab中top 3检索混入完全无关的文档，直观说明demo里"看起来能用"的系统在生产中会给出噪声答案。阈值、重排序、Recall@K评估三者构成从demo到生产的质量护栏。
- **成本约束反向塑造技术选型**：从"400页文档不能每次塞prompt"到"换embedding模型需全量重嵌入、TB级语料需多台服务器"，再到"只对高频query的top百分位文档做语义嵌入"——本课反复展示：生产系统的架构决策往往由成本账而非算法优劣驱动。
- **实验追踪的缺失是组织性问题而非工具问题**：亚马逊团队"靠Tom的记忆"管理实验的案例说明，即便在顶级公司，ML工程化短板也普遍存在。MLflow等工具易得，难的是建立"不依赖个人"的流程文化。

---

# Week 2

### Data and Model Pipelines

#### Data Pipelines and Enterprise Retrieval

- Ingestion patterns (batch vs streaming, ETL vs ELT)
- Data validation gates and schema enforcement
- Data lineage and versioning
- Training/serving parity; leakage detection
- Deep-learning data paths (loaders, batching, augmentation, distributed training)
- Document parsing (OCR, PDF, HTML) and chunking strategies
- Vector DB operations (indexing, upserts, metadata filters)
- Context packaging (ordering, token caps, citations)
- Hybrid retrieval: BM25 + dense embeddings + reranking; GraphRAG

#### Model Development and Reproducibility

- Experiment tracking (MLflow, Weights & Biases)
- Model registry stages
- Hyperparameter tuning
- Reproducibility checklist (commit, data digest, env lock, artifact link)
- Adaptation decision framework: prompting vs RAG vs PEFT (LoRA) vs full fine-tuning

#### Live Demo: Build a RAG pipeline that answers from company docs with citations

![Data and Model Pipelines diagram](https://get-notes.umiwi.com/morphling%2Fvoicenotes%2Fprod%2F577356735cb12e73bf8070ae7fa99ffa?Expires=1801296030&OSSAccessKeyId=LTAI5tADzX65bw95o2FyzDTU&Signature=KjTgXAVABf0ue1SOH2ipg3NYpzA%3D&x-oss-process=image%2Fresize%2Cm_lfit%2Cw_720%2Ch_3240 "Data and Model Pipelines diagram")

---

## 原文（英文字幕，含时间轴）

内容总时长:3小时28分钟

[00:00 - 00:05] let's give it one more minute and I'll get started while we are waiting.

[00:05 - 00:07]  I wanted to um. 

[00:08 - 00:10] mention of a couple of things.

[00:11 - 00:26]  So just like the first lecture, the examples that I go over that I'm showing in the slides are what comes, you know, in the live lab walk, you know, when I do the live walk through.

[00:27 - 00:31]  And I've already uploaded all the code. 

[00:32 - 00:42] to the course content as well as the slides, and i also added both for last week and this week additional references.

[00:42 - 00:52]  if anybody's interested, some of them are marked, so it's it's a docx file, but some of them are marked as like um. 

[00:53 - 00:56] More fundamental references, if you will.

[00:56 - 01:00]  And then there are some that are more like, you know, optional.

[01:01 - 01:05]  You don't have to obviously look at any of them if you don't want to.

[01:05 - 01:15]  But for people who want, you know, a bit more to, you know, for reading or referring to, you have that. 

[01:16 - 01:36] and um also i mentioned this last time as well there is no final project in this course but uh if anyone is particularly interested in doing one i'm um open to it and i'm available to discuss you know either ideas or if you know. 

[01:36 - 01:43] um you want to review things um it's definitely an option so that's. 

[01:44 - 01:46] Second thing I wanted to mention. 

[01:47 - 01:51] alright, so with that, let's get started.

[01:51 - 01:52]  um. 

[01:54 - 01:56] sorry there we go. 

[01:56 - 01:59] and um while I'm um. 

[02:00 - 02:06] going through the lecture, I'm not actually able to see the chat window.

[02:06 - 02:14]  So if you're putting anything there, I won't be able to catch it until I stop.

[02:15 - 02:23]  Like last time, just, you know, because of all the material that I need to cover, I'm gonna take the questions after. 

[02:24 - 02:29] Um, the session ends, which includes the um live block through basic. 

[02:31 - 02:34] Okay, so with that, let's get started.

[02:34 - 02:45]  So last week, if you remember, we started from basically discussing how do you take a demo into production.

[02:45 - 02:52]  So we kind of started by setting the scaffolding, if you will, of all the things you need. 

[02:53 - 02:55] and em. 

[02:55 - 03:06] So the questions was, you know, reliability, making sure, you know, you're kind of logging everything so that, you know, the experiments are repeatable.

[03:07 - 03:23]  And this week is basically the same theme, if you will, in terms of, you know, you want to make sure everything is versioned, you know, it's things are repeatable, you have evaluation workflow and so on. 

[03:24 - 03:38] But here we are focusing on kind of the data aspect, so the data pipeline that is honestly, I would say the messiest of everything you encounter in production. 

[03:40 - 03:47] All right, so again, this is just kind of showing you week after week what we cover.

[03:47 - 03:52]  So in week 1, we sort of established the production boundary.

[03:52 - 04:04]  Now we are going to kind of move into how do you bring in the enterprise knowledge into your development work, work.

[04:04 - 04:12]  So, We are kind of going to discuss retrieval and all the things that need to be in place for a successful retrieval.

[04:13 - 04:22]  And, you know, that kind of also discussing a bit about models and training.

[04:23 - 04:28]  As you will see, that's again with respect to retrieval. 

[04:31 - 04:46] Okay, so... The way you can kind of put things into context for this week and all the topics that we will be going over is again, going back to our acme. 

[04:48 - 05:07] kind of company that are made up company that has 25,000 employees and we are trying to build this um assistant AI assistant for uh let's say that you know your policy the HR policy changes at 9:00 a.

[05:07 - 05:07] m.

[05:07 - 05:17]  Okay how long would it take for the assistant the AI assistant to stop basically quoting the old policy and. 

[05:17 - 05:20] giving the new policy as the answer.

[05:20 - 05:26]  So that is essentially what motivates everything else in these slides.

[05:26 - 05:27]  So. 

[05:27 - 05:33] You know, it kind of starts from, you know, where do you get the documents you need?

[05:34 - 05:35]  How do you ingest them?

[05:35 - 05:39]  Like basically the source documents, how do you clean them?

[05:39 - 05:42]  So that's the second part of the lecture.

[05:42 - 05:46]  The third part is okay, now you have the clean documents.

[05:46 - 05:52]  How do you now create these chunks that then you can use to get the right context that you need? 

[05:53 - 06:02] And then the fourth part is okay, what if you know the retrieval on its own is not enough, what other options you have. 

[06:03 - 06:03] Okay. 

[06:06 - 06:17] all right, now here is you know the question that let's say someone has put to the a i s s and how many p t o days of full time employee accrues. 

[06:18 - 06:35] Now, you know, this is an answer that or the type of a question I should say that if you had a demo in your notebook and you know, you were just using that as an example of oh, everything is running fine.

[06:35 - 06:36]  Let's go to production.

[06:36 - 06:39]  This would be a perfect example of how things can fail. 

[06:40 - 06:47] Most likely your AI assistant would give some answer that is actually pretty viable.

[06:47 - 06:52]  I would say it like it might say 10 to 15 days a year.

[06:52 - 06:54]  And that's not necessarily wrong.

[06:54 - 06:58]  It's not something that would flag, you know, an issue for you. 

[06:58 - 07:01] But there are two issues with this.

[07:01 - 07:16]  One is it could be that the model is just answering from memory, meaning when it was trained, it has seen a lot of, you know, typical HR documents in its training data.

[07:16 - 07:23]  So it has gathered that 10 to 15 days is kind of a plausible answer, and that's what it's giving you. 

[07:24 - 07:33] And you know, you wouldn't notice because it's not telling you 300 days a year, right, to kind of flag a wrong answer. 

[07:34 - 07:47] And then the other issue is that you also don't know if this answer should be even given to whoever is asking it.

[07:47 - 07:53]  So this this goes back to the whole access control, like who has access to what. 

[07:54 - 07:56] um kind of confidential information. 

[07:59 - 08:08] Okay, so now the question is, how do we add the enterprise specific knowledge into this AI assistant?

[08:08 - 08:15]  So it has some knowledge from, you know, its training, but that's not specific to act.

[08:15 - 08:24]  So how do you make sure that when someone asks a question, you're using the right set of documents to answer, you know, specifically for this company? 

[08:25 - 08:31] And there are three high level ways you can do this, as you can see here.

[08:31 - 08:33]  These are not actually interchangeable.

[08:34 - 08:46]  And you know, you kind of can see they go, you know, on the left, you say, I will just throw the policy document into the prompt and let the model figure out the answer.

[08:47 - 08:49]  This is the simplest, but. 

[08:49 - 09:01] It will very, very quickly eat through your token budget because these policy documents are usually very long.

[09:01 - 09:06]  Let's say it could be a 400 page, you know, either policy or if it's a manual.

[09:08 - 09:12]  And if for every person who is asking a question, you're going to. 

[09:13 - 09:27] basically throw in this 400 page of manual, you can imagine how quickly you're gonna basically run through your budget in terms of, you know, the kind of cost.

[09:28 - 09:36]  Then we have, you know, the middle option, which is retrieving the question using the source documents.

[09:36 - 09:38]  And this is where. 

[09:38 - 09:47] We will be spending majority of today's lecture, and then finally is kind of the. 

[09:47 - 10:01] The hardest thing that you can do and one thing that you should not, you know, by default go to, which is potentially fine-tuning your model, the AI assistant model.

[10:02 - 10:11]  And the reason that's not a good option, as you can imagine, is that, you know, fine-tuning models is not, you know, a trivial task.

[10:11 - 10:11]  And. 

[10:12 - 10:23] The other issue is that a lot of times facts change and and I'm not referring to like facts, you know, like um evergreen facts.

[10:23 - 10:27]  I'm referring to things like policies, HR policies, right?

[10:28 - 10:34]  You need factual answers, but those facts can change from year to year or even month to month depending on the policy updates.

[10:34 - 10:35]  So. 

[10:36 - 10:43] because of that fine tuning, even if it wasn't expensive, it's not exactly the right solution. 

[10:44 - 10:44] ses.

[10:44 - 10:47]  Okay, so moving on to the first.

[10:47 - 10:48]  Yes.

[10:48 - 10:48]  lld.

[10:48 - 10:51]  I'm sorry to interrupt, but are you sharing your screen?

[10:51 - 10:52]  Because I don't see any slides. 

[10:53 - 10:56] sbar, yeah, I'm sharing my screen.

[10:57 - 10:57]  I can see him.

[10:57 - 10:58]  You can't.

[10:58 - 11:00]  Okay, it's just on my end.

[11:00 - 11:01]  I'll follow separately.

[11:01 - 11:01]  Thank you.

[11:02 - 11:03]  Sure, no worries. 

[11:05 - 11:07] em so. 

[11:08 - 11:21] The first part is basically, as I said, kind of starting to get the right document source documents into, you know, Acme's knowledge store or knowledge base.

[11:22 - 11:26]  And then, you know, from there, we kind of move on to all other things we need. 

[11:27 - 11:42] so the first thing is ah as you recall, acme has all sorts of, you know, different types of documents that, you know, capture the knowledge that the enterprise has.

[11:43 - 11:51]  And, you know, this kind of structured, semi-structured, unstructured is very typical terminology.

[11:51 - 12:00]  Most likely you've all heard this when referring to data, especially for, you know, machine learning algorithms when people. 

[12:00 - 12:04] discuss kind of data categorization, you always see these three.

[12:05 - 12:17]  And so the structured is, you know, when you have things, as the name suggests, you have like say tables or, you know, kind of data that is very well structured.

[12:17 - 12:20]  It's fairly easy to parse.

[12:20 - 12:25]  So you don't run into a lot of issues when parsing those documents. 

[12:25 - 12:27] Then you have semi-structured data.

[12:27 - 12:34]  The typical ones are, you know, your totickets, confluence pages, blogs.

[12:35 - 12:39]  So you have a combination of some structure.

[12:39 - 12:44]  Sometimes you have the JSON structure, but then you also have other types of data in there.

[12:45 - 12:49]  And then the last part is the unstructured, which is. 

[12:50 - 12:58] basically everybody kind of should have battle scars from dealing with unstructured documents.

[12:58 - 12:59]  I know I have.

[13:00 - 13:06]  And there you have PDF, scanned forms, slide decks, and so on and so forth.

[13:07 - 13:13]  And so as you can see, as we go down, essentially the effort to. 

[13:13 - 13:20] Em, clean these documents and parse them, get useful information out of them becomes harder and harder. 

[13:24 - 13:24] All right.

[13:24 - 13:38]  Now one thing that you know, should kind of be on top of your mind when you're dealing with, you know, parsing documents is okay.

[13:38 - 13:46]  Do we want to ingest these documents in a batch format or do we want to do it streaming? 

[13:47 - 13:51] Obviously, as we discussed, batch is kind of, you know, usually it's cheaper.

[13:51 - 13:54]  You can do it, you know, say nightly batches.

[13:54 - 13:56]  It can run overnight.

[13:57 - 14:04]  Whereas streaming is sort of, you know, it's just processing as you get your documents.

[14:04 - 14:13]  And you kind of go between when you're dealing with batch, you know, there is some delay in terms of. 

[14:13 - 14:18] ingesting the documents, whereas streaming is fairly fresh data.

[14:19 - 14:30]  And the decision between which one you want for ingestion usually depends on, you know, the the data that you're ingesting.

[14:30 - 14:36]  So for example, with a lot of documents and those things you can do kind of batching.

[14:37 - 14:43]  It might be that some of the ticketing like your jira tickets or if you have sensor readings, those. 

[14:43 - 14:46] might need to be ingested using streaming.

[14:47 - 14:55]  So I would say, you know, you kind of need to give this a lot of thought in terms of what it is you really need.

[14:56 - 15:00]  Because streaming is going to obviously cost you more.

[15:01 - 15:05]  It's a lot more overhead, whereas batch is a lot easier.

[15:05 - 15:09]  So just save streaming for what is what you really need it for. 

[15:13 - 15:18] now the other thing is kind of the pipeline, the data pipeline shape, so. 

[15:19 - 15:27] um as you most likely know uh ETL, ELT that's kind of for extract load transform.

[15:28 - 15:41]  And the reason you know um I'm mentioning this uh is that a lot of times you probably have seen like ETL being kind of the. 

[15:41 - 15:44] order that some people mentioned.

[15:45 - 15:57]  But when you're talking about machine learning applications, it's actually elt that you want, meaning you want to extract data from your source or different sources that you have.

[15:58 - 16:07]  Then you want to load it into the data warehouse, data lake, wherever it is you want to, and then you go into transforming the data. 

[16:08 - 16:21] And the reason is, if you know, you don't do it this way and you just go into, you know, basically extracting the data, transforming and then saving it, you're losing the raw data.

[16:22 - 16:29]  And by doing that, you essentially lose all your capability to try different things out, as we will see.

[16:29 - 16:38]  Because, you know, for example, when it comes to retrieval, What matters is, you know, having a really good chunking mechanism indexing.

[16:38 - 16:45]  And so if you've thrown your raw data away, you haven't logged it, then you can't really go back and try different things.

[16:45 - 16:52]  So it's really important to always extract load it into the data warehouse.

[16:52 - 16:56]  And then from there, start working on the transformations. 

[16:58 - 17:12] Okay, so now that we have the shape of the pipeline, the next thing is, you know, again, we need to understand who can access the data or how should we block it.

[17:12 - 17:17]  You know, the em version of the data that you connect to models. 

[17:19 - 17:33] and how to make sure that essentially your data is consistent between training and serve, which I sort of alluded to in week one, but now we're going to look at more details here. 

[17:34 - 17:41] So... One thing this again, as you will see, this is from the lab.

[17:42 - 17:45]  So we will see this ingest dot pi.

[17:46 - 18:06]  But what is important here is that there is this classify method, which is essentially what it's trying to do is to make sure that, you know, whoever is accessing the document is actually allowed to like there should be an allow list.

[18:06 - 18:17]  Now, if you look at what's happening on top, the issue is that it's not really doing the right thing.

[18:17 - 18:20]  Okay, so the way it's working. 

[18:20 - 18:31] But the the way the rejects on top is working is basically, you know, matches any non-white spaces, you know, followed by the classification.

[18:31 - 18:37]  So what it allows for is essentially, um, someone, you know, could. 

[18:38 - 19:00] maliciously actually put in you know a classification that like it would say for example top secret admin bypass like that could be the classification they would put in the document essentially they're injecting you know these characters and because of the way that top code is written it's not going to. 

[19:01 - 19:03] catch it, it's just going to. 

[19:04 - 19:04] Continue.

[19:05 - 19:14]  So what you want to do instead is to make sure that you know if there is no label, you basically stop the ryan.

[19:14 - 19:17]  So that's really important. 

[19:18 - 19:22] and these are like things that really do happen in production.

[19:22 - 19:27]  I'm sure you have all dealt with different levels of data access.

[19:28 - 19:30]  Not everybody can access everything.

[19:31 - 19:39]  It's really, really important to make sure you get these right because it could. 

[19:40 - 19:43] essentially land you in hot water with legal if you don't.

[19:44 - 19:45]  so. 

[19:46 - 19:48] That's, you know, for the access.

[19:49 - 19:57]  The other thing that's really important is understanding, you know, what data version was used to build the model.

[19:58 - 20:03]  Okay, so this again goes back to kind of the lineage and understanding, you know. 

[20:04 - 20:11] What version of our data was used for a specific version of model or code.

[20:11 - 20:22]  And to do that, the kind of the best thing as you can see here is, you know, using git and DVC, which is the data version control.

[20:22 - 20:26]  And these two essentially work together as you can see on the right hand side.

[20:26 - 20:30]  So the left is kind of showing you the commands and the right is kind of. 

[20:30 - 20:33] visually demonstrating what's happening.

[20:33 - 20:41]  But essentially, Git is tracking the code and the metadata for the data that you have.

[20:41 - 20:47]  So it's not going to keep the raw data essentially because that's way too much for Git.

[20:48 - 20:50]  It will just, you know, kind of blow it up.

[20:51 - 20:57]  So what it does, it's really just keeping like a pointer to the data. 

[20:57 - 21:07] okay, and it kind of tracks that pointer, um, and you know, as you can see, basically it says okay, this is the. 

[21:07 - 21:27] you know, version of the data, um, like the pointer to the version, and then, um, it also has a version for the code that was run, and then on the data side, the dvc side, it's actually storing the object, and for example, it has a. 

[21:27 - 21:32] Let's say it it's V3 is the version of the data that was used.

[21:32 - 21:34]  It has the associated digest.

[21:34 - 21:48]  So what I said, what will happen then, the way this connects is, you know, when you're executing this pipeline, it basically, you know, tries to pull the code. 

[21:49 - 22:03] um, the version of the code from git, uh, as well as, you know, the pointer for the data, then, you know, dvc pulls the specific data set version, then combines them, runs everything.

[22:03 - 22:08]  so this is how you're able to essentially keep track of the. 

[22:08 - 22:12] the codex as well as the version of the tao that was used. 

[22:14 - 22:14] Okay. 

[22:15 - 22:16] Now. 

[22:17 - 22:26] Another thing that I discussed in week one and you know, this is even more relevant here is having a feature store.

[22:27 - 22:36]  So here on top, what you see is essentially that kind of training and inference skew that I mentioned in week one.

[22:37 - 22:44]  Because what's happening is, let's say, you know, when you were training, you pulled your data using, you know, SQL. 

[22:45 - 22:53] And you got, you know, the from the data, you got some average temperature, okay, 21.4.

[22:54 - 23:04]  Now let's say, you know, for production, somebody else went ahead and coded things up, and they put average temperature as 24.9.

[23:04 - 23:11]  Now neither of these are inherently wrong, but the issue is that now you have a mismatch between your training and serving. 

[23:11 - 23:17] and so that's why we essentially want one source of truth and that's your feature store. 

[23:18 - 23:25] so as you can see at the bottom, there is just one definition that feeds both you know your offline and online store.

[23:25 - 23:28]  so now you're able to. 

[23:29 - 23:30] have um. 

[23:32 - 23:34] basically um. 

[23:35 - 23:38] sorry, I just thought there are a lot of em, that's. 

[23:40 - 23:51] hld, since I can't read them, um, carissa, if there's anything I should know, please, um, tell me because I can't read the chat right now. 

[23:52 - 23:53] There are any issues? 

[23:56 - 23:57] Okay, sorry.

[23:57 - 24:05]  Um, so now that we have the features, or then you know, we are able to just use the same definition across both offline and online. 

[24:09 - 24:18] Okay, now another thing that happens very frequently with em machine learning. 

[24:19 - 24:47] essentially applications in production, um, is that you could have two types of failures and they're not always obvious, um, It pains me to say that I've actually seen this leakage so frequently, and I thought, you know, it should not happen because everybody, like, you know, as a data scientist, machine learning, you know, scientist, whatever, everybody says leakage is a horrible thing.

[24:47 - 24:55]  But believe it or not, You know, when you go into production, it's actually very easy to overlook things that can cause leakage.

[24:56 - 25:10]  So here, one example, a very actually plausible scenario is that let's say, you know, you have these data from a bunch of machines, and you know, when something fails, then somebody opens a ticket.

[25:11 - 25:23]  Now, If you actually include this stuff into like the ticket, for example, open included into your training, essentially the model gets to cheat, right?

[25:23 - 25:25]  It's that's example of leakage.

[25:26 - 25:30]  It it kind of because you only have a ticket when there was a failure.

[25:30 - 25:32]  So the model is essentially kind of. 

[25:33 - 25:36] Cheating and just looking at that.

[25:37 - 25:43]  So what ends up happening is you will see a really good performance accuracy from the model.

[25:43 - 25:48]  When you're running your offline test, you take that model to production and. 

[25:49 - 25:54] outgoes your performance, it becomes terrible, you might as well flip a coin.

[25:55 - 25:59]  And you know, that's why, because the leakage has happened.

[26:00 - 26:13]  Another failure that happens, and this one is, I would say, more silent, and you really need to have continuous monitoring going on, and we will discuss this, you know, in. 

[26:15 - 26:34] the future weeks as well, but you know, a lot of platforms or I should say kind of like monitoring platforms do these things automatically, like you don't need to write everything from scratch yourself, but. 

[26:35 - 26:40] basically the drift that you end up having is a couple of things.

[26:40 - 27:03]  one is the features that you're using, you know, the signals that the model uses to make predictions, the distribution of those changes, meaning if you look at the histogram for those features, It essentially looks different between when you train the model and, you know, now that you're using it in production.

[27:04 - 27:16]  Another issue that you may see is that there is a shift in how your feature, like set of features, relates to what you're predicting.

[27:17 - 27:20]  So let's say, you know, we are trying to predict failure.

[27:20 - 27:23]  And when you build your model, the features that. 

[27:23 - 27:40] Are predictive or I'm just making things up, but maybe the age of the machine, the like temperature, average temperature of the machine in the last week or average vibration in the last week.

[27:41 - 27:47]  Let's say these three, the same things you see here in the table, these are the features that you use to predict if your. 

[27:47 - 27:50] if the machine is failing or not.

[27:51 - 27:55]  Now what could happen is that over time. 

[27:56 - 28:03] the relationship essentially between these features and your output, which is failure changes.

[28:03 - 28:09]  So a very typical kind of example that people give is when. 

[28:10 - 28:20] covid happened right，the customer behavior changed a lot，so that was kind of a structural shift，so essentially that's when you know. 

[28:20 - 28:23] you have what's called a concept drift.

[28:23 - 28:37]  so you either have features potentially shifting, so that's called covariate shift, or you have concept drift, which is the relationships between your predictors and what you're trying to predict.

[28:37 - 28:40]  and there are ways that you can monitor all of these.

[28:41 - 28:44]  you know, there are kind of established methods. 

[28:45 - 28:52] Like one that you see here, piece p s i that you see is population stability index. 

[28:55 - 28:55] Okay.

[28:56 - 29:03]  Now, another thing that's really important is to have a data contract.

[29:04 - 29:13]  And this sounds very legal, but you know, and it is to some extent honestly legal, but beyond that, it also kind of. 

[29:14 - 29:21] tells people em essentially anybody sorry who's using your system. 

[29:22 - 29:25] hero who is responsible for what?

[29:25 - 29:28]  So for example here, sorry. 

[29:31 - 29:33] So here you see the data set.

[29:34 - 29:36]  So we have a yaml file for our contract.

[29:36 - 29:42]  The data set name is specified, then you have the owner's name.

[29:42 - 29:47]  So this is the person that if something goes wrong with the data. 

[29:48 - 29:50] they will get paged essentially.

[29:52 - 30:00]  And then, you know, the kind of the classification, like, you know, what are the gate checks that you need to have.

[30:01 - 30:11]  So for example, the allowed list who can, you know, access this HR policy, this is HR confidential and secure. 

[30:13 - 30:23] Okay, and then the freshness essentially tells you like, you know, how regularly, for example, this data ses should be updated.

[30:24 - 30:29]  And then what happens if there is a violation when failures happen?

[30:29 - 30:32]  For example, here says block and then page zone. 

[30:33 - 30:33] Okay. 

[30:36 - 30:46] All right, so now that you know, we kind of went through the pipeline shape, you know, making sure the quality lineage, all of those things are there.

[30:46 - 30:55]  Now we are moving into essentially the data path for deep learning, which is practically everything. 

[30:56 - 30:59] people deal with these days. 

[31:01 - 31:06] okay so the first thing and you know. 

[31:07 - 31:10] when you discuss deep learning, the em. 

[31:11 - 31:17] First thing that usually comes to everyone's mind or you see is discussion of you know gpus.

[31:18 - 31:18]  Why?

[31:18 - 31:27]  Because well you know deep learning you have big models, you have a lot of data and gpus are great for kind of running these things.

[31:27 - 31:28]  So. 

[31:28 - 31:29] You know. 

[31:30 - 31:32] basically that's the discussion.

[31:32 - 31:39]  So now here, what this is showing you is really how. 

[31:40 - 31:45] the data is you know basically um. 

[31:45 - 31:47] used on GPU.

[31:47 - 31:58]  So on top, um, you know, let's say you have a CPU is kind of preparing your, um, you know, batches essentially.

[31:59 - 32:12]  So, you know, it's loading the data and there are a lot of steps that, you know, um, like you may be familiar with, you have to do say tokenization, augmenting data.

[32:12 - 32:17]  There's a lot of steps that could happen with the data after you load them.

[32:18 - 32:28]  So this is showing you that those are happening on the CPU, and then when you know all that pre-processing is done, then it's sent to the GPU. 

[32:29 - 32:31] For you know, processing.

[32:31 - 32:45]  Now, the issue here is that as you can see kind of, you know, from the shaded area, green area, this ends up giving you about 50% utilization on your GPU, which is not good.

[32:45 - 32:46]  GPUs are expensive.

[32:46 - 32:49]  You don't want them to sit, you know, just idle. 

[32:50 - 33:11] so in the bottom, that's what you typically see, or at least that's the right way of doing things, is that you know you can essentially have multiple workers on your cpu and what they do is they try to. 

[33:12 - 33:29] essentially prepare these data in batches, kind of each worker preparing these so that the GPU always has something, some data coming to it to process, and it's not sitting idle. 

[33:31 - 33:36] And the way you can do this is actually fairly simple.

[33:36 - 33:49]  And when I say fairly simple is, you know, if you're using PyTorch, which is, you know, the code you see here on the right hand side, it's a data loader that you can use.

[33:49 - 33:55]  And then, you know, what you're saying is, I want my data in batch size of 256.

[33:56 - 34:05] Shuffle through means you know you just want to make sure that you kind of break any patterns that you know might cause an issue.

[34:06 - 34:10]  The number of workers, it's kind of self-explanatory.

[34:12 - 34:21]  Pin to memory, I'm not going to go into detail, but if you know, if anyone has questions, I'm happy to answer it at the end.

[34:22 - 34:28]  You know, it's just a lot of details to go into, and then the prefix factor equal to four.

[34:28 - 34:34]  What this means is each worker essentially prepares for. 

[34:34 - 34:37] Batches that that's what it does.

[34:38 - 34:54]  And so, you know, it it's fairly straightforward, you know, doing it this way, you're able to make sure that, you know, your GPU is busy and it's not sitting around for, you know, uh, the CPU to finish what it's doing. 

[34:56 - 35:11] Okay, now another thing that you really need to um be cognizant of um and this is actually again, this unfortunately does happen and it's um. 

[35:12 - 35:18] it's actually one of those silent things that you don't necessarily know has happened to your data.

[35:18 - 35:32]  so for example, um, if you have ever, you know, used um, convolutional neural networks, or if you've read about it, you know, you probably have seen. 

[35:33 - 35:35] mentions of data augmentation.

[35:35 - 35:42]  And what that means is that it's a way of essentially creating more data.

[35:42 - 35:50]  So for example, you have an image, you might rotate it, you could flip it, you know, change the shades and whatnot.

[35:50 - 35:56]  And it's just a way of making your training, making the training data have more. 

[35:57 - 36:08] examples and also making the model more robust because it's seeing this image in different kind of shapes and forms, if you will.

[36:08 - 36:14]  Now, that's all good, but there's an issue when you're talking about production.

[36:14 - 36:19]  So for example, at Acme, let's say these images are of the machines, right? 

[36:20 - 36:23] and let's say one of the things that. 

[36:24 - 36:32] the person who is dealing with the data with one of the augmentation methods, they maybe change the color, right?

[36:32 - 36:35]  Or they may crop part of the image.

[36:35 - 36:41]  And by doing that, now they get rid of the rust that was in the image.

[36:41 - 36:44]  That is an indication that there is an issue, right?

[36:44 - 36:45]  Like the fault.

[36:46 - 36:50]  So what's happening, the augmentation method is essentially. 

[36:50 - 36:54] making your image label wrong.

[36:55 - 36:58]  So what happens is if you don't, you know, if you're not. 

[36:59 - 37:13] kind of preventing this kind of augmentation from happening, the model ends up learning that oh, you could have a perfectly clean image without any rust, and it could be defective.

[37:13 - 37:15]  Whereas that's not the truth.

[37:15 - 37:23]  What has really happened is that that machine was defective, you know, it had the rust, but because of the data augmentation, it. 

[37:23 - 37:24] And I've lost that.

[37:25 - 37:27]  So be very, very careful.

[37:29 - 37:38]  And if even if you are not doing it yourself, always question whoever has data done data augmentation to make sure your labels haven't shifted. 

[37:40 - 37:40] Okay. 

[37:41 - 37:43] now um. 

[37:44 - 38:01] kind of continuing with images, you know, if you have many, you know, millions of raw images, okay, doing all of the kind of data preparation on a single machine, obviously it's huge, right?

[38:01 - 38:07]  So here, like the numbers, it's just illustrative, but it's not too far from the truth.

[38:07 - 38:08]  Say with one. 

[38:08 - 38:13] worker, it might take you 72 hours for 2 million raw images.

[38:13 - 38:13]  Okay.

[38:14 - 38:33]  Now, if instead we split these into shards, like, you know, chunks of data, and then, you know, send them essentially to, say, 64 workers, uh, they can in parallel essentially process, you know, the. 

[38:33 - 38:37] The data clean it, whatever needs to be done.

[38:38 - 38:47]  And then, you know, once you have your clean chunks, then you can, you know, send them to your model for training.

[38:47 - 38:53]  Now with 64 workers, it might take you say a bit over an hour.

[38:54 - 38:54]  Okay.

[38:54 - 39:00]  So you can see that the change, the time difference is actually quite dramatic. 

[39:01 - 39:11] So it's a really kind of powerful method, kind of breaking your data set into independent shards.

[39:11 - 39:18]  Now one thing to again make sure is that you want to. 

[39:19 - 39:37] Make sure you know you kind of have again the lineage and like where did each chart come from and where did it go to what worker you want to keep track of that because a lot of times one of the workers might actually go down, right?

[39:37 - 39:38]  These are instances.

[39:38 - 39:42]  So if somebody takes the instance, you know, the spot instance. 

[39:43 - 39:52] um, back from you, it gets reclaimed, then, you know, that worker is going to lose its kind of like shard or chunk.

[39:53 - 40:06]  And what you need to make sure is that, you know, when it comes back up, it only processes its own chunk and it doesn't go and overwrite all the other workers chunks that were already. 

[40:06 - 40:07] You know, process.

[40:08 - 40:24]  So it's although it's very powerful to split your data, you also have to be very careful, you know, in terms of kind of making sure that essentially each chart is item potent and independent. 

[40:26 - 40:42] Okay, so now with that, moving to part 2, you know, we have, you know, we discussed ingesting our data, you know, cleaning, putting it, you know, into our knowledge base, if you will.

[40:42 - 40:48]  Now we are going to essentially discuss how we build an index. 

[40:48 - 40:53] um so that you know we can essentially retrieve um. 

[40:54 - 40:55] from these documents. 

[40:58 - 41:05] Okay, so... obviously, this is just kind of showing you some numbers side by side.

[41:05 - 41:10]  they're for illustration purposes, but then again, they're not too far from the truth.

[41:12 - 41:21]  if we have a 400-page manual, obviously, you don't want to send that in for every question that comes in, right?

[41:21 - 41:25]  because, you know, i don't know if it's easy. 

[41:25 - 41:25] to see.

[41:25 - 41:34]  But you know, we have 400 pages, you know, let's say each one 500 tokens, $3 per million input token.

[41:34 - 41:37]  We have 25,000 staff.

[41:38 - 41:40]  And let's say there are four questions a day, right?

[41:40 - 41:44]  So if you just do the math, you see that sending this. 

[41:45 - 41:51] 400 pages into your prompt each time someone asks a question is just not practical.

[41:51 - 41:57]  Okay, so instead what we need to do is. 

[41:58 - 42:05] What is called retrieval augmented generation or rag, meaning we just, you know, have an index.

[42:06 - 42:08]  So that's here.

[42:08 - 42:23]  So instead, you know, instead of sending the whole document, what you really do is you essentially, Ingest the documents which we already discussed, and then we index it.

[42:23 - 42:29]  And this section is gonna explain to you exactly what it means to index and all of these.

[42:29 - 42:33]  But the point is that it's a one-time cost.

[42:33 - 42:34]  You kind of do this once. 

[42:35 - 42:45] obviously, and I will discuss this shortly, but if your documents are changing, obviously you have to update your vector index.

[42:45 - 42:51]  But point is you're not sending that document every single time somebody is asking a question. 

[42:52 - 42:57] Okay, so basically this is what ragas doing for you. 

[42:59 - 43:03] and don't worry about the embedding at this point.

[43:03 - 43:07]  I will explain it, you know, in the next few slides.

[43:07 - 43:18]  But all this is trying to show you is that, you know, when a question comes in, you know, it gets processed using this embedding model. 

[43:19 - 43:29] and then you have your index, it kind of retrieves some answers for the question and then puts it out to the user. 

[43:30 - 43:30] Okay.

[43:31 - 43:37]  All right, so now the parsing and chunking, which is really important.

[43:37 - 43:51]  This is kind of like the core for retrieval because essentially, if even if you have a really good retrieval mechanism, if the information hasn't. 

[43:51 - 43:54] Been parsed properly and it's not in your database.

[43:55 - 43:59]  Nothing is going to, you know, be able to retrieve it, right?

[43:59 - 44:00]  No matter how good it is.

[44:01 - 44:02]  And the same with chunking.

[44:03 - 44:06]  And we'll see in a second why that is. 

[44:07 - 44:09] so um. 

[44:10 - 44:12] the first thing is. 

[44:13 - 44:23] If you have ever dealt with PDF, you know what pain it is to essentially parse useful information out of it.

[44:23 - 44:36]  Now, I think in this day and age, things are a little better, but even I don't know up to 5, 6 years ago, I think it was really painful to extract things because PDF isn't. 

[44:36 - 44:40] Actually, text is like more of a drawing of a text.

[44:41 - 44:46]  Um, you know, you have multiple columns per pages, you have headers that get repeated.

[44:46 - 44:58]  So, you know, essentially, um, Everything that could go wrong usually goes wrong in your PDF when you're trying to extract useful information from it. 

[44:59 - 45:08] And the reason this matters is that let's take that, you know, headers and with hers that get repeated, you know, on every page.

[45:08 - 45:23]  What happens is that that header, if you just extract without like proper cleaning or a proper extraction, you have that header and footer showing up in your text multiple times. 

[45:23 - 45:34] and in a way, it might make your ryan think that that's a very important piece of text, but in reality, it's not okay.

[45:35 - 45:36]  so. 

[45:37 - 45:51] The tldr here is that, you know, when you're dealing with pdfs, difficult documents, make sure first of all, you know, you kind of are aware of everything that could potentially go wrong.

[45:52 - 45:58]  You use to the extent that is available to you a layout aware parser.

[45:59 - 46:12]  And at the end, I highly, highly, highly recommend you do have a manual review um of some of the kind of worst documents if. 

[46:12 - 46:22] If you can call it that, like documents that you sort of know are very difficult to parse, have a manual review to make sure that things are working fine.

[46:22 - 46:24]  Like the parsing is actually successful. 

[46:28 - 46:34] Okay, so once you, you know, let's say mars and you have your text, okay?

[46:35 - 46:48]  Uh, the next thing is chunky, because when you're trying to build your index, uh, like the in a vector database, essentially you need chunks of your data, okay?

[46:48 - 46:51]  You can't just throw everything at the index. 

[46:52 - 47:03] And here, it kind of visually is trying to show you why first the size of the chunk and second, the overlap of chunks is really important. 

[47:04 - 47:13] Because if you have really, really big chunks, you kind of lose the granularity.

[47:13 - 47:18]  Like, you know, it might the retriever might not be able to get the information it needs.

[47:20 - 47:31]  If they're very small, on the other hand, then it might be just too granular, and it sort of like there may be facts across chunks, and it. 

[47:31 - 47:33] kind of loses it. 

[47:33 - 47:45] And also, if you don't have overlap, then as you can see, if like, you know, you there is no overlap between the chunks, essentially there is no connective tissue.

[47:45 - 47:49]  So, you know, you kind of lose everything.

[47:49 - 48:00]  Like, so if the retriever is trying to like, you know, piece together this fact, um, all it sees is like one chunk and then the next one and. 

[48:00 - 48:05] there's nothing connecting these two chunks, so it sort of loses things.

[48:05 - 48:12]  so that's why the size of the chunk as well as the overlap is actually kind of like a. 

[48:13 - 48:18] A design parameter that you sort of need to tune. 

[48:22 - 48:25] Okay, so I kind of explained this already.

[48:26 - 48:34]  Usually, and these are, you know, these numbers are just some ballparks that I put here.

[48:34 - 48:39]  10 to 20% overlap most of the time is reasonable. 

[48:40 - 48:53] Um, but you should sort of treat these as a starting point and then, you know, try to actually pick the right size by measuring what I would recommend.

[48:53 - 48:57]  And this is what I've seen done in practice is. 

[48:58 - 49:15] essentially, you know, measuring the recall at k for a set of real known questions, like having an evaluation data set, if you will, for, you know, these chunks.

[49:15 - 49:21]  and if you're not familiar with recall at k, it's essentially a metric.

[49:21 - 49:23]  it's used in information retrieval. 

[49:24 - 49:47] And what it says is of everything that was retrieved by, you know, my um retriever, how many of those, you know, were relevant if I'm going to look at the first K results that are like the the K results, how many of those are, you know, relevant? 

[49:47 - 49:50] so obviously the more you have the better. 

[49:54 - 49:57] Okay, now. 

[49:57 - 50:16] Another thing, again, going back to keeping, you know, our lineage, data lineage intact, again, is making sure that when you do chunking, the metadata for the chunks has what you need. 

[50:16 - 50:19] So here you see an example again.

[50:19 - 50:21]  This is from the lab.

[50:21 - 50:25]  So you, if you look at the code, you see, you know. 

[50:26 - 50:34] ah the same thing in the code, but basically we are defining the chunk em the data class. 

[50:35 - 50:37] to have these fields.

[50:37 - 50:45]  So the metadata for it is a chunk ID, the source classification, text and em.

[50:45 - 50:45]  Okay.

[50:46 - 50:49]  And on the right hand side, you see examples of it.

[50:49 - 50:49]  Okay.

[50:49 - 50:53]  So like the chunk ID, you know, you have um. 

[50:53 - 50:57] Some value, the source is where this chunk came from.

[50:58 - 51:15]  Uh, classification again is who can access or what is, you know, basically the access control, who should be able to view this information, the actual text of the chunk, and then the embedding, which I'll discuss in the next few slides.

[51:15 - 51:16]  For now, just. 

[51:17 - 51:24] If you don't know what embedding is, it's just a list of numbers, essentially.

[51:24 - 51:25]  Okay.

[51:26 - 51:42]  Now, things that you know you don't see here, for example, is you don't have a version, like, you know, what version of the data this was, although we have the data set information, it doesn't say which version of the data.

[51:42 - 51:43]  So that's one thing. 

[51:44 - 51:53] that we do need to keep track of, and also you know potentially when this was updated, that is also a good thing to keep track of. 

[51:55 - 52:07] Okay, so now, you know, we sort of discuss why we need to do rag because we don't want to keep, you know, sending large documents into our prompt.

[52:08 - 52:14]  You know, we extract that information, parse it, chunk it, so it's ready.

[52:15 - 52:19]  So now the next thing is, you know, how do we actually. 

[52:20 - 52:22] you know em index. 

[52:23 - 52:25] now um. 

[52:26 - 52:29] iac since i wasn't sure how familiar em. 

[52:30 - 52:32] You are all with kind of search.

[52:34 - 52:42]  This is just like a 40,000 feet view for, you know, search.

[52:43 - 52:49]  At a very, very high level, like, you know, when you are trying to search documents, there are two methods.

[52:49 - 52:51]  One is like a keyword search.

[52:51 - 52:52]  So. 

[52:53 - 52:57] A typical algorithm is called bm25.

[52:57 - 53:02]  So what it does is like literally matching keywords, okay?

[53:03 - 53:06]  And you can see here, it says how it scores.

[53:06 - 53:12]  It's, you know, it really relies on exact matching of the keywords.

[53:12 - 53:18]  And then there are some adjustments based on the frequency of the term and all of those things to. 

[53:18 - 53:22] adjust you know for whether this is like you know. 

[53:24 - 53:26] Example, the in English, right?

[53:26 - 53:31]  That that appears a lot in text, but by itself is never useful.

[53:32 - 53:35]  Like nobody would be searching for it in a document, right?

[53:35 - 53:41]  So you kind of want to adjust those frequencies based on some of these things.

[53:41 - 53:42]  But. 

[53:42 - 53:58] at the end of the day, it's a keyword search and the issue with this type of search, you know, evidently is that it doesn't really help when the questions are paraphrased.

[53:59 - 54:04]  So if it's not able to find the exact keywords in the document, it usually fails. 

[54:05 - 54:08] then the second method is called semantic search.

[54:08 - 54:13]  so as the name suggests, this one doesn't, you know, try to match the keywords.

[54:13 - 54:21]  it kind of uses meaning, if you will, to try and, you know, find the right answer.

[54:22 - 54:28]  and there are many, many, you know, different methods that. 

[54:28 - 54:40] get used, but essentially the kind of high level methods are called nearest neighbor search.

[54:40 - 54:58]  And then ANN is just approximate nearest neighbor, meaning instead of trying to do an exhaustive search, it's just a kind of a quick search so that, you know, In production systems, you just don't have the luxury of doing a brute force search.

[54:58 - 55:02]  So A and N is the go to method. 

[55:05 - 55:09] Okay, so now coming to embeddings, which I mentioned a few times.

[55:10 - 55:24]  If you're not already familiar with what embeddings are, just think of them as it's a model generated kind of set of numbers, a vector. 

[55:25 - 55:37] And the way the model generates these embeddings is that the words that have similar meaning are kind of clumped into the kind of the same part of the space.

[55:38 - 55:48]  Okay, so this is visually, it's sort of trying to show it here that you know, when you embed some of these. 

[55:49 - 56:00] kind of pieces of text like from to back airflow or workload shedding, you know, they kind of have embeddings that are close to each other. 

[56:01 - 56:01] Okay. 

[56:03 - 56:11] Now the thing to keep in mind, and this is really important, and again. 

[56:12 - 56:17] I actually have seen this happen a few times in. 

[56:17 - 56:28] you know production um or i should say in you know real world scenarios is that when you're using an embedding model. 

[56:29 - 56:32] to, you know, kind of embed your text. 

[56:33 - 56:40] If you change the model, you have to re embed everything and re index.

[56:40 - 56:53]  Okay, so you cannot just, you know, change the model, keep your old embeddings because these vectors that are generated are very, very closely tied to the model.

[56:54 - 56:59]  So as soon as you change the embedding model, You have to change all of these things.

[56:59 - 57:10]  You can't just change the model starting today and but use a different embedding model going forward and then not re-embedding everything else. 

[57:12 - 57:15] okay so now em. 

[57:16 - 57:18] as i mentioned in. 

[57:18 - 57:25] you know, um, production systems when you're dealing with semantic search, um. 

[57:25 - 57:31] The way that you know the search is done is using approximate nearest neighbor search.

[57:32 - 57:41]  Now this is kind of the sla is trying to show you that you know if you do a brute force search, meaning you know you're kind of um. 

[57:43 - 57:53] Looking at say every like comparing your query to every you know single embedded chunk to find the right chunk.

[57:54 - 57:57]  Um, that's just really not possible.

[57:57 - 58:04]  Okay, you you kind of see at the top 768 million, like that's the brute force. 

[58:05 - 58:17] But there are many kind of algorithms that exist that are these approximate nearest neighbor search that are much much faster.

[58:18 - 58:23]  And you essentially just give up a little bit of recall. 

[58:23 - 58:29] Um, for a lot more gain in, you know, latency essentially.

[58:30 - 58:33]  And here you see, uh, h and s w.

[58:33 - 58:47]  So this is, um, one of the very um i would say common um production great uh approximate nearest neighbor um. 

[58:48 - 59:01] search algorithms that the way it kind of works is that it has a graph, if you will, and it tries to sort of in each layer narrow down what it's searching for.

[59:03 - 59:04]  So this. 

[59:05 - 59:09] It's very common to see HNSW, and that's why it's mentioned here.

[59:11 - 59:17]  So the point being that, you know, you never want to use a brute force in practice.

[59:17 - 59:38]  And, you know, what you want to do, based on your use case, you know, you can look at different available ANNs and, you know, kind of look at the latency, recall, and sort of decide from there what is it that works the best for your use case. 

[59:41 - 59:41] Okay。

[59:43 - 59:44] No. 

[59:45 - 59:51] as i mentioned that when you index um let's say you know using. 

[59:52 - 59:56] any of the ANN methods, let's say HNSW or whatever.

[59:58 - 01:00:04]  If your documents change, you usually have to reindex things.

[01:00:04 - 01:00:11]  Now, I say usually because it really does depend on what is the algorithm you're using.

[01:00:12 - 01:00:19]  So some of the indexing algorithms don't necessarily require you to reindex everything. 

[01:00:20 - 01:00:22] when your document, every document changes.

[01:00:23 - 01:00:29]  But then there are some that, you know, they rely more on um, um. 

[01:00:29 - 01:00:40] I would say global properties when they index, they kind of look at the global properties of your database.

[01:00:41 - 01:00:45]  And for those, usually then you have to reindex everything.

[01:00:45 - 01:00:51]  But the point is that it's something you really need to be aware of.

[01:00:51 - 01:00:52]  Okay.

[01:00:52 - 01:00:55]  So for example, a very concrete case is. 

[01:00:56 - 01:01:04] you know amazon shopping right um they constantly get new um. 

[01:01:04 - 01:01:25] products they get new like um retailers adding you know uh their things uh so there's a lot or there are a lot of you know products that go away or retailers that drop off the platform so there's a lot of change and so. 

[01:01:25 - 01:01:31] You know, this, this re-indexing actually is, happens, uh, fairly frequently.

[01:01:31 - 01:01:38]  So it's not like you can say, oh, I'm gonna just wait for a whole week until I, you know, re-index.

[01:01:38 - 01:01:48]  Now, that's not to say that, you know, at Amazon scale or like Netflix or Google, any of those, they're not like obviously re-indexing everything.

[01:01:49 - 01:01:54]  They, they do kind of gradual re-indexing, but point being that it's. 

[01:01:54 - 01:01:59] something you have to do as soon as records change. 

[01:02:03 - 01:02:03] Okay.

[01:02:04 - 01:02:23]  Now, another thing that's really important is, you know, how you filter your chunks, the retrieve chunks when you're, you know, when your index basically is, or you're searching the index. 

[01:02:25 - 01:02:27] So here you kind of can see two things.

[01:02:28 - 01:02:32]  The first one is you retrieve and then you filter after.

[01:02:33 - 01:02:33]  Okay.

[01:02:34 - 01:02:47]  Now this is really not a good thing to do, obviously, because you can imagine that if you, you know, filter based on the access control. 

[01:02:48 - 01:02:58] After you retrieve, what if, you know, all the documents that came back are things that, you know, that person is not allowed to access?

[01:02:58 - 01:03:06]  Then basically you end up, you know, not having any document or here in the example, like two out of the three, you know, kind of drop off. 

[01:03:07 - 01:03:20] So that's why, you know, when you have these allow list or access control, which you pretty much always have, I cannot imagine a single production system that doesn't have it.

[01:03:21 - 01:03:35]  You always want to filter based on that, you know, allow list before you retrieve so that, you know, you make sure whatever you retrieve, you can use it and you don't throw it away. 

[01:03:36 - 01:03:43] so that's why a good practice is usually having that allow list in your search function.

[01:03:43 - 01:03:53]  so essentially, it's just kind of following your search function everywhere and it doesn't get forgotten somewhere. 

[01:03:54 - 01:04:03] Okay, now obviously, you know, there's a lot more to the security policy that we will look at in week 5.

[01:04:03 - 01:04:11]  But for now, like at least from a retrieval perspective, this is what you need to keep in mind. 

[01:04:17 - 01:04:20] hero now another thing is. 

[01:04:21 - 01:04:24] if you notice that um. 

[01:04:25 - 01:04:29] you know things are not working very well, you know, and. 

[01:04:29 - 01:04:36] the retrieving is happening, you're not getting maybe good results, like you know, you're not getting. 

[01:04:37 - 01:04:49] the result you thought like you put in a question, you don't get the right answer, or maybe 6 out of 10 times you don't get an answer, something like that. 

[01:04:51 - 01:04:57] you don't want to try a bigger model as the first strategy.

[01:04:57 - 01:05:09]  So the first thing you always want to do is to look at, you know, your chunking, the chunk size overlap, those things first.

[01:05:10 - 01:05:12]  Before you. 

[01:05:13 - 01:05:14] just jump to a bigger model. 

[01:05:15 - 01:05:26] Okay, because a lot of times the bigger model is not going to do anything if you know your data doesn't have to answer, right?

[01:05:26 - 01:05:29]  Like it's not going to solve the problem.

[01:05:30 - 01:05:39]  So I would say if you're kind of trying to debug like sort of the order you would go in is first of all, make sure the source exists.

[01:05:40 - 01:05:51]  that might be an obvious thing to say, but you know, when you're dealing with really, really large kind of databases, you don't always know if the source is there.

[01:05:52 - 01:05:52]  okay.

[01:05:54 - 01:05:56]  the other thing is to make sure that. 

[01:05:57 - 01:06:01] when the parsing happened, you didn't lose like important. 

[01:06:02 - 01:06:09] material, like the raw data didn't kind of get discarded in your mars.

[01:06:09 - 01:06:11]  Then the chunking comes in.

[01:06:11 - 01:06:18]  So, you know, you you want to make sure you have the right chunk size, uh, the right overlap.

[01:06:19 - 01:06:25]  Uh, then obviously, you know, the filtering, um, And so on.

[01:06:25 - 01:06:36]  So as you can see, there's a lot of stuff that you can do before you automatically jump into bringing in kind of a bigger model, bigger gun.

[01:06:36 - 01:06:36]  Okay.

[01:06:37 - 01:06:45]  And then another thing that's important when we are dealing with retrieval is that. 

[01:06:46 - 01:06:51] When you're looking at the metrics, try to look at recall at K.

[01:06:52 - 01:06:59]  That's kind of the right metric to look at and not so much about your answer accuracy.

[01:07:00 - 01:07:14]  Because the answer accuracy in our case from this AI assistant could potentially conflate like different things because there is more than just the retrieval. 

[01:07:14 - 01:07:16] That plays into your answer accuracy.

[01:07:17 - 01:07:25]  So that's why, like, when you're just evaluating the retrieval, a better metric to look at is the recall at k. 

[01:07:28 - 01:07:31] okay so you know the. 

[01:07:32 - 01:07:45] did part one and part two, which is, you know, bringing in kind of the enterprise knowledge, you know, how you bring it in, parsing, indexing, all of those things.

[01:07:46 - 01:07:52]  Now the question is, you know, this is sort of what happens between the indexing. 

[01:07:53 - 01:07:56] and you know the model um. 

[01:07:57 - 01:08:01] or essentially between retrieving something and the answer that gets generated.

[01:08:01 - 01:08:05]  This this is sort of that block, if you will. 

[01:08:09 - 01:08:09] So. 

[01:08:10 - 01:08:31] You know, that if you look at this code, which is again from our lab, in the rag dot pi, you sort of see the way the lab is building the prompt is essentially concatenating the chunks until it sort of runs out of chunks, okay?

[01:08:32 - 01:08:35]  And this is a terrible way of doing things. 

[01:08:35 - 01:08:50] um because you know you don't have any budget uh you don't have you know any instructions for the cases you know that what if the chunk doesn't contain the answer um. 

[01:08:51 - 01:09:00] And also, it sort of allows the model to inject from its own memory and send the answer, which is not a good thing.

[01:09:00 - 01:09:16]  'Cause in these cases, especially with, you know, the um ai assisted, you know, these agents, um, you really want to have the citation to the answers, because you're especially at enterprise level, right?

[01:09:16 - 01:09:18]  You're answering questions that. 

[01:09:19 - 01:09:25] if you get it wrong without citation, it opens you to legal action potential. 

[01:09:27 - 01:09:41] So, you know, that's why what you really want to do is to make sure that, you know, first of all, chunks that you're adding in have answer.

[01:09:42 - 01:09:50]  You have a budget, so you don't just keep adding things because at the end of the day, you're dealing with tokens, they cost money. 

[01:09:50 - 01:09:58] So here, for example, it's just visually showing you like how many tokens you've used, right?

[01:09:58 - 01:10:05]  So this could be a good thing to log so that you know you kind of have an idea of how much it's costing you.

[01:10:05 - 01:10:08]  And if there's something you can optimize. 

[01:10:08 - 01:10:25] Okay, so essentially kind of packing things, you know, the the retrieve chunks into the prompt that you give to your AI assistant is really important, okay? 

[01:10:29 - 01:10:29] Now. 

[01:10:31 - 01:10:39] This is a really interesting graph, and it's actually a paper that was published in 2023.

[01:10:41 - 01:10:51]  And so what they were trying to do was to measure this kind of loss in the middle result, and what it is kind of a. 

[01:10:52 - 01:11:16] high level is that what they showed is, you know, if you sort of have a lot of things, you know, in the prompt, essentially the model kind of loses its focus or attention for everything that's in the middle and it's mostly focusing on what's at the beginning of the prompt and. 

[01:11:16 - 01:11:19] At the very end of it, that that's essentially what it's saying.

[01:11:20 - 01:11:24]  And so and then you see this dotted red line.

[01:11:24 - 01:11:28]  This is a model that didn't have any rag.

[01:11:28 - 01:11:30]  Essentially was answering from memory.

[01:11:31 - 01:11:35]  So what this is really showing you is that, you know, at some point. 

[01:11:37 - 01:11:47] basically adding more kind of retrieved documents was actually making the model performance even worse than just answering from memory. 

[01:11:47 - 01:12:04] So this is still an issue, although, you know, if you keep track of what's going on in the field, obviously now the context window for these LLMs has become much, much larger.

[01:12:04 - 01:12:12]  So, you know, this curve, if you redo it, might be a little less dipped, maybe flatter, but. 

[01:12:13 - 01:12:18] It the bigger context window hasn't gotten rid of this issue.

[01:12:18 - 01:12:18]  Okay.

[01:12:19 - 01:12:33]  And also this is kind of interesting because it actually explains this evaluation result that I don't know if you've seen it, but sometimes, you know, if you're looking. 

[01:12:33 - 01:12:35] you know, you're retrieving documents.

[01:12:35 - 01:12:46]  you, when you look at, you know, you're evaluating, you see that the more documents you retrieve, your answer quality actually goes lower.

[01:12:46 - 01:12:54]  so that's basically because of this, essentially what's happening is the model is kind of. 

[01:12:55 - 01:13:00] losing focus, if you will, and it's not really paying any attention to what's in the middle.

[01:13:01 - 01:13:18]  Another thing that's also very interesting, and I don't have it here, but I do want to mention it, is for anyone who has played with prompts, you most likely have noticed that the order of things that you put in the prompt does make a difference. 

[01:13:19 - 01:13:38] So even if what's in the prompt doesn't change, like you have your system, I don't know, like the chunks, instruction, whatever, as soon as you change the order of, you know, things in the prompt, a lot of times the answers from the em do change.

[01:13:38 - 01:13:43]  So there is this kind of sensitivity, order sensitivity in the prompt. 

[01:13:44 - 01:13:49] em so that's also really important in em. 

[01:13:49 - 01:13:55] production systems and I'm saying this actually from personal experience that you know. 

[01:13:57 - 01:14:00] for one of the things that we were doing um. 

[01:14:02 - 01:14:09] Essentially, we had, you know, my team had built a prompt that was doing amazing, like when we were doing our own testing.

[01:14:09 - 01:14:21]  And so anyways, we we gave the prompt to, you know, our ML engineers so that they could, you know, put it on, you know, uh GPUs in production.

[01:14:21 - 01:14:46]  And lo and behold, that, you know, accuracy drop that I was telling you, um, did happen, and it took a lot of actually debugging until we realized that the ML engineer had taken the exact same prompt, except they had just shuffled things around to make it, you know, more kind of you know, compact or. 

[01:14:47 - 01:14:54] You know, more optimized and just that shuffling had really thrown everything off.

[01:14:54 - 01:15:00]  So the answers had become things that we had not seen ourselves.

[01:15:01 - 01:15:06]  So these are real problems that do happen, especially with prompts. 

[01:15:07 - 01:15:10] So it's really important to keep track of the order.

[01:15:10 - 01:15:25]  Like, you know, if you're saving your prompt versions and whatnot, like make a note of exactly what you had in there so that at least you can go back and work out if there's a bug, why it's happened. 

[01:15:28 - 01:15:31] okay, so now we are kind of. 

[01:15:31 - 01:15:45] Transitioning, you know, from how we pack these retrieved chunks or evidence to how do we actually improve things more, okay?

[01:15:46 - 01:15:53]  And what I mean by that is, as I mentioned, you know, you can have keyword search that kind of, you know, gets some results.

[01:15:54 - 01:15:57]  You can have semantic search, so that's, you know, the. 

[01:15:57 - 01:16:03] focuses more on the meaning em and sometimes. 

[01:16:04 - 01:16:09] Like in this example, um, what happens is that, you know. 

[01:16:11 - 01:16:28] You you get some documents back, but you know the kind of the score, if you will, that you get for how good that document is, is not actually reflecting how good the answer will be.

[01:16:28 - 01:16:29]  Okay. 

[01:16:30 - 01:16:30] And. 

[01:16:31 - 01:16:33] to try and. 

[01:16:34 - 01:16:41] kind of improve what you're getting and improve this sort of scoring and ranking. 

[01:16:42 - 01:16:48] There are things that you can do, which is essentially hybrid.

[01:16:49 - 01:16:54]  I would say hybrid search slash ranking, re-ranking kind of steps.

[01:16:55 - 01:16:58]  And this is very typical in production systems.

[01:16:58 - 01:17:05]  I'm sure if you've worked on these kinds of things, you definitely have seen this combination. 

[01:17:06 - 01:17:16] A lot of times you have, you know, documents that are retrieved using the keyword search like bm25.

[01:17:16 - 01:17:23]  You have documents that come through your approximate nearest neighbor search, similarity search.

[01:17:23 - 01:17:27]  And then, you know, there is this kind of. 

[01:17:28 - 01:17:40] method that you can essentially combine these, you know, the results into a single kind of ranked list.

[01:17:40 - 01:17:47]  So that, you know, method is essentially this kind of um. 

[01:17:48 - 01:17:52] ranking, it's called uh reciprocal rank fusion.

[01:17:53 - 01:17:59]  Um and uh the people that came up with it, this was a paper in 2009.

[01:17:59 - 01:18:11]  But essentially what it does, it gives you a way to combine, you know, different the results from different essentially search algorithms into one list. 

[01:18:12 - 01:18:13] Now. 

[01:18:15 - 01:18:17] ses once you have that.

[01:18:17 - 01:18:23]  so let's say, you know, you're starting from like your. 

[01:18:24 - 01:18:30] data set or not data set, but the vector database, let's say has 1 million chunks, okay?

[01:18:31 - 01:18:39]  And let's say you, you know, kind of run your hybrid search and you get the top 50, okay?

[01:18:39 - 01:18:47]  So that's kind of a, that's a quick version, like you do bm25 and your uh ANN sort of. 

[01:18:48 - 01:18:54] In parallel, then you pick the top 50 documents or chunks essentially from that.

[01:18:55 - 01:18:59]  And then from that point, you can actually do more re-ranking.

[01:19:00 - 01:19:08]  So it's very common actually to have like two or even three stages of re-ranking.

[01:19:09 - 01:19:11]  And then at each step. 

[01:19:11 - 01:19:18] the ranking algorithm or method that gets used becomes more and more complex.

[01:19:18 - 01:19:23]  so what that means is if you look on the right hand side, it says by encoder.

[01:19:23 - 01:19:32]  that's one of the ranking methods that essentially what it does is it just uses that embedding model that i was. 

[01:19:32 - 01:19:54] discussing earlier to you know create an embedding for your query and the chunk and then it compares those two using uh similarity score now that's you know that does a decent job but you know uh it's pretty fast that's why you usually use it you know kind of. 

[01:19:54 - 01:19:57] say at the first stage um. 

[01:19:58 - 01:20:06] For retrieval or ranking, but then the cross encoder is more complex.

[01:20:06 - 01:20:08]  The model is more complex.

[01:20:08 - 01:20:13]  It could take longer to run, but it has better accuracy.

[01:20:13 - 01:20:17]  So that's why it could be then used on the second stage.

[01:20:17 - 01:20:19]  Like you see, it says, re rank the top five. 

[01:20:19 - 01:20:29] Okay, so essentially like, you know, as you have less and less chunks to rerank, you can afford to have more complex methods.

[01:20:29 - 01:20:35]  And again, this kind of having this kind of a funnel is very common in practice. 

[01:20:39 - 01:20:39] Okay. 

[01:20:41 - 01:20:48] So this is essentially showing you, you know, the kind of the full hybrid retrieval in code.

[01:20:48 - 01:20:54]  So what we discussed was first, you want to filter based on the access.

[01:20:55 - 01:21:01]  So here you can see we do the filtering first, then we have, you know, the dense retrieval.

[01:21:01 - 01:21:03]  So we are. 

[01:21:03 - 01:21:08] You know, running our embedding model on the query or the question that came in.

[01:21:09 - 01:21:13]  Then we have the lexical search or keyword search, bm25.

[01:21:14 - 01:21:18]  We fuse those using this reciprocal rank fusion.

[01:21:19 - 01:21:24]  And then from there, we kind of do runner, rerank, or do a reranking.

[01:21:24 - 01:21:29]  And as I said, you could even potentially have another step. 

[01:21:29 - 01:21:31] Another reranking step.

[01:21:31 - 01:21:35]  Like for example, a lot of times when you have personalization, right?

[01:21:36 - 01:21:45]  That personalization can happen at the very last like stage, like say after the three ranking, you may want to inject in some personalization in there. 

[01:21:46 - 01:21:53] so essentially this this kind of shows you all the steps that um we discussed. 

[01:21:57 - 01:21:57] em. 

[01:21:59 - 01:22:16] all right, so now you know that we kind of have everything we can go into discussing the wonderful failure modes that can happen and you know how. 

[01:22:16 - 01:22:18] can you kind of account for it? 

[01:22:20 - 01:22:34] Or not that you can necessarily account for things, but even when things are kind of happening on a happy path, there are still these kind of failures that can happen and you want to be aware of them.

[01:22:35 - 01:22:36]  Let's just say. 

[01:22:38 - 01:22:48] Okay, so this is kind of an illustrative example, but it it's one that could very realistically happen.

[01:22:49 - 01:22:59]  So, you know, let's say that the policy got updated um I don't like a sun, say march 12.

[01:23:00 - 01:23:11] And someone on March 28 is asking about the PTO days, and the model is still answering based on, you know, the older document.

[01:23:11 - 01:23:12]  Okay.

[01:23:12 - 01:23:17]  So, you know, then the question is, well, why is this happening? 

[01:23:18 - 01:23:30] And... If we look, we can see that well, it happened because essentially the ingestion pipeline was failing a few days before this change even happened, right?

[01:23:31 - 01:23:38]  Now, if you're not keeping track of, you know, your ingestion pipeline, right?

[01:23:38 - 01:23:47]  If you're not logging things, like if you're not doing a health check, health monitor, this can basically em. 

[01:23:47 - 01:23:50] fail without anybody noticing it.

[01:23:51 - 01:23:56]  And the only time it, you know, anybody notices it is when the answer is wrong.

[01:23:56 - 01:24:03]  Or for that matter, you wouldn't even notice it because somebody is asking about the policy, they get an answer.

[01:24:03 - 01:24:06]  It's only after like, you know, they. 

[01:24:07 - 01:24:10] maybe go over their budget or whatever that they may become aware.

[01:24:11 - 01:24:24]  Okay, so it's really important to, you know, have this monitoring, the health monitoring of your ingestion pipeline and. 

[01:24:24 - 01:24:43] you know, as soon as something happens, or if you see even potentially having, you know, just a very simple kind of evaluation data set, like a bunch of realistic questions that, you know, should. 

[01:24:43 - 01:24:45] Like for example, this pto thing, right?

[01:24:46 - 01:24:47]  Let's just take that as an example.

[01:24:48 - 01:24:58]  You may have this along with a few other policy questions in your evaluation data set and maybe every day just have a quick run. 

[01:24:59 - 01:25:05] To see if the answers are like reflecting the latest documents.

[01:25:05 - 01:25:18]  And so, you know, aside from logs that you should look at, you can also have this kind of evaluation set that you can keep track of the accuracy of the answers over time. 

[01:25:25 - 01:25:25] Okay. 

[01:25:27 - 01:25:30] so you know this obviously um. 

[01:25:31 - 01:25:36] I already discussed why it's kind of giving the wrong answer.

[01:25:36 - 01:25:42]  So now, you know, the fixes are sort of on the right hand side, right? 

[01:25:43 - 01:25:54] The first thing is, as soon as something goes wrong with the jobs, you know, you must have an alert and kind of make sure that. 

[01:25:55 - 01:26:00] you know, there's at least some alarm is raised, um. 

[01:26:01 - 01:26:10] And a lot of times, you know, you do have these monitoring kind of in place, or you should have it at least in production. 

[01:26:11 - 01:26:23] And the second thing is, you know, we want to or we need to store the version and the updated at timestamps for each chunk.

[01:26:23 - 01:26:33]  So if you remember earlier, when I was showing you what metadata to keep for the chunks, I mentioned that these two were missing in that example.

[01:26:33 - 01:26:35]  So you want to. 

[01:26:35 - 01:26:52] You know, keep track of those so that this kind of allows, you know, the retrieval and the filtering and everything to sort of prioritize using the latest, if you will, of the document version. 

[01:26:54 - 01:27:08] And then, you know, um, as soon as a model changes, if you're embedding model changes, making sure that you re embed all the chunks and then obviously rerun your indexing on top of that. 

[01:27:09 - 01:27:10] so that everything is fresh. 

[01:27:15 - 01:27:39] Okay, now let's look at another kind of failure or silent failure, I should say, that could happen in production, especially when you know we're dealing with you know these chunks and kind of you know having our AI assistant using these chunks to give an answer is if. 

[01:27:39 - 01:27:56] Like for example, here, what's happening is that you see like you kind of hit the budget for, you know, concatenating these chunks and pretty much after that everything was cut off.

[01:27:57 - 01:27:57]  Okay.

[01:27:58 - 01:27:58]  So. 

[01:27:59 - 01:28:11] That's why, like, one of the things you want to do is to make sure that you pretty much never cut in the middle of a chunk, even if you have hit the budget.

[01:28:12 - 01:28:24]  Or if it happens, maybe having something in the answer that says this is incomplete chunk or incomplete answer so that the user is aware of it. 

[01:28:24 - 01:28:40] Um, because like here, although this is a made up example, you can see it could happen that, you know, you cut off parts of this, you know, chunk that had the answer and the person is asking, well, the thermal alarm, you know, um. 

[01:28:41 - 01:29:07] for five plus minutes has been going on like what do we do and it says page on call hardware right and this might not be the full answer it just looks that way so you end up like paging someone when you shouldn't okay so that's why it's really important to have kind of this explicit logging and also even like having warning on your. 

[01:29:07 - 01:29:15] ah you I when things get chopped off because you you have a cap on the budget for example. 

[01:29:19 - 01:29:19] Okay.

[01:29:20 - 01:29:27]  Now, let's say we have a really good baseline retrieval.

[01:29:29 - 01:29:40]  But let's say there's this question that says, which incidents hit rags covered by, yes, 4421.

[01:29:40 - 01:29:41]  Okay. 

[01:29:42 - 01:29:42] Now. 

[01:29:44 - 01:29:52] You can imagine that although this question is really reasonable, the answer is not in a single document.

[01:29:53 - 01:29:53]  Okay.

[01:29:54 - 01:29:56]  And this happens very frequently.

[01:29:57 - 01:30:17]  So the way usually you can deal with things like this is essentially building a graph or having a graph that, you know, has these entities and relationships and you know you can kind of traverse this graph to get to an answer. 

[01:30:18 - 01:30:25] so one of the examples is um microsoft's graphrag um they. 

[01:30:26 - 01:30:28] put this out in 2024.

[01:30:28 - 01:30:39]  And it essentially, you know, builds these relationships or graphs by extracting the, you know, entities and relations out of your documents.

[01:30:40 - 01:30:48]  Now, graphs are great because, as you can see, they allow you to kind of find. 

[01:30:49 - 01:31:00] overarching teams, if you will, or connections that you know you wouldn't necessarily see just looking at individual documents if you're retrieving them.

[01:31:00 - 01:31:09]  But they also are very expensive to build usually, and you also need to maintain them, right?

[01:31:09 - 01:31:13]  Because as soon as the documents change or. 

[01:31:13 - 01:31:16] something happens, these graphs are going to change.

[01:31:16 - 01:31:17]  so. 

[01:31:18 - 01:31:22] Although they are great to have, they shouldn't be your step one.

[01:31:23 - 01:31:35]  So if I would only add it in if you see a huge uplift in like say the answer quality and everything. 

[01:31:36 - 01:31:43] in your system that would justify essentially the additional cost and all of the upkeep that you need to have.

[01:31:43 - 01:31:51]  Because what happens is that the graph, like graphrag, is now its own data pipeline.

[01:31:52 - 01:32:00]  So you're going to have your pipeline like essentially for your, you know, retrieval, the regular rag, if you will. 

[01:32:00 - 01:32:01] And then you have the graphrag.

[01:32:01 - 01:32:07]  So everything is now twice the cost and upkeep.

[01:32:07 - 01:32:12]  So it really has to justify its existence, basically. 

[01:32:15 - 01:32:18] Okay, so now em. 

[01:32:18 - 01:32:23] moving to the fourth part of the lecture.

[01:32:23 - 01:32:33]  so now we are moving essentially from all the indexing and details to the model. 

[01:32:33 - 01:32:46] forte and you will see why this is important because as you know, I discussed essentially you're gonna have a model for embedding, you know, the retrieval, all of these things include models, right?

[01:32:46 - 01:32:55]  So essentially being able to track your experiments and you know, the evidence, all of those things become important. 

[01:32:59 - 01:33:03] okay, so we'll see this actually in the um. 

[01:33:04 - 01:33:15] lab walkthrough, um, but basically, let's say you know you want to experiment with different chunk sizes, right? 

[01:33:16 - 01:33:17] and see which one is better.

[01:33:17 - 01:33:22]  So let's say we have a 200 chunk size and 400.

[01:33:22 - 01:33:36]  Okay, now just looking at these metrics that we have here, you're not going to be able to differentiate which one of these two chunks is doing a better job, right?

[01:33:37 - 01:33:40]  The recall at three is the same. 

[01:33:40 - 01:33:50] you know, uh, everything else looks the same except the chunk size, so just by itself, it's going to be really hard to. 

[01:33:51 - 01:33:56] answer which one of these two chunk sizes is better, okay?

[01:33:56 - 01:34:06]  which essentially motivates, you know, why we need to have proper experiment tracking and logging, okay?

[01:34:06 - 01:34:11]  because just the single metric by itself is not helping.

[01:34:11 - 01:34:14]  so other things that, you know, we. 

[01:34:14 - 01:34:31] Essentially need to track with these is like, you know, having the latency, the index size, say the answer quality, maybe even having failure examples across a typical or representative evaluation data ses.

[01:34:32 - 01:34:38]  Okay, so all of these things could be part of your experiment tracking that we don't have here. 

[01:34:44 - 01:34:46] Okay, so. 

[01:34:47 - 01:34:51] one thing to do and um. 

[01:34:52 - 01:34:56] I'm gonna actually tell you this from my own experience.

[01:34:57 - 01:35:09]  You would think that experiment tracking should be very like, you know, kind of common, well established, you know, at really big companies.

[01:35:11 - 01:35:13]  But at least at my. 

[01:35:14 - 01:35:16] previous job at amazon. 

[01:35:17 - 01:35:24] um you know when I joined the new team um and I was asking about um. 

[01:35:25 - 01:35:38] You know, like some information about the latest model that was developed, like what data set they had used, when was that data set last updated, like a bunch of questions I was asking.

[01:35:39 - 01:35:53]  And I was told, oh, X X X, let's say, tom developed the model and actually he's on vacation for the next week.

[01:35:53 - 01:35:55]  So we don't know the answers.

[01:35:55 - 01:35:59]  Let's just wait till thomas back from vacation will tell you.

[01:35:59 - 01:36:00]  And. 

[01:36:01 - 01:36:05] I I honestly thought at the beginning this was a joke.

[01:36:05 - 01:36:20]  And like, how could you say that like one person is running things and they actually like their memory essentially or their laptop is kind of what's keeping track of the experiments and things that will run. 

[01:36:20 - 01:36:27] Um, but to my kind of horror, that actually was the case.

[01:36:27 - 01:36:32]  Um, so you know, I kind of. 

[01:36:33 - 01:36:51] took it upon myself to complain enough and try to convince like a few people to at least try and bring in some you know um platform to track the experiments now um. 

[01:36:52 - 01:36:55] Obviously, in this day and age, there are many different options.

[01:36:57 - 01:37:02]  The one we ended up using, and it was fairly simple to set up, was uml flow.

[01:37:02 - 01:37:03]  It's open source.

[01:37:03 - 01:37:08]  It's kind of pretty clean, I would say, to use. 

[01:37:09 - 01:37:22] And so, you know, what it does for you here on the right hand side, you can kind of see, like, you know, you run different experiments and it's sort of keeping track of a lot of different things for you.

[01:37:23 - 01:37:29]  That, you know, then helps you if you want to go back and kind of. 

[01:37:30 - 01:37:44] See what perform better or like you know what happened when I tried x y and z, you're able to pull it out from this okay now um. 

[01:37:45 - 01:37:47] Kind of other alternatives to uml flow.

[01:37:47 - 01:37:52]  There are actually a lot and each one has its own obviously pros and cons.

[01:37:52 - 01:37:57]  You have to decide based on your use case, but there's weights and biases.

[01:37:57 - 01:38:02]  I think there's neptune, comment, ml, clear ml and so on.

[01:38:02 - 01:38:02]  So. 

[01:38:03 - 01:38:06] Um, m l flow isn't the only option.

[01:38:06 - 01:38:11]  It's just one that I have personally been exposed to. 

[01:38:14 - 01:38:17] okay now um. 

[01:38:18 - 01:38:41] Another thing that MLflow comes with is this model registry, which is very, very important because, you know, in the same story that I was telling you about keeping track of experiments, for a while we also had issues with trying to figure out which one of the models. 

[01:38:42 - 01:38:47] was the right one that should go into production, like which is the latest model.

[01:38:48 - 01:38:57]  And I always joke about this because I don't know if you've ever done this, like you know people in the. 

[01:38:57 - 01:39:04] Good old times when they would change some code, they would like put underscore O R G as this is the original file.

[01:39:04 - 01:39:09]  And then like somebody else would change it, and then there was another underscore O R G.

[01:39:09 - 01:39:15]  So it's like depending on how many underscore O R G's you had, you could figure out what the version of the file was, right?

[01:39:16 - 01:39:19]  And sometimes the same thing happens with model versions.

[01:39:19 - 01:39:25]  It's like V six, V six underscore one, V six underscore one point one.

[01:39:25 - 01:39:28]  Like and it it's almost like you at some point you don't even know.

[01:39:28 - 01:39:30]  Sometimes there's a time stamp with it.

[01:39:30 - 01:39:31]  Sometimes there isn't.

[01:39:31 - 01:39:31]  And it's. 

[01:39:32 - 01:39:36] At that point, you don't even know which model it is.

[01:39:36 - 01:39:41]  That is like the right one that should be staged for production.

[01:39:41 - 01:39:45]  So that's why this model register is really important. 

[01:39:46 - 01:39:48] and it, you know, is part of ML flow.

[01:39:49 - 01:39:50]  So, you know, you have it.

[01:39:51 - 01:40:07]  Now, once you are at that stage, you know, you have a candidate, you always have to kind of run the model through some of the evaluations, okay?

[01:40:08 - 01:40:15]  and most of the times you have more than just one evaluation data set or whatever the tests may be.

[01:40:16 - 01:40:20]  so there's usually a whole slew of things that. 

[01:40:20 - 01:40:31] You run and then based on the result, you know, the model owner decides, yes, this is good, thumbs up, it should go into production or it shouldn't.

[01:40:31 - 01:40:47]  Now the other nice thing about having this, you know, model registry is that if something happens in production, you have a way to kind of fall back and roll back to you know the previous working version.

[01:40:47 - 01:40:55]  so you are not kind of left in the cold, if you will, without anything to fall back on. 

[01:40:58 - 01:41:08] Okay, so now, you know, that we have our experiment tracking, you know, set up and kind of the logging infrastructure in place.

[01:41:10 - 01:41:16]  The next question is, you know, since we're dealing with models, how do we actually. 

[01:41:17 - 01:41:22] tune a lot of these hyper parameters and. 

[01:41:23 - 01:41:46] Just to kind of explain it in case anyone is not familiar with what hyperparameters are in machine learning algorithms models, you have kind of the parameters that when the model is trained, you find those optimal values through training. 

[01:41:47 - 01:41:53] And the models also have these other parameters, parameters called hyperparameters.

[01:41:54 - 01:42:01]  And those are things that you need to have before you even train the model.

[01:42:02 - 01:42:02]  Okay.

[01:42:02 - 01:42:12]  So because those hyperparameters need to be provided as part of the model before you train it. 

[01:42:14 - 01:42:21] you know, and as a modeler, you don't always know what the right type of parameter is like, you know, for. 

[01:42:22 - 01:42:29] Anyone who has trained a machine learning algorithm like deep learning, you have heard of learning rate, right?

[01:42:29 - 01:42:30]  That's a hyper parameter.

[01:42:31 - 01:42:35]  And a lot of times you don't know what the right learning rate should be.

[01:42:35 - 01:42:47]  So that's why there is this phase of hyper parameter tuning, meaning you want to have a kind of a systematic way of searching for the best. 

[01:42:47 - 01:42:54] configuration or combination of these hyper parameters, so you can think of them actually like a configuration setting.

[01:42:55 - 01:42:57]  okay now. 

[01:42:58 - 01:43:21] a very typical way of doing this that you know people do is called grid search and that literally what it means is you're like as you can see on a grid trying every kind of like number on that grid okay so you can see that even if you have say six. 

[01:43:21 - 01:43:30] hyperparameters in your model, which is a very kind of typical number to have with, you know, these neural networks.

[01:43:31 - 01:43:35]  And let's say each one of those can take five values, okay?

[01:43:36 - 01:43:43]  You are going to end up, if you want to try this grid search, you end up with way too many combinations to run.

[01:43:44 - 01:43:47]  And realistically, it's not possible. 

[01:43:48 - 01:43:48] So. 

[01:43:49 - 01:43:55] A better way of doing this is doing kind of a random search.

[01:43:55 - 01:44:03]  Okay, so that random search essentially tries to break that great search and kind of sample the more. 

[01:44:04 - 01:44:06] probable better configurations.

[01:44:07 - 01:44:17]  Okay, so you can see like, you know, with random search, you kind of really cut down on the number of runs you have to do. 

[01:44:18 - 01:44:19] Now. 

[01:44:20 - 01:44:29] obviously, the first question to that comes to anyone's mind is, well, random search is not the best thing.

[01:44:29 - 01:44:30]  is there something better?

[01:44:30 - 01:44:34]  so something between a grid search and a random search and answers.

[01:44:34 - 01:44:37]  yes, there are essentially these. 

[01:44:38 - 01:44:43] Quote unquote smarter hyper parameter tuning algorithms.

[01:44:44 - 01:44:50]  I've just put one of them here, but there are a lot of different. 

[01:44:51 - 01:44:54] versions you can try and em. 

[01:44:55 - 01:45:11] Optuna that what you see here, Optuna is essentially a Python library that has all of these, you know, kind of smart hyperparameter tuning methods that you can use.

[01:45:11 - 01:45:16]  So here, for example, you know, it's showing you one. 

[01:45:17 - 01:45:27] an example of such kind of algorithm and the way the algorithm kind of works is in sort of two ways.

[01:45:27 - 01:45:31]  It stops, you know, the runs or the trials that are not successful.

[01:45:31 - 01:45:41]  It kind of stops those early and, you know, it also has this kind of sampling that tries to sample. 

[01:45:42 - 01:45:50] In the parts of the space that is more likely to give you better results. 

[01:45:50 - 01:45:58] I would say don't worry about like you know all the details because it's it's really like. 

[01:45:59 - 01:46:05] beyond a lot of practitioners scope to understand all the nuances of these things.

[01:46:07 - 01:46:17]  Just like any other algorithm, like, you know, if you want to use these smarter hyperparameter tuning methods, just go. 

[01:46:18 - 01:46:32] to optuna or you know other libraries and kind of look at what's available and what is maybe the most used method that people like you see use in um. 

[01:46:34 - 01:46:42] say papers that get published or like get hubs if somebody has it and kind of go from there. 

[01:46:44 - 01:46:45] Okay, right.

[01:46:45 - 01:46:56]  So now that we kind of discussed, you know, this hyper parameter tuning, em, when we are, you know, talking about models. 

[01:46:56 - 01:47:02] um the next thing is distributed training and. 

[01:47:03 - 01:47:16] I'm gonna just open this as kind of section by saying this is a very, very, very high level, just kind of introduction discussion of distributed training.

[01:47:17 - 01:47:26]  If you have ever dealt with it, you know, it's a whole like area, like, you know, you can get a PhD in it.

[01:47:26 - 01:47:34]  Um, And you know, like you have people that just essentially make a living out of doing this properly.

[01:47:35 - 01:47:40]  So and I'm not even claiming that I'm one of those people.

[01:47:41 - 01:47:45]  So you know, kind of this is more for. 

[01:47:45 - 01:47:49] a high level understanding of em you know what. 

[01:47:50 - 01:47:55] can be done, you know, when you're talking about distributed training and when you have gpus and so on. 

[01:47:57 - 01:47:59] So, you know. 

[01:48:00 - 01:48:14] The thing that at least one of the methods and kind of the simpler one to start with when you're talking about distributed training is starting with data parallel training.

[01:48:15 - 01:48:19]  And it's pretty simple conceptually.

[01:48:20 - 01:48:24]  What you're doing essentially, you copy the model. 

[01:48:25 - 01:48:30] the whole entire model on each gpu that you have.

[01:48:30 - 01:48:31]  so let's say here we have four of them.

[01:48:32 - 01:48:43]  you copy the model on all four gpus and then your data essentially is batched and sent to each gpu.

[01:48:44 - 01:48:44]  okay. 

[01:48:45 - 01:48:46] and so. 

[01:48:46 - 01:49:01] You know, each GPU essentially runs the data through the model and then before, you know, the you need to take kind of the optimization step in your training.

[01:49:01 - 01:49:05]  Like, you know, when you're doing a training loop, you have this optimization step.

[01:49:06 - 01:49:11]  Before that happens, all the GPUs have to kind of combine. 

[01:49:11 - 01:49:23] you know, whatever they worked on, um, like their results, they kind of combine it and uh, then, you know, it goes through the next.

[01:49:23 - 01:49:24]  okay?

[01:49:24 - 01:49:46]  and on the right hand side, you kind of see this, um, you know, in code, um, you see that it says, you know, um, In it process group and ccl and what does and ccl is it's just really this communication primitive.

[01:49:46 - 01:49:53]  So you can think of it as like it's a protocol for these gpus to kind of. 

[01:49:53 - 01:49:58] communicate with each other, like when they have to communicate these uh gradient steps.

[01:49:58 - 01:50:02]  Essentially, that uh is what they use.

[01:50:03 - 01:50:03]  Okay.

[01:50:03 - 01:50:07]  And so this is like a PyTorch implementation.

[01:50:07 - 01:50:11]  So, you know, it says, it's saying you're using distributed training.

[01:50:11 - 01:50:15]  This ddp is data distributed. 

[01:50:15 - 01:50:17] You know, parallelization.

[01:50:18 - 01:50:25]  Um, and then it's saying, okay, send the models to each GPU that we have.

[01:50:25 - 01:50:36]  And then, you know, we have the sampler because essentially you want to always have the sampling to make sure that your data is properly shuffled. 

[01:50:37 - 01:50:44] before it goes to each gpu, and then we have our data loader, which we saw earlier as well. 

[01:50:46 - 01:50:49] And these are all essentially in pytorch.

[01:50:50 - 01:51:03]  There's if you've used it, you already know pytorch has all of these kind of parallelization or parallelism methods and libraries. 

[01:51:04 - 01:51:06] that you can use essentially. 

[01:51:09 - 01:51:15] Okay, now the next question is, well, what if the model doesn't fit on the GPU?

[01:51:15 - 01:51:23]  And that's actually a very realistic scenario with, you know, the lld being as large as they are these days.

[01:51:24 - 01:51:28]  Most of the time, you know, the model doesn't fit on a single GPU. 

[01:51:29 - 01:51:31] So what do we do?

[01:51:33 - 01:51:35]  There are a couple of options.

[01:51:35 - 01:51:42]  The first one that's shown on top is called tensor parallelism or tensor parallel.

[01:51:43 - 01:51:57]  And what that does essentially, it's instead of, you know, splitting, you know, the kind of the batch data.

[01:51:57 - 01:52:04]  what we are splitting is these individual weight matrices.

[01:52:04 - 01:52:11]  so, you know, the everything in gpus is about matrices.

[01:52:12 - 01:52:14]  okay, so tensor is really a matrix.

[01:52:14 - 01:52:15]  think of it. 

[01:52:15 - 01:52:21] and so you know these your model parameters essentially. 

[01:52:22 - 01:52:27] come into the picture as these huge matrices.

[01:52:27 - 01:52:28]  Think of it like that.

[01:52:29 - 01:52:44]  So essentially, tensor parallelism is just saying that, you know, we are splitting these huge weight matrices from the model, you know, like we are going to make them smaller, kind of. 

[01:52:45 - 01:52:45] um. 

[01:52:46 - 01:52:54] like individual weight matrices, like for each part of the architecture, and then we put those on the gpus.

[01:52:54 - 01:53:10]  so we haven't really discussed transformers, but if you're familiar with transformers, you know there's the attention head in a transformer in the architecture, and then there are these, you know, kind of. 

[01:53:11 - 01:53:13] Fully connected layers.

[01:53:13 - 01:53:27]  Okay, so one way you can think of this tensor parallel is like, you know, taking the weight matrix for the attention head on one GPU and then for the fully connected layer on another GPU.

[01:53:27 - 01:53:29]  Sort of think of it that way. 

[01:53:30 - 01:53:37] the second option is what you see at the bottom, which is essentially pipeline power. 

[01:53:37 - 01:53:38] parliament. 

[01:53:40 - 01:53:48] and here what we are essentially doing, we are kind of ah splitting the model um. 

[01:53:49 - 01:53:51] sort of sequentially.

[01:53:51 - 01:54:09]  So instead of putting the weight matrices of different components on different GPUs, we are saying, okay, like for example, the first four layers go on the first GPU, the next four layers go on second one, and so on. 

[01:54:09 - 01:54:31] so what you see here, you know, at the bottom, like the f1, f2, f3, f4,If you are familiar with, you know, neural networks and the training phase for them, it essentially goes through what's called the forward pass and then a back propagation.

[01:54:31 - 01:54:34]  So that kind of loop is the training.

[01:54:35 - 01:54:35]  Okay. 

[01:54:36 - 01:54:45] And so what you see here is saying, okay, you put the first four, you do the forward pass on the second one, then you have the next GPU, next, next.

[01:54:45 - 01:54:51]  And then, you know, you have the backward passes on those four.

[01:54:52 - 01:55:01]  Now, one thing to kind of notice here is that like those gray shaded areas, those are when the. 

[01:55:02 - 01:55:11] GPUs are idle because they're kind of waiting for things to come, you know, um, from other GPUs, for example.

[01:55:11 - 01:55:17]  And that's what's called, you know, if you've heard of this, it's called GPU bubble.

[01:55:18 - 01:55:28]  Uh, so it's essentially like these kind of gaps, the idle gaps that uh you end up getting when you have these AI workloads. 

[01:55:29 - 01:55:29] Okay.

[01:55:30 - 01:55:33]  And there are different ways.

[01:55:33 - 01:55:39]  In fact, there are many ways that people, you know, deal with these.

[01:55:39 - 01:55:44]  And it's, it's a, like, you know, there's a lot.

[01:55:45 - 01:55:58]  Let's just say, you know, if you ever find yourself having to deal with this, you know, you should just kind of go and look at what is the. 

[01:55:59 - 01:56:26] kind of best options you have um because you know there are like it could be that the batch sizing you can change the batch size you know there's like the communication you can uh like the communication between the uh GPUs there are like ways to kind of overlap the work uh there's like things that you can do with the kernel so there's a lot of. 

[01:56:26 - 01:56:27] things that. 

[01:56:28 - 01:56:33] one can do to kind of um at least as much as. 

[01:56:34 - 01:56:37] possible get rid of these uh idle times. 

[01:56:38 - 01:56:39] Okay. 

[01:56:40 - 01:56:48] now another thing that you kind of want to keep in mind is that um. 

[01:56:49 - 01:56:58] If you add more gpus to your setup, it doesn't mean you get that much faster.

[01:56:59 - 01:57:03]  So here the examples kind of showing you that, you know, if you add. 

[01:57:04 - 01:57:24] uh eight you know gpus to something it doesn't mean you're eight times faster okay realistically you are maybe eighteen times faster so the question is well what happened between you know what you thought you're getting and what you're realistically getting. 

[01:57:25 - 01:57:38] And it shouldn't come as surprise that there is, you know, a lot of it goes into the communication overhead, obviously, because when you have multiple GPU's, you have all this communication that has to happen. 

[01:57:39 - 01:57:40] between them.

[01:57:40 - 01:57:47]  so, you know, that over a head by itself can, you know, cause a lot of delays.

[01:57:47 - 01:57:48]  okay.

[01:57:49 - 01:57:52]  um, so, you know, that's. 

[01:57:53 - 01:58:03] Again, there are different methods that you can try to use to help, you know, speed things up a bit.

[01:58:04 - 01:58:16]  So, you know, here on the right hand side, below the graph, you kind of see some of these, like, you know, maybe using faster interconnects, you know, trying to overlap. 

[01:58:17 - 01:58:25] You know, some of the compute and the thinking so that this is kind of trying to like overlap work.

[01:58:25 - 01:58:35]  So you have less, you know, idle time or you know, kind of things waiting around for communication. 

[01:58:36 - 01:58:53] or you know, potentially having maybe bigger batches per GPU so that you know, you're kind of shifting things toward more like compute instead of you know, having that synchronization over. 

[01:59:01 - 01:59:07] Now, this is my current favorite topic at work.

[01:59:10 - 01:59:16]  Again, if you have been lucky or unlucky, depending on how you look at it. 

[01:59:17 - 01:59:24] to deal with, you know, getting GPUs at work, you know, they are very expensive, very hard to come by.

[01:59:25 - 01:59:37]  And, um, you know, even at, um, you know, big companies, including, you know, AMD, um, you don't have GPUs lying around.

[01:59:37 - 01:59:40]  They're very scarce resources. 

[01:59:42 - 01:59:55] And so what happens is that, you know, kind of the access to these GPUs is kind of very tightly controlled and scheduled, kind of based on needs.

[01:59:56 - 02:00:05]  And one thing that happens very frequently, and I'm not just saying, you know, at AMD, I saw that at Amazon, I'm sure you've seen it, you know, at. 

[02:00:05 - 02:00:25] Your work, if you deal with these, is a lot of times you're in the middle of, say, training and the GPU instance gets taken away from you because, say, the scheduler decided that the higher priority job has come in and there goes your training out the door. 

[02:00:26 - 02:00:34] now if you have not saved your checkpoints in between you know each training um. 

[02:00:35 - 02:00:44] Iteration or step, you're essentially losing whatever number of hours you had that GPU and you were training.

[02:00:44 - 02:00:59]  So here, this is just again some illustrative number, but very, you know, It could very realistically happen that, you know, let's say you were training for, I don't know, 10 and a half hours, 11 hours.

[02:00:59 - 02:01:06]  And if you hadn't saved the checkpoint and you lost it, you know, at the 11th hour, you don't have anything.

[02:01:07 - 02:01:15]  So that's why it's really, really, really important to checkpoint when you're training, let's say every 30 minutes or. 

[02:01:16 - 02:01:18] as much as it's possible.

[02:01:18 - 02:01:29]  Like, if, for example, I'm just making numbers up, but let's say, like, you know, it is possible that this scheduler would, um, you know, interrupt you.

[02:01:29 - 02:01:42]  Usually, like, you know, when jobs are about to get interrupted, you get some window of time, like, so many minutes or whatever, to, like, You know, save things.

[02:01:42 - 02:01:49]  So kind of based on those, you can estimate a number and figure out like how frequently you should save the checkpoint.

[02:01:50 - 02:01:53]  So 30 minutes is what I've put here.

[02:01:53 - 02:01:56]  You can kind of figure it out based on your use case.

[02:01:56 - 02:02:06]  But nonetheless, you want to save the checkpoints frequently, and it's not enough to just save the model ways. 

[02:02:07 - 02:02:22] This is exactly like logging that I discussed in week one, which is, you know, when something goes wrong, you have to think about what are all the things you need so you can kind of figure out and debug the issue.

[02:02:22 - 02:02:25]  So the same goes for the training.

[02:02:25 - 02:02:27]  The weights by themselves are not enough.

[02:02:28 - 02:02:31]  So you need to keep the optimizer state and. 

[02:02:32 - 02:02:38] Anything that goes along with that, okay, like the number of steps.

[02:02:38 - 02:02:45]  If you have a learning rate scheduler, like there's a lot of stuff that you need to save.

[02:02:45 - 02:02:51]  So it's again really important to think about what it is. 

[02:02:51 - 02:02:59] You need to have so that if the incense goes away, you're able to start from that checkpoint and you don't lose everything. 

[02:03:04 - 02:03:07] okay, so now, um. 

[02:03:08 - 02:03:23] moving on from the fun of distributed training and gpus to you know um kind of thinking about do we even need training okay um. 

[02:03:24 - 02:03:41] and the reason as you will see is for a lot of use cases you don't necessarily need to kind of retrain your model instead what you can do is you know what's called transfer learning meaning you know. 

[02:03:42 - 02:04:00] the base model you have is decent enough and all you need to do is just maybe like you know train a few of the kind of last layers of it okay so. 

[02:04:02 - 02:04:13] This is kind of giving you a side by side, like, you know, should you start from scratch or use a pre-trained model and potentially just fine-tune a few layers on top.

[02:04:14 - 02:04:23]  And as you can see, starting from scratch, especially with models in this day and age, like how large they are. 

[02:04:24 - 02:04:33] realistically it's only for frontier laps like for you know mere mortals like ourselves um. 

[02:04:33 - 02:04:39] You know, I don't think anybody should train anything from scratch when it comes to vllm.

[02:04:40 - 02:04:52]  Instead, you know, obviously you take what you have and then you, you know, try to kind of fine tune just a few of the layers, you know, so that. 

[02:04:53 - 02:04:59] The model kind of understands your domain and special use cases more. 

[02:05:01 - 02:05:04] so this is kind of you know. 

[02:05:05 - 02:05:17] trying to give you a mapping between like you you have two axes when you're trying to decide right it's like the change in the. 

[02:05:18 - 02:05:21] Use case like the domain shift, if you will.

[02:05:22 - 02:05:26]  And then the other one is like how many labeled data you have.

[02:05:26 - 02:05:32]  And labeled data is important because as you know, when you're training these models, you need to have labeled data. 

[02:05:33 - 02:05:45] So you kind of can see like, you know, if for example, let's look at the left bottom hand corner.

[02:05:47 - 02:05:59]  Here you have very few maybe labeled data and also you don't have like your use case is not a huge domain shift from what the model was trained on initially. 

[02:05:59 - 02:06:12] So for that case, like you can pretty much keep the model as is and maybe like just change the very last layer and fine tune the last layer for you know, um, your use case.

[02:06:13 - 02:06:20]  Um, and you, you can kind of read the rest off of this left hand side yourself. 

[02:06:22 - 02:06:32] But I would say a lot of times, especially with lld, like just using rag, like you know, just. 

[02:06:33 - 02:06:42] kind of retrieving essentially what you need and feeding it into the model and the prompt takes care of your use case.

[02:06:43 - 02:06:50]  It's not very common that you would need to like go in and kind of retrain things. 

[02:06:52 - 02:07:04] But if you have to do that, you know, then essentially there are kind of methods that you can do and we'll see it in the next couple of slides.

[02:07:04 - 02:07:11]  You know, you can kind of have these more efficient ways of fine-tuning.

[02:07:12 - 02:07:15]  There are these methods that are more efficient. 

[02:07:16 - 02:07:18] instead of like training the whole model.

[02:07:19 - 02:07:30]  And then of course, like the last resource is a full retraining of a model, which again, I don't think you should ever. 

[02:07:31 - 02:07:39] go to that length because it's it's just ah astronomical cost time everything. 

[02:07:41 - 02:07:51] Okay, so with that, we are kind of now at the like the last part of part four.

[02:07:51 - 02:07:58]  And again, we have the reproducibility, which I discussed in week one.

[02:07:58 - 02:08:06]  And we also saw it with, you know, the data set kind of versioning all of these things that I already discussed earlier in the slides. 

[02:08:08 - 02:08:12] and then the parameter efficient fine tune.

[02:08:12 - 02:08:19]  So that's essentially the methods that allow you to fine tune these larger. 

[02:08:20 - 02:08:33] models, lldms, uh, in a more affordable way so that, you know, you don't have to like, um, go bankrupt when you're trying to essentially fine tune these models.

[02:08:33 - 02:08:34]  Okay. 

[02:08:37 - 02:08:38] So. 

[02:08:40 - 02:08:56] the first question is, you know, um, can we, um, rebuild, you know, essentially the training, the whatever training we did next month if we were going to do this, okay?

[02:08:57 - 02:09:04]  So here again, we go back to, you know, the kind of making sure. 

[02:09:05 - 02:09:06] We have a schema.

[02:09:06 - 02:09:08]  We are keeping track of everything.

[02:09:08 - 02:09:12]  So and this is again from the lab.

[02:09:12 - 02:09:13]  You will see it.

[02:09:13 - 02:09:24]  But you know, we have a run ID, the codeact that's kind of coming from the git commit, the data digest that's, you know, from the. 

[02:09:26 - 02:09:30] ah the data um said you know the. 

[02:09:31 - 02:09:35] the control for the data set, the environment lock.

[02:09:35 - 02:09:48]  This is actually really important because essentially it kind of names the python version and all the packages that were used in this build.

[02:09:49 - 02:09:57]  And it's really important because, you know, just saying what python version you use without like. 

[02:09:57 - 02:10:02] the specifics of the libraries is not going to be enough.

[02:10:02 - 02:10:07]  So that's why you need this kind of environment lock, lock.

[02:10:07 - 02:10:30]  And also, you know, when we are obviously dealing with GPU and distributed training, you need even, you know, more than that because now you're talking about, let's say, if you're using NVIDIA GPUs as CUDA, You know, and all the different versions of the libraries for G P Us that you've used.

[02:10:31 - 02:10:42]  Now, another thing to kind of keep in mind when you're dealing with G P Us is that a lot of times you're not able to reproduce everything. 

[02:10:43 - 02:10:45] bit for bit, okay?

[02:10:45 - 02:11:02]  So a lot of times, like, you know, if you're trying to reproduce things and you have this gating in place, you probably can say, okay, if the metric falls within a. 

[02:11:02 - 02:11:06] this much tolerance um like sam. 

[02:11:07 - 02:11:22] you know tolerance then it's okay you know uh everything is fine we can move on because it it's going to be very hard you know if you're dealing with g p u so make sure everything is identical okay. 

[02:11:24 - 02:11:24] right.

[02:11:24 - 02:11:32]  so now here comes that parameter efficient fine tuning method that i was mentioning.

[02:11:33 - 02:11:41]  so if you find yourself needing to kind of fine tune these llms, there are different methods.

[02:11:42 - 02:11:45]  this laura is just one version.

[02:11:46 - 02:11:46]  there are. 

[02:11:47 - 02:11:52] different variations em of forte as people call it that you can use.

[02:11:53 - 02:11:59]  But laura is you know very successful, widely used em and. 

[02:12:00 - 02:12:02] As you can see here, it kind of. 

[02:12:03 - 02:12:08] don't worry too much about like, you know, the math behind it.

[02:12:09 - 02:12:18]  What you can kind of imagine is that the method leaves like the original weights of the model kind of, you know, untouched.

[02:12:18 - 02:12:19]  It freezes those.

[02:12:20 - 02:12:26]  And then it has this like adapter on the side that kind of attaches this adapter. 

[02:12:27 - 02:12:30] em and b that you see here that have. 

[02:12:31 - 02:12:34] A lot less parameters that need to be trained.

[02:12:35 - 02:12:43]  And so this adapter is what you end up fine tuning when you're using laura to fine tune your model. 

[02:12:44 - 02:13:02] so that's essentially what it does instead of like you know trying to go for the whole ses 17 million parameters it you know just does a fraction of that like i don't know maybe one percent of that or even less so that's only. 

[02:13:02 - 02:13:04] the only parameters um. 

[02:13:05 - 02:13:06] you need to. 

[02:13:07 - 02:13:08] essentially find. 

[02:13:09 - 02:13:19] Now, if you want to get even more efficiency out of laura, you can kind of go a step further and use q laura.

[02:13:19 - 02:13:23]  And what that stands for is quantized version of laura.

[02:13:23 - 02:13:33]  So needless to say, that means, you know, you can have a 4-bit quantized version, which means your weights are quantized. 

[02:13:33 - 02:13:34] 嗯，那是的。

[02:13:41 - 02:13:42] Okay. 

[02:13:43 - 02:13:49] so the main thing to keep in mind, you know, when you're dealing with these um. 

[02:13:50 - 02:13:55] Essentially, pefed the parameter efficient fine tuning methods.

[02:13:56 - 02:13:57]  Let's say with the lora case. 

[02:13:58 - 02:14:06] is it's really easy to actually lose track of what you have done and what variations you have tried.

[02:14:06 - 02:14:25]  Okay, so the whole kind of versioning and experiment tracking, all of that becomes even more important and essential with these because you want to make sure like, you know, you're keeping track of exactly what were the variations you ran and what was the. 

[02:14:27 - 02:14:35] you know, the accuracy or whatever metric it is you're tracking, what was metric that you accomplished.

[02:14:35 - 02:14:49]  So that, you know, that it makes it easier to kind of either roll back to a previous version or even know what is the active adapter that you're using right now. 

[02:14:49 - 02:14:50] Okay. 

[02:14:55 - 02:14:55] All right.

[02:14:57 - 02:15:06]  So just to wrap everything up, you know, kind of this is, I would say the tldr of the whole week too.

[02:15:06 - 02:15:19]  So in week one, we kind of said, okay, if we are going from a notebook to production, what is like all the kind of basics you need to put into place like the infrastructure so that you can have something properly running. 

[02:15:19 - 02:15:20] Now. 

[02:15:21 - 02:15:26] In this week, the question is, okay, we have this AI assistant.

[02:15:27 - 02:15:38]  It, as you saw in the lab in week one, it does give you some response, but that's not based on the actual Acme Enterprise knowledge, right?

[02:15:39 - 02:15:41]  So how do you bring in that specific knowledge? 

[02:15:42 - 02:15:46] And obviously, you know, there are different ways to do it.

[02:15:48 - 02:16:06]  And as we discussed, the kind of best happy medium, I would say, is using the rag method, which is essentially, you know, building a database of, you know, the enterprise knowledge. 

[02:16:06 - 02:16:15] and retrieving the information based on the question, the user question or query that comes in.

[02:16:15 - 02:16:27]  And then when you retrieve those chunks of the relevant documents, you send that to the agent in the prompt to get the answer. 

[02:16:28 - 02:16:45] Now, if that is not enough and you still need to go a step further and you want to actually try and fine tune the model a bit, you should go for these. 

[02:16:46 - 02:16:48] pdm efficient variation.

[02:16:48 - 02:16:50]  So like lora q lora. 

[02:16:51 - 02:17:09] And then, you know, if that skill doesn't answer, which I honestly would doubt, the muse case would be that, you know, significantly different that you would need a full fine tuning. 

[02:17:10 - 02:17:12] then you have to deal with, you know, okay. 

[02:17:13 - 02:17:20] You know, the distributed training, all of that stuff, getting even the training data set ready. 

[02:17:21 - 02:17:37] And what you see at the bottom, I put it because, you know, these days you're gonna hear about this all the time, which is, you know, DPO, RLHF, these.

[02:17:38 - 02:17:46]  So essentially, RLHF, as you most likely know, is reinforcement learning from human preferences. 

[02:17:46 - 02:18:05] So what these are essentially this dpo or lhf, all of these, these are kind of post training methods or post training fine tuning methods where the goal is to kind of optimize the. 

[02:18:06 - 02:18:12] behavior of the model around like human preferences in a way.

[02:18:12 - 02:18:29]  Okay, so this is like going even a step further than fine tuning, uh, and it is very costly because, you know, just setting up the whole, um, kind of. 

[02:18:29 - 02:18:38] reinforcement learning environment that you need for doing these things is not easy.

[02:18:38 - 02:18:42]  Okay, this is what you know frontier labs do.

[02:18:43 - 02:18:47]  There are actually like companies that. 

[02:18:48 - 02:18:55] you know their entire expertise is to offer these kind of environments and people or companies pay for it.

[02:18:56 - 02:19:01]  so it is not you know something that um. 

[02:19:02 - 02:19:09] you would go for like right out of the gate, so essentially you kind of have to. 

[02:19:10 - 02:19:14] you know, kind of look at this diagram and um. 

[02:19:15 - 02:19:19] I would say pick your poison based on that.

[02:19:19 - 02:19:19]  Okay.

[02:19:21 - 02:19:21]  All right.

[02:19:22 - 02:19:27]  So now it's time for the kind of lab.

[02:19:28 - 02:19:30]  And I'm going to show you this.

[02:19:30 - 02:19:38]  This is just to kind of give you a high level sort of what you're going to see in the lab. 

[02:19:39 - 02:19:39] um. 

[02:19:40 - 02:19:52] And I also have kind of created a diagram of how these different, you know, kind of files and functions kind of call each other or interact.

[02:19:52 - 02:19:59]  So it's easier, like, you know, when I go through the lab, you can kind of visually see what's happening. 

[02:20:00 - 02:20:12] But essentially, what the lab is going to show you is, you know, if we just ask a question without having any rag in place, it's not going to be able to answer you.

[02:20:12 - 02:20:14]  Then we will run the ingestion. 

[02:20:16 - 02:20:27] And actually, I'm going to show you something that, you know, kind of drives the point home that it's important to do chunking properly because you will see how it could actually fail.

[02:20:28 - 02:20:35]  You know, then showing how it cites the answer, then we're going to look at, you know, that. 

[02:20:36 - 02:20:41] checklist that you already signed the slides and you know um. 

[02:20:43 - 02:20:53] The codex there, um, it's not really going because things are mostly mock uh for the lab because I don't want you to pay for anything.

[02:20:53 - 02:21:06]  Uh, it's not going to really do a, you know, a Laura uh training, but essentially if you do want to do it, uh, the code is. 

[02:21:07 - 02:21:14] there you could kind of like go in and change things and actually try to run laura or you know whatever.

[02:21:14 - 02:21:19]  but this is just to show you how you can keep track of the um. 

[02:21:20 - 02:21:38] adapter okay so with that let's take um maybe a five minute break uh it's seven twenty six uh we start um at seven thirty one with the lab. 

[02:21:39 - 02:21:39] Okay. 

[02:21:41 - 02:21:45] and the lab is already in the um course material.

[02:21:45 - 02:21:48]  if you haven't downloaded that, you can do that. 

[02:27:08 - 02:27:09] Okay, ah. 

[02:27:10 - 02:27:12] Let's get started.

[02:27:12 - 02:27:19]  I was actually just going through the questions that you had posted, so that I can. 

[02:27:20 - 02:27:22] astah answer them em. 

[02:27:25 - 02:27:28] after the lab, so. 

[02:27:29 - 02:27:33] has everyone been able to em find the map?

[02:27:34 - 02:27:35]  I saw that em. 

[02:27:36 - 02:27:39] the material was posted, so hopefully. 

[02:27:40 - 02:27:40] um. 

[02:27:43 - 02:27:45] I've already found it. 

[02:27:47 - 02:27:54] Okay, so I am also trying to see how I can put this.

[02:27:54 - 02:28:00]  So this is the diagram I was mentioning that I tried to put together.

[02:28:00 - 02:28:07]  So it's a little easier and I'm happy to upload this to the course content if people find it in, you know, useful.

[02:28:08 - 02:28:11]  But basically it kind of ties the. 

[02:28:12 - 02:28:22] the concept to what that file is or the code basically and what it's showing you so that it's easier to keep track of.

[02:28:23 - 02:28:26]  And then this is sort of the call graph.

[02:28:26 - 02:28:32]  I mean, you have to zoom into it to be able to see this easier.

[02:28:32 - 02:28:33]  Let's just see.

[02:28:33 - 02:28:39]  But it sort of shows you, for example, like, you know, the ingest. 

[02:28:39 - 02:28:42] what it calls and what it does and so on.

[02:28:42 - 02:28:44]  So it's kind of um. 

[02:28:45 - 02:28:48] easier to at least understand what's happening in the lab.

[02:28:49 - 02:28:53]  So that's the diagram I was referring to. 

[02:28:53 - 02:28:55] right so. 

[02:28:56 - 02:29:14] with the um so if you have looked at you know the run dot md that kind of gives you the steps that you know you can sort of follow um along but basically i just want to show you on the right hand side here um. 

[02:29:15 - 02:29:22] So the first thing is, you em want to make sure that you know you activate the environment.

[02:29:22 - 02:29:27]  It's just easier so that you can install everything, all the requirements that you need. 

[02:29:28 - 02:29:29] um. 

[02:29:29 - 02:29:38] the second thing is there's these are the sample docs, so it's obviously the um mock of real. 

[02:29:39 - 02:29:41] ses that we want to use.

[02:29:42 - 02:29:43]  So it's only three things.

[02:29:44 - 02:29:53]  As you can see, it's very simple engineering aspect, pulling a Charlie policy and security access policy. 

[02:29:54 - 02:30:04] so you know, i kind of started the app already, um, so you can kind of see this now on the right hand side here. 

[02:30:05 - 02:30:08] you can see that up on top.

[02:30:08 - 02:30:17]  I sent the question, the very first question about like how many pto days do full time employees accrue, okay?

[02:30:17 - 02:30:21]  And I purposely said don't use retrieval.

[02:30:21 - 02:30:24]  So we see, you know, this is like. 

[02:30:24 - 02:30:28] when there is no knowledge database, okay?

[02:30:29 - 02:30:36]  so you can see that the mock answer is there's no enterprise content, blah, blah, blah, okay?

[02:30:36 - 02:30:42]  so this is just to show that, you know, when we are starting, we haven't ingested anything. 

[02:30:42 - 02:30:51] the the right behavior would be to say for your AI assistant, hey, I don't know, like, you know, I haven't um. 

[02:30:52 - 02:30:54] I don't have the right knowledge, essentially. 

[02:30:54 - 02:30:55] え？

[02:30:56 - 02:31:02] So then the next thing is we are going to call ingest method, okay?

[02:31:03 - 02:31:08]  And we are saying, okay, here is, you know, the sample docs.

[02:31:08 - 02:31:16]  You just need to make sure that, you know, what you're calling like your sample docs might be at a sort of a different directory.

[02:31:16 - 02:31:18]  Just make sure that you pass in the right one. 

[02:31:19 - 02:31:25] And the chunk size 400 and the overlap is essentially 60.

[02:31:26 - 02:31:34]  So then on this side, the server receives this, you can see the ingest right here, right?

[02:31:34 - 02:31:39]  It says, okay, it's received this and it's responded, it went fine. 

[02:31:41 - 02:31:59] so then it says okay i had three documents got three chunks each one is 400 with 60 over that okay so now one thing i want to show you and this um let me just come down here so it's a little easier to see. 

[02:32:01 - 02:32:05] and the reason i i actually purposely left this here so it's. 

[02:32:06 - 02:32:14] so you understand what's happening because it's actually a very interesting uh i would say unintended consequence em. 

[02:32:16 - 02:32:18] Okay, there, here we go.

[02:32:19 - 02:32:25]  So, um, if you just call invoke, uh, rest method, you wouldn't see everything.

[02:32:26 - 02:32:37]  That's why you see I kind of have this response and then, you know, um, I look at the answer, response dot answer, so that, you know, I can specifically see what has come back. 

[02:32:39 - 02:32:56] But one interesting thing is that when the chunk size is kind of 400 and we say give me the top three, essentially what it's doing, if you look at what has come back the top three. 

[02:32:57 - 02:33:02] it's here, so you can easily see what's happening, right? 

[02:33:03 - 02:33:06] It's saying, okay, these are the documents.

[02:33:06 - 02:33:11]  So it has the first document, and then the second one is the engineering spec cooling.

[02:33:11 - 02:33:14]  Okay, now. 

[02:33:15 - 02:33:18] What's interesting is right here.

[02:33:18 - 02:33:21]  When you look at response that citations, right?

[02:33:22 - 02:33:26]  It's showing you the source, the chunk ID and the scores.

[02:33:26 - 02:33:27]  Okay.

[02:33:28 - 02:33:45]  Now, because you know you can see like the chunk that was sort of relevant got higher number and then the other ones got less score but because of the way this thing is um. 

[02:33:48 - 02:33:54] essentially set up like the way that you know the citation and the um. 

[02:33:56 - 02:33:59] the chunks are kind of put together.

[02:34:01 - 02:34:06]  essentially what it's doing is basically. 

[02:34:06 - 02:34:12] forcing, you know, things that are not relevant to make it in there, okay?

[02:34:13 - 02:34:28]  So, and the reason I left this in there is so that I can kind of show you why you need sort of a thresholding and all of the re-ranking stuff we discussed, because if you just kind of, you know, leave it. 

[02:34:29 - 02:34:34] As okay, find the score and just give me top 3 and nothing else.

[02:34:34 - 02:34:45]  You actually see that it's also bringing in some engineering spec cooling that has nothing to do with anything, but it just throws it in there because we haven't really set any threshold for relevance and so on. 

[02:34:46 - 02:34:52] Okay, so that's kind of one thing I wanted to point out.

[02:34:54 - 02:34:57]  So that's you know, it's more of keep that in mind. 

[02:34:59 - 02:35:03] now obviously you can go and kind of play with the chunk size.

[02:35:04 - 02:35:07]  um i haven't done it because i kind of didn't want to. 

[02:35:09 - 02:35:12] Lose this particular example that I wanted to show you.

[02:35:13 - 02:35:21]  But if you go in and change the chunk size or the overlap, you will kind of notice how these scores will change. 

[02:35:22 - 02:35:35] And you know, it's kind of interesting, honestly, to play with just to get a feel for how even with these super simplified documents and questions, how things change.

[02:35:36 - 02:35:38]  And you can try to throw other questions at it.

[02:35:38 - 02:35:40]  It doesn't always have to be this pto.

[02:35:40 - 02:35:43]  It's just a simple one that I've been using. 

[02:35:44 - 02:35:44] Okay.

[02:35:45 - 02:35:48]  So that's that.

[02:35:48 - 02:35:56]  And let me also show you the code quickly for ingest if you want to look at it.

[02:35:57 - 02:35:59]  So here is the ingest.

[02:36:00 - 02:36:05]  So if you remember, there was this data class and the chunk information.

[02:36:06 - 02:36:11]  I saw someone had asked like, how do you determine what you need for the chunk to. 

[02:36:11 - 02:36:16] like the metadata to keep track because otherwise it would get bloated.

[02:36:17 - 02:36:18]  And that's a really good point.

[02:36:18 - 02:36:23]  Again, I would say you need to kind of think about. 

[02:36:24 - 02:36:37] sort of if you had to debug something with your retrieval retrieval today, what information would help you, you know, figure it out?

[02:36:37 - 02:36:38]  And that's what needs to go in.

[02:36:39 - 02:37:06]  It's kind of hard to always obviously know, you know, what you're gonna need, but obviously some of them are kind of things that you, you know, you can either like maybe even refer to like examples that exist or here like obviously like chunk ID, you know, what is the source, what kind of a classification does this chunk have?

[02:37:06 - 02:37:07]  Because remember we. 

[02:37:08 - 02:37:13] When we are retrieving, we first want to filter and then do the retrieval, right?

[02:37:13 - 02:37:16]  So this classification is obviously important.

[02:37:16 - 02:37:21]  And then having the text along with the embedding, that's really important.

[02:37:22 - 02:37:27]  So that these are the basic things that at least I can think of. 

[02:37:28 - 02:37:33] that you would like the bare minimum you would need if you want to kind of um. 

[02:37:34 - 02:37:36] debug something okay. 

[02:37:37 - 02:37:40] Now, the other things, this classify, you saw this.

[02:37:40 - 02:37:42]  So this is a bad way of classification.

[02:37:42 - 02:37:44]  Remember, you don't want to leave it like this.

[02:37:45 - 02:37:54]  It and it's something we're going to look at even more later on, but basically, you need to have a proper kind of document classification.

[02:37:54 - 02:37:57]  Make sure you block access, etc, etc. 

[02:37:58 - 02:38:02] then this is your kind of chunking piece that you have. 

[02:38:03 - 02:38:16] And then here for the embedding model, again, I'm not using, you see this is like a very kind of like made up embedding, just a very like simple thing.

[02:38:18 - 02:38:21]  In reality here, you would. 

[02:38:21 - 02:38:29] Most likely have an embedding model like I don't know sentence bird or whatever you may be wanting to use.

[02:38:29 - 02:38:36]  You would have that model here and then you would you know pass your chunks through that to get the em bedding.

[02:38:36 - 02:38:36]  Okay.

[02:38:37 - 02:38:43]  So this is the ingest and then let me show you the rag. 

[02:38:44 - 02:38:53] so for the retrieval, like you know, we have the citation obviously because that's something we wanted to have, okay? 

[02:38:54 - 02:39:02] And the results is essentially you're just putting the answer out as well as the citation list.

[02:39:03 - 02:39:07]  And then here you can see the answer with rag. 

[02:39:08 - 02:39:12] I kind of sorry this thing keeps doing it.

[02:39:12 - 02:39:16]  So you're basically, you know, going through um. 

[02:39:17 - 02:39:20] the hits that you get from you know searching you see here.

[02:39:21 - 02:39:24]  so we are saying give me the top k.

[02:39:24 - 02:39:31]  so top 3 for example and it essentially just appends everything. 

[02:39:33 - 02:39:34] And that's it.

[02:39:34 - 02:39:37]  Again, this is not the best way to do this.

[02:39:38 - 02:39:41]  You know, you don't want to just shove everything into your context.

[02:39:42 - 02:39:45]  But you know, for a lab, this is just a simple thing.

[02:39:45 - 02:39:46]  So we have it. 

[02:39:49 - 02:39:51] What else is there to show you?

[02:39:51 - 02:39:56]  I think most of this other stuff, you know, you can see.

[02:39:56 - 02:39:56]  Okay.

[02:39:57 - 02:40:02]  Here's, you know, the adapter and the experiment kind of tracking.

[02:40:02 - 02:40:09]  Again, we are not really doing any true like. 

[02:40:09 - 02:40:12] forte here or lora for that matter.

[02:40:13 - 02:40:22]  But if you were to do it, you can easily like keep the same structure and just update the parts of the code that are relevant. 

[02:40:23 - 02:40:29] okay, alright, so now let me, oops. 

[02:40:30 - 02:40:37] show you the next thing which is let's say we want to. 

[02:40:37 - 02:40:39] Look at the checklist.

[02:40:39 - 02:40:44]  So remember this was that reproducibility checklist, okay?

[02:40:45 - 02:40:56]  So you can look at, you know, just run experiments, report reproducibility checklist, and these are all the things that you already saw, okay? 

[02:40:57 - 02:41:05] So you know the model artifact linkage, so this is kind of showing you where is the. 

[02:41:06 - 02:41:07] hld, em, fde, and then the rto.

[02:41:07 - 02:41:08]  So this is the index store, okay?

[02:41:09 - 02:41:12]  The run artifact and then the embedding.

[02:41:13 - 02:41:19]  So this, like for example, you know, if you were using a different model, you would get something different here.

[02:41:20 - 02:41:20]  Okay. 

[02:41:22 - 02:41:26] alright, and then there is also some notes that you can put in.

[02:41:26 - 02:41:44]  this is just, you know, obviously made up, but you know, this this is sort of a helpful note to have because if you know somebody like obviously in production, everybody is looking at somebody else's code that they have written trying to figure out what has happened.

[02:41:44 - 02:41:46]  so these notes are kind of. 

[02:41:47 - 02:41:53] um, you know, good bread crumbs to put in so that people understand what has happened. 

[02:41:54 - 02:41:55] okay. 

[02:41:56 - 02:42:02] also, if you want to, you know, do the experiment track run, you can do this.

[02:42:02 - 02:42:06]  this is what i showed you in the slides as well.

[02:42:07 - 02:42:16]  obviously, this is not as useful because, you know, it's not giving you enough information. 

[02:42:16 - 02:42:20] In terms of which chunk is better, whether 200 or 400.

[02:42:20 - 02:42:24]  So usually you want to track more than that.

[02:42:25 - 02:42:37]  Now, since all of these things are kind of mock here, you know, the latency, none of those things, answer quality, are not going to really come into play for you to track.

[02:42:38 - 02:42:40]  But, you know, if you want to. 

[02:42:40 - 02:42:42] go ahead and kind of um. 

[02:42:43 - 02:42:45] Bring in more documents.

[02:42:45 - 02:43:07]  Like if you want to run this on in your own time, you can like maybe add more to the sample documents and then try to also bring in like for example sentence bert instead of this kind of a we can dirty embedding method and then you can actually start like you know having more. 

[02:43:07 - 02:43:12] things to track and having something that is a little closer to um. 

[02:43:13 - 02:43:16] reality and production. 

[02:43:17 - 02:43:20] And then this last one is the adapter.

[02:43:21 - 02:43:27]  So again, we haven't done any actual lora fine tuning.

[02:43:28 - 02:43:32]  And actually, I just want to mention if you. 

[02:43:33 - 02:43:34] ever want to do it.

[02:43:34 - 02:43:40]  there's a very good library sla that you can use.

[02:43:41 - 02:43:42]  they. 

[02:43:42 - 02:43:44] they are really, really good.

[02:43:44 - 02:43:56]  And, you know, we use it at Amazon, like for, they have pretty much all sorts of different heft methods.

[02:43:56 - 02:43:57]  They have examples.

[02:43:58 - 02:44:02]  They're a very, very easy kind of library to use, essentially.

[02:44:02 - 02:44:06]  So I highly recommend if you want to try it out, use. 

[02:44:06 - 02:44:07] on that. 

[02:44:08 - 02:44:15] But here, let's say, you know, we were doing some adapter, like Laura, fine-tuning.

[02:44:16 - 02:44:19]  This is kind of sort of telling you what's happening.

[02:44:20 - 02:44:22]  So this is when it was updated. 

[02:44:25 - 02:44:25] You know. 

[02:44:27 - 02:44:35] ses just kind of the decision framework that we discussed, you know, in terms of what you want to do when. 

[02:44:35 - 02:44:46] And then here, this is kind of, as you can see, the dictionary of sort of different versions of the adapter, if you will.

[02:44:46 - 02:44:54]  So there's the base model, this is, you know, version is just the mock GPT base.

[02:44:54 - 02:45:00]  Then you have like one Laura with say these parameters that you. 

[02:45:00 - 02:45:09] Well, actually, these are the parameters, really these two, and then the metrics that you were tracking. 

[02:45:11 - 02:45:13] this one the trainable parameter percent.

[02:45:13 - 02:45:24]  this is just saying that with this adapter, like you only had to train 0.8% of all the parameters.

[02:45:24 - 02:45:29]  okay, so that's like how good it is essentially. 

[02:45:30 - 02:45:44] And then you can see like this other variation, you change some of the lora parameters, you get a second variation, and this one has basically 1.5% of the trainable parameters.

[02:45:44 - 02:45:47]  And then, you know, your metric went up.

[02:45:47 - 02:45:58]  So in production, then the question becomes, well, is, you know, this gain in the metric from 0.71 to 0.78.

[02:45:59 - 02:46:08] Worth the additional parameters you had to train, which is going to cost you like say, you know, GPU time, so on and so forth.

[02:46:08 - 02:46:20]  Or is this metric the bump that you get is not even, you know, kind of noticeable by the end user, for example.

[02:46:21 - 02:46:21]  Okay.

[02:46:21 - 02:46:27]  So these are the kind of things that then you have to figure out by looking at these different adapters. 

[02:46:29 - 02:46:38] Okay, so this is pretty much the um walkthrough for the lab and. 

[02:46:39 - 02:46:51] I am happy to either answer questions about the lab or if we want to kind of go through some of the questions that people posted in the chat and answer those. 

[02:46:58 - 02:46:59] em. 

[02:47:05 - 02:47:15] the sample doc sorry I just saw you were um saying it should have been there let me um double check. 

[02:47:15 - 02:47:17] but if it's not there, I will upload it.

[02:47:18 - 02:47:19]  I. 

[02:47:19 - 02:47:23] That is actually really strange, because I know I brought those. 

[02:47:27 - 02:47:28] Hmm. 

[02:47:38 - 02:47:46] you are right my apology I thought I had dumped it there but I clearly have not dumped it. 

[02:47:47 - 02:47:51] Let me just do that quickly right now.

[02:47:52 - 02:47:54]  But I'm happy to answer questions.

[02:47:54 - 02:47:59]  I don't want to keep everybody waiting while I upload the sample docs.

[02:47:59 - 02:48:01]  So if Yeah. 

[02:48:01 - 02:48:03]  I had a question.

[02:48:04 - 02:48:04]  My name is Derek.

[02:48:06 - 02:48:13]  I had a question earlier about when to use, like what type of vector database to use when we chose to go that route, right?

[02:48:13 - 02:48:14]  Like from rag embeddings. 

[02:48:15 - 02:48:21] But we use something like PG vector or something like quadrant when we have the opportunity to. 

[02:48:22 - 02:48:22] yeah. 

[02:48:23 - 02:48:23]  that's the question.

[02:48:24 - 02:48:26]  yeah, em. 

[02:48:26 - 02:48:29] My favorite answer depends on the use case.

[02:48:29 - 02:48:35]  Um, honestly, it's kind of hard to tell what it is.

[02:48:35 - 02:48:42]  Like, for example, you know, at Amazon, we just had our own thing, obviously.

[02:48:42 - 02:48:56]  Um, but, you know, for example, for experiments, I've used ve veo that seems to be doing, um, at least when I've just kind of been playing around with things that has worked well for me.

[02:48:57 - 02:49:05]  So I would say it depends on like, you know, um, like how capable you want it to be.

[02:49:05 - 02:49:10]  Pinecone was also pretty good, um, you know, like. 

[02:49:12 - 02:49:17] I mean, obviously you have to pay for it, but I like fine cone as well, so. 

[02:49:18 - 02:49:18] ses.

[02:49:19 - 02:49:28]  These are my experiences, but I'm curious to hear if anybody like has a favorite vector database they have used. 

[02:49:29 - 02:49:32] like kind of a go to database.

[02:49:32 - 02:49:33]  Does anybody have one? 

[02:49:38 - 02:49:41] No, I think a s3 vector. 

[02:49:41 - 02:49:44]  is a s3 vector is one of the good one.

[02:49:44 - 02:49:50]  Like so that is a highly scalable and it supports, you know, over billions of vectors.

[02:49:50 - 02:49:56]  So s3 vector is much more popular with reference to the performance and scalability. 

[02:49:58 - 02:49:58] Okay. 

[02:49:58 - 02:50:00]  cool. 

[02:50:01 - 02:50:08] Coming to a question, naveen here, about the AWS, we have something like bedrock on top of it.

[02:50:08 - 02:50:13]  You have some model tuning and all those new inferences basically on top of it.

[02:50:13 - 02:50:20]  Generally, we are doing that most of the time because we are not starting from scratch and building it.

[02:50:20 - 02:50:27]  So what is the approach from your aspect or you have come across the people are taking? 

[02:50:28 - 02:50:34] Because I'm trying to understand the use cases, how Bedrock is making sense for the customers.

[02:50:36 - 02:50:44]  I'm laughing because when I was at Amazon, we had, we were trying to use Bedrock and it was like a thorn on our side.

[02:50:44 - 02:50:46]  That's why I'm laughing.

[02:50:49 - 02:50:51]  How should I put this nicely?

[02:50:51 - 02:50:58]  Because SageMaker is there, people put SageMaker, Bedrock, interchanging, and then you have the. 

[02:50:58 - 02:51:07] agent your agent yeah and all the libraries they are let's put it this way. 

[02:51:07 - 02:51:16] Bedrock would not be my go to just because they obviously the the charge is more than SageMaker.

[02:51:17 - 02:51:25]  They are good in the sense that they tend to kind of onboard like really bigger models quicker.

[02:51:25 - 02:51:26]  They like. 

[02:51:26 - 02:51:28] they are more of. 

[02:51:29 - 02:51:35] For customers who really want like a one click thing, right?

[02:51:35 - 02:51:37]  They don't want to mess around with anything.

[02:51:38 - 02:51:50]  But then what you end up paying for is a higher cost and well, at least at Amazon, when we wanted to use it, we would get a lot of throttling, you know, because just, you know, it was terrible.

[02:51:51 - 02:51:52]  Let let me just leave it at that.

[02:51:53 - 02:51:57]  For internal use, like I I did not like it at all.

[02:51:57 - 02:51:59]  I prefer Stage Maker.

[02:52:00 - 02:52:01]  So I would say if. 

[02:52:01 - 02:52:08] You know, if you are comfortable with SageMaker, it has less layers of complexity.

[02:52:09 - 02:52:17]  But if you want kind of a quicker thing and like, you know, more handholding, then I think Bedrock is. 

[02:52:18 - 02:52:19] Okay, got it.

[02:52:19 - 02:52:20]  Thank you.

[02:52:20 - 02:52:41]  That's the concern because what I am seeing nowadays, even in Azure Foundry, if you go down there, because for the developer's perspective, if you put your hat on and think on it, then now things have been like, okay, you have a fine tuning button, you put it there and you click and under the hood or back and what they are doing, we don't know. 

[02:52:42 - 02:52:50] It becomes a box where they are using which fine-tuning methodology or you have options to select, but we don't know what is happening.

[02:52:50 - 02:52:52]  It becomes really black boxes.

[02:52:52 - 02:52:58]  So I'm not, but curious to understand how you people feel from your app.

[02:52:58 - 02:53:01]  That was, I made my feelings very clear.

[02:53:03 - 02:53:04]  So yeah.

[02:53:04 - 02:53:05]  Anyway, thank you.

[02:53:05 - 02:53:07]  Thank you for a great session.

[02:53:07 - 02:53:08]  Sure.

[02:53:08 - 02:53:08]  Thank you.

[02:53:08 - 02:53:09]  Great learning.

[02:53:09 - 02:53:14]  If it will be appreciated if you can share the code also if you have a handy somewhere or. 

[02:53:15 - 02:53:23] the the code for the adl lab lab yeah the lab is already on the. 

[02:53:23 - 02:53:27] Um, I think it was shared further up, Karina.

[02:53:27 - 02:53:29]  I think I saw her. 

[02:53:30 - 02:53:31] She put the link. 

[02:53:33 - 02:53:36] Um, I mean, from my side, I see it.

[02:53:36 - 02:53:39]  Let me just do another like I can.

[02:53:39 - 02:53:41]  Yeah, it is posted under the course.

[02:53:41 - 02:53:41]  Yeah. 

[02:53:41 - 02:53:44]  you can go to course content and check.

[02:53:44 - 02:53:44]  That's fine.

[02:53:45 - 02:53:45]  Thank you.

[02:53:45 - 02:53:46]  Appreciate it.

[02:53:47 - 02:53:48]  No worries.

[02:53:48 - 02:53:52]  Um, I saw a few other questions.

[02:53:52 - 02:53:58]  Um, Feel free to ask if I have an answer that I'm just going up.

[02:53:58 - 02:53:58]  Oh, okay.

[02:53:59 - 02:54:03]  There is the question about pin memory that Derek asks.

[02:54:03 - 02:54:11]  So that one, what it does is essentially like. 

[02:54:12 - 02:54:19] you know the because it's between the like moving data from c p u to g p u.

[02:54:19 - 02:54:33]  so if you don't say pin memory true, what happens is that you know the memory on the c p u like the ram like you know it's kind of it's page right like something else can come and take that. 

[02:54:34 - 02:54:36] essentially memory away.

[02:54:36 - 02:54:49]  So when you pin the memory, it means the CPU like cannot touch where the data is sitting so that you know when it needs to move to the GPU, it hasn't changed.

[02:54:49 - 02:54:51]  It's kind of that that's what it means. 

[02:54:52 - 02:54:55] So that's that one.

[02:54:55 - 02:54:55]  The vector.

[02:54:55 - 02:54:57]  I have a few questions.

[02:54:57 - 02:55:07]  One question I had was we spoke about reproducibility and one of the things we discussed was that the actual data is so huge that it cannot be in a version control system, right?

[02:55:07 - 02:55:09]  It is in our text tool like S3.

[02:55:10 - 02:55:12]  So literally there is a mechanism which is guarding it.

[02:55:12 - 02:55:15]  Nothing really prevents from somebody going and deleting it.

[02:55:15 - 02:55:17]  There is no rollback available there, right?

[02:55:17 - 02:55:19]  So it is a process combination there. 

[02:55:19 - 02:55:23] let's make sure that you have a you achieve true reproducibility there. 

[02:55:25 - 02:55:33] Yeah, well, I mean, you really do hope that, you know, where you have your data is, I mean, usually like, yeah, yeah.

[02:55:34 - 02:55:42]  But in terms of like keeping track, like usually for these things, like you can't just dump the data in git.

[02:55:42 - 02:55:54]  Like that was the point I was trying to get across is git is good for like, you know, having pointers and whatnot, but the actual data itself should sit somewhere else and they kind of talk to each other. 

[02:55:55 - 02:55:56] Makes sense, makes sense.

[02:55:56 - 02:55:59]  You need object storage for the terabyte of data there.

[02:55:59 - 02:56:03]  I just wanted to make sure that my understanding is correct.

[02:56:03 - 02:56:03]  Okay.

[02:56:03 - 02:56:04]  Yes. 

[02:56:04 - 02:56:04]  sure.

[02:56:04 - 02:56:09]  One I had was we discussed a bit in length about PDF, and that's a great topic. 

[02:56:09 - 02:56:10]  right?

[02:56:10 - 02:56:13]  Yes, the pains of dealing with PDF, yes.

[02:56:14 - 02:56:14]  Right.

[02:56:15 - 02:56:19]  I wanted, and it seems you have done that yourself, so I wanted to get your view on a few things.

[02:56:19 - 02:56:23]  PDF parsing, It's not that easy as you said, right?

[02:56:23 - 02:56:34]  There are various type of embeddings that can go as vgs and simple parsing or ocr could simply throw errors when you try to pass those, right?

[02:56:35 - 02:56:40]  So i wanted to see if you have insight into how did you navigate those challenges?

[02:56:41 - 02:56:46]  Somebody also pointed about basically their tables which are spanning or pages.

[02:56:46 - 02:56:47]  How did you deal with those, right? 

[02:56:48 - 02:56:51] Yeah, I can tell you what I did.

[02:56:51 - 02:56:57]  This was a few years ago, so if there are better methods out there, I would love to hear.

[02:56:57 - 02:57:03]  But I have battle scars from PDF like or the OCR.

[02:57:03 - 02:57:10]  So like some of the things I even did, which is like I literally. 

[02:57:10 - 02:57:19] Like, there were, like, as you know, you know, when you kind of look at the PDF, like it it has tags, right?

[02:57:19 - 02:57:23]  Like kind of like not HTML, but you, there are tags.

[02:57:23 - 02:57:29]  So like one of the things for my use case I had found is there was a very specific tag. 

[02:57:30 - 02:57:40] That I found that when I would grab whatever content was within that tag, I was able to get rid of some of the headers and footers, for example.

[02:57:42 - 02:57:51]  Like I cannot tell you I found like a silver bullet to dealing with PDF. 

[02:57:51 - 02:57:52] um. 

[02:57:53 - 02:57:53] I think. 

[02:57:54 - 02:58:12] these days there are better models in general and like some of the models are better in terms of being able to like tell like you know there are more of object detection if you will so they detect. 

[02:58:12 - 02:58:37] like you know where the table might be they extract that and then they try to convert it like there are different things but um as i said in my own experience like the parts that were the hardest were headers and footers as well as tables that were within text like you know a lot of papers that are published right like. 

[02:58:37 - 02:58:48] you you see like there's a tableau in the middle of text and that when you would react that things would fall everywhere so um. 

[02:58:49 - 02:58:57] a lot of it what i what i personally ended up doing was coming up with heuristics for a lot of those so. 

[02:58:57 - 02:58:59] Would you mind sharing what kind of heuristics?

[02:58:59 - 02:59:02]  Because what you mentioned is basically text extract, right?

[02:59:02 - 02:59:06]  But then you also sort of implied that OCR worked better.

[02:59:06 - 02:59:07]  Did you use both?

[02:59:07 - 02:59:21]  Well, the OCR in some cases work better, like, you know, with when I was able to actually like extract, you know, the tables, like, you know, the just pull the tables out of the text.

[02:59:22 - 02:59:22]  Because like. 

[02:59:23 - 02:59:28] Um, the use case was when I was working with it.

[02:59:29 - 02:59:37]  This was like extracting financial data from tables in like, you know, some of the ses filings or whatnot.

[02:59:37 - 02:59:45]  So like, you know, you could just at least try to pull the tables out and then from there try to like extract the information. 

[02:59:46 - 02:59:56] So as I said, it was just a combination of things like it, but I don't know if since the time I have done it, things are more civilized.

[02:59:56 - 02:59:58]  I'm curious if anybody. 

[02:59:59 - 03:00:01] has tools that. 

[03:00:01 - 03:00:02] you know kind of. 

[03:00:03 - 03:00:05] have worked better for them.

[03:00:05 - 03:00:05]  I don't know. 

[03:00:07 - 03:00:11] Okay, then the question I had was metadata with chunks.

[03:00:11 - 03:00:12]  You addressed that.

[03:00:13 - 03:00:18]  The question was about just bloated context and yeah, that's great. 

[03:00:20 - 03:00:29] Next one I had was, you mentioned that when we are retrieving, we should look at recall at K as a metrics.

[03:00:29 - 03:00:38]  But then as a end user, I don't care about retrieval only, I care about the quality of the end to end response, which includes the model step inferencing, right? 

[03:00:39 - 03:00:47] So while I do agree with you, isn't a better parameter the quality of accuracy or recall at the end-to-end response level rather than just at the recall level? 

[03:00:48 - 03:01:01] Yeah, so what I was talking about there was like, you know, when you're trying to figure out what should be the chunk size and overlap, that's when when you're looking at the retrieval quality, you look at recall at K.

[03:01:01 - 03:01:11]  But then when you want to actually look at, you know, the response, then obviously you want to bring in the accuracy and everything else.

[03:01:11 - 03:01:16]  But you know, if you're just trying to look at what is the best chunk size or. 

[03:01:17 - 03:01:25] overlap or for that matter, even like em many then for that you want to look at the recall at k. 

[03:01:25 - 03:01:29] And the combination of chunk size overlap and k.

[03:01:29 - 03:01:31]  This is determined through experimentation, right?

[03:01:32 - 03:01:33]  A lot of it, yeah. 

[03:01:34 - 03:01:35] Okay. 

[03:01:37 - 03:01:37] Um. 

[03:01:39 - 03:01:41] If anybody has questions, feel free to jump in.

[03:01:41 - 03:01:42]  I might have a few others.

[03:01:42 - 03:01:44]  I will keep going, but feel free to interrupt.

[03:01:45 - 03:01:47]  I do have one question about the laura.

[03:01:47 - 03:01:52]  So like you were talking about selecting 1% of parameters to update.

[03:01:52 - 03:01:55]  How how is decided what parameters are being included?

[03:01:55 - 03:01:57]  The random or is it some best parameters fit? 

[03:01:59 - 03:02:07] you mean how does laura decide yeah yeah it's so let me actually show the. 

[03:02:08 - 03:02:11] slide again so that I can show you. 

[03:02:12 - 03:02:18] so basically those a and b that i was showing you kind of goes. 

[03:02:19 - 03:02:20] 搞，你就是。

[03:02:23 - 03:02:24] share my screen. 

[03:02:29 - 03:02:40] so essentially you don't need to do anything to some extent like you know especially say if you use onslaught but the way it um. 

[03:02:40 - 03:03:02] The parameters of Laura, like that rank and the alpha that you use that you know you saw in the like scheme, like you know when we were comparing adapters in the lab, those are the two parameters and those kind of determine the size of these A and B matrices. 

[03:03:03 - 03:03:08] So that's how it, you know, decides what, how many parameters there are.

[03:03:08 - 03:03:14]  So it really leaves everything of the actual model kind of alone.

[03:03:14 - 03:03:16]  It doesn't change any of those.

[03:03:16 - 03:03:26]  It just attaches these two kind of much, much smaller weight matrices, and it tries to fine tune using those.

[03:03:27 - 03:03:28]  So these are the. 

[03:03:28 - 03:03:30] than what get em. 

[03:03:30 - 03:03:31] Get trained.

[03:03:31 - 03:03:36]  And so like eight that you see here, the eight, that's the rank.

[03:03:36 - 03:03:38]  And so you can change that.

[03:03:38 - 03:03:40]  That's like one of the hyperparameters.

[03:03:40 - 03:03:45]  And that then the term like here you see are equal to eight.

[03:03:45 - 03:03:50]  So when you change that, that essentially changes the percentages. 

[03:03:51 - 03:03:56] and then like which one which character are being selected is being decided at the runtime then like right. 

[03:03:59 - 03:04:02] This one, so this is for the training.

[03:04:02 - 03:04:13]  So once you know you fine tune using laura, then you just take like, let's say you decide that you want rank 8, then that's what goes, you know, in your production.

[03:04:13 - 03:04:17]  Like that's the adapter you ship with your model for production. 

[03:04:19 - 03:04:20] Ryan, thank you.

[03:04:23 - 03:04:24]  Tanya, I have one question for this slide.

[03:04:25 - 03:04:25]  Sure.

[03:04:25 - 03:04:30]  So at my company, we had some terrible time trying to create embedding for large corpus.

[03:04:31 - 03:04:40]  So let's say I have a corpus of like TBs of data, and how do I, from an infrastructure standpoint of view, how does it look like to embed those large corpus of data? 

[03:04:43 - 03:04:47] You mean what to use to embed it or. 

[03:04:47 - 03:04:51]  let's say I have let's say I have TV soft corpus like TV soft text data.

[03:04:51 - 03:05:00]  So like from infrastructure like what what would be the components of the infrastructure to embed those corpus like that TV soft data. 

[03:05:01 - 03:05:03] like it's going to take time. 

[03:05:04 - 03:05:11]  so it requires a lot of infrastructure, yeah. 

[03:05:11 - 03:05:19] We use part, we use part in our company, which is really terrible, but I just want to understand how is it done in from industry. 

[03:05:20 - 03:05:23] Yeah, well, I mean, my experience was with Amazon.

[03:05:24 - 03:05:28]  So like, just, I mean, you can imagine the amount of data they have.

[03:05:28 - 03:05:37]  It was just like, you know, multiple servers and like, you know, and then they would. 

[03:05:37 - 03:05:43] kind of um like and it it took a lot of time.

[03:05:43 - 03:05:44]  Let let me just tell you.

[03:05:44 - 03:06:01]  That's why like changing the embedding model was not something that anyone was willing to do unless like the experiments showed a true true uplift in like. 

[03:06:01 - 03:06:02] performance.

[03:06:02 - 03:06:07]  Like nobody wanted it because it was a huge undertaking.

[03:06:07 - 03:06:19]  And another thing I can tell you at least, you know, from Amazon is I showed you like, you know, there's the BM25 and then you have the semantic search, right?

[03:06:20 - 03:06:26]  So one way that, you know, we were able to keep the kind of embedding. 

[03:06:26 - 03:06:41] em costs and like time under some like rag and budget was em we would only use the semantic search on say the top. 

[03:06:42 - 03:07:01] 90th percentile of document like because you know there are like say for example for any kind of search let's say whether it's netflix like amazon google whatever like they kind of gather hero 6 over time like what are like. 

[03:07:01 - 03:07:04] the typical queries they see a lot, right?

[03:07:04 - 03:07:14]  Like, I don't know, I'm just making things up, but you could imagine like air fryer, searching for air fryer, that might be like a very typical thing.

[03:07:14 - 03:07:25]  So what we would do is we would look at like, you know, the kind of the most common queries, if you will, and the documents that. 

[03:07:25 - 03:07:33] would kind of respond to those and we would really just try to embed those.

[03:07:34 - 03:07:39]  So we wouldn't like embed everything and anything that we had because there were like. 

[03:07:40 - 03:08:00] sort of documents or if you will products things that would hardly ever be surfaced or anybody would look for them so that's how you that i would i would say that's one way like try to see how much you can get by using like you know. 

[03:08:01 - 03:08:05] Weaker methods and just using the embedding for things that are. 

[03:08:06 - 03:08:09] you know, maybe more useful. 

[03:08:10 - 03:08:11] Okay. 

[03:08:12 - 03:08:15]  and the whole A B testing framework, it's going to be challenging one, right?

[03:08:16 - 03:08:26]  Like if I have to try with different chunks, different em, like different parameters, then out em, but again and again, like run that pipeline again and run the evaluation. 

[03:08:27 - 03:08:34] Yeah, so we wouldn't at least at Amazon, we didn't use to run the AB testing with the chunks really.

[03:08:34 - 03:08:34]  Okay.

[03:08:34 - 03:08:41]  The AB test, the live AB testing, that was reserved for like true. 

[03:08:42 - 03:09:06] model changes like you know if you were say using model one versus model two to embed right um but you wouldn't run a b testing necessarily for chunking those things were more of offline testing like as i said you know recall that k having like you know your typical setup. 

[03:09:06 - 03:09:13] ses that you want to make sure you can always answer pretty well, so that those were kind of. 

[03:09:15 - 03:09:16] what we would do. 

[03:09:17 - 03:09:19] but thank you. 

[03:09:20 - 03:09:36] So a quick question regarding where you also based on your experience, peg also and q lora where you using very commonly because of the challenges of lower GPU memory kind of.

[03:09:36 - 03:09:38]  Oh yeah, yeah, we use that all the time.

[03:09:39 - 03:09:39]  Yeah. 

[03:09:40 - 03:09:44] p0Well, pef is like the umbrella, right?

[03:09:45 - 03:09:50]  Like, you know, there are many, it's literally parameter efficient fine tuning.

[03:09:50 - 03:09:57]  So there are many methods under that umbrella, and Laura is just one of the. 

[03:09:58 - 03:10:01] better known, better performing ones, I would say. 

[03:10:02 - 03:10:05] So in that you were using Q lora kind of thing more often.

[03:10:05 - 03:10:05]  Yeah, yeah.

[03:10:06 - 03:10:08]  Well, that that was our go to.

[03:10:08 - 03:10:12]  Like nobody ever wants to do a full fine tuning if they don't have to.

[03:10:13 - 03:10:16]  Okay, so that's where I'm just okay, got it.

[03:10:16 - 03:10:17]  Thank you.

[03:10:17 - 03:10:18]  Mm hmm, sure.

[03:10:19 - 03:10:22]  The other question I had was. 

[03:10:22 - 03:10:32] When we were discussing rag and re-ranking, you we were discussing BM twenty five word search and the vector search and you used vector search as dense search.

[03:10:32 - 03:10:35]  Just curious, is there anything like sparse search then?

[03:10:36 - 03:10:37]  Or it's just. 

[03:10:38 - 03:10:44] There is, yeah, there are also sparse em methods.

[03:10:44 - 03:10:56]  So like the embedding search, like semantic search is usually called dense search, and there are like sparse methods as well. 

[03:10:57 - 03:11:14] There's actually like, you know, if you want to, if you go to this library, search for it, like you will see all sorts of essentially different algorithms for search.

[03:11:14 - 03:11:17]  I mean, there's no one size fit all.

[03:11:17 - 03:11:19]  There are so many variations that. 

[03:11:20 - 03:11:20] Um. 

[03:11:21 - 03:11:22] For sure.

[03:11:22 - 03:11:23]  And combinations, actually.

[03:11:24 - 03:11:40]  So, sorry, I would say like, you know, for example, and I know this is true in other places, not just Amazon, like you have, you know, the lexical searches, obviously the semantic search, and then there are what's called quote-unquote behavioral search.

[03:11:40 - 03:11:45]  So it's more like heuristic things that over time. 

[03:11:46 - 03:11:51] the company has collected as useful search methods if you will. 

[03:11:53 - 03:11:54] tm. 

[03:11:54 - 03:11:55] sure, um. 

[03:11:57 - 03:11:57] Okay. 

[03:11:59 - 03:12:02] And the other, this is maybe a curious question again.

[03:12:03 - 03:12:06]  We were talking about RL, LP, right?

[03:12:06 - 03:12:07]  Reinforced learning.

[03:12:07 - 03:12:07]  RL. 

[03:12:07 - 03:12:08]  RLHF. 

[03:12:08 - 03:12:09]  yeah.

[03:12:09 - 03:12:11]  L, LFP, right, whatever it is.

[03:12:11 - 03:12:18]  Like, is it just the end user's preference or there is some more science to it or categorization to it?

[03:12:18 - 03:12:21]  I'm sure there is a rubric that the end user uses.

[03:12:21 - 03:12:25]  Or if it is just a leaderboard study, then you just put it in front of two people. 

[03:12:25 - 03:12:30] And over a period of time, you collect data to choose checkpoint A or checkpoint B.

[03:12:31 - 03:12:35]  I'm just trying to understand, is there more to it or it is just a user preference?

[03:12:35 - 03:12:37]  No, no, there is a lot more to it.

[03:12:37 - 03:12:44]  And so basically, you know, with vllms, right?

[03:12:44 - 03:12:50]  Like, you know, you have these frontier labs, they, you know, they go like do the. 

[03:12:50 - 03:12:52] Like training from scratch, right?

[03:12:53 - 03:12:55]  So that's the pre-training phase.

[03:12:56 - 03:13:04]  Then there is like, you know, kind of fine-tuning phase, which is like that they try to, or they call it supervised fine-tuning.

[03:13:04 - 03:13:08]  So it's like making the model a little better, okay?

[03:13:09 - 03:13:15]  Then there is what's called post-training fine-tuning or. 

[03:13:15 - 03:13:19] it's essentially like preference em. 

[03:13:19 - 03:13:27] like kind of, I don't want to call it optimization, but preference tuning, like, you know, alignment with human preferences.

[03:13:28 - 03:13:42]  Now, one of the methods and the first one is what ChatGPT did, which was reinforcement learning from human preferences, which is what you were saying, like people literally were sitting saying, I like A versus B, this, that, like, and then. 

[03:13:43 - 03:13:53] using those preferences, they built a reward model that they could then use to help kind of. 

[03:13:53 - 03:13:59] push the model to put out responses that are more aligned with human preferences.

[03:13:59 - 03:14:15]  But since then, there has been other methods that are based in reinforcement learning, you know, um, theory that people have come up with, like the dpo, grpc, these are now like methods. 

[03:14:16 - 03:14:22] As part of the whole reinforcement learning that are easier to implement.

[03:14:23 - 03:14:27]  So you don't need to have people saying yes, no kind of a thing.

[03:14:28 - 03:14:33]  It's essentially like verifiable reward, so you can automatically verify.

[03:14:34 - 03:14:39]  So that then helps the model kind of understand the. 

[03:14:40 - 03:14:46] like it's used a lot in the coding agents, for example, so. 

[03:14:46 - 03:14:50] The point is, it's a whole kind of science by itself.

[03:14:50 - 03:15:05]  It's not easy at all because, like, building the verifier, you know, the reward, how you reward the model, all of these things are actually very difficult.

[03:15:06 - 03:15:10]  It's not a simple thing really to do. 

[03:15:11 - 03:15:13] And so that's yeah.

[03:15:14 - 03:15:15]  Understandable.

[03:15:15 - 03:15:21]  Uh, and all of these are very statistical methods or just, you know, machine learning, um, methodologies.

[03:15:21 - 03:15:26]  But at the end of the day, you put the model in front of a user, and there is no replacement for that, right?

[03:15:27 - 03:15:28]  You finally need to get the user feedback.

[03:15:29 - 03:15:29]  Yeah. 

[03:15:30 - 03:15:30]  eventually, yeah.

[03:15:30 - 03:15:38]  And that's why, I mean, I think even right now, still there's like sometimes I see at the ChatGPT, it says, do you prefer A or B?

[03:15:38 - 03:15:41]  I think they still like try to collect that feedback. 

[03:15:43 - 03:15:43] Thank you. 

[03:15:46 - 03:15:47] This was a great session today.

[03:15:47 - 03:15:47]  Thank you.

[03:15:48 - 03:15:48]  Thank you.

[03:15:49 - 03:15:49]  Sure. 

[03:15:50 - 03:15:51] Any other questions?

[03:15:52 - 03:16:06]  I I not necessarily a question, but um I did get lost on the keyword search and like the like the funneling from 1 million chunks hybrid rerank and then to LLM.

[03:16:06 - 03:16:10]  Is there anything in the reference material that I could like read more about it?

[03:16:10 - 03:16:14]  And then maybe like look back at the session or. 

[03:16:14 - 03:16:15] I know it's already we're past time.

[03:16:16 - 03:16:16]  So I don't know if you have.

[03:16:16 - 03:16:17]  Yeah, no, that's okay.

[03:16:18 - 03:16:25]  I'm just gonna write down your name so I can maybe message you because I have to look in the references to see off top of my head.

[03:16:25 - 03:16:31]  I don't remember, but there's a lot of yeah, and I'm happy.

[03:16:31 - 03:16:33]  I mean, people can drop off if they want to.

[03:16:33 - 03:16:35]  I'm happy to actually explain it.

[03:16:35 - 03:16:37]  Let me just go back to the. 

[03:16:38 - 03:16:52] Like where I got, and I'll tell you where I got lost because, um, like on the left hand side we have engineering spec, you know, and then sam got ranked to bm25, we got rank one. 

[03:16:53 - 03:16:56] But you could say the same about security access, right?

[03:16:57 - 03:16:59]  So this I got lost somehow.

[03:16:59 - 03:17:04]  The score came for engineering spec, and then I don't know.

[03:17:04 - 03:17:06]  Let me show you the slide.

[03:17:06 - 03:17:06]  I don't know.

[03:17:06 - 03:17:08]  Is this the one that you were saying?

[03:17:10 - 03:17:11]  It's sam share. 

[03:17:12 - 03:17:15] I think maybe it's a side of 39, 40.

[03:17:16 - 03:17:17]  Yeah, these, these right here.

[03:17:18 - 03:17:24]  So this on the side before this one, you have like the dense versus bm25.

[03:17:25 - 03:17:25] uh-huh. 

[03:17:26 - 03:17:31] and I got lost on like why is engineering spec cooling. 

[03:17:32 - 03:17:33] coming out on top, right? 

[03:17:34 - 03:17:36] Because between. 

[03:17:36 - 03:17:49]  I don't remember off top of my head what the question was, but I think it tries to like map, for example, the temperature to in that engineering spec.

[03:17:49 - 03:17:53]  So it like finds it in that. 

[03:17:53 - 03:17:58] so that's like the exact term um. 

[03:17:59 - 03:18:10] Like when it does that GPU or the inlet temperature, I think that's the one that maps to something in that engineering spec. 

[03:18:11 - 03:18:19] Oh, so the BM25 score for that doc was higher, and that contributed to the what does RRF mean?

[03:18:19 - 03:18:20]  What does that mean?

[03:18:21 - 03:18:24]  The reciprocal rank fusion.

[03:18:24 - 03:18:33]  So it's literally just a way of combining, and it's very common to use in like information retrieval.

[03:18:33 - 03:18:37]  Like here we have even BM25 and dense, as I said, there are. 

[03:18:37 - 03:18:44] Like hybrid behavioral methods sometimes like behavioral, I shouldn't say hybrid methods as well.

[03:18:44 - 03:18:59]  And you can essentially use this RRF to kind of combine all of these and rank them like kind of compare apple to apple in a way that that's what it's doing. 

[03:19:01 - 03:19:01] Okay.

[03:19:02 - 03:19:03]  I I I think so.

[03:19:04 - 03:19:16]  Yeah, so what you can think about this one is that there are two two uh points that you are uh marking it against, and then in one uh it got to the second place, in the other the others uh only one was marked, right?

[03:19:16 - 03:19:24]  So whenever the reranking was happening, it actually saw that only this document uh was supposed to be relevant in both. 

[03:19:25 - 03:19:31] versus the other two's were either like relevant, there was one relevant in one one field, but it was not relevant at the other one.

[03:19:31 - 03:19:36]  So then when you have aggregated score, that's why the engineering got uh pushed up.

[03:19:38 - 03:19:43]  Oh, okay, yeah, okay, yeah, I was, I see the dashes now, I didn't see the dashes.

[03:19:43 - 03:19:44]  That's okay, yeah. 

[03:19:45 - 03:19:52] And then on the next slide, so it all ties together and improving the quality of our rag, right?

[03:19:53 - 03:19:53]  So. 

[03:19:55 - 03:20:03] I'm trying to, I'm trying to like paint the line between like the buying quarter and crossing quarter and how it relates to the ranking from the previous.

[03:20:03 - 03:20:06]  So let's put it this way.

[03:20:06 - 03:20:14]  So the 1 million chunks, okay, let's say that's all of your chunks for now.

[03:20:14 - 03:20:16]  Let's just say so what. 

[03:20:17 - 03:20:46] usually happens is you use the bm25 and then you know the dense retrieval on this 1 million and you whatever comes back you use that r r f and you pick the top 50 based on the score from this one okay okay now that you have this top 50You can now go to this is a little.

[03:20:47 - 03:20:51]  And now that I'm looking at it, I see it's a little confusing.

[03:20:51 - 03:20:56]  This by encoder, this is essentially how the semantic search works.

[03:20:57 - 03:21:06]  So what the semantic search does it, let's say you're using sentence bert to embed your. 

[03:21:06 - 03:21:07] codex, okay?

[03:21:07 - 03:21:12]  So the query from the user comes in, how many PTO days are there?

[03:21:13 - 03:21:16]  It embeds that into an embedding.

[03:21:17 - 03:21:21]  Then you have your chunks that were embedded using the same model.

[03:21:21 - 03:21:30]  And so the semantic search, that dense vector search, then uses this by encoder. 

[03:21:30 - 03:21:38] architecture essentially to compare and you know get the chunks that are relevant.

[03:21:38 - 03:21:48]  So that like H and S W that I was telling you or any other like approximate nearest neighbor that you would use kind of uses this.

[03:21:48 - 03:21:50]  So this would be that for that part. 

[03:21:51 - 03:22:02] Then when you get your BM25, you get this one, you combine and pick the top 50 from that hybrid, then you can put those through this cross encoder.

[03:22:02 - 03:22:04]  So this is a different architecture.

[03:22:04 - 03:22:17]  So instead of having these two you know, query and chunk going in, getting encoded, and then getting compared, you can think of the cross encoder architecture as just like. 

[03:22:17 - 03:22:22] All the wires in your model are kind of crisscrossing.

[03:22:22 - 03:22:28]  So you put in your query and the chunks together to go into that model.

[03:22:28 - 03:22:31]  But it's a bigger and more complex model.

[03:22:31 - 03:22:34]  That's why it takes longer to run.

[03:22:34 - 03:22:36]  That's why you only put. 

[03:22:36 - 03:22:44] The top 50 chunks that you got through this and that gives you then better scoring.

[03:22:44 - 03:22:54]  And then you can use those scores and just say pick the top five and that becomes what you see the top five that then goes to the em. 

[03:22:56 - 03:22:57] Okay, I get, thank you.

[03:22:57 - 03:22:58]  I got that now.

[03:22:59 - 03:23:03]  But the question that's bothering me now is that, uh, how to pick an embedding model?

[03:23:04 - 03:23:11]  Because it seems like it's a very important model for later on with how your data scales, right?

[03:23:12 - 03:23:12]  Exactly.

[03:23:13 - 03:23:19]  So like, I think the range goes from like 364 to like 1024 or something like that. 

[03:23:19 - 03:23:19]  right?

[03:23:19 - 03:23:29]  Even more like, um, and i can tell you the and it's not trivial like just to give you an idea um. 

[03:23:31 - 03:23:35] you know, like we were experimenting, like going from. 

[03:23:36 - 03:23:45] tdd, uml, rto, veo, em, whatever, just doing that. 

[03:23:45 - 03:24:03] It was going to require so many more GPUs and like building our infrastructure that when we ran like a very small scale experiment, we didn't even see enough lift. 

[03:24:03 - 03:24:09] In you know the kind of like we essentially did a very small scale A B testing.

[03:24:09 - 03:24:10]  It's just yeah that way.

[03:24:11 - 03:24:21]  And we didn't really see the business metrics even moving enough to justify the cost of spending so much on more tpus just to have. 

[03:24:22 - 03:24:24] like a bigger em bedding size, right?

[03:24:24 - 03:24:34]  So it is a very important kind of like the model and the size of the em bedding are really, really important.

[03:24:35 - 03:24:37]  Um, and. 

[03:24:38 - 03:24:51] I would say for at least any use case I have dealt with, we have ended up building our own embedding model so that it's kind of fine tuned to the use case.

[03:24:51 - 03:24:56]  Like as you can imagine for Amazon, like you don't want to just take an off the shelf model.

[03:24:56 - 03:25:00]  But you know, if your use case isn't that. 

[03:25:00 - 03:25:03] You know, crazy and specialized.

[03:25:03 - 03:25:13]  You can start with off the shelf like embedding models and kind of see how it goes, and then slowly trying to maybe fine tune it through what you have. 

[03:25:15 - 03:25:24] Okay, so the approach is you like the size of the embedding model depends on your data, what type of embedding model and how you fine tune it depends also on your data.

[03:25:25 - 03:25:37]  But I wouldn't really like jump to like honestly even 1024 sometimes might be too much, you may not need it, like you can have half of that you know in your embedding size. 

[03:25:38 - 03:26:01] So, like, you don't need to go too big on the embedding size or even the model being that complicated, because at the end of the day, it's like really used for this first level retrieval, and then anything after that that you're re-ranking, then you can bring in like more powerful, bigger models. 

[03:26:03 - 03:26:08] Sorry to ask another follow-up, but doesn't matter which em, which because we covered the rag.

[03:26:08 - 03:26:13]  Now we're talking about the embeddings, but now like when it comes down to like the last layer of this pyramid, right?

[03:26:14 - 03:26:18]  Doesn't matter which vllm we pair with our embedding model. 

[03:26:20 - 03:26:25] Um, I would say yes and no.

[03:26:25 - 03:26:30]  A lot of lllms do fairly, I would say okay.

[03:26:31 - 03:26:56]  Um, Honestly, the the thing that as I said to me has made the biggest difference is how you like how the prompt is packed, like how you build the context, what's the instructions you're giving it those like the orders, those have made a lot more difference than the actual element that we were using. 

[03:26:57 - 03:26:59] Okay, okay, okay.

[03:26:59 - 03:27:00]  Thank you so much.

[03:27:01 - 03:27:09]  One way you can think about this one is that when you do embedding, you you can just return like a results like in Google, right?

[03:27:09 - 03:27:11]  So you try to select the best results that you can have.

[03:27:12 - 03:27:19]  And then in your prompt for the model, you will have something like only use the results I give you, right?

[03:27:19 - 03:27:27]  So you send that to different models, and if the model is smart enough, it will just review and then get the information from the results. 

[03:27:27 - 03:27:36] But if you embed something that is incorrect, it doesn't matter how smart the model is, because it will just return you junk, or it will just say there's nothing there. 

[03:27:38 - 03:27:39] Okay, okay. 

[03:27:39 - 03:27:40]  okay.

[03:27:40 - 03:27:41]  That clears that up.

[03:27:41 - 03:27:42]  Thank you so much.

[03:27:42 - 03:27:43]  Thank you, thank you.

[03:27:43 - 03:27:43]  Sure. 

[03:27:47 - 03:27:48] any other questions? 

[03:27:53 - 03:27:57] I just saw someone was asking about references.

[03:27:57 - 03:27:58]  It's already there.

[03:28:00 - 03:28:02]  It says week two underscore references.

[03:28:02 - 03:28:04]  It's under the files and course content. 

[03:28:06 - 03:28:08] No, it was not asking about references.

[03:28:09 - 03:28:12]  Derek had a question and you said that you would send him something.

[03:28:13 - 03:28:16]  I said, you can get the reference section, right?

[03:28:16 - 03:28:17]  So that everybody can benefit.

[03:28:18 - 03:28:19]  Okay, okay, yeah.

[03:28:19 - 03:28:22]  I thought you were asking about the reference document, so. 

[03:28:26 - 03:28:45] Sorry, um, okay, so uh feel free to send your messages uh on the Q and A section on the course side, and I will see you actually in two weeks, cause next week is uh Thanksgiving, so I hope you enjoy your. 

[03:28:45 - 03:28:53] forte or whatever you eat, happy thanksgiving, thank you, and i'll see you in a couple of weeks. 

[03:28:53 - 03:28:54] right, take care. 

[03:28:55 - 03:28:56] tao em bye bye.

---

## 笔记来源与原文链接

**来源**：得到大脑（biji）笔记 ｜ **note_id**：1930718822898644800 ｜ **原始笔记**：[https://www.biji.com/note/1930718822898644800](https://www.biji.com/note/1930718822898644800) ｜ **原视频**：[https://b23.tv/KyOoh7l](https://b23.tv/KyOoh7l) ｜ **创建**：2026-12-24 22:20:25 ｜ **导出**：2027-01-01
