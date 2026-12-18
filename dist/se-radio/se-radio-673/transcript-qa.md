# SE Radio 673: Abhinav Kimothi on Retrieval-Augmented Generation

- 播客：Software Engineering Radio，2025-06-18，时长 55:55
- 主持：Priyanka Raghavan ｜ 嘉宾：Abhinav Kimothi
- 整理：按「提问 — 回答」归并，段首标注该段起始时间戳；每三个提问为一章


---

## Chapter 1 · Q1–Q3 · LLMs, Prompts and Context Windows

*第 1 章：大语言模型、提示与上下文窗口（问题 1–3）*


### Opening

*开场*

**Priyanka Raghavan** `00:18`

Hi everyone, I’m Priyanka Raghavan for Software Engineering Radio and I’m in conversation with Abhinav Kimothi on Retrieval Augmented Generation or RAG. Abhinav is the co-founder and VP at Yarnit, an AI-powered platform for content creation, and he’s also the author of the book, A Simple Guide to Retrieval Augmented Generation. He has more than 15 years of experience in building AI and ML solutions, and as you’ll see today, large language models are being used in numerous ways in various industries for automating tasks, using natural language input. In this regard, RAG is something that is talked about to enhance the performance of LLMs. So for this episode, we’ll be using the book from Abhinav to discuss RAG. Welcome to the show, Abhinav.

> 大家好，我是 Software Engineering Radio 的 Priyanka Raghavan，今天和我对谈的是 Abhinav Kimothi，主题是检索增强生成，也就是 RAG。Abhinav 是 Yarnit 的联合创始人兼副总裁，Yarnit 是一个由 AI 驱动的内容创作平台；他也是《A Simple Guide to Retrieval Augmented Generation》一书的作者。他在构建 AI 和机器学习解决方案方面有超过 15 年的经验。正如大家今天会看到的，大语言模型正被各行各业以多种方式用于自动化任务，输入用的是自然语言。在这方面，RAG 正是人们常提到的一种提升 LLM 表现的方法。所以本期节目，我们会借助 Abhinav 的这本书来讨论 RAG。欢迎来到节目，Abhinav。

**Abhinav Kimothi** `01:05`

Hey, thank you so much, Priyanka. It’s great to be here.

> 嘿，非常感谢你，Priyanka。很高兴能来这里。

**Priyanka Raghavan** `01:09`

Is there anything else in your bio that I missed out that you would like listeners to know about?

> 你的个人简介里，还有什么我漏掉了、但你希望听众知道的吗？

**Abhinav Kimothi** `01:13`

Oh no, this is absolutely fine.

> 哦，不用了，这样就非常好了。


### Q1 · What is a large language model?

*问题 1 · 什么是大语言模型？*

**Priyanka Raghavan** `01:16`

Okay, great. So let’s jump right in. The first thing — when I gave the introduction, I talked about LLMs being used in a lot of industries, but in the first section of the podcast we could just go over some of these terms, and so I’ll ask you to define a few of those things for us. So what is a large language model?

> 好，太好了，那我们直接开始。第一件事——刚才做介绍的时候，我提到 LLM 正被用在很多行业里，但节目第一部分，我们可以先把其中一些术语过一遍，所以我想请你为我们定义其中几个。那么，什么是大语言模型？

**Abhinav Kimothi** `01:34`

That’s a great question. That’s a great place to start the conversation also. Yeah, so large language models — very important — in a way, the LLM is the technology that ushered in this new era of artificial intelligence and everybody’s talking about it. I’m sure by now everybody’s familiar with ChatGPT and the likes. So these applications, which everybody’s using for conversations, text generation, etc., the core technology that they are based on is a large language model, an LLM as we call it.

> 这是个很好的问题，也是开始这场对话的很好的切入点。是啊，大语言模型——非常重要——从某种意义上说，LLM 就是开创了这个人工智能新时代的那项技术，人人都在谈论它。我相信到现在，大家对 ChatGPT 之类的产品都已经很熟悉了。这些应用，大家用来做对话、文本生成等等，它们所基于的核心技术就是大语言模型，也就是我们所说的 LLM。

**Abhinav Kimothi** `02:06`

Technically, LLMs are deep learning models. They have been trained on massive volumes of text, and they’re based on a neural network architecture called the transformer architecture. And they’re so deep that they have billions — and in some cases trillions — of parameters, and hence they’re called large models. What it does is that it gives them unprecedented ability to process text, understand text and generate text. So that’s sort of the technical definition of an LLM. But in layman terms, LLMs are sequence models, or we can say that they’re algorithms that look at a sequence of words and are trying to predict what the next word should be. And how they do it is based on a probability distribution that they have inferred from the data that they have been trained on. So think about it — you can predict the next word, and then the word after that, and the word after that. So that’s how they’re generating coherent text, which we also call natural language.

> 从技术上讲，LLM 是深度学习模型。它们是在海量的文本上训练出来的，基于一种叫作 Transformer 的神经网络架构。而且它们非常“深”，拥有数十亿、在某些情况下甚至数万亿个参数，因此才被称为“大”模型。这赋予了它们前所未有的处理文本、理解文本和生成文本的能力。这大致就是 LLM 的技术定义。但用通俗的话来讲，LLM 是序列模型，或者说，它们是那种看一串词、并试图预测下一个词应该是什么的算法。它们做这件事的方式，是基于从训练数据中推断出来的概率分布。你想想看：你可以预测下一个词，然后紧接着的那个词，再下一个词。它们就是这样生成连贯文本的，我们把这称为自然语言。


### Q2 · What is prompt engineering?

*问题 2 · 什么是提示工程？*

**Priyanka Raghavan** `03:15`

That’s great. Another term that’s always used is prompt engineering. A lot of us who go on ChatGPT or other kinds of agents, we just type in normally, but then you see that there’s a lot of literature out there which says if you are good at prompt engineering, you can get better results. So what is prompt engineering?

> 说得很好。另一个总被提到的术语是提示工程。我们很多人上 ChatGPT 或其他类型的智能体时，就是很平常地打字输入，但你又会看到有很多材料说，如果你擅长提示工程，就能得到更好的结果。那么，什么是提示工程？

**Abhinav Kimothi** `03:33`

Yeah, that’s a good question. So LLMs differ from traditional algorithms in the sense that when you’re interacting with an LLM, you’re interacting not in code or not in numbers, but in natural language text. So this input that you’re giving to the LLM in the form of natural language or natural text is called a prompt. So think of a prompt as an instruction or a piece of input that you’re giving to this model.

> 是啊，这是个好问题。LLM 与传统算法的不同之处在于，当你和 LLM 交互时，你不是用代码、也不是用数字在交互，而是用自然语言文本。所以你以自然语言或自然文本的形式给到 LLM 的这个输入，就叫作提示（prompt）。把提示想成你给这个模型的一条指令，或者一份输入。

**Abhinav Kimothi** `03:58`

In fact, if you go back to early 2023, everybody was saying, hey, English is the new programming language, because these AI models, you can just chat with them in English. And it may seem a bit banal if you look at it from a high level, that hey, how can English now become a programming language? But it turns out the way you are structuring your instructions, even in the English language, has a significant effect on the kind of output that this LLM will produce. I mean, English may be the language, but the principles of logic and reasoning, they stay the same. So how you craft your instruction — that becomes very important. And this ability, or the process of crafting the right instruction even in the English language, is what we call prompt engineering.

> 事实上，如果你回到 2023 年初，人人都在说：嘿，英语就是新的编程语言，因为这些 AI 模型，你可以直接用英语和它们聊天。如果从很高的层面看，这似乎有点老生常谈——英语怎么可能变成编程语言呢？但事实证明，即便是用英语，你组织指令的方式，也会对 LLM 产出的输出种类和质量产生显著影响。我的意思是，语言也许还是英语，但逻辑与推理的原则是不变的。所以你怎么去精心构造你的指令，这一点就变得非常重要。而这种能力，或者说即便是用英语也要把指令写对、写好的这个过程，就是我们所称的提示工程。


### Q3 · What is a context window?

*问题 3 · 什么是上下文窗口？*

**Priyanka Raghavan** `04:49`

Great. And then obviously the other question I have to ask you is also there’s a lot of talk about this term called context window. What is that?

> 很好。那么显然我还必须问你的另一个问题是：关于“上下文窗口”这个词也有很多讨论。那是什么？

**Abhinav Kimothi** `04:56`

As I said, LLMs are sequence models. They’ll look at a sequence of text and then they will generate some text after that. Now this sequence of text cannot be infinite, and the reason why it can’t be infinite is because of how the algorithm is structured. So there is a limit to how much text the model can look at in terms of the instructions that you’re giving it, and then how much text can it generate after that. So this constraint on the number of — well, it’s technically called tokens, but we’ll use words — so the number of words that the model can process in one go is called the context window of that model. And we started with very less context windows, but now there are models that have context windows of two lakh and three lakh — so they can process two lakh words at a time. So that’s what the context window term means.

> 就像我说过的，LLM 是序列模型。它们会看一段文本序列，然后在这之后生成一些文本。而这段文本序列不可能是无限的，之所以不能无限，是因为算法本身的结构决定的。所以你给它的指令能有多少文本被模型看到、以及它之后能生成多少文本，都是有上限的。这个关于数量的限制——严格来说单位叫 token，但我们这里就用“词”来说——也就是模型一次能处理的词的数量，叫作这个模型的上下文窗口（context window）。我们最早的时候上下文窗口非常小，但现在有些模型的上下文窗口能达到二十万、三十万——也就是一次能处理二十万个词。这就是上下文窗口这个术语的意思。


---

## Chapter 2 · Q4–Q6 · Hallucinations and What RAG Is For

*第 2 章：幻觉与 RAG 的由来（问题 4–6）*


### Q4 · What is hallucination, and why does it happen?

*问题 4 · 什么是幻觉？它为什么会发生？*

**Priyanka Raghavan** `05:49`

Okay. I think now would be a good time to also talk about what is hallucination and why does it happen in LLMs. And when I was reading your book, the first chapter, you give a very nice example — if there are listeners on the show, we have a listenership from all over the world — but I had a very nice example in your book on what is hallucination and why it happens, and I was wondering if you could use that. It is with respect to trivia on cricket, which is a game we play in the subcontinent, but maybe you could explain what is hallucination using that?

