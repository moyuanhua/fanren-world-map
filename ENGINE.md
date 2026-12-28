# 3D 引擎调研 · 2026-12-27

需求：把现在的 2D 套娃同心圆（人界 / 灵界 / 仙界）升级成可旋转、可点击下钻的 3D 世界。
约束：静态托管（GitHub Pages）、单页即可、无后端、以后可能加球面贴图 / 光柱动画。

数据取自 GitHub API 与 npm 周下载量（截至 2026-12-27）。

| 引擎 | Stars | 许可 | 最新版本 | npm 周下载 | Open issues | 定位 |
|---|---:|---|---|---:|---:|---|
| **three.js** (mrdoob/three.js) | 122,830 | MIT | r188 (2026-12-21) | 48.3M | 413 | 通用 WebGL / WebGPU 渲染库，低层、生态最大 |
| Babylon.js | 26,819 | Apache-2.0 | 9.40.0 (2026-12-14) | 506k | 32 | 全家桶游戏引擎（GUI、物理、编辑器、Inspector） |
| PlayCanvas | 17,623 | MIT | v2.25.0 (2026-12-17) | 181k | 555 | 游戏引擎，官方浏览器编辑器为主 |
| CesiumJS | 16,136 | Apache-2.0 | 1.148.1 (2026-12-02) | 547k | 1,738 | 地球 / GIS 球体与三维瓦片 |
| deck.gl | 14,940 | MIT | — | 236k | 545 | 地理数据可视化图层（overlay） |
| react-three-fiber | 34,697 | MIT | — | 9.6M | 30 | three.js 的 React 渲染器 |
| three-globe | 1,674 | MIT | — | 467k | 48 | 基于 three.js 的单球体数据可视化 |

## 结论：选 three.js

1. **正好对口**：我们要做的是嵌套半透明球壳 + 发光 + 射线拾取 + 飞升光柱，这些在 three.js 里是最基础的原语（SphereGeometry / MeshBasicMaterial 透明叠加 / Raycaster / Line）。不需要游戏引擎那套物理、骨骼、编辑器。
2. **生态与维护**：122.8k★、MIT、周更节奏（r188），社区、示例、文档最多；遇到问题最好查。
3. **静态托管零门槛**：`three.module.min.js` 放 `vendor/`，用 importmap + ES module 直接跑，GitHub Pages 纯静态即可，不需要构建。
4. **后续有余地**：球面贴图（把 2D 地图投到球上）、CSS2D 标签、后处理泛光都现成。

## 不选别的理由

- **Babylon**：引擎更强但更重（GUI、物理、材质系统），对这张图是杀鸡用牛刀；TypeScript 优先，单文件静态页要多引很多依赖。
- **PlayCanvas**：围绕它的在线编辑器工作流，命令行 / 代码优先的项目不顺手。
- **Cesium**：为地球 GIS 而生（WGS84、地形、3D Tiles），我们画的不是地球；包体大、issue 多。
- **deck.gl / three-globe / globe.gl**：都是「一个地球 + 数据图层」的范式，套娃多层球壳不是它们的设计场景。
- **react-three-fiber**：只是 three.js 的 React 封装，适合 React 项目；现在是纯 HTML 单文件，引入 React 反而复杂。

## 下一步（3D v1）

- 星空背景 + 三层嵌套半透明球壳（含「一界含万界」的光点）
- OrbitControls 旋转 / 缩放
- 三界名字标签（CSS2D）
- 飞升光柱：击穿界壁的两道朱砂光线
- 失败降级：WebGL 不可用时提示并链接回 2D 版
