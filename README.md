# BookVideo

BookVideo 是一套面向文学、书籍和情绪共鸣内容的图片视频生成引擎，并附带可供 Codex 调用的 `$book-video` Skill。它支持 MiniMax 旁白与单词时间戳、Pexels 场景图片、本地 BGM/SFX、固定字号中英字幕，以及 HyperFrames 预览和渲染。

目前支持：

- `vertical-9x16`：1080x1920，30 fps
- `portrait-3x4`：1080x1440，30 fps
- `landscape-16x9`：1920x1080，30 fps

## 环境要求

- Node.js 22 或更高版本
- FFmpeg 和 ffprobe
- MiniMax API Key（付费，但很便宜的），用于生成旁白和时间戳
- Pexels（免费） API Key，用于获取场景图片
- Codex，仅在使用 `$book-video` 自动工作流时需要

先检查本机环境：

```bash
npm run doctor
```

## 安装

```bash
git clone <repository-url> book-video
cd book-video
npm ci
npm run install:skill
cp .env.example .env.local
```

将密钥写入 `.env.local`：

```dotenv
MINIMAX_API_HOST=https://api.minimaxi.com
MINIMAX_API_KEY=
PEXELS_API_KEY=
```

`npm run install:skill` 会把仓库中的 `skills/book-video` 链接到 `${CODEX_HOME:-~/.codex}/skills/book-video`。安装后重启 Codex，使 Skill 出现在可用列表中。需要替换已有安装时运行：

```bash
npm run install:skill -- --force
```

## 离线体验

离线 Demo 不需要 API Key，会生成本地测试图片、静音旁白和简单 BGM：

```bash
npm run demo
npm test
npm run check
npm run dev -- --background --no-open
```

Studio 默认地址由 HyperFrames 输出。Demo 用于验证布局、字幕和渲染结构，不用于判断 TTS 质量。

## 使用 Skill

在 Codex 中输入：

```text
使用 $book-video 制作《书名》的 3:4 视频，时长 40 秒左右
```

Skill 会先返回四项内容并等待确认：

1. 视频主题、情绪和预计时长
2. 完整旁白初稿
3. 开头 Hook
4. 片头两个主词

确认文案后，Codex 才会生成旁白、图片和合成文件。Studio 预览确认后，才会渲染正式成片。

## 手动工作流

人工输入只有两个来源：

- `data/episode.json`：视频格式、标题、视觉、音频和素材配置
- `input/script.txt`：已确认的旁白

先初始化新一期：

```bash
npm run init:project
```

然后运行：

```bash
npm run pipeline
npm run dev -- --background --no-open
npm run render:preview
npm run render
```

流水线会缓存未变化的阶段：

```bash
npm run pipeline -- --from plan
npm run pipeline -- --only images,compose
npm run pipeline -- --force
```

正式成片保存在 `exports/<slug>-<format-preset>.mp4`，旁边会生成 `.verify.json` 验证报告。预览文件保存在 `previews/`。

## 数据边界

以下文件由流水线生成，不要直接编辑：

- `data/generated/*`
- `data/project.json`
- `index.html`
- `compositions/captions.html`

如果 Studio 改动了生成 HTML，`npm run check` 会报告生成文件已过期。恢复 `data/episode.json` 和 `input/script.txt` 后重新执行 `npm run compose`。

## 常用命令

- `npm run voice`：生成旁白和时间戳
- `npm run plan`：生成字幕分页和场景规划
- `npm run images`：获取缺失或变化的 Pexels 图片
- `npm run compose`：重新生成 HyperFrames 合成文件
- `npm run check`：检查项目、文案、生成文件和 HyperFrames 结构
- `npm run audit:assets`：列出引用和未引用的媒体
- `npm run clean`：预览可清理素材；加 `-- --apply` 才会删除
- `npm run archive`：把当前一期归档到项目外部
- `npm run smoke:clean`：从 npm 发布包执行一次全新安装冒烟测试

## 项目结构

```text
book-video/
├── src/                     # 引擎代码
├── scripts/                 # 流水线和维护命令
├── skills/book-video/       # 可安装的 Codex Skill
├── compositions/            # HyperFrames 子合成
├── data/episode.example.json
├── assets/fonts/            # 渲染所需完整字体
└── test/                    # 单元测试
```

当前目录是一份活动工作区。完成一期后使用 `npm run archive -- --slug <slug>` 归档，再初始化下一期，避免历史素材被 HyperFrames Studio 重复索引。

## 开发与发布检查

```bash
npm ci
npm test
npm run smoke:clean
```

GitHub Actions 会自动运行相同的核心检查。npm 的 `files` 白名单只包含引擎、Skill、测试、字体和模板，不会带上 API 密钥、当前一期素材、缓存、预览或成片。

项目采用 [MIT License](LICENSE)。贡献约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。