> 好。我觉得现在正好可以谈谈什么是幻觉、以及它为什么会在 LLM 里发生。我在读你的书时，第一章里你给了一个很好的例子——如果节目里有听众，我们的听众来自世界各地——但我在你的书里看到一个讲什么是幻觉、以及幻觉为什么会发生的很好的例子，我想请你用那个例子来讲。它是关于板球冷知识的，板球是我们次大陆玩的一项运动，也许你可以用它来解释什么是幻觉？

**Abhinav Kimothi** `06:23`

Yeah, yeah. Thank you for bringing that up and appreciating that example. Let me first give the context of what hallucinations are. So hallucination means that whatever output the LLM is producing, it is actually incorrect, and it has been observed that in a lot of cases when you ask an LLM a question, it’ll very confidently give you a reply. And if the reply consists of factual information, as a user you will believe that factual information to be accurate, but it is not guaranteed, and in some cases it might just be fabricated information, and that is what we call hallucinations — which is this characteristic of an LLM to sometimes respond confidently with inaccurate information. And like the example of the Cricket World Cup that you were mentioning — so ChatGPT 3.5, or the GPT-3.5 model, was trained up till sometime in 2022. So that’s when the training of that model happened, which means that all the information that was given to this model while training was only up till that point. So if I ask that model a question about the Cricket World Cup that happened in 2023, it sometimes gave me an incorrect response. It said India won the World Cup when in fact Australia had won it, and it gave it very confidently — it gave the score saying India defeated England by so many runs, etc., which is absolutely not true, which is false information, which is an example of what hallucinations are and why do hallucinations happen.

> 是啊，是啊。谢谢你提起并欣赏这个例子。我先讲讲幻觉是什么这个背景。幻觉的意思是，LLM 产出的任何输出，实际上都是不正确的；而且人们观察到，在很多情况下你问 LLM 一个问题，它会非常自信地给你一个回复。如果这个回复里包含事实性信息，作为用户你会相信那个事实性信息是准确的，但这并没有保证，有些情况下它可能纯粹是编造出来的信息，这就是我们所说的幻觉——即 LLM 有时会自信满满地给出不准确信息这一特性。就像你提到的板球世界杯的例子——ChatGPT 3.5，也就是 GPT-3.5 模型，它的训练只到 2022 年的某个时间点。那是这个模型完成训练的时间，也就是说，训练时喂给这个模型的全部信息只到那个时候为止。所以如果我拿 2023 年举行的板球世界杯去问那个模型，它有时会给我错误的回答。它说印度赢了世界杯，而实际上是澳大利亚赢了；而且它说得非常自信，还给出了比分，说印度以多少多少分击败了英格兰等等，这完全不真实，是虚假信息，这就是幻觉是什么、以及幻觉为什么会发生的一个例子。

**Abhinav Kimothi** `08:02`

That is also a very important aspect to understand about LLMs. At the outset, I’d like to mention that LLMs are not trained to be factually accurate. As I said, they are just looking at the probability distribution — in very simplistic terms, they are looking at the probability distribution of words and then trying to predict what the next word in the sequence is going to be. So nowhere in this construct are we programming the LLM to also do a factual verification of the claims that it is making. So inherently that’s not how they have been trained, but the user expectation is that they should be factually accurate, and that’s the reason why they’re criticized for these hallucinations. So if you ask an LLM a question about something that is not public information, some data that they might not be trained on, some confidential information about your organization or you as an individual, the LLM has not been trained on that data.

> 这也是理解 LLM 的一个非常重要的方面。首先我想说明，LLM 的训练目标并不是做到事实准确。就像我说的，它们只是在看概率分布——用非常简单的话说，它们看的是词的概率分布，然后试图预测序列里的下一个词是什么。所以在这个构造里，我们从来没有给 LLM 编程，让它顺便对自己所做的陈述做事实核查。所以从本质上讲，它们并不是那样被训练的，但用户的期待是它们应该事实准确，这就是它们因为这些幻觉而受到批评的原因。所以如果你问 LLM 一个问题，问的是不属于公开信息的内容、一些它可能没有训练过的数据、关于你所在组织或你个人的一些机密信息，那么 LLM 并没有在那份数据上训练过。

**Abhinav Kimothi** `09:03`

So there is no way that it can know that particular snippet of information. So it’ll not be able to answer that. But what it does is it generates actually inaccurate answer. Similarly, these models take a lot of data and time to train. So it’s not that they’re real time, they’re updating in real time. So there is a knowledge cutoff date also with the LLM. But despite all of that, despite these characteristics of training an LLM, even if they have the data, they might still generate responses that are not even true to the training data, because of the nature of training. They’re not trained to replicate information, they’re just trying to predict the next word. So these are the reasons why hallucinations happen, and there has been a lot of criticism of LLMs, and initially they were also dismissed saying, oh, this is not something that we can apply in real world.

> 所以它没有办法知道那一条具体的信息，因此它没办法回答那个问题，但它做的却是生成一个实际上不准确的答案。同样地，这些模型训练需要大量数据和时间，所以它们并不是实时的、并不是在实时更新，因此 LLM 也有一个知识截止日期。但即便如此，尽管 LLM 的训练具有这些特征，即便它们拥有那份数据，它们仍然可能生成连训练数据都不符合的回答，因为训练方式的性质所决定——它们不是被训练来复制信息的，它们只是在试图预测下一个词。这些就是幻觉发生的原因，也因此 LLM 受到了很多批评；最初它们还曾被否定，说，哦，这不是我们能用到真实世界里的东西。

**Priyanka Raghavan** `10:00`

Wow, that’s interesting. I never expected that even when the data is available that it could also be factually incorrect. Okay, that’s an interesting note.

> 哇，这很有意思。我从没想到，即便数据是有的，它也可能是事实不正确的。好，这是个很有意思的点。


### Q5 · What is RAG, and why do we need it?

*问题 5 · 什么是 RAG？为什么需要它？*

**Priyanka Raghavan** `10:00`

So this would be a perfect time to actually get into what is RAG. So can you explain that to us as what is RAG and why is there a need for RAG?

> 所以现在正是进入“什么是 RAG”的好时机。你能给我们解释一下什么是 RAG、以及为什么需要 RAG 吗？

**Abhinav Kimothi** `10:20`

Right. Let’s start with the need for RAG. We’ve talked about hallucinations. The responses may be suboptimal — as in, they might not have the information, or they might have incorrect information. In both cases the LLMs are not usable in a practical scenario. But it turns out that if you are able to provide some information in the prompt, the LLMs adhere to that information very well. So if I’m able to — again taking the cricket example — say, hey, who won the Cricket World Cup? And within that prompt I also paste the Wikipedia page of the 2023 Cricket World Cup, the LLM will be able to process all that information and find out from that information that I’ve pasted in the prompt that Australia was the winner, and hence it’ll be able to correctly give me the response. So that maybe a very naive example — like pasting this information in the prompt and getting the result. But that is sort of the fundamental concept of RAG. The fundamental idea behind RAG is: if the LLM is provided with the information in the prompt, it’ll be able to respond with a much higher accuracy. So what are the different steps that this is done in? If I were to kind of visualize a workflow — suppose you’re asking a question to the LLM; now instead of sending this question directly to the LLM, if this question can search through a database or a knowledge base where information is stored and fetch the relevant documents — these documents can be Word documents, JSON files, any text documents, even the internet — and fetch the right information from this knowledge base or database.

> 好。我们从“为什么需要 RAG”说起。我们谈过幻觉。回答可能不够理想——也就是说，它们可能没有那份信息，或者它们的信息是不正确的。在这两种情况下，LLM 在实际场景中都用不了。但事实证明，如果你能在提示里提供一些信息，LLM 会很好地遵循那些信息。所以如果我能够——还是用板球这个例子——问：嘿，谁赢了板球世界杯？同时我又在提示里贴上了 2023 年板球世界杯的维基百科页面，那么 LLM 就能处理所有这些信息，并从我贴在提示里的这些信息中找出澳大利亚是赢家，因此它就能正确地给我回答。这也许是一个非常朴素的例子——把信息贴在提示里、然后得到结果。但这大致就是 RAG 的基本概念。RAG 背后的基本思想是：如果把信息提供给 LLM、放在提示里，它就能以高得多的准确度来回答。那么这件事是通过哪些步骤来做的？如果我来把工作流可视化一下——假设你在向 LLM 提一个问题；现在不是把这个直接发给 LLM，而是让这个问题先去一个存放信息的数据库或知识库里检索、取回相关文档——这些文档可以是 Word 文档、JSON 文件、任何文本文件，甚至互联网——并从这个知识库或数据库中取回正确的信息。

**Abhinav Kimothi** `12:12`

Then along with this user question, send this information to the LLM. The LLM will then be able to generate a factually correct response. So these three steps of fetching and retrieving the correct information, augmenting this information with the user’s question, and then sending it to the LLM for generation is what encompasses retrieval augmented generation in three steps.

> 然后，把这个信息连同用户的问题一起发给 LLM。LLM 这时就能生成一个事实正确的回答。所以这三个步骤——取回并检索正确的信息、把这些信息和用户的问题一起做增强、然后发给 LLM 做生成——合起来就是从三个步骤构成了检索增强生成。


### Q6 · Which industries are using RAG?

*问题 6 · 哪些行业在用 RAG？*

**Priyanka Raghavan** `12:43`

I think we’ll probably deep dive into this in the next section of the podcast, but before that, what I wanted to ask you was, would you be able to give us some examples in industries which are using RAG?

> 我想我们可能会在节目的下一部分深入讲这个，但在那之前，我想问你的是：你能给我们举一些正在使用 RAG 的行业例子吗？

**Abhinav Kimothi** `12:52`

Almost everywhere that you are using LLM — an LLM where there is a requirement to be factually accurate. RAG is being employed in some shape and form; something that you might be using in your daily life — if you are using the search functionality on ChatGPT, or if you’re uploading a document to ChatGPT and sort of conversing with that document, that’s an example of a RAG system. Similarly, today, if you go and ask for something on Google, you search something on Google, on the top of your page you will get a summary — sort of a textual summary of the results — which is sort of an experimental feature that Google has launched. That is a prime example of RAG. It is looking at all the search results and then passing those search results to the LLM and generating a summary out of that. So that’s an example of RAG.

