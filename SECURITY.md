# 安全策略

## 报告漏洞

请不要公开开 issue。请通过本仓库 **Security → Report a vulnerability** 提交私密报告（GitHub Security Advisory），
或直接联系仓库所有者（GitHub 主页）。收到后会尽快确认并在修复后公开说明。

## 范围

本仓库是词途 Word Quest：打开即用的背单词静态单页（四六级 / 考研 / 雅思词库）。重点关注：

- `docs/` 页面脚本的注入 / XSS
- Supabase 进度表权限：能否绕过行级安全（RLS）读取或改写他人数据
- 仓库内凭据泄露
- 提交进仓库的凭据、Token 或个人信息泄露
- 依赖供应链与 GitHub Actions 工作流权限问题

不包含：词库释义与例句的准确性（欢迎开 issue）。

## 已知设计

- 前端只内置 Supabase anon key：这是公开设计，访问受行级安全（RLS）策略约束；`service_role` 等高权限密钥不入库、不下发前端。
- 含 key 的 `config.js` 被 `.gitignore` 忽略，仓库只提交 `config.example.js` 空模板。
- 没有自建后端；不收集姓名、手机号等个人身份信息，云端进度按登录用户隔离（RLS 策略 `auth.uid() = user_id`）。
- 词库与页面均为静态资源，可离线打开。
