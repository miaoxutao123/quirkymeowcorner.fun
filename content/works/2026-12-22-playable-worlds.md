---
title: 2026 的四个可玩小作品：缺一块、Clawd 的小岛、粒子生态园、鹈鹕骑车
date: 2026-12-22
tags: [年度回顾, 3D, 游戏, Three.js, Canvas]
summary: 年度回顾里的长线项目都太重了，但这一年中间其实还穿插着几个可以点开就玩的小东西：61 KB 单文件游戏《缺一块》、给 Clawd 建的 3D 小岛、3,000 粒子人工生命《粒子生态园》，还有一只骑自行车的鹈鹕。全部离线下沉进了这个站点，点开就能玩。
draft: false
---

整理年度回顾时发现，大部分主线项目都是流水线、框架、模型训练和电路板，很难在网页里一眼看明白。反倒是几个穿插在间隙里做出来的小作品，天生适合直接嵌进文章里。

下面四个作品全部已经离线打包，不依赖外部接口，可以直接在文内交互，也可以点右上角全屏或新标签打开。

## 一、《缺一块》

一个只有 61 KB 的单文件网页小游戏。零外部素材，所有画面、物理手感和音效都在一个 HTML 里自给自足。

<iframe class="slide-embed" src="/yr2026/demos/queyikuai/" title="《缺一块》· 单文件网页小游戏" loading="lazy"></iframe>

*直接在框内点击或按键盘即可开始。*

## 二、Clawd 的小岛

给 Clawd 搭的一座 3D 小岛：一场风暴吹散了主终端的三颗能量水晶，你需要带着 Clawd 在岛上探索、推箱子、找代币，还能穿过石院西边的星环传送门进入 8 个 AI 模型主题关卡。

<iframe class="slide-embed" src="/yr2026/demos/clawd-island/" title="Clawd 的小岛 · Three.js 3D 冒险" loading="lazy"></iframe>

*`WASD` 移动、`空格` 跳跃、`E` 互动、`N` 切换昼夜（夜里有萤火虫）。Three.js 与 GLB 场景已全部本地化。*

## 三、粒子生态园（Particle Garden）

3,000 个实时交互粒子构成的人工生命沙盒：支持吸引、排斥、搅拌、播撒与抹除，看着不同颜色粒子自发涌现出集群与环流，很解压。

<iframe class="slide-embed" src="/yr2026/demos/particle-garden/" title="粒子生态园 · 3,000 粒子人工生命沙盒" loading="lazy"></iframe>

## 四、鹈鹕骑自行车

大模型前端能力测试里最经典的一道保留题：“画一只骑自行车的鹈鹕”。索性把它做成了一个完整的动态交互小玩具。

<iframe class="slide-embed" src="/yr2026/demos/pelican/" title="鹈鹕骑自行车 · Canvas 动态交互玩具" loading="lazy"></iframe>

---

另外两座更偏向场景与光影实验的网页 3D（程序化古镇《江南水乡》和苏式庭园《听雨园》）收在[《用 AI 建模的第一个月》](/log/2026-09-29-first-month-of-ai-modeling/)里；整年的项目主线索引在[《2026：把做出来的东西都找回来》](/thoughts/2026-12-31-year-in-review/)。
