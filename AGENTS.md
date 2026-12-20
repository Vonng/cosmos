# 项目代理说明 · 宇宙的计算本质（cosmos.vonng.com）

## 项目定位与来源

- 站点域名：`https://cosmos.vonng.com/`
- 中文站名：**宇宙的计算本质**（副题：假如你是宇宙架构师 · Computational Cosmos）
- 灵感起点：Vonng 原文《[假如你是宇宙架构师](https://vonng.com/db/universe-architect/)》，以及 Stephen Wolfram《A New Kind of Science》、John Wheeler“It from Bit”、David Deutsch 构造子理论与分布式系统经典文献。
- 组织形式：参考 `~/pub/vonng/dharma.vonng.com`（赛博经藏）的“总宣言 + 总蓝图 + 七卷学科 + 通论总纲”结构，并扩展了站点自有的交互式物理-计算仿真实验室。

## OINK 构建基线

- 生产站点锁定 `github.com/pgsty/oink v1.9.1`。
- 不要启用 `--panicOnWarning` 或 `HUGO_PANICONWARNING`，保持告警可见并逐条排查。
- 样式使用纯 CSS 放在 `assets/css/project.css` 与 `assets/css/project/*.css`（OINK 1.6+ 已移除 Sass，无需安装 Dart Sass）。
- 视觉预设菜单采用 OINK 1.9.1 完整的六套：`[paper, slate, github, ink, news, terminal]`，开启 `dark_mode: true`。

## 站点扩展（非 OINK 主题内置特性）

以下文件属于本站点自有扩展，升级主题时需单独维护：

- `layouts/_partials/landing/cosmos-hero.html`：首页交互式时空轨道首屏分区（通过 `data/home/zh.yaml` 的 `partial:` 挂载）。
- `layouts/_partials/landing/cosmos-sandbox.html`：首页“光速分片”实时预览沙盘分区。
- `layouts/_shortcodes/lab.html`：正文内嵌交互仿真实验室短代码（支持 HTML 交互画布、Print 静态摘要、Markdown 语义说明三种输出）。
- `layouts/_partials/hooks/body-end.html`：仅在首页或包含 `{{< lab >}}` 的页面按需加载本地指纹化的 `assets/js/cosmos-labs.js`。
- `assets/js/cosmos-labs.js`：8 个纯原生 Canvas 物理-计算仿真器与首页轨道互动控制器（零外部依赖，无内联 `on*=`，支持深浅色、六套预设与 `prefers-reduced-motion`）。
- `assets/css/project.css` 与 `assets/css/project/labs.css`：全部作用域限定在 `.cs-*` 与品牌变量下，不全局覆盖 `.td-*`。

## 写作硬规则

- 每一卷、每一篇都站在**软件架构师的工位**上出发，以第一性原理与数字世界建模直觉娓娓道来：先讲设计这套宇宙系统时踩到了什么坑、出于什么架构思考做出了某项设计决策，再自然呈现它如何在现实物理世界里显现为我们所观测到的物理定律，最后显式写明**映射边界**（A 级结构约束 / B 级架构同源 / C 级直觉隐喻）。
- 禁止编造统计数字、虚构论文数据、廉价“游戏显卡剔除”类伪科普；避免干瘪的提纲体与百科词条体。
- 所有站内链接与外部引用必须真实可查；公式在正文段落中使用 `\(…\)` 与 `$$…$$`（禁止单 `$`，禁止在原始 HTML `<div>`、标题或短代码参数中直接写 `\(...\)`）；注意 CJK 全角标点与 `**` 加粗的 CommonMark 分隔规则。

## 验证门禁

```bash
make check
```

或手动执行：

```bash
unset HUGO_MODULE_REPLACEMENTS
export GOWORK=off HUGO_MODULE_WORKSPACE=off
hugo mod graph | grep github.com/pgsty/oink
hugo --cleanDestinationDir --gc --minify --environment production --printPathWarnings --printI18nWarnings
```

并在浏览器中核查桌面与窄屏（~390px）、浅色与深色、六套预设以及全部交互实验室的运行状态。