> 几乎在所有使用 LLM 的地方——只要是有事实准确性要求的 LLM 场景。RAG 都在以某种形态被使用。你日常生活中可能就在用的东西——比如你在用 ChatGPT 的搜索功能，或者你上传一个文档到 ChatGPT、然后跟那个文档对话，这就是一个 RAG 系统的例子。同样地，今天你在 Google 上搜点东西，搜索结果页面的顶部会给你一个摘要——一种结果文本摘要——这是 Google 推出的一个实验性功能。那就是 RAG 的一个典型例子：它查看所有的搜索结果，再把这些搜索结果送给 LLM，从中生成一段摘要。所以那就是 RAG 的一个例子。

**Abhinav Kimothi** `14:09`

Apart from that, a lot of chat bots today are based on that, because if a customer is asking for some support, then the system can look at support documents and respond with the right item. Similarly, virtual assistants like Siri have started using a lot of retrieval in their workflow. It’s being used for content generation, question answering systems for enterprise knowledge management. If you have a lot of information on your SharePoint or in some collaborative workspace, then a RAG system can be built on this collaborative workspace so that users don’t have to search through and look for the right information — they can just ask a question and get that knowledge snippets. So it’s been used in healthcare, in finance, in legal, almost in all the industries. A very interesting use case — Watson AI was using this for commentary during the US Open tennis tournament, because you can generate commentary: you have live scores coming in, so that is one thing that you can pass to the LLM; you have information about the player, about the match, what is happening in other matches, all of that. So there’s information you pass to the LLM and it’ll generate a coherent commentary, which then from text-to-speech models can also be converted into speech. So that’s where RAG systems are being used today.

> 除此之外，今天很多聊天机器人都是基于这个做的，因为如果客户来寻求支持，系统可以去查支持文档，并给出正确的条目。同样地，像 Siri 这样的虚拟助手已经开始在工作流里大量使用检索。它被用于内容生成、企业知识管理的问答系统。如果你的 SharePoint 或某个协作工作空间里存了大量信息，那就可以在这个协作工作空间之上构建一个 RAG 系统，这样用户就不必自己翻找正确的信息——他们只要问一个问题，就能拿到那段知识。所以它已经被用在医疗、金融、法律，几乎所有的行业里。有一个非常有趣的用例——Watson AI 曾在美国网球公开赛期间用它来做解说，因为你可以生成解说词：有实时比分进来，这是你可以传给 LLM 的一类信息；你还有球员的信息、比赛的信息、其他场地正在发生什么，所有这些。所以你把信息传给 LLM，它就能生成连贯的解说词，然后再通过文本转语音模型转成语音。这就是今天 RAG 系统被使用的地方。


---

## Chapter 3 · Q7–Q9 · Human in the Loop and the Building Blocks

*第 3 章：人的参与与 RAG 的组成部件（问题 7–9）*


### Q7 · Where do humans fit in to make RAG perform better?

*问题 7 · 人可以在哪些环节介入，让 RAG 表现更好？*

**Priyanka Raghavan** `15:04`

Great. So then I think that’s a perfect segue for me to also ask you one last question before we move to the RAG enabled design, which I want to talk about. The question I wanted to ask you is like, is there a way humans can get involved to make the RAG perform better?

> 太好了。那我想这也是一个很好的过渡，让我在进入我想谈的 RAG 系统设计之前，再问你最后一个问题。我想问的是：有没有办法让人参与进来，让 RAG 表现得更好？

**Abhinav Kimothi** `15:19`

That’s a great question. I feel the state of the technology as it stands today, there is a need of a lot of human intervention to build a good RAG system. Firstly, the RAG system is as good as your data. So the curation of data sources — like which data sources to look at, whether it’s your file systems, whether open internet access is allowed, which websites should be allowed over there, whether the data is in the right shape, whether the garbage in the data has been processed correctly — all of that is one aspect in which human intervention becomes very important today.

> 这是个很好的问题。我觉得以今天这项技术的状态而言，要构建一个好的 RAG 系统，需要大量的人工介入。首先，RAG 系统的好坏取决于你的数据。所以数据源的筛选整理——比如要看哪些数据源、是你的文件系统、还是允许访问开放互联网、那又该允许哪些网站、数据的形态是否正确、数据里的“垃圾”是否已经被正确处理——所有这些都属于今天人工介入变得非常重要的一个方面。

**Abhinav Kimothi** `15:49`

The other is in a degree of verification of the outputs. So RAG systems exist, but you can’t expect them to be a hundred percent foolproof. So until you have achieved that level of confidence that hey, your responses are fairly accurate, there is a certain degree of manual evaluation that is required of your RAG system. And then at every component of RAG — whether your queries are getting aligned with the system — you need a certain degree of evaluation. There is this whole idea of — which is not specific to RAG, but — reinforcement learning based on human feedback, which goes by the acronym RLHF. That is another important aspect where human intervention is required in RAG systems.

> 另一方面是输出验证的程度。RAG 系统是有了，但你不能指望它百分之百万无一失。所以在你达到那种“嘿，你的回答已经相当准确了”的信心水平之前，你的 RAG 系统需要一定程度的人工评估。而且在 RAG 的每一个组件上——包括你的查询是否和系统对齐——你都需要一定程度的评估。还有这一整套概念——它并非 RAG 独有——基于人类反馈的强化学习，缩写是 RLHF。这是在 RAG 系统里需要人工介入的另一个重要方面。

**Priyanka Raghavan** `16:47`

Okay, great. So the humans can be used in both to find out how the data is going into the system as well as verifying the output, and also the RAG enabled design as well — you need the humans to actually create the thing.

> 好，太好了。所以人可以两方面都用上：既用来弄清楚数据怎么进入系统，也用来验证输出；此外还有 RAG 系统设计本身——你需要人来真正把这个东西做出来。

**Abhinav Kimothi** `17:00`

Oh, absolutely. It can’t be done by AI yet. You need human beings to build the system, of course.

> 哦，绝对是这样。目前 AI 还做不了这件事。当然，你需要人来构建这个系统。


### Q8 · What are the key components of a RAG system?

*问题 8 · 构建 RAG 需要哪些关键组件？*

**Priyanka Raghavan** `17:05`

Okay. So now I’d like to ask you about what are the key components required to build a RAG? You talked about the retrieval part, the augmentation part and the generation part. Yeah, so maybe you could just paint a picture for us on that.

> 好。那现在我想问你，构建一个 RAG 需要哪些关键组件？你谈到了检索部分、增强部分和生成部分。是的，也许你可以给我们描绘一幅图景。

**Abhinav Kimothi** `17:17`

Right. So like you said, these three components — you need a component to retrieve the right information, which is done by a set of retrievers. ‘Retriever’ may be a novel term, but it’s done by retrievers. Then once the documents are retrieved or information is retrieved, then there is a component of augmentation where you are putting the information in the right format. And we talked about prompt engineering — so there is a lot of aspect of prompt engineering in this augmentation step.

> 好。就像你说的，这三个组件——你需要一个组件来检索正确的信息，这是由一组检索器（retriever）来做的。“检索器”也许是个新词，但这件事确实是由检索器来做的。然后一旦文档或信息被检索回来，接下来就是增强组件，在这一步你要把信息放到正确的格式里。我们谈过提示工程——所以在这个增强步骤里有大量提示工程的内容。

**Abhinav Kimothi** `17:44`

And then finally it’s the generation component, which is the LLM. So you’re sending this information to the LLM — that becomes your generation component — and these three in combination form the generation pipeline. So this is how the user interacts with the system in real time; this is that workflow. But if you think sort of one level deeper into this, there is this entire knowledge base that the retriever is going and searching through. So creation of this knowledge base also becomes an important component. So this knowledge base is a key component of your RAG system, and creation of this knowledge base is done through another pipeline known as the indexing pipeline, which is sort of connecting to the source data systems and processing that information and storing it in a specialized database format called vector databases. This is largely an offline process, a non-real-time process. You curate this knowledge base.

> 然后最后是生成组件，也就是 LLM。你把这些信息送给 LLM——这就成了你的生成组件——这三者合在一起构成生成流水线。这就是用户实时与系统交互的方式，就是那个工作流。但如果你再往深想一层，还有一个检索器要去搜索的整个知识库。所以这个知识库的创建也成了一个重要组件。这个知识库是你的 RAG 系统的一个关键组件，而知识库的创建是通过另一条流水线完成的，叫作索引流水线（indexing pipeline）——它大致是连接各个源数据系统、处理那些信息，并把它存进一种专门的数据库格式里，叫作向量数据库。这基本上是一个离线过程、非实时的过程。你在这里把知识库整理出来。

**Abhinav Kimothi** `18:43`

So that’s another component. These are the core components of this RAG system. But what is also important is evaluation, right? Is your system performing well, or you put in all this effort, created the system, and is it still hallucinating? So you need to evaluate whether your responses are correct. So evaluation becomes another component in your system. Apart from that, security, privacy — these are aspects that become even more important when it comes to LLMs, because as we are entering this age of artificial intelligence, and more and more processes will start getting automated and reliant on AI systems and AI agents, data privacy becomes a very important aspect. Your guard railing against attacks, malicious attacks — this becomes a very important context. And then to manage everything interacting with the user, there needs to be an orchestration layer, which is sort of playing the role of that conductor amongst all these different components.

> 所以那是另一个组件。这些就是这个 RAG 系统的核心组件。但同样重要的还有评估，对吧？你的系统表现好不好，或者你花了这么多功夫把系统做出来，它还在产生幻觉吗？所以你需要评估你的回答是否正确。于是评估成了你系统里的又一个组件。除此之外，安全、隐私——在 LLM 的语境下这些方面甚至更加重要，因为随着我们进入人工智能时代，越来越多的流程会开始自动化、依赖 AI 系统和 AI 智能体，数据隐私就成了一个非常重要的方面。针对攻击、恶意攻击的护栏（guardrail）——这成了一个非常重要的环节。最后，为了管理所有这些东西与用户的交互，还需要一个编排层（orchestration layer），它在这些不同的组件之间大致扮演着乐队指挥的角色。

**Abhinav Kimothi** `19:48`

So these are the core components of our system, but there are other systems, other layers that can be part of the system — sort of experimentation and data training and other models. So those are more like software architecture layers that you can also build around this RAG system.

> 这些就是我们系统的核心组件，但还会有其他系统、其他层可以作为系统的一部分——比如实验、数据训练以及其他模型。所以那些更像是软件架构层面的东西，你也可以围绕这个 RAG 系统去搭建。


### Q9 · What about the data — formats and ingestion?

