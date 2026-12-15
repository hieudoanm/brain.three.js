# brain.three.js — Product Specification

Product strategy · Requirements · Architecture · UI/UX · Delivery roadmap

> brain.three.js is a **TypeScript port of
> [teanijarv/yabplot](https://github.com/teanijarv/yabplot)** — the Python
> library for publication-quality 3D brain visualizations — running on
> three.js in the browser. These documents describe the port, the monorepo
> that ships it, and the landing site that demonstrates it.

> The normative implementation set is [`00`–`12`](#normative-documents).
> Where this document and the numbered documents disagree on implementation
> detail, the numbered documents govern.

## Normative documents

| #   | Document                                                 | Governs                                                  |
| --- | -------------------------------------------------------- | -------------------------------------------------------- |
| 00  | [`00-overview.md`](00-overview.md)                       | Product vision: the yabplot port and its scope           |
| 01  | [`01-requirements.md`](01-requirements.md)               | Functional/non-functional requirements (`FR-`, `NFR-`)   |
| 02  | [`02-features.md`](02-features.md)                       | User-visible behaviour (lib + landing)                   |
| 03  | [`03-user-stories.md`](03-user-stories.md)               | User goals and acceptance scenarios                      |
| 04  | [`04-architecture.md`](04-architecture.md)               | Package boundaries, render pipeline, workers             |
| 05  | [`05-data-model.md`](05-data-model.md)                   | Asset manifest, binary formats, plot/worker state        |
| 06  | [`06-api-specification.md`](06-api-specification.md)     | `@yabplot/*` API contract                                |
| 07  | [`07-ui-ux-design.md`](07-ui-ux-design.md)               | Landing pages, gallery/docs UX, theming                  |
| 08  | [`08-tech-stack.md`](08-tech-stack.md)                   | Allowed technologies and dependency policy               |
| 09  | [`09-testing-strategy.md`](09-testing-strategy.md)       | Test layers, Python-parity fixtures, acceptance criteria |
| 10  | [`10-implementation-plan.md`](10-implementation-plan.md) | Phased delivery plan                                     |
| 11  | [`11-deployment.md`](11-deployment.md)                   | CI, asset sync, GitHub Pages                             |
| 12  | [`12-operations.md`](12-operations.md)                   | Operations: debugging, performance, known edges          |
