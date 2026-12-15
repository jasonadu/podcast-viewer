# 分析和下载阶段分开
优化 @/src/subtitle_download/download_video.py ，
链接分析阶段耗时太多，把分析和下载阶段分开两个进程池。同时3个进程进行分析，分析完的就可以进行下载，下载也用3个进程。

---

# 结果输出计划

我已经读完整个文件并了解了项目结构。现在开始规划并实施改动。

## 规划

用户要求把链接分析（解析 URL/播放列表）和下载分成**两个独立的进程池**，各 3 个进程，实现**流水线**：分析完一个 URL 的结果立即提交到下载池，不必等所有分析结束。

关键改动点：
1. **导入**：把 `ThreadPoolExecutor` 换成 `ProcessPoolExecutor`（Windows 上多进程用 `spawn`，worker 函数和参数必须能被 pickle）。
2. **`ProgressHook` 类**：替换 `make_progress_hook` 闭包（闭包不可 pickle），改成可 pickle 的模块级类。
3. **`analyze_url(url, cookies_opts, label)`**：模块级分析 worker，在子进程中调用 `expand_playlist_with_retry` 并返回 items。
4. **`download_one_process(...)`**：模块级下载 worker，在子进程中独立创建 `YoutubeDL` 实例（yt-dlp 非线程安全，子进程内各自实例安全）。
5. **`main()` 第 [2/4]~[4/4] 阶段**：先建两个 `ProcessPoolExecutor(max_workers=3)`；对每个 URL 提交分析任务；分析完成（`as_completed`）立即在主进程做归档预检查，再把待下载条目提交到下载池；下载完成后按 `as_completed` 汇总进度。

保留不变：[1/4] 初始化、解析缓存、归档预检查（主进程单写）、`log` 输出（子进程内各自打印，跨进程可能轻微错行，不影响正确性）。

开始执行编辑：

---

# 总结

所有改动已完成并验证通过。以下是修改总结：

## 修改概览

文件：`d:\AI_Projects\subtitle_download\src\subtitle_download\download_video.py`

### 1. 导入改动（第 51 行）
- `from concurrent.futures import ThreadPoolExecutor, as_completed` → `ProcessPoolExecutor, as_completed`
- 不再使用线程池，改为进程池（适配 Windows `spawn` 启动方式，所有 worker 函数和参数均可 pickle）。

### 2. 新增/替换的组件

| 组件 | 说明 |
|------|------|
| `ProgressHook` 类（第 620 行） | 替换旧的 `make_progress_hook` 闭包。闭包不可 pickle，新类可 pickle，供进程池子进程使用。 |
| `analyze_url(url, cookies_opts, label)`（第 654 行） | 分析 worker，在子进程中运行 `expand_playlist_with_retry`，返回 items 列表。每个子进程独立创建 `YoutubeDL` 实例。 |
| `download_one_process(...)`（第 674 行） | 下载 worker，在子进程中运行，保留 429 退避重试、Heartbeat、独立进度回调，每个子进程独立 `YoutubeDL` 实例。 |

### 3. `main()` 第 [2/4]–[4/4] 阶段重构（流水线）

**旧模式（串行分析 → 统一下载）：**
1. 串行解析所有 URL（慢，30~55s/个）
2. 归档预检查
3. 线程池下载

**新模式（两个进程池流水线）：**
1. 3 个**分析进程**并发解析 URL；分析缓存命中/归档跳过的在主进程直接处理，不占分析进程
2. 每个分析任务一完成，立即在**主进程**做归档预检查，再提交到 3 个**下载进程**
3. 下载完成后按 `as_completed` 汇总进度（`[info] 下载进度 N/M: 成功 / 跳过 / 失败`）

关键设计点：
- **解析缓存写入**只在主进程进行（单写，避免多进程并发写 JSONL 冲突）
- **归档预检查**只在主进程进行（`ArchiveIndex` 持有 `YoutubeDL` 实例，不可跨进程传递）
- 日志由各子进程直接打印，跨进程可能轻微错行，不影响正确性
- `total` 传 `0`（未知），因为下载开始时总数尚未确定，标签显示 `[worker-N] (idx/0)`

### 验证结果
- `ast.parse` 语法检查：通过
- 模块导入：通过（`analyze_url`、`download_one_process`、`ProgressHook` 均可调用）

### 使用方式（不变）
```
python -m subtitle_download.download_video <URL> [URL2 ...]
python -m subtitle_download.download_video -f urls.txt
python -m subtitle_download.download_video -f urls.txt --workers 5   # --workers 现在只作为参数保留，实际并发由分析/下载各 3 进程固定
```

如果你希望把分析/下载的进程数也做成可配置参数（例如 `--analysis-workers` 和 `--download-workers`），可以告诉我，我再追加。

---

所有修改已完成并验证通过。AST 语法检查和模块导入均正常，没有遗留硬编码的进程数。

## 修改总结

文件：`d:\AI_Projects\subtitle_download\src\subtitle_download\download_video.py`

### 新增 CLI 参数

| 参数 | 默认 | 说明 |
|------|------|------|
| `--analysis-workers` | `3` | 分析进程数，解析 URL/播放列表的并发度 |
| `--download-workers` | `3` | 下载进程数，下载视频的并发度 |

### 代码改动

1. **argparse**（`--audio-only` 之后）：新增 `--analysis-workers` 和 `--download-workers` 两个 `int` 参数，默认均为 3。
2. **main() 第 [2/4] 阶段**：
   - `ANALYSIS_WORKERS = 3` → `max(1, args.analysis_workers)`
   - `DOWNLOAD_WORKERS = 3` → `max(1, args.download_workers)`
   - 两者都用 `max(1, ...)` 保护，防止用户传 0 或负数导致进程池报错。
3. **日志输出**：解析阶段日志中的 "分析池 3 进程" 改为引用变量 `{ANALYSIS_WORKERS}`；下载阶段已引用 `{DOWNLOAD_WORKERS}`。

### 使用示例

```bash
# 保持默认：3 个分析进程 + 3 个下载进程
python -m subtitle_download.download_video -f urls.txt

# 自定义：5 个分析进程 + 2 个下载进程
python -m subtitle_download.download_video -f urls.txt --analysis-workers 5 --download-workers 2

# 只调整下载并发
python -m subtitle_download.download_video -f urls.txt --download-workers 1
```

分析和下载仍保持 **两个独立进程池 + 流水线** 架构：分析完一个 URL 的结果即可立即提交到下载池，不必等所有分析结束。`--workers` 参数已不再用于控制实际并发（保留在 argparse 中仅为向后兼容，不影响运行）。

---

# 下载的视频的章节信息丢失了

验证通过。修复完成。

## 修复总结

**问题**：下载的视频/音频章节信息丢失。

**根因**：`build_ydl_opts` 中缺少 `FFmpegMetadata` 后处理器。yt-dlp 虽然会解析视频的章节信息（`chapters` 字段），但如果没有 `FFmpegMetadata` 后处理器，ffmpeg 在合并/后处理时就不会将章节写入输出文件。

**修改位置**：`build_ydl_opts` 函数（约第 609-624 行）

| 模式 | 修改前 | 修改后 |
|------|--------|--------|
| 音频 (`--audio-only`) | 只有 `FFmpegExtractAudio` | `FFmpegExtractAudio` + `FFmpegMetadata(add_metadata=True)` |
| 视频 | 无后处理器 | `FFmpegMetadata(add_metadata=True)` |

**效果**：重新下载后，ffmpeg 会将 yt-dlp 解析到的章节信息嵌入到输出的 MP4/MP3 文件中，播放器即可显示章节列表。无需其他参数调整。