*问题 9 · 数据本身：格式与摄取方式？*

**Priyanka Raghavan** `20:07`

One of the big things about the RAG system is of course the data. So tell us a little bit about the data — like you have multiple sources, does data have to be in a specific format, and how are they ingested?

> RAG 系统的一个关键点当然就是数据。所以跟我们讲讲数据——比如你有多个来源，数据必须采用特定格式吗？它们又是怎么被摄取的？

**Abhinav Kimothi** `20:21`

Right. You need to first define what your RAG system is going to talk about, what your use case is. And based on the use case, the first step is the curation of data sources, right? Which source systems should it connect to? Is it just a few PDF files? Is it your entire object store or your file sharing system? Is it the open internet? Is it like a third-party database? So the first step is curation of these data sources — what all should be a part of your RAG system. And RAG works best — or even when we are using LLMs, the key use case of LLMs — is unstructured data. For structured data you already have everything solved almost, right? Like in traditional data science you have solved for structured data. So it works best for unstructured data. And unstructured data goes beyond just text — it is images and videos and audios and other files. But let me just for simplicity’s sake talk about text. So the first step would be, when you are ingesting this data to store it in your knowledge base, you need to also do a lot of pre-processing, saying okay, is all the information useful? Are we unnecessarily extracting information? Like for example, if you have a PDF file, what sections of the PDF file are you extracting? Or HTML is a better example — are you extracting the entire HTML code or just the snippets of information that you really need? So another step that becomes really important is called chunking — chunking of the data. And what chunking means is that you might have documents that run into hundreds and thousands of pages, but for effective use in a RAG system, you need to sort of isolate information, or you need to break this information down into smaller pieces of text. And there are very many reasons why you need to do that. First is the context window that we talked about — you can’t fit a million words in the context window. The second is that search happens better if you have smaller pieces of text, right? Like you can more effectively search on a smaller piece of text than an entire document. So chunking becomes very important.

> 好。你首先需要界定你的 RAG 系统要谈的是什么、你的用例是什么。基于用例，第一步就是筛选整理数据源，对吧？它该连接哪些源系统？只是几个 PDF 文件吗？是你的整个对象存储或者文件共享系统吗？是开放互联网吗？是某个第三方数据库吗？所以第一步是整理这些数据源——哪些东西应该成为你 RAG 系统的一部分。而 RAG 效果最好的地方——或者说使用 LLM 时，LLM 的关键用例——是非结构化数据。结构化数据你几乎已经都解决了，对吧？就像传统数据科学里，结构化数据的问题你已经解决了。所以它对非结构化数据效果最好。而非结构化数据不只是文本——还包括图片、视频、音频和其他文件。但为了简单起见，我就只谈文本。那么第一步会是：当你摄取这些数据、存进知识库时，你还需要做大量的预处理，判断：这些信息都有用吗？我们是不是在不必要地提取信息？举个例子，如果你有一个 PDF 文件，你在提取 PDF 的哪些部分？HTML 是更好的例子——你是在提取整个 HTML 代码，还是只提取你真正需要的那些信息片段？于是另一个真正重要的步骤叫作分块（chunking）——对数据做分块。分块的意思是，你可能有长达数百上千页的文档，但为了在 RAG 系统里有效使用，你需要把信息分隔开，或者说需要把这些信息拆成更小的文本块。需要这么做的原因有很多。第一就是我们谈过的上下文窗口——你没法把一百万词塞进上下文窗口里。第二是，如果文本块更小，检索效果会更好，对吧？比起整个文档，你能更有效地在一小块文本上做检索。所以分块变得非常重要。

**Abhinav Kimothi** `22:34`

Now all of this is text, but computers work on numerical data, right? They work on numbers. So this text has to be converted into a numerical format. And traditionally there have been very many ways of doing that. Text processing is being done since ages. But one particular data format that has gained prominence in the NLP domain is embeddings. It’s called embeddings. And embeddings are simply — it’s converting text into numbers, but embeddings are not just numbers, they’re storing text in a vector form. So it’s a series of numbers, it’s an array of numbers. And why it becomes important — there are reasons for that — it becomes very easy to calculate similarity between text when you’re using vectors, and therefore embeddings become an important data format. So all your text needs to be first chunked, and these chunks then need to be converted into embeddings, so that you don’t have to do it every time you are asking a question. You also need to store these embeddings. And these embeddings are then stored in specialized databases that have become popular now, which are called vector databases — which are sort of databases that are efficient in storing embeddings or vector form of data. So this entire flow of data from source system into your vector database forms the indexing pipeline. And this becomes a very crucial component of your RAG system, because if this is not optimized and this is not performing well, then your generation pipeline cannot be expected to do well.

> 现在，所有这些都是文本，但计算机处理的是数值数据，对吧？它们处理的是数字。所以这些文本必须被转换成数值格式。传统上做这件事的方法有很多。文本处理已经做了很多年了。但在 NLP 领域里，有一种特定的数据格式变得很突出，那就是嵌入（embeddings）。它叫嵌入。嵌入说白了——就是把文本转换成数字，但嵌入不只是数字，它是以向量形式存储文本。所以它是一串数字，是一个数字数组。而它为什么重要——是有原因的——当你用向量表示时，计算文本之间的相似度就变得非常容易，因此嵌入成了一个重要的数据格式。所以你所有的文本首先需要被分块，然后这些块需要被转换成嵌入，这样你就不必每次提问时都重做一遍。你还需要把这些嵌入存起来。这些嵌入随后被存进现在很流行的一些专门的数据库里，叫作向量数据库——也就是那些在存储嵌入或向量形式数据方面很高效的数据库。所以从源系统进入向量数据库的这整个数据流，构成了索引流水线。而这成了你 RAG 系统里一个非常关键的组件，因为如果它没有被优化、表现不好，那就别指望你的生成流水线能表现好。


---

## Chapter 4 · Q10–Q12 · Chunking, Caching and Retrieval

*第 4 章：分块、缓存与检索（问题 10–12）*


### Q10 · Does chunking distort sentence meaning?

*问题 10 · 分块会不会把句子切得语义不完整？*

**Priyanka Raghavan** `24:18`

Very interesting. So I wanted to ask you — I was just thinking about it, it was not my original list of questions. When you talk about this chunking, what happens is if the chunking — like suppose you’ve got a big sentence, like “Priyanka is intelligent”, and “Priyanka is” gets into one chunk and “intelligent” goes into another chunk. I don’t know, do you have like this distortion of the sentence because of chunking?

> 非常有意思。所以我想问你——我刚才就在想这件事，它并不在我原本的问题清单上。你谈的这个分块，问题是如果分块——假设你有一个长句子，比如“Priyanka is intelligent”，结果“Priyanka is”被切进一个块，“intelligent”落进另一个块。我不知道，会不会因为分块而导致句子被扭曲？

**Abhinav Kimothi** `24:40`

Yeah, I mean that’s a great question because it can happen. So there are different chunking strategies to deal with it, but I’ll talk about the simplest one that helps prevent this — helps maintain that context — is that between two chunks you also maintain some degree of overlap. So it’s like, if I say “Priyanka is a good person” and my chunk size is two words, for example — so the chunks would be “Priyanka is”, “a good”, “good person” — but if I maintain an overlap, then the word “is” would be in both the chunks. So if I expand this idea — then first of all I will chunk only at the end of sentence. So I don’t break a sentence completely, and then I can have overlapping sentences in adjacent chunks so that I don’t miss the context.

> 是啊，这是个很好的问题，因为这种情况确实会发生。应对它有各种不同的分块策略，但我要讲最简单的那个，它有助于防止这个问题——有助于保住那份上下文——就是让两个块之间也保留一定程度的重叠（overlap）。就像是，如果我说“Priyanka is a good person”，而我的块大小是两个词，举例来说——那么这些块就会是“Priyanka is”“a good”“good person”——但如果我保留重叠，那么“is”这个词就会同时出现在两个块里。所以如果把这个想法展开——那么首先，我只在句子结束时切分。这样我就不会把一个句子完全截断，然后我可以让相邻的块之间有重叠的句子，这样就不会丢掉上下文。

**Priyanka Raghavan** `25:36`

Got it. So when you search, you’ll be like searching on both the places where — like to your nearest neighbors, whatever would that be?

> 明白了。所以当你检索时，你会像是在两个地方都去搜——比如找最近的邻居之类的，是这样吗？

**Abhinav Kimothi** `25:45`

Yeah. So even if I retrieve one chunk, the last sentences of the previous chunk will come, and the first few sentences of the next chunk will come — even if I’m retrieving a single chunk.

> 对。所以即便我只检索一个块，前一个块的最后几句会带过来，后一个块的前几句也会带过来——哪怕我只检索单个块。

**Priyanka Raghavan** `25:55`

Okay, that’s interesting. So I think some of us who have been, say, software engineers for quite some time, I think we’ve had a very similar concept also in terms of — we’ve had this, like I used to work in the oil and gas industry. So we used to do these kinds of triangulations when we actually — in graphics programming, where you actually end up rendering a chunk of the earth’s surface, for example. So like there might be different types of rocks, and so like this, where one rock differs from another, like that will be shown in triangulation, just as an example. And so what happens is that when you actually do the indexing for that data, when you’re actually rendering something on the screen, you actually have the previous surface as well as the next surface as well. So I was just seeing that — just clicked.

> 好，这很有意思。所以我想我们这些做了很久软件工程师的人，也有一个非常相似的概念——我们有过这种……比如我以前在石油天然气行业工作。我们在做图形编程时，会做这类三角剖分，比如你最终要渲染地球表面的一块区域。那里可能有不同类型的岩石，一块岩石和另一块不同，举个例子，这会在三角剖分中体现出来。于是当你真正为那些数据做索引时，当你在屏幕上渲染某个东西时，你实际上既有前一块表面，也有后一块表面。所以我刚才看到这个——突然就通了。

**Abhinav Kimothi** `26:39`

Something very similar — very similar happens in chunking also. So you are maintaining context, right? You’re not losing information that was there in the previous part. You’re maintaining this overlap. So that context sort of holds together.

> 非常类似——分块里发生的也是非常类似的事。所以你是在保住上下文，对吧？你没有丢掉前一部分里存在的信息，你在保留这份重叠。于是那部分上下文就大致连在一起。

**Priyanka Raghavan** `26:52`

Okay, that’s very interesting to know.

> 好，知道这个很有意思。


### Q11 · Performance and semantic caching

