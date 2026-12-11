# Cloudflare Workers 部署

账本使用 D1 保存共享记录。任何能进入网站的访客都可查看账单及照片，也可新增、修改和删除账单。

1. 使用已配置的 Workers Builds，生产分支为 `main`。构建命令中保留现有的 `LEDGER_D1_ID`。部署命令使用 `node scripts/deploy-cloudflare.mjs`。
2. 新构建成功后，在 Cloudflare One 的 **Access controls → Applications** 中，将只覆盖账本网址的 Access 应用切换为允许匿名访问。若保留该应用，可使用 **Bypass → Include → Everyone** 规则。先确认目标是账本主机名，再保存。
3. 在无痕窗口打开账本，验证页面直接显示账本。手动新增测试账单，并在另一个无痕窗口检查同步、分摊和照片。测试完成后删除测试账单。
