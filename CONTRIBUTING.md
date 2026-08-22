# 参与贡献

感谢改进 BookVideo。提交改动前，请先阅读以下约定。

## 开发环境

需要 Node.js 22 或更高版本，以及可从命令行调用的 FFmpeg 和 ffprobe。

```bash
npm ci
npm run doctor
npm test
npm run smoke:clean
```

## 数据边界

- 只编辑 `data/episode.json` 和 `input/script.txt`。
- 不直接编辑 `data/project.json`、`data/generated/*`、`index.html` 或 `compositions/captions.html`。
- 不提交 `.env.local`、成片、缓存或某一期视频的生成素材。
- 修改模板、字幕分页、音频或渲染逻辑时，补充对应测试。

## 提交检查

```bash
npm test
npm run smoke:clean
```

涉及 HyperFrames 合成文件时，还需要运行：

```bash
npm run demo
npm run check
```
