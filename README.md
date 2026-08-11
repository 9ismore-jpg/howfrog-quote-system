# 好蛙报价系统

好蛙报价系统是一套离线优先的单页面报价工具。它适合在已知项目总价的情况下，按前期、中期、后期比例与制作工序快速分配金额，也支持锁定分类或细项金额后进行更精确的调整。

系统目前不需要账号或后端服务器。报价、历史版本和项目库都保存在当前浏览器中，并可导出 CSV、PDF 或 JSON 文件。

## 功能总览

- 管理项目名称、客户、报价编号、报价日期、有效期与备注。
- 以含税总价或不含税总价作为计算基准，并设置税率。
- 调整前期、中期、后期比例，系统自动保持三者合计为 100%。
- 新增、删除、启用、排序报价分类及其服务细项。
- 通过分类权重、细项权重与创意倾向自动分配金额。
- 在基础模式和精细模式之间切换。
- 自动保存报价，并支持撤销、重做、本地项目库和固定历史版本。
- 导出 CSV 明细、正式 A4 PDF 报价单和完整 JSON 备份。
- 导入本系统 JSON 备份或旧版 R14 JSON。
- 作为 PWA 使用；首次在线加载完成后，可在支持的浏览器中离线打开。

## 两种报价模式

### 基础模式

基础模式适合“已经知道项目总价，希望快速得到一份合理排布”的情况。

1. 输入含税或不含税总价及税率。
2. 调整前期、中期、后期比例。
3. 调整分类权重、细项权重和创意倾向。
4. 系统按权重自动计算全部金额。
5. 某个分类比例已经确定时，可以锁定该比例，其余未锁定分类会自动重新分配。

基础模式锁定的是“分类占总价的比例”，不是固定金额。

### 精细模式

精细模式适合报价已经接近完成，需要把个别数字改成整数或固定金额的情况。

- 可以锁定分类在当前报价基准下的金额：含税模式锁含税金额，不含税模式锁不含税金额。
- 可以展开分类，继续按同一口径锁定某个服务细项的金额。
- 未锁定金额会自动补齐，保证最终总额与设定总价一致。
- 取整单位可选择分、元、十元、百元或千元。
- 自动补齐范围可选择本分类、同阶段或全部未锁定项。
- 当锁定金额超过总价、全部锁定金额与总价不一致，或细项锁定金额超过分类金额时，系统会显示问题并暂停正式导出。

## 离线数据与备份

### 数据存放在哪里

报价和历史版本存放在当前浏览器站点的 IndexedDB 数据库中。它们不会自动上传到 GitHub，也不会发送到云端服务器。

系统会在编辑停止约 600 毫秒后自动保存。页面顶部会显示保存状态。

### 必须注意

- 同一网址在不同浏览器中拥有不同的数据。例如 Chrome 与 Safari 的项目库互不相通。
- 更换电脑、浏览器或网站域名后，原来的本地数据不会自动出现。
- 无痕模式、清理网站数据、重装浏览器或浏览器存储被系统回收，都可能造成数据丢失。
- 删除本地报价时，其全部固定历史版本也会一起删除。
- GitHub Pages 只托管网页文件，不保存任何报价。

建议在重要节点和项目完成后导出 JSON 备份，并将文件存放到可靠的硬盘、网盘或公司归档目录。JSON 是唯一能够重新导入并继续编辑的完整备份格式。

## 导出格式

### CSV

CSV 包含项目资料、分类、细项、阶段、比例、不含税金额、税额、含税金额、锁定状态和尾差补齐标记。文件带有 UTF-8 BOM，可直接用 Excel、Numbers 或其他表格软件打开。

CSV 适合内部核价、进一步统计或交给财务整理。

### PDF

PDF 是正式 A4 报价单，包含好蛙品牌、项目与客户资料、报价编号、分类明细、税额、总价、备注和页码。

项目内置 `Noto Sans SC` 中文字体。部署时必须保留 `public/fonts/NotoSansSC-VF.ttf`，否则中文 PDF 可能无法生成。

### JSON

JSON 保存当前报价的完整结构和已有固定版本，可以重新导入系统继续编辑。它也是本系统的长期备份和迁移格式。

每次成功导出 CSV、PDF 或 JSON 后，系统会在本地历史中自动建立一个“导出版本”。

## 历史版本

系统中的历史分为两类：

- **撤销与重做**：用于当前编辑过程，最多保留最近 80 次操作；刷新页面后不保证继续保留。
- **固定版本**：永久保存在本地数据库中，可填写版本名称和修改说明。

打开“版本历史”可以查看版本号、保存时间、说明和当时总价。恢复旧版本时，系统不会覆盖或删除原记录，而是建立一个新的“恢复版本”，让修改过程始终可以追溯。

项目库会列出当前浏览器中保存的所有报价、客户、状态、金额和更新时间。

## R14 JSON 迁移

“导入 JSON”可以识别以下数据：

1. 当前系统导出的完整 JSON 备份。
2. 当前 `schemaVersion: 1` 的单份报价数据。
3. 旧版好蛙报价系统 R14 导出的 JSON。

