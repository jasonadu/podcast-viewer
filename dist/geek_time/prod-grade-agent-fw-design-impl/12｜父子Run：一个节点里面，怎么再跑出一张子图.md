# 12｜父子 Run：一个节点里面，怎么再跑出一张子图
你好，我是李号双。

[第 03 讲](https://time.geekbang.org/column/article/1021878 "") 我们聊四种 body 的时候，最后一种 SubPlanBody 我埋了个伏笔，说一个节点里装的可以是另一张完整的图，多 Agent 会从这里长出来。 [第 08 讲](https://time.geekbang.org/column/article/1024619 "") 看 Run 的字段时，也有 parent\_id、depth 这两个当时没展开的身份信息。这一讲，我们把这条线收口：当一个节点的 body 是另一张 Plan 时，一次执行内部会发生什么，Run 为什么会因此长成一棵树。

先给没接触过相关概念的同学铺个底。一个东西内部再装一个同类的东西，叫 **递归**，最直观的例子是俄罗斯套娃或者文件夹里还能建文件夹；这一层套一层的关系画出来就是一棵树，像家谱、像公司的组织架构。普通程序里，“函数 A 内部调用函数 B”，这层谁套着谁的关系只活在代码运行的当下，它恰恰是 [第 01 讲](https://time.geekbang.org/column/article/1021703 "") 说的那种隐式、瞬时、存不下来的东西。这一讲要做的，就是把这种嵌套关系也变成显式的数据——一棵能存下来、能看见，甚至能挪到另一台机器上的 Run 树。这是内核部分的最后一块拼图，把它想通了，后面整个多 Agent 协作你都会觉得顺理成章，因为 **多 Agent 在这套内核里不需要任何新引擎**。

## 先把问题引出来：advise 本身变复杂了

我们的售后图一直是 lookup → advise 这么简单。现在 advise 不再是一拍脑袋出结果，它内部有一条自己的小流程：先做初判，再查退款政策，最后综合定稿。怎么安放这段小流程？

你有两个看起来直接、其实都有问题的选择。

第一个，把这三小步 **摊平** 塞进父图，于是父图变成 lookup → draft → policy → final 四个节点。问题是，这套“初判—查政策—定稿”的逻辑可能在很多地方都要用，摊平之后它和外层流程死死绑在一起，没法单独复用；而且父图节点越来越多，本来属于 advise 内部的细节，全暴露在最外层，图读起来越来越费劲。

第二个，在 advise 的 body 里 **用普通函数调用** 把这三步串起来。这就退回了第 01 讲的老问题：内部执行进度又藏回了代码运行的当下，这三小步崩了没法单独恢复，也看不到它们的事件和状态。

第三条路，也是我们的新选择：让 advise 这个节点的 body 是一张独立的 Plan，轮到它时，用同一套内核、同一个调度器，递归地起一次子 Run 把这张子图跑完，再把子图的终端输出传回来。对外它仍然只是父图里的一个节点，对内它是一次完整的执行。这正是第 03 讲那句“位置不变、换个 body”最有分量的一次应用。

## 机制：子 Run 是一次独立的执行，挂在父 Run 下面

我们先定义 advise 内部那张子图：

```
def build_advise_plan():
    sub = Plan()
    sub.add(
        Node("draft", FnBody(lambda text, ctx: f"初判（{text}）：符合退款条件")),
        Node("policy", FnBody(lambda d, ctx: d + "；政策：超时未发货可退")),
        Node("final", FnBody(lambda d, ctx: Outcome.ok(d + "；最终建议退款")), terminal=True),
    )
    sub.edge("draft", "policy")
    sub.edge("policy", "final")
    return sub
```

然后父图里，advise 这个位置装的就是它，用的是四种 body 里的最后一种：

```
parent = Plan()
parent.add(
    Node("lookup", FnBody(lookup_order)),
    Node("advise", SubPlanBody(build_advise_plan()), terminal=True),
)
parent.edge("lookup", "advise")
```

父图跑到 advise 时，调度器通过激活端口起一个子 Run，这个过程的核心代码其实非常短：

```
async def activate(self, spec, task, parent_run, node_id="", *, input=None, llm=None, tools=None):
    # Run.child_of 从父对象算出 depth（比父深一层），超 _MAX_RUN_DEPTH 当场抛 RecursionError
    child = Run.child_of(parent_run, spec, task=task, input=input, llm=llm, tools=tools)
    # 在父日志记一条 DELEGATED 事实、带上 child_run_id：崩了才能把这个子 Run 接回来
    await self.scheduler._commit(parent_run, DELEGATED,
                                 {"node": node_id, "child_run_id": child.run_id})
    await self.scheduler.drive(spec, child)            # 用同一个调度器把它跑完
    result = {"run_id": child.run_id, "state": str(child.state),
              "output": child.final_output, "shared": child.shared}
    if child.state == FAILED:
        result["error"] = str(child.final_output)      # 子失败：如实回报，由调用方处理
    return result
```

代码里的 raise 是 Python 主动抛出异常的写法：程序在这判断出了问题，就主动中断、把错误上报出去， [第 04 讲](https://time.geekbang.org/column/article/1021885 "") 见过的 try/except 则是在另一端把它接住。

SubPlanBody 的主干就是调一下 ctx.spawn 启动子 Run，再把结果取回来；中间那几个分支（恢复、子挂起、子失败）是 one-ledger 为“委派到一半出事”准备的，你先认识一下，多 Agent 恢复那部分我们会细讲：

```
async def run(self, input, ctx):
    if ctx.resume_value is not None:          # 两步恢复：子 Run 已单独恢复、结果作为本节点恢复值带回
        return Outcome.ok(ctx.resume_value)   # 这时绝不能再 spawn，否则那个干完活的子 Run 就成了孤儿
    result = await ctx.spawn(self.spec, str(input or ""),
                             input=self.seed(str(input)) if self.seed else None,
                             llm=self.llm, tools=self.tools)
    if result.get("state") == "suspended":   # 子挂起：把父节点也挂起，问题连同 child_run_id 一起往上带
        return Outcome.park("delegation",
                            payload={"child_run_id": result["run_id"]},
                            question=result.get("question", ""))
    if result.get("state") == "failed":      # call 语义：子失败就让这个节点失败，绝不包装成普通输出
        raise RuntimeError(result.get("error") or result.get("output"))
    return Outcome.ok(result.get("output"))  # 默认只回最终结果，想看全部 shared 再显式取
```

这里括号里的 seed、llm、tools 都是 SubPlanBody 的可选注入：seed 是子图开场要写进去的状态，llm、tools 是显式指定这个子 Run 用哪个模型、哪套工具；都不给，就默认沿用父这一层的。你在前面看到的 `SubPlanBody(build_advise_plan())` 只传了子图本身，走的就是默认。

你看，这个子 Run 有自己独立的 run\_id，它的 parent\_id 指向父 Run，depth 比父深一层；它有自己的 shared、自己的 node\_states，像任何一次普通 Run 一样被同一个调度器一波一波推进。等它跑到终端节点 final，final 的输出被取回来，成为父图里 advise 这个节点的输出，父图再继续往后走。

而子 Run 跑的过程中发出的每一个事件，都带着父 Run 的 id（就是那个 parent\_id），于是不管嵌套多少层，事后都能顺着这些 id 把整棵 Run 树的来龙去脉重新串起来，这是第 13 讲聊事件时你会看到的。

![](images/1027193/0f880c03d5ac4c1879e5739470a42fe4.png)

这里有一个特别值得你停下来欣赏的设计：子 Run 和父 Run 是 **同一个 Run 类、同一个调度器、同一套状态机和通道机制**，没有为“嵌套”单独发明任何新东西。所以不管你套三层还是五层，处理每一层的代码都完全一样，系统的复杂度并不会随着层级加深而膨胀。

这种“用同一组零件反复组合、组合出来的东西还能再当零件用”的性质，叫 **自相似**，它是一套原语设计得足够正交、足够闭合的标志。你以后看到主管管专家、专家下面还有小组，心里就不会慌——那不过是同一套机制多叠了几层。

## 为什么子 Run 的状态默认是私有的

这里有个很重要的设计决定：子 Run 的 shared、node\_states 和父 Run **默认完全隔离**。子图内部 draft、policy 之间怎么传数据、记了什么中间态，父图一概看不到；父图的共享状态，子图也不会随手改动。父和子之间只通过两个明确的口子交换数据：父节点的输出作为子 Run 的初始任务输入递进去，子 Run 的终端输出作为结果传回来。

为什么这么“生分”？这其实就是软件工程里反复强调的信息隐藏：两个模块最好只通过明确的接口打交道，别伸手去改对方的内部字段，否则一旦对方内部调整，你这边处处受牵连。

不少框架的子图机制踩过的坑正是如此——子图和父图共享一块状态，结果子流程内部的临时变量悄悄污染了父流程的消息通道，或者父流程读到了子流程改了一半的半成品，出了问题极难排查。

默认私有、显式传进传出，数据跨界的每一处你都看得见，模块内部自成一体、对外边界清楚，复用才成立。等多 Agent 那部分讲到“黑板协作”时，你会看到确实存在“父子共享一块状态”的需求，那时我们是 **显式** 地打开共享，而不是让它默认漏给你——默认收紧、需要时显式放开，永远比反过来安全。

## 两道必须有的保险：防环、失败传播

子 Run 可以再嵌套子 Run，于是马上出现了两个绕不开的问题，框架必须在结构上兜住，而不是寄希望于使用者小心。

**第一是防止无限互相激活。** 设想两个 Agent，A 的节点里激活 B，B 的节点里又激活 A，如果没有约束，Run 树只会越长越深，直到资源耗尽。靠“相信模型记得别互相调用”是靠不住的。

框架的做法是给 Run 树一个最大深度（默认 8 层），每起一个子 Run，depth 加一，一旦超限直接抛出 RecursionError，并明确提示“检查是不是出现了循环委派”，就是上面 activate 里那两行。把失控挡在结构层面，比事后排查一个烧钱的死循环可靠得多。

**第二是失败怎么传。** 这种“干完就回到父节点”的协作，叫 **call 语义**——父始终掌握控制权，子只是被委派去完成一段活儿，就像你把一件事交代给同事，他办完把结果交回给你，期间你始终是这件事的负责人。那么子 Run 如果失败了，绝不能被包装成一个“正常输出”让父节点稀里糊涂继续往下走。

你在上面两段代码里也看到了：activate 如实把子 Run 的 FAILED 状态回报，SubPlanBody 一看到 failed 就直接抛错、沿 Run 树向上，由父这一层决定是重试、兜底还是跟着失败。你可以在更外层用自己的 body 捕获它做降级，但“子失败被静默吞掉”这种最危险的情况，默认不会发生。

## 父子之间到底传了什么

那么父子具体传了什么？形式上和普通函数“传参进去、拿返回值出来”一模一样：父节点把输入整理成一句任务递进去，子 Run 跑到终端节点，默认只把 final\_output 传回来。

这里有个容易忽略的细节：激活端口返回的字典其实带着子 Run 的完整 shared，但 SubPlanBody 默认只取 output 这一项——又是那个一贯的取舍，默认给你最少、最不容易出错的那部分，真要看子流程的全部状态，再显式地多取。

## 激活在哪执行，是一个可以换的端口

你可能注意到，前面一直说“通过激活端口”启动子 Run。这背后是又一处机制与策略的分离。内核只定义了一个 SubagentPort 协议：给我一个子 Plan、一个任务、一个父 Run，还我结果。

默认实现 InProcessActivator 在 **同一个进程内** 用同一个调度器把子 Run 跑出来。将来你想把这个子流程丢到另一台机器、用 RPC（远程过程调用，就是像调本地函数一样去调另一台机器上的程序）或 A2A（Agent 与 Agent 之间互相调用的协议）调一个远程 Agent，只需要再写一个满足同一协议的远程激活器注入进来，内核和你写的父图一行都不用改。

“这段活儿在哪执行”被藏到了端口后面，这叫位置透明，第 33 讲讲端口与适配器时还会系统地讲。这一讲你只要知道：本地递归和远程调用，对父图是同一种写法。

## 为多 Agent 收一个尾，也划一条界

到这儿你应该已经隐约看到多 Agent 的全貌了：所谓一个 Agent 调用另一个 Agent，最常见的形态就是父图某个节点用 SubPlanBody 激活一个子 Run，而子 Plan 内部完全可以有自己的模型调用、自己的工具集、自己的提示词——它就是一个完整的“专家 Agent”。

售后场景里，advise 想再细致些，就可以把“账单专家”“风控专家”各做成一张子图，需要谁的意见就激活谁的子 Run、拿回结论。主管带若干专家、层级嵌套、流水线分工，都不过是 Run 树的不同形状。

但要诚实地划一条界，免得你以为子 Run 能涵盖一切协作。还有一种协作叫 **交棒**（handoff）：当前 Agent 判断“这活该另一个 Agent 接”，于是自己退场、控制权交出去且 **不回来**。它不是“起一个子 Run 等它返回”，恰恰相反，它不叠层、不返回，本质是同一张图里用 Goto 跳到另一个 Agent 节点、且不画回来的边。所以它连子 Run 都不产生，用的是第 06 讲的 Goto。

这三种协作模式——干完回来的 call、交棒不回的 transfer，以及靠共享状态联动的黑板——是多 Agent 模块的重头戏，第 27 讲会专门讲。这一讲你只要牢牢掌握 call： **一个节点递归起一个状态私有、受深度和失败规则约束的子 Run。**

## 总结

**一句话记住：图上的一个节点，跑起来可能是一整棵 Run 树。**

SubPlanBody 把“节点的位置”和“执行的内容”解耦——对外它只是父图里普普通通的一个点，轮到它时，内核经激活端口递归起一个完整的子 Run，跑完把终端输出传回来。本质是把原本藏在函数栈里的嵌套，变成了显式、可追溯的 Run 树。

这套设计的精髓有三：

1\. **自相似**——父子共用同一个 Run 类、同一套调度器和状态机，套三层五层代码完全一样，复杂度不随深度膨胀

2\. **默认隔离**——子 Run 的 shared 和 node\_states 与父完全私有，只通过输入输出显式交换，边界清楚才能复用

3\. **两道保险**——最大深度挡住 A→B→A 的无限互调，失败沿树上抛、不被当成普通输出静默吞掉

最后留一个扩展点： **“在哪执行”** 藏在激活端口后面，本地递归是默认实现，换远程 RPC 或 A2A 只需换适配器、内核一行不改。多 Agent 的 call 形态就是这棵 Run 树；交棒不回的 handoff 是同图 Goto，留到后面讲。

## 思考题

这一讲我们把多 Agent 协作分成了三种：call（起个子 Run、干完把结果传回来）、handoff（交棒出去、自己不回来了），以及后面要讲的黑板协作（大家共享一块状态一起干活）。

请你回想一下自己工作或生活里的协作场景，不管是团队开会、跨部门对接，还是家里分工做家务，挑一个，说说它更像上面哪一种？为什么？

欢迎在留言区写下你的例子和判断，也看看别人举的场景，说不定你会发现：原来同一件事，换个角度归类就不一样了。