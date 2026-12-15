# 本地 AI 解读说明

开源版不含 AI 后端，本地补了两个接口，调用本机 `claude` 命令行（走自己的 Claude 账号，不需要 API Key）：

- `app/api/interpret/route.ts`：单盘六个专题解读 + 追问
- `app/api/heming/route.ts`：合盘分析
- `lib/ai/claude-cli.ts`：命盘转文本、调用 CLI、整理输出格式（去表格 / 分隔线）

## 启动

```bash
cd ~/Desktop/Cowork/PLAYGROUND/ziwei-doushu
npm run dev
```

打开 http://localhost:3000 。

## 全流程

1. 首页关掉公告 → 立即起盘 → 填生日、性别 → 起盘
2. 起盘后右侧自动开始「命格」解读
3. 感情 / 事业 / 财运 / 健康 / 性格 各是独立页签，随时可点、可并行生成（按钮带「·」表示还在写），已生成的切回来直接看；底部追问和点宫位分析会进当前页签
4. 顶部「合盘」→ 填两人生日 → 开始合盘分析

## 配置（.env.local）

| 变量 | 说明 |
|---|---|
| `HTTPS_PROXY` / `HTTP_PROXY` | 必须走代理（127.0.0.1:7892），直连会被拦截返回 403 |
| `CLAUDE_MODEL` | 当前 `opus`；改 `sonnet` 更快更省额度 |
| `CLAUDE_EFFORT_LEVEL` | `low`（默认）/ `medium` / `high`，越高首字越慢 |

## 常见问题

- 解读区出现 `401 OAuth access token is invalid`：命令行登录过期，终端执行
  `HTTPS_PROXY=http://127.0.0.1:7892 claude auth login` 重新登录。
- 出现 `403`：代理没开或 `.env.local` 里代理端口不对。
- 改了 `.env.local` 要重启 `npm run dev`。