*问题 11 · 性能与语义缓存*

**Priyanka Raghavan** `26:52`

I wanted to ask you also in terms of — since you’re dealing with a lot of text, I’m assuming that performance is also a big issue. So do you have like caching? Is that something that’s also a big part of the RAG enabled design?

> 我还想问你，关于——既然你要处理大量文本，我猜性能也是个大问题。那你们有缓存这类东西吗？它也是 RAG 系统设计里很重要的组成部分吗？

**Abhinav Kimothi** `27:07`

Yeah. Caching is very important. What kind of vector database you are using becomes very important. What kind of — so when you are searching and retrieving information, what kind of retrieval methodology or retrieval algorithm you are using becomes very important, and more so in case when we are dealing with LLMs, because every time you are going to the LLM, you’re incurring a cost. Because every time it is computing you’re using your resources. So chunk size also plays an important role. Like if I’m giving large chunks to the LLM, you are incurring more costs. So number of chunks you have to optimize. So there are several things that play a part to improve the performance of the system. So there’s a lot of experimentation that needs to be done vis-a-vis the user expectations and costs. So you need — so users want answers immediately. So your system cannot have latency, but LLMs inherently introduce a latency to the system, and if you are adding a layer of retrieval before going to the LLM, that again increases the latency of the system. So you have to optimize all of this. So caching, as you said, has become an important part in all generative AI applications. And it’s not just caching like regular caching, it’s something called semantic caching, where you’re not just caching queries and searching for the exact queries, you are also going to the cache if the query is somewhat similar to the cached query. So if the semantic meaning of the two queries is the same, you go to the cache instead of going through the entire workflow.

> 对。缓存非常重要。你用哪种向量数据库变得非常重要。还有你用哪种——当你检索信息时，你用的是哪种检索方法或检索算法变得非常重要，在涉及 LLM 的场景下更是如此，因为每次去问 LLM，你都在产生成本。因为每次它做计算，你都在消耗资源。所以块大小也起重要作用。比如如果我把大块文本给 LLM，你就在花更多成本。所以块的数量你必须优化。所以有好几样东西会影响并改善系统性能。这需要做大量实验权衡用户期待与成本。所以你需要——用户想要立刻得到答案，所以你的系统不能有延迟，但 LLM 本身就会给系统带来延迟，而如果你在去 LLM 之前又加了一层检索，那又会进一步增加系统延迟。所以你必须把这一切都优化好。所以就像你说的，缓存在所有生成式 AI 应用里都成了重要组成部分。而且它不只是普通的缓存，而是所谓的语义缓存（semantic caching）：你不只是把查询缓存起来、然后去找完全相同的查询，如果新查询与某个缓存查询有些相似，你也会去命中缓存。所以如果两个查询的语义含义相同，你就去缓存取，而不必走完整个工作流。


### Q12 · How does retrieval actually work?

*问题 12 · 检索到底是怎么做的？*

**Priyanka Raghavan** `28:48`

Actually. So we’ve looked at two different parts of like the data sources, chunking, and we talked about caching. So let me now talk a little bit about the retrieval part. How do you do the retrieving? Is the indexing pipeline helping you with the retrieving?

> 其实。我们已经看了数据源、分块这两个不同部分，也谈到了缓存。那现在让我谈一点检索部分。你是怎么做检索的？索引流水线对检索有帮助吗？

**Abhinav Kimothi** `28:59`

Right. Retrieval is the core component of RAG system. Like without retrieval there is no RAG. So how that happens — let’s talk about how you search things, right? Like the simplest form of searching text is your Boolean search. Like if I press Control F on my word processor and I type a word, the exact matches will get highlighted, right? But there is lack of context in that. So that’s the simplest form of searching. So think of it like, if I am asking a query — who won the 2023 Cricket World Cup — and that exact phrase is present in a document, I can do a Control F search for that, fetch that and pass that to the LLM, right? Like that will be the simplest form of search. But practically that does not work, because the question that the user is asking will not be present in any document. So what do we have to do now? We have to do like sort of a semantic search.

> 好。检索是 RAG 系统的核心组件。没有检索就没有 RAG。那么它是怎么发生的——我们聊聊你是怎么搜索东西的，对吧？最简单的文本搜索形式是布尔搜索。比如我在文字处理软件里按 Ctrl+F，输入一个词，完全匹配的地方会被高亮，对吧？但那缺少上下文。所以那是最简单的搜索形式。把它想成这样：如果我查询的是——谁赢了 2023 年板球世界杯——而这个确切的说法出现在某个文档里，我可以按 Ctrl+F 搜它，取回那段，再传给 LLM，对吧？那会是最简单的搜索形式。但实际上这行不通，因为用户问的那个问题并不会原样出现在任何文档里。那我们现在该怎么做？我们得做一种语义搜索。

**Abhinav Kimothi** `29:58`

We have to grasp the meaning of the question and then try to find out, okay, which documents might have the similar answer, or which chunks might have the similar answer. Now that is done — the most popular way of doing that is through something called cosine similarity. Now how is that done — I talked about embeddings, right? Like your data, your text is converted into a vector. So a vector is a series of numbers that can be plotted in an N-dimensional space. Like if I look at a graph paper, a two-dimensional sort of X axis and Y axis, a vector will be X, Y. So my query also needs to be converted into a vector form. So the query goes to an embedding algorithm and is converted into a vector form. Now this query is then plotted on the same vector space in which all the chunks are also there. And now you are trying to calculate which chunk, the vector of which chunk, is closest to this query. And that can be done through — that’s a distance calculation, like in vector algebra or in coordinate geometry. That can be done through L1, L2 distance calculations. But what is the most popular way of doing that today in RAG systems is through something called cosine similarity.

> 我们必须抓住问题的含义，然后试图找出：好，哪些文档可能包含类似的答案，或者哪些块可能包含类似的答案。而做这件事——最流行的方式是通过一种叫作余弦相似度（cosine similarity）的东西。那它是怎么做的——我讲过嵌入，对吧？你的数据、你的文本被转换成一个向量。向量就是一串数字，可以画在 N 维空间里。就像我看一张坐标纸，二维的 X 轴和 Y 轴，一个向量就是 X、Y。那么我的查询也需要被转换成向量形式。于是查询被送进一个嵌入算法，转换成向量形式。然后这个查询被画到所有块也都在其中的同一个向量空间里。接着你试图计算：哪个块的向量离这个查询最近。而这可以通过——这是一种距离计算，就像向量代数或坐标几何里的那样。这可以通过 L1、L2 距离计算来完成。但今天在 RAG 系统里最流行的方式，是通过所谓的余弦相似度。

**Abhinav Kimothi** `31:53`

So what you’re trying to do is — between these two vectors, your query vector and the document vectors, you are trying to calculate the cosine of the angle between them, the angle from the origin. Like if I draw a line from the origin to the vector, what is the angle between? So if it’s zero — means if it’s exactly similar, cosine of zero will be one, right? If it’s perpendicular, orthogonal to your query — which means that there is absolutely no similarity — cosine will be zero. And if it’s like exactly opposite, it’ll be minus one or something like that, right? So then this is the way how you identify which documents or which chunks are similar to my query vector, similar to my question. So then I can retrieve one chunk, or I can retrieve top five chunks or top two chunks. I can also have a cutoff that, hey, if the cosine similarity is less than 0.7, then just say that I could not find anything that is similar, and then I retrieve these chunks and then I can send it to the LLM for further processing. So this is how retrieval happens, and there are different algorithms, but this embedding-based cosine similarity is one of the more popular ones, mostly used everywhere today in RAG systems.

> 所以你要做的是——在这两个向量之间，你的查询向量和文档向量之间，你试图计算它们夹角的余弦值，也就是从原点出发的夹角。就像我从原点向这个向量画一条线，它们之间的夹角是多少？如果夹角是零——意味着完全相似，那么零的余弦值是一，对吧？如果它是垂直的、与你的查询正交——意味着完全没有相似性——余弦值就是零。而如果它完全相反，那就会是负一，或者类似这样的值，对吧？那么这就是你识别哪些文档、哪些块与我的查询向量相似、与我的问题相似的方法。然后我可以取回一个块，也可以取回前五个块或前两个块。我还可以设一个截断阈值：嘿，如果余弦相似度低于 0.7，那就直接说我没找到任何相似的内容；否则我就把这些块取回来，再送给 LLM 做进一步处理。这就是检索发生的方式，还有不同的算法，但这种基于嵌入的余弦相似度是更流行的做法之一，如今在 RAG 系统里几乎到处都在用。


---

## Chapter 5 · Q13–Q15 · Augmentation, Prompting and Models

*第 5 章：增强、提示与生成模型（问题 13–15）*


### Q13 · What kinds of prompts make augmentation work better?

*问题 13 · 增强环节可以用哪些提示技巧？*

**Priyanka Raghavan** `32:41`

Okay. This is really good. And I think the question I had on how similarity is calculated is answered now because you talked about using this cosine for actually doing the similarity. Now that we’ve talked about the retrieval, I want to dive a bit more into the augmentation part, and here we talked briefly about prompt engineering when we did the introduction, but what are the different types of prompts that can be given to get better results? Can you maybe talk us through that? Because there’s a lot of literature in your book also where you talk about different types of prompt engineering.

> 好。这非常有用。我想我关于相似度怎么算的问题现在已经有答案了，因为你讲了用余弦值来实际计算相似度。既然我们谈完了检索，我想再深入一点讲增强部分，在开头介绍时我们简单提过提示工程，那么为了得到更好的结果，可以给哪些不同类型的提示？你能带我们过一遍吗？因为你书里也有很多内容在讲不同类型的提示工程。

**Abhinav Kimothi** `33:15`

Yeah, so let me mention a few prompt engineering techniques because that’s what the augmentation step more commonly is about. It’s about prompt engineering, though there is also a component of fine tuning, which — but that becomes really complex. So let’s just think of augmentation as putting the user query and the retrieved chunks or retrieved documents together. So a simple way of doing that is, hey, this is the question — answer only based on these chunks — and I paste that in the prompt, send that to the LLM, and the LLM responds. So that’s the simplest way of doing it. Now sometimes — let’s think about it — what happens if the answer to the question is not there in the chunks? The LLM might still hallucinate. So another way of dealing with that, a very intuitive way of dealing with that, is saying, hey, if you can’t find the answer, just say “I don’t know”. With that simple instruction, the LLM is able to process it, and if it does not find the answer, then it’ll sort of generate that result. Now, if I want the answer to be in a certain format — saying, what is the sentiment of this particular piece of chunk? And I don’t want positive, negative — I want, say, angry, jealous, something like this, right? And if I have specific categorizations in my mind, let’s say I want to categorize sentiments into A, B and C, but the LLM does not know what A, B and C are — I can give examples in the prompt itself.