R14 中的总价、税率、项目名称、报价日期、分类、细项、启用状态、比例锁、阶段和调节板倾向会尽量迁移到新结构。旧版 `mid` 阶段会转换为 `middle`。

R14 的方案模板 `schemes` 目前不会迁移，因为新版本尚未建立独立模板库；导入时会显示提示。迁移后的报价应先检查总价、税率、阶段比例和锁定项，再保存新的固定版本。

JSON 导入默认采用合并方式。如果本地同一报价的更新时间更新，旧备份不会覆盖它；发生版本编号冲突时，也会保留已有版本。

## 当前边界：不含云同步

当前版本是纯前端、离线优先架构，暂不包含：

- 用户登录与账号系统。
- 云端数据库或服务器自动备份。
- 跨设备同步。
- 多人协作、权限、审批或共享链接。
- 自动把 PDF 上传到云端。

因此，换电脑或清除浏览器数据之前必须先导出 JSON。未来接入 Supabase 或其他后端时，可以继续沿用现有报价数据结构、计算引擎与本地数据库。

## 技术架构

| 层级 | 技术 | 用途 |
| --- | --- | --- |
| 前端 | React 19 + TypeScript 6 | 页面、组件与类型安全 |
| 构建 | Vite 8 | 本地开发、生产构建与静态部署 |
| 状态管理 | Zustand | 当前报价、撤销重做与保存状态 |
| 计算引擎 | 纯 TypeScript | 税费、权重、锁定、取整和尾差补齐 |
| 本地数据库 | Dexie + IndexedDB | 报价、项目库和固定历史版本 |
| 数据校验 | Zod | JSON 导入、结构校验和迁移 |
| 文件导出 | CSV + `@react-pdf/renderer` | 表格与正式 PDF |
| 离线能力 | `vite-plugin-pwa` | 应用缓存、安装与离线访问 |
| 测试 | Vitest + Playwright | 计算、存储、导出与浏览器流程 |

主要目录：

```text
src/domain/          报价数据类型与计算引擎
src/store/           当前报价状态与撤销重做
src/infrastructure/  IndexedDB、历史版本、备份与 R14 迁移
src/features/export/ CSV、JSON 与 PDF 导出
src/components/      页面和交互组件
public/fonts/        PDF 使用的中文字体
```

## 本地开发

需要安装 Node.js LTS 和 npm。在 `app` 目录执行：

```bash
npm ci
npm run dev
```

终端会显示本地网址，通常为 `http://localhost:5173`。

常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动开发环境 |
| `npm test` | 运行全部单元测试 |
| `npm run test:watch` | 修改代码时持续运行单元测试 |
| `npm run test:e2e` | 运行 Playwright 浏览器测试 |
| `npm run lint` | 检查代码 |
| `npm run build` | 类型检查并生成生产文件到 `dist/` |
| `npm run preview` | 在本地预览 `dist/` 构建结果 |

`npm run preview` 只用于检查生产构建，不是正式服务器。

## 部署到 GitHub Pages

推荐把 `app` 目录内容放入一个独立 GitHub 仓库的根目录，避免将 MINI-WORK 中的其他资料一同发布。

### 1. 上线前检查

```bash
npm ci
npm test
npm run build
npm run preview
```

确认报价编辑、本地保存、JSON 导入、CSV 和 PDF 均正常，并确认 `dist/` 已生成。

### 2. 设置 Vite 的 `base`

- 使用 `https://用户名.github.io/` 或自定义域名时，`base` 使用 `/`，也可以保持当前默认配置。
- 使用 `https://用户名.github.io/仓库名/` 时，需要在 `vite.config.ts` 中设置 `base: '/仓库名/'`。

仓库名不匹配时，网页脚本、字体和 PWA 文件会找不到。

### 3. 启用 GitHub Pages

进入 GitHub 仓库：

```text
Settings → Pages → Build and deployment → Source → GitHub Actions
```

### 4. 添加部署工作流

在仓库根目录创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: ["好蛙报价系统"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v7

      - name: Setup Node
        uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm

      - name: Install
        run: npm ci

      - name: Test
        run: npm test

      - name: Build
        run: npm run build

      - name: Configure Pages
        uses: actions/configure-pages@v6

      - name: Upload
        uses: actions/upload-pages-artifact@v5
        with:
          path: dist

      - name: Deploy
        id: deployment
        uses: actions/deploy-pages@v5
```

### 5. 发布

将代码推送到 `好蛙报价系统` 分支。GitHub Actions 测试并构建成功后，会把 `dist/` 发布到 GitHub Pages。后续每次推送该分支都会自动重新部署。

部署网页不会上传用户浏览器中的报价记录。每台设备第一次打开网站时，项目库都是空的，需要导入 JSON 备份或新建报价。

部署流程可参考：

- [Vite：Deploying a Static Site](https://vite.dev/guide/static-deploy.html#github-pages)
- [GitHub Docs：Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
