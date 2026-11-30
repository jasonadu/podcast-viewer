const fs = require('fs');
const path = require('path');

// 配置目标目录路径
// 假设脚本放在项目根目录下运行，请根据实际情况调整路径
const targetDir = path.join(__dirname, '.');
const outputPath = path.join(targetDir, 'index.html');

function generateIndex() {
    try {
        // 读取目录下的所有文件
        const files = fs.readdirSync(targetDir);
        
        // 过滤出 .md 文件，并排除可能已经存在的 index.html
        const mdFiles = files.filter(file => 
            file.endsWith('.md') && file !== 'index.html'
        );

        if (mdFiles.length === 0) {
            console.log('当前目录下没有找到 .md 文件。');
            return;
        }

        // 生成列表项 HTML
        const listItems = mdFiles.map(file => {
            // 对文件名进行 HTML 实体编码，防止 XSS
            const safeFileName = file.replace(/</g, '<').replace(/>/g, '>');
            return `        <li><a href="./${encodeURIComponent(file)}">${safeFileName}</a></li>`;
        }).join('\n');

        // 构建 HTML 模板
        const htmlContent = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Native Dev Workflow - Markdown 文件目录</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background-color: #f9f9f9;
            color: #333;
            margin: 0;
            padding: 40px 20px;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
            background-color: #fff;
            padding: 30px 40px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        }
        h1 {
            font-size: 24px;
            color: #1a1a1a;
            border-bottom: 2px solid #eee;
            padding-bottom: 15px;
            margin-top: 0;
        }
        ul {
            list-style-type: none;
            padding: 0;
        }
        li {
            margin-bottom: 12px;
        }
        a {
            text-decoration: none;
            color: #0366d6;
            font-size: 16px;
            display: inline-block;
            padding: 8px 12px;
            border-radius: 4px;
            transition: background-color 0.2s ease;
        }
        a:hover {
            background-color: #f1f8ff;
            text-decoration: underline;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Markdown 文件目录</h1>
        <p>以下是 <code>ai-native-dev-workflow</code> 目录下的所有 Markdown 文件：</p>
        <ul>
${listItems}
        </ul>
    </div>
</body>
</html>`;

        // 写入 index.html 文件
        fs.writeFileSync(outputPath, htmlContent, 'utf-8');
        console.log(`成功生成 index.html，路径: ${outputPath}`);
        console.log(`共包含 ${mdFiles.length} 个 Markdown 文件链接。`);

    } catch (error) {
        console.error('生成 index.html 时出错:', error.message);
        console.error('请检查目标目录是否存在，路径是否正确。');
    }
}

// 执行生成函数
generateIndex();