> 好，那我来讲几个提示工程技巧，因为增强这一步更常见的其实就是这个。就是提示工程，虽然其中还有微调的成分，但那会变得非常复杂。所以我们就把增强理解为把用户查询和检索到的块或检索到的文档拼在一起。那么简单做法就是：嘿，这是问题——只根据这些块来回答——我把它贴进提示里，发给 LLM，LLM 就回复了。那是最简单的做法。那有时候——我们想想——如果问题对应的答案不在这些块里，会怎样？LLM 仍然可能产生幻觉。所以应对这种情况的另一种方式，一种非常直觉的方式，就是告诉它：嘿，如果你找不到答案，就直接说“我不知道”。有了这条简单的指令，LLM 就能处理，如果它找不到答案，它就会生成那样的结果。再比如，如果我希望回答是某种特定格式——比如问：这一段块的“情绪”是什么？我不要正面的、负面的，我要比如说愤怒、嫉妒之类的，对吧？如果我心里有特定的分类，比如说我想把情绪分成 A、B、C，但 LLM 并不知道 A、B、C 是什么——我可以在提示里直接给出例子。

**Abhinav Kimothi** `34:45`

So what I can say is: identify the sentiment in this retrieved chunk, and here are a few examples of what sentiments look like. So I paste a paragraph and then say sentiment is A, I paste another paragraph and I say sentiment is B. Turns out that language models are excellent at adhering to these examples. This is something that is called few-shot prompting — few-shot means that I am giving a few examples within the prompt so that the LLM responds in the similar manner as my examples. So that’s another way of prompt augmentation. Now there are other techniques — something that has become very popular in reasoning models today, which is called chain of thought. It basically provides the LLM with the way it should reason through the context and provide an answer. Like for example, if I were to ask who the best team of the ODI World Cup is, and then I also give it a set of instructions saying hey, this is how you should reason step by step — that is prompting the LLM to sort of think, not generate an answer at once but think about what the answer should be. That is something called chain of thought reasoning. And there are several others, but these are the ones that are mostly popular and used in RAG systems.

> 所以我可以这样说：识别这个检索块里的情绪，这里有几个情绪长什么样的例子。于是我贴一段文字，说情绪是 A；再贴另一段，说情绪是 B。结果发现，语言模型非常擅长遵循这些例子。这就叫作少样本提示（few-shot prompting）——few-shot 的意思是我在提示里给几个例子，好让 LLM 按我例子的方式来回应。所以那是提示增强的另一种方式。还有一些其他技巧——一种如今在推理模型里非常流行的技巧，叫作思维链（chain of thought）。它基本上给了 LLM 一条路径：它该如何在上下文里推理并给出答案。举个例子，如果我要问 ODI 世界杯最好的球队是谁，然后我又给它一组指令说：嘿，你应该这样一步一步推理——那就是在提示 LLM 去思考，不是一次性生成答案，而是先想清楚答案应该是什么。这就叫思维链推理。还有好几种其他技巧，但这些是 RAG 系统里最流行、最常用的。

**Priyanka Raghavan** `36:06`

Yeah, in fact I’ve been doing this for a course just to understand, get better at prompt engineering. And one of the things I learned was also like — we were working on an example of a data pipeline, you’re trying to use LLMs to produce SQL query for a database. And I found that exactly what you’re saying — like if you had given some example queries on how it should be given, this is the database, this is like the data model, these are the particular examples — like if I ask you what is the product with the highest review rating, and I give it an example of what the SQL query is, then I feel that the answers are much better than if I were to just ask the question like, can you please produce an SQL query for what is the highest rating of a product? So I think it’s quite fascinating to see this, the few-shot prompting, which you talked about, but also the chain of thought reasoning. It also helps with debugging, right? To see how it’s working.

> 是啊，其实我为了弄懂、为了把提示工程练得更好，正在上一门相关的课。我学到的一点也是——我们当时在做一个数据管道的例子，想用 LLM 为数据库生成 SQL 查询。我发现情况正是你说的那样——如果你先给出一些示例查询，告诉它该怎么做：这是数据库、这是数据模型、这些是具体的例子——比如我问“评分最高的产品是哪个”，并给它一个 SQL 查询的例子，那我感觉答案要比我直接问“你能写一条查询产品最高评分的 SQL 吗”好得多。所以我觉得看到这一点挺有意思的，你讲的少样本提示，还有思维链推理。它也有助于调试，对吧？可以看到它是怎么运作的。

**Abhinav Kimothi** `36:55`

Yeah, absolutely. And there’s several others that you can experiment with and see if it works for your use case. But prompt engineering is also not an exact science. It’s based on how well the LLM is responding in your particular use case.

> 是啊，绝对如此。还有好几种其他技巧你可以去试，看它对你的用例是否有效。但提示工程也不是一门精确科学。它取决于 LLM 在你的特定用例里响应得有多好。


### Q14 · Foundation models, fine-tuning and model choice

*问题 14 · 基础模型、微调与选型*

**Priyanka Raghavan** `37:12`

Okay, great. So the next thing which I want to talk about, which is also in your book, which is Chapter four — we talk about generation, how the responses are generated based on augmented prompts. And here you talk about the concept of the models which are used in the LLMs. So can you tell us what are these foundational models?

> 好，太好了。接下来我想谈的，也是你书里的内容，是第四章——我们讲生成，讲回答是如何基于增强后的提示被生成的。这里你谈到了 LLM 里所用模型这个概念。你能告诉我们这些基础模型（foundational models）是什么吗？

**Abhinav Kimothi** `37:29`

Right, so as we said LLMs, they are models that are trained on massive amounts of data, billions of parameters, in some cases trillions of parameters. They are not easy to train. So we know that OpenAI has trained their models, which is the GPT series of models. Meta has trained their own models, which are the LLaMA series. Then there is Gemini, there is Mistral — these large models which have been trained on data. These are the foundation models, these are sort of the base models. These are called pre-trained models. Now, if you were to go to ChatGPT and see how the interaction happens — LLMs as we said are text prediction models. They are trying to predict the next words in a sequence, but that’s not how ChatGPT works, right? It’s not like you’re giving it an incomplete sentence and it is completing that sentence. It’s actually responding to the instruction that you have given to it. Now, how does that happen? Because technically LLMs are just next word prediction models.

> 好。就像我们说过的，LLM 是在海量数据上训练出来的模型，数十亿参数、某些情况下数万亿参数。它们并不容易训练。所以我们知道 OpenAI 训练了自己的模型，就是 GPT 系列模型。Meta 训练了自己的模型，就是 LLaMA 系列。还有 Gemini、还有 Mistral——这些都是在数据上训练出来的大模型。这些就是基础模型，它们大致是底座模型，也叫预训练模型。现在，如果你去 ChatGPT 看看交互是怎么发生的——我们说过 LLM 是文本预测模型，它们在试图预测序列里的下几个词，但 ChatGPT 并不是那样工作的，对吧？不是你给它一个没写完的句子、它来补完这个句子。它实际上是在回应你给它的指令。那这是怎么发生的呢？因为从技术上讲，LLM 只是下一个词预测模型。

**Abhinav Kimothi** `38:35`

So how that is done is through something called fine tuning, which is instruction fine tuning. So how that happens is that you have a data set in which you have instructions or prompts and examples of what the responses should be. And then there is a supervised learning process that happens so that your foundation model now starts generating responses in the format of the example data that you have provided. So these are fine-tuned models. So what you can also do is — if you have a very specific use case, for example complex things like medicine or law where the terminology is very specific — is that you can take a foundation model and fine tune it for your specific use case. So this is a choice that you can make. Do you want to take a foundation model for your RAG system?

> 而这是通过所谓的微调（fine tuning）来实现的，具体是指令微调。它的做法是你有一个数据集，里面有指令或提示，以及回答应该长什么样的例子。然后经过一个有监督的学习过程，让你这个基础模型开始按你提供的示例数据的格式来生成回答。这些就是微调后的模型。那么你还可以做的是——如果你有一个非常特定的用例，比如医学或法律这类术语非常专门的复杂领域——你可以拿一个基础模型，针对你的特定用例对它做微调。所以这是你可以做的一个选择：你的 RAG 系统是要拿一个基础模型来用吗？

**Abhinav Kimothi** `39:31`

Do you want to fine tune it with your own data? So that’s one way in which you can look at the generation component and the models. The other ways to look at also is whether you want a large model or a small model, whether you want to use a proprietary model — which is like OpenAI has not made their model public, so nobody knows what are the parameters of those models, but they provide it to you through an API. So the model is then managed by OpenAI. So that’s like a proprietary model. But there are also open-source models where everything is given to you, and you can host it on your system. So that’s like an open-source model that you can host on your system, or there are other providers that provide you with APIs for those open-source models. So that’s also a choice that you need to make. Do you want to go with a proprietary model, or do you want to take an open source model and use it the way you want to use it. So that’s sort of the decision making that you have to do in the generation component.

> 你要不要用自己的数据对它做微调？这是你观察生成组件和模型的一种角度。另外还可以从这些角度看：你要大模型还是小模型；你是要用专有模型——比如 OpenAI 没有公开他们的模型，所以没人知道那些模型的参数是什么，但他们通过 API 把模型提供给你，模型由 OpenAI 托管，那就属于专有模型。但也有开源模型，一切都交给你，你可以自己把它部署在自己的系统上。所以那就是你可以自己托管在系统上的开源模型，或者还有别的服务商为那些开源模型提供 API。所以你也需要做这个选择：你是要走专有模型，还是拿一个开源模型、按你想要的方式去用它。这就是你在生成组件这一块必须要做的决策。


### Q15 · Open source or proprietary — how do you decide?

*问题 15 · 开源还是闭源专有？怎么决定？*

**Priyanka Raghavan** `40:33`

How do you decide whether you want to go for open source versus a proprietary model? Is it a similar decision like as software developers we also go between — sometimes you have these open-source libraries versus something that you can actually buy a product? Like you can use a bunch of open-source libraries and build a product yourself, or just go and buy something and then use that to do your flow. How is that? Is it a very similar way that you would think as the decision making between a pre-trained model versus an open source?

