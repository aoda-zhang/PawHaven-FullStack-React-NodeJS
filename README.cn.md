[English](./README.md) | **中文** | [Deutsch](./README.de.md)

# 🐾 PawHaven - 流浪动物救援与领养平台

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![Node.js](https://img.shields.io/badge/Node.js-43853D?logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![pnpm](https://img.shields.io/badge/Package-pnpm-F69220?logo=pnpm&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**PawHaven** 是一个全栈平台，旨在支持**流浪动物救援和领养**，连接志愿者、领养者和社区。

平台允许用户报告救援案例、跟踪救援进度、分享救援故事，并提升动物救援信息的可见性与协调效率。

除了应用功能外，PawHaven 也是**现代全栈工程实践**的展示，注重可扩展架构、可维护代码和高效开发流程。


## 核心产品流程

下图概述了 PawHaven 中动物从提交上报、志愿者审核，到救援、照护及领养的主要流程。

```mermaid
flowchart TD
    A["有人发现流浪动物"] --> B["提交动物上报"]
    B --> C["PENDING_REVIEW<br/>暂不公开展示"]
    C --> D["志愿者审核上报"]

    D -->|拒绝| E["REJECTED<br/>保持不公开"]
    D -->|通过| F["NEEDS_HELP<br/>动物公开展示"]

    F --> G["社区成员可以查看、关注和评论"]
    F --> H["进入救援与照护流程"]

    H --> I["用户提交动物状态变更申请"]
    I --> J["志愿者审核申请"]
    J -->|拒绝| H
    J -->|通过| K["正式更新动物状态"]
    K --> L["救援、治疗与康复"]
    L --> M["视情况进入 AWAITING_ADOPTION"]
    M --> N["完成领养交接后变为 ADOPTED"]
```

---

# 技术实践

| 文档 | 说明 |
| --- | --- |
| [全局架构](./docs/context/system-architecture-overview.md) | 整个系统——服务、包、数据流和部署 |
| [前端架构](./docs/context/frontend-architecture.md) | 前端各单元，以及它们之间的依赖方向 |
| [后端架构](./docs/context/backend-architecture.md) | 后端各服务与包，以及它们之间的依赖关系 |
| [Design Token 体系](./docs/how-i-build/design-tokens.md) | 为什么需要 design system、token 分层怎么建、lint 插件怎么守住它 |
| [UI Library 体系](./docs/how-i-build/ui-library.md) | `@pawhaven/ui` 是什么、周围有哪些质量门禁、怎么浏览和检索组件 |

---

# 🚀 技术栈与亮点

| 层级 | 技术 | 亮点 |
| --- | --- | --- |
| 前端 | React, TypeScript, React Query, React Hook Form | 组件化 UI，类型安全的数据获取与表单处理 |
| UI 与设计系统 | 共享 UI 包、Design Tokens | 可复用组件与统一的应用样式 |
| 后端 | Node.js, NestJS | 模块化服务与清晰的服务边界 |
| 架构 | Monorepo、pnpm workspace、API Gateway、微服务 | 共享代码包，并独立组织后端服务 |
| 数据与集成 | MongoDB、REST API | 持久化应用数据与服务间通信 |
| AI 辅助工程 | OpenCode、可复用 Skills、Agents、工作流命令 | 结构化规划、实现、测试，以及基于架构规范的审查 |

---

# 🤖 AI Driver

**`.opencode/`** 是 PawHaven 背后的 **AI 驱动开发引擎** —— 一个 Agent 编排器，将每个开发请求转化为结构化流水线：`规划 → 分发 Agent → 测试验证 → 对照架构与模式审查 → 知识更新`。

👉 [进入 harness](./.opencode/) —— 7 个 skill、5 个斜杠命令工作流、9 个 agent，以及它们强制的项目规则

---

# 🤝 社区

PawHaven 是一个开放且持续发展的项目。如果你对动物救援、开源开发或参与项目建设感兴趣，欢迎加入我们。

💬 **对项目贡献感兴趣？**

欢迎通过 [WhatsApp 联系我](https://wa.me/8619102632826)。我们可以交流项目想法、技术方案，以及探讨如何一起改进 PawHaven。

**期待更多开发者和动物爱好者参与！**

---

# 🧑‍💻 本地开发

本地开发请见 [docs/context/development.md](./docs/context/development.md)。

---

# 🌟 贡献指南

欢迎贡献代码与想法。开始之前，请阅读[贡献指南](./CONTRIBUTING.md)。

**先创建 Issue：** 所有贡献都应先创建并讨论 Issue，待范围达成一致后再开始实现，并在 Pull Request 中使用 `Closes #<issue-number>` 关联对应 Issue。没有仓库写入权限的贡献者请使用 Fork；有写入权限的协作者可以直接在主仓库创建分支。
