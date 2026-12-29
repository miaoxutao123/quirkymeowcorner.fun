# 2026 年度回顾 · 交接说明

这个分支（`year-review-2026`）加了一组年度回顾文章和一份需要密钥的技术附录。给接手做博客主题的会话看。

## 文章

17 篇 2026 年度回顾文章已全部改为 `draft: false` 随站点发布至 `https://blog.quirkymeowcorner.fun/`（文章之间互相链接，统一发布以通过 `publish.sh` 死链校验）。

按时间顺序：

| 日期 | 栏目 | 文件 |
|---|---|---|
| 2025-12-25 | log | `content/log/2025-12-25-starting-point.md` |
| 2026-07-26 | works | `content/works/2026-07-26-mm-codingagent.md` |
| 2026-09-29 | log | `content/log/2026-09-29-first-month-of-ai-modeling.md` |
| 2026-09-30 | thoughts | `content/thoughts/2026-09-30-from-coding-to-dispatching.md` |
| 2026-10-13 | log | `content/log/2026-10-13-ai-long-fiction.md` |
| 2026-10-19 | works | `content/works/2026-10-19-video-analysis-plugin.md` |
| 2026-11-20 | log | `content/log/2026-11-20-retiring-the-3080.md` |
| 2026-11-24 | thoughts | `content/thoughts/2026-11-24-harness-without-film-language.md` |
| 2026-11-26 | log | `content/log/2026-11-26-a-year-of-voice.md` |
| 2026-12-02 | works | `content/works/2026-12-02-xihengfu.md` |
| 2026-12-04 | log | `content/log/2026-12-04-home-agent-network.md` |
| 2026-12-07 | log | `content/log/2026-12-07-minecraft-agent.md` |
| 2026-12-13 | works | `content/works/2026-12-13-public-welfare-mv.md` |
| 2026-12-15 | works | `content/works/2026-12-15-from-404-sign-to-three-boards.md` |
| 2026-12-15 | log | `content/log/2026-12-15-qwen-audiobridge.md` |
| 2026-12-22 | works | `content/works/2026-12-22-playable-worlds.md`（可玩小作品合集：《缺一块》/ Clawd 的小岛 / 鹈鹕骑车） |
| 2026-12-31 | thoughts | `content/thoughts/2026-12-31-year-in-review.md`（年终总结，链接到上面每一篇） |

> 本地预览全部草稿：`INCLUDE_DRAFTS=1 python build.py`（不修改 Markdown 中的 `draft: true` 即可完整构建并自检）。

已有的两篇（`2026-09-10-one-day-five-versions`、`2026-11-26-output-ledger`）被引用到，没有改动。

公开文章里去掉了主机名、内网地址、本地路径、共用机器的细节和任何凭据；全部草稿开成 `draft: false` 后跑过 `./publish.sh --dry`，五项自检都通过。

文章里还没有配图。适合配的画面见技术附录里「可直接用于视频的素材线索」一节。

## 技术附录（需要密钥）

- 页面：`assets/vault/index.html`，发布后在 `/vault/`。输入密钥后在浏览器本地解密并渲染，口令不发到服务器。页面带 `noindex`。
- 密文：`assets/vault/appendix.enc.json`（AES-256-GCM，PBKDF2-SHA256 60 万次）。**明文不入库**，仓库是公开的。
- 工具：`tools/vault.py`，加密、解密、换口令都用它（需要 `pip install cryptography`）。
- 年终总结末尾链接到 `/vault/`。
- 页面样式只用了站点的 `/style.css` 和几行内联样式，没有站点头部导航，主题改版时可以一起改。