> 你怎么决定是走开源还是走专有模型？是不是类似的决定——作为软件开发者，我们也会在两者之间权衡：有时是用这些开源库，还是干脆买一个现成的产品？比如你可以用一堆开源库自己搭一个产品，或者直接买一个东西、用别人的来做你的流程。这情况怎么样？在预训练模型和开源模型之间做决策，你的思路是不是非常相似？

**Abhinav Kimothi** `41:00`

Yeah. I would think of it in a similar fashion. Whether you want to have that control of owning the entire thing, hosting that entire thing, or you want to outsource it to the provider, right? Like that is one way of looking at it, which is very similar to how you would make the decision for any software product that you’re developing. But there is another important aspect which is around data privacy. So if you are using a proprietary model, then the prompt along with — whatever you’re sending — goes to their servers, right? They are going to do the inferencing and send the response back to you. But if you are not comfortable with that and you want everything to be in your environment, then there is no other option but for you to host that model yourself. And that is only possible for open-source models. Another way is that if you really want to have control over fine tuning the model — because what happens in proprietary models is you just give them the data and they will do everything else, right? Like you give them the data that — this is the data that the model needs to be fine-tuned on — and then OpenAI providers will do that for you. But if you really want to sort of customize even the fine-tuning process of the model, then you need to do it in-house. So that’s where open-source models become important. So those are the two caveats that I will put apart from all the regular software application development decision making that you do.

> 对。我会用相似的方式来考虑。你是想拥有对整个东西的掌控、自己托管全部，还是想把它外包给服务商，对吧？这是一种看法，和你在开发任何软件产品时的决策方式非常相似。但还有另一个重要方面，是围绕数据隐私的。所以如果你用专有模型，那么提示以及你发送的一切都会去到他们的服务器，对吧？他们做推理，然后把回复发回给你。但如果你对此不放心、希望一切都在你自己的环境里，那你就别无选择，只能自己托管那个模型。而这只有开源模型才能做到。另一种情况是，如果你真的想掌控模型的微调——因为在专有模型里，你只是把数据交给他们，其他一切由他们来做，对吧？你把数据交给他们，告诉他们这是模型需要微调的数据，然后 OpenAI 这些服务商就替你做。但如果你真的想连模型的微调过程都能定制，那你就得在内部自己做。这就是开源模型变得重要的地方。所以在你平时做软件开发都要考虑的那些决策之外，我会额外强调这两点。

**Priyanka Raghavan** `42:31`

I think that’s a brilliant answer. I mean I’ve understood it because it’s the privacy angle as well as the fine-tuning angle is a very good rule of thumb I think for people who want to decide on using either.

> 我觉得这是个非常精彩的回答。我理解了，因为隐私角度和微调角度，我想对于那些要在两者之间做选择的人来说，是很好的判断准则。


---

## Chapter 6 · Q16–Q18 · Evaluation, Security and the Road Ahead

*第 6 章：评估、安全与未来（问题 16–18）*


### Q16 · How do you monitor and evaluate a RAG system?

*问题 16 · 如何监控与评估 RAG 系统？*

**Priyanka Raghavan** `42:31`

Now that we’ve talked a little bit — just dipped into like the RAG components — I wanted to ask you about how do you do monitoring of a RAG system that you would do in a normal system that you have? You have a lot of — anything goes wrong, you need to have the monitoring, the logging, to find out. How does that happen with the RAG system? Is it pretty much the same thing that you would do as for normal software systems?

> 既然我们已经聊了一些——只是浅浅地碰了一下 RAG 的组件——我想问你，在一个正常系统里你会做的那些监控，在 RAG 系统里怎么做？系统里东西很多——一旦哪里出问题，你需要有监控、有日志才能查出原因。在 RAG 系统里这是怎么做的？是不是和普通软件系统里做的差不多？

**Abhinav Kimothi** `43:01`

Yeah, so all the components of monitoring that you would imagine in a regular software system, all of that hold true for a RAG system also. But there are also some additional components that we should be monitoring, and that also takes me to the evaluation of the RAG system. So how do you evaluate a RAG system — whether it is performing well — and then how do you monitor whether it continues to perform well or not? And when we talk about evaluation of RAG systems, let’s think of it in terms of three components. Component one is the user’s query, the question that is being asked. Component two is the answer that the system is generating. And component three is the documents or the chunks that the system is retrieving. Now let’s look at the interaction of these three components. Let’s look at the user query and the retrieved documents. So the question that I might ask is, are the documents that are being retrieved aligned to the query that the user is asking? So I will need to evaluate that, and there are several metrics there. So my RAG system should actually be retrieving information that is as per the question that is being asked. If it is not, then I have to improve that. The second sort of dimension is the interaction between the retrieved documents and the answer that the system is generating.

> 对，所以你在普通软件系统里能想到的所有监控组件，对 RAG 系统同样成立。但还有一些额外的组件我们也应该监控，这就引到了 RAG 系统的评估。你怎么评估一个 RAG 系统——它表现好不好——以及之后你怎么监控它是否持续表现良好？谈到 RAG 系统的评估，我们可以从三个组件来想。组件一是用户的查询，也就是被问出的那个问题。组件二是系统生成的回答。组件三是系统检索到的文档或块。现在我们来看这三个组件之间的相互作用。先看用户查询和检索到的文档：我可能会问，检索到的文档是否与用户所问的查询对齐？那我需要评估这一点，而这方面有好几个指标。所以我的 RAG 系统应该检索出与所问问题相符的信息。如果不是，我就得改进。第二个维度是检索到的文档与系统生成的回答之间的相互作用。

**Abhinav Kimothi** `44:27`

So when I pass these retrieved documents or retrieved chunks to the LLM, does it really generate the answers based on those documents, or is it generating answers from elsewhere? That’s another dimension that needs to be evaluated. This is called the faithfulness of the system — whether the generated answer is rooted in the documents that are being retrieved. And then the final component to evaluate is between the question and the answer — like, is the answer really answering the question that was being asked? So is there relevance between the answer and the question that was being asked? So these are the three components of RAG evaluation, and there are several metrics in each of these three dimensions, and they need to be monitored going forward.

> 所以当我把这些检索到的文档或块传给 LLM 时，它真的基于这些文档生成回答吗，还是从别处生成回答？这是需要评估的另一个维度。这叫作系统的忠实度（faithfulness）——生成的回答是否扎根于被检索到的文档。然后最后要评估的组件是问题与回答之间：这个回答真的在回答所问的问题吗？也就是回答和所问问题之间是否相关？这些就是 RAG 评估的三个组件，而这三个维度里各有若干指标，往后都需要持续监控。

**Abhinav Kimothi** `45:36`

But also think about this — what happens if the nature of queries change? So I need to monitor if the queries that are now coming to the system are the same or similar to the queries that the system was built on or built for. So that’s another thing that we need to monitor. Similarly, if I’m updating my knowledge base, right? So are the documents in the knowledge base similar to how it was initially created, or do I need to go revisit that? So sort of as time progresses, is there a shift in the query, is there a shift in the documents — so those are some additional components of observability and monitoring as we go into production.

> 但还要想想这一点——如果查询的性质发生了变化会怎样？所以我需要监控现在进到系统里的查询，是否与系统当初构建时所依据的查询相同或相似。这是我们需要监控的另一件事。同样地，如果我在更新知识库，对吧？那知识库里的文档是否还和最初创建时相似，还是我需要回头重新审视？所以随着时间推移，查询有没有漂移、文档有没有漂移——这些就是进入生产之后，可观测性与监控方面的一些额外组件。

**Priyanka Raghavan** `45:36`

I think that was the part, which is I think Chapter five of your book, which I also found very interesting because you also talked a little bit about benchmarking there, to see how the pipelines work better, to see how the models perform, which was great. Unfortunately we are close to the end of the session, so I have to ask you a few more questions to sort of round off this, and we’ll probably have to bring you back for more on the book.

> 我觉得那部分应该是你书的第五章，我也觉得非常有意思，因为你在那里还讲了一点基准测试（benchmarking），看哪条流水线效果更好、看模型表现如何，这很棒。可惜我们快到节目尾声了，所以我还要问你几个问题来收个尾，之后大概得再请你回来多讲讲这本书。


### Q17 · What does security mean for a RAG system?

*问题 17 · 对 RAG 系统来说，安全意味着什么？*

**Priyanka Raghavan** `46:30`

You talked a little bit about security in the introduction and I wanted to ask you, in terms of security, what needs to be done for a RAG system? What should you be thinking about when you are building it up?

> 你在开头简单谈到了安全，我想问你：就安全而言，RAG 系统需要做什么？当你构建它的时候，应该考虑哪些事情？

**Abhinav Kimothi** `46:42`

Oh yeah, that’s an important thing that we should discuss. And first of all, I’ll be very happy to come on again and talk more about RAG. But when we talk about security — the regular security, data security, software security — those things still hold for RAG systems also. But when it comes to LLMs, there is another component of prompt injections. What has been observed is that malicious actors can prompt the system in a way that the system starts behaving in an abnormal manner, the model itself starts behaving in an abnormal manner. That we can think about it as a lot of different things that can be done — answering things that you’re not supposed to answer, revealing confidential data, start generating responses that are not safe for work, things like that.

> 哦对，这是我们应该讨论的重要一点。首先，我很乐意再来多谈谈 RAG。但当我们谈安全——常规的安全、数据安全、软件安全——这些东西对 RAG 系统同样成立。但涉及 LLM 时，还有提示注入（prompt injection）这另一个方面。人们观察到，恶意行为者可以用某种方式对系统下提示，让系统开始以异常方式运作，模型本身开始表现异常。我们可以想到很多能做的事——回答你不该回答的内容、泄露机密数据、开始生成不适合工作场合的内容，诸如此类。

**Abhinav Kimothi** `47:35`

