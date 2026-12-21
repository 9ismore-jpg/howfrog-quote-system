# HOWFROG 报价系统（`quote.howfrog.vip`）

离线优先的动画设计工作室报价编排、多版式 A4 实时预览与一键 PDF 导出系统。

## 版本体系（V1 → V2 → V3 / V4）

- **V1 (`v1` 分支 / `v1.0.0` Tag & Release)**：初版离线报价系统，支持基础/精细总价比例编排、锁价、取整补齐、IndexedDB 项目库、版本快照与 CSV/JSON/PDF 导出。
- **V2 (`v2` 分支 / `v2.0.0` Tag & Release，当前线上 `main`)**：
  - 完整保留 V1 全部离线编排与版本管理能力；
  - 新增 **清单单价模式**（数量 × 未税单价，内置按含税目标总价精确反算单价）；
  - 新增 **报价声明与条款编辑器** + 甲方签章开关；
  - 新增 **可扩展视觉模板注册表（`src/templates/`）**，内置 V2 4 套极简 A4 纵向版式（版式 A 票据风 浅/深、版式 B 终端风 浅/深）与所见即所得保色 A4 PDF 导出。
- **V3 / V4 演进指引**：
  - 保留原有报价逻辑与本地数据库零破坏；
  - 新增视觉版式只需在 `src/templates/v3/`（或 `v4/`）下新建实现 `QuoteTemplateProps` 的 React 组件，并在 `src/templates/registry.ts` 的 `QUOTE_TEMPLATES` 数组中注册一条记录即可。

## 本地开发与验证

```bash
npm install
npm run dev       # 本地预览
npm run lint      # oxlint 静态检查
npm test          # Vitest 单元测试
npm run build     # TypeScript 类型检查 + Vite PWA 生产构建
npm run test:e2e  # Playwright 端到端测试
```