So the RAG system also needs to be protected against prompt injections. So one way in which prompt injections can be done is direct prompting. Like, in ChatGPT I can directly do some kind of prompting that will change the behavior of the system. In RAG it becomes more important because these prompt injections can be there in the data itself, the database that I’m looking for. So that’s like an indirect sort of injection. Now how to defend against them — there’s several ways of doing that. First is you build guardrails around what your system can and cannot do. When the input is coming, when an input prompt is coming, you sort of don’t pass that directly to the LLM for generation, but you do a sanitization there, you do some checks there. Similarly for the data, you need to do that. So guard railing is one aspect. Then there’s also processing of — sometimes there are some special characters that are added to the prompts or the data which might make the LLM behave in an undesired manner. So all this removal of unwanted characters, unwanted spaces — that also becomes an important part. So that’s another layer of security that I would put in. But mostly all the things that you would put in a data system, a system that uses a lot of data, all that become very important in RAG systems also. And this defense against prompt injections is another aspect of security that one should be cognizant of.

> 所以 RAG 系统也需要防范提示注入。提示注入的一种做法是直接提示。比如在 ChatGPT 里，我可以直接做一些提示，从而改变系统的行为。在 RAG 里这一点更重要，因为这些提示注入可以藏在数据本身里，藏在我正在检索的数据库里。所以那属于一种间接注入。那么怎么防御——有几种做法。第一是围绕你的系统能做什么、不能做什么来构建护栏。当输入进来时，当一条输入提示进来时，你大致不要直接把它交给 LLM 去生成，而是在那里做净化、做检查。对数据也一样，你也需要这么做。所以护栏是一个方面。另外还有对……的处理——有时会有一些特殊字符被加到提示或数据里，可能让 LLM 表现出不期望的行为。所以清除这些不需要的字符、不需要的空格——这也成了重要的一环。所以那是我会加进去的另一层安全。但大体上，你在一个数据系统、一个使用大量数据的系统里会做的所有事，在 RAG 系统里同样非常重要。而防御提示注入是另一个你应该意识到的安全方面。

**Priyanka Raghavan** `49:09`

I think the OWASP organization has come up with this OWASP Top 10 for LLMs. So they talk a lot about how do you mitigate against these attacks like prompt injection, like you said, input validation, data poisoning, how to mitigate against that. So that’s something I’ll add to the show notes so people can look at that.

> 我想 OWASP 组织提出了 LLM 的 OWASP Top 10。他们讲了很多关于如何缓解这类攻击的内容，比如你说的提示注入、输入校验、数据投毒，以及如何缓解它们。这个我会加到节目笔记里，方便大家去看。


### Q18 · What’s next for RAG — and what is Agentic RAG?

*问题 18 · RAG 的下一步，以及什么是 Agentic RAG？*

**Priyanka Raghavan** `49:09`

The last question I want to ask you is about the future of RAG. So it’s like two questions on that. One is, what do you think are the challenges that you see in RAG today and how will it improve? And when you talk about that, can you also talk a little bit about what is Agentic RAG — A-G-E-N-T-I-C — and RAG. So tell us about that.

> 最后一个问题，我想问你 RAG 的未来。这其实是两个问题。一是，你认为今天 RAG 有哪些挑战，它又会如何改进？而在谈这个的时候，你能不能也讲讲什么是 Agentic RAG——A-G-E-N-T-I-C——和 RAG。给我们说说吧。

**Abhinav Kimothi** `49:44`

There are several challenges with RAG systems today. There are several kinds of queries that vanilla RAG systems are not able to solve. There is something called multi-hop reasoning in which you are not just retrieving a document and answering — you will find the answer there — but you have to go through several iterations of retrieval and generation. For example, if I were to ask the celebrities that endorse brand A, how many of them also endorse brand B? Now it’s unlikely that this information will be present in one document. So what the system will have to do is first of all infer that this will not be present in one document, and then sort of establish the connections between documents to be able to answer a question like this. This is sort of a multi-hop reasoning. So you first hop onto one document, find out information from there, go to another document and get the answer from there. This is sort of very effectively being done by another variant of RAG called Knowledge Graph Enhanced RAGs. So knowledge graphs are these storage patterns in which you establish relationships between entities, and so when it comes to answering related questions — or questions that are related and not just present in one place — it’s an area of deep exploration. So Knowledge Graph Enhanced RAG is one of the directions which RAG is moving.

> 今天 RAG 系统有好几个挑战。有几类查询是“原味”RAG 系统解决不了的。有一种叫多跳推理（multi-hop reasoning），这种情况下你不只是检索一个文档就作答——答案就在那里——而是必须经历几轮检索与生成。举个例子，如果我要问：代言 A 品牌的名人当中，有多少人也代言了 B 品牌？这条信息不太可能出现在同一个文档里。所以系统必须首先推断出这信息不会在一个文档里，然后大致在文档之间建立联系，才能回答这样一个问题。这就是一种多跳推理。所以你先进到一个文档，从那里找出信息，再去另一个文档拿到答案。这件事其实被另一种 RAG 变体做得非常有效，叫作知识图谱增强 RAG（Knowledge Graph Enhanced RAG）。知识图谱是那种在实体之间建立关系的存储模式，所以当要回答相互关联的问题——或者那些彼此相关、并不只出现在一处的问题——它是一个被深入探索的领域。所以知识图谱增强 RAG 是 RAG 正在前进的方向之一。

**Abhinav Kimothi** `51:18`

Another direction that RAG is moving in is taking in multimodal capabilities. So not just being able to process text, but also being able to process images. That’s where we are right now in processing images. But this will continue to expand to audio, video and other formats of unstructured data. So multimodal RAG becomes very important. And then like you said, agentic AI is sort of the buzzword and also the direction in which — it’s a natural progression for all AI systems to move towards, or LLM based systems to move towards, and RAG is also going in that direction. But these are not competing things, these are complementary things. So what does agentic AI mean? In very simple words — and this is gross oversimplification of things — but if my LLM is given the capability of making decisions autonomously by providing it memory in some way and access to a lot of different tools like external APIs to take actions, that becomes an autonomous agent.

> RAG 前进的另一个方向是具备多模态能力。也就是不仅能处理文本，还能处理图像。处理图像就是我们目前所处的位置。但这会继续扩展到音频、视频以及其他形式的非结构化数据。所以多模态 RAG 变得非常重要。然后就像你说的，agentic AI 大致是个热词，也是大家前进的方向——对所有 AI 系统、或者说基于 LLM 的系统来说，这是自然的演进方向，而 RAG 也在朝这个方向走。但这些并不是相互竞争的东西，而是互补的东西。那么 agentic AI 是什么意思？用非常简单的话说——这是对事物的极度简化——但如果给我的 LLM 自主决策的能力，以某种方式给它记忆，并让它能访问很多不同的工具（比如外部 API）去采取行动，那它就成为一个自主智能体。

**Abhinav Kimothi** `52:29`

So my LLM can reason, can plan, knows what has happened in the past and then can take an action through the use of some tools — that is an AI agent, very simplistically put. Now think about it in terms of RAG. So what can be done? So agents can be used at every step, right? For processing of data — whether my data has useful information or not, what kind of chunking needs to be done. I can store my information in different — not in just one knowledge base, but I can have several knowledge bases and depending on the question, I can pick and choose — an agent can pick and choose which storage component should I fetch from. Then when it comes to retrieval, how many times should we retrieve? Do I need to retrieve more? Are there any additional things that I need to look at? All these decisions can be made by an agent. So at every step of my RAG workflow, what I was doing in a simplistic manner can be further enhanced by putting in an agent there, putting in an LLM agent. But then think about it again — it’ll increase the latency, it’ll increase the cost, that all has to be balanced. So that’s sort of the direction that RAG and all AI will take.

> 所以我的 LLM 会推理、会规划、知道过去发生了什么，然后能借助某些工具采取行动——那就是一个 AI 智能体，非常简化地说。现在把它放到 RAG 的语境里想。那能做什么？智能体可以用在每一步，对吧？在数据处理上——我的数据里有没有有用的信息、需要做哪种分块。我可以把信息存在不同的地方——不只是一个知识库，而是可以有若干个知识库，根据问题来挑选——智能体可以挑该从哪个存储组件去取。再到检索时，该检索多少次？需要多检索一些吗？还有没有额外的东西需要看？所有这些决策都可以由智能体来做。所以在我 RAG 工作流的每一步，原先我用朴素方式做的事，都可以通过放一个智能体进去、放一个 LLM 智能体进去而进一步增强。但再想想——这会增加延迟、增加成本，这些都必须平衡好。所以这大致就是 RAG 以及整个 AI 会走的方向。

**Abhinav Kimothi** `53:23`

Apart from that, there is also — sort of something in popular discourse — is that with the advent of LLMs that have long context windows, is RAG going to die? And sort of funny discourse that goes on happening. So today there is a limitation in which — how much information can I put in the prompt — for that I need this whole retrieval. What if there comes a time in which the entire database can be put into the prompt? There is no need for this retrieval component. So one thing is that cost really increases, right? And so does latency when I’m processing so much information. But also in terms of accuracy, what we’ve observed is that as things stand today, RAG systems will perform sort of similar or better than long context LLMs. But that’s also something to watch out for. Like how does this space evolve? Will the retrieval component be required? Will it go away? In what cases will it be needed? All those are questions for us to wait and watch.

> 除此之外，还有一种——流行说法里的东西——就是随着拥有长上下文窗口的 LLM 出现，RAG 会不会死掉？这类好玩的讨论一直在发生。所以今天存在一个限制——我能在提示里放多少信息——为此我才需要整套检索。假如有一天，整个数据库都能放进提示里呢？那就不需要这个检索组件了。但一方面，成本会大幅上升，对吧？当我处理这么多信息时延迟也一样。而且在准确性上，我们观察到的是：就今天的状况而言，RAG 系统的表现大致与长上下文 LLM 相当、或更好。但这也是值得持续观察的事：这个领域会怎么演进？检索组件还会被需要吗？它会消失吗？在哪些情况下还需要它？这些都是我们要等着看的问题。


### Closing

*结束语*

**Priyanka Raghavan** `54:46`

This is great. I think it’s been a very fascinating discussion and I learned a lot and I’m sure it’s the same with the listeners. So thank you for coming on the show, Abhinav.

> 非常好。我觉得这是一场非常精彩的讨论，我学到了很多，我相信听众也是如此。谢谢你来到节目，Abhinav。

**Abhinav Kimothi** `55:03`

Oh my pleasure. It was a great conversation and thank you for having me.

> 哦，这是我的荣幸。这是一次很棒的对话，谢谢你邀请我。

**Priyanka Raghavan** `55:10`

Great. This is Priyanka Raghavan for Software Engineering Radio. Thanks for listening.

> 好。我是 Software Engineering Radio 的 Priyanka Raghavan。谢谢收听。
