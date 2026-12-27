# RICO · 独立坦克 Bot

**[打开在线对练场](https://clpyjf813428-hash.github.io/rico-tank-bot/)**　·　[下载离线版和训练工程](https://github.com/clpyjf813428-hash/rico-tank-bot/releases/tag/v1.0.0)　·　[查看逐局结果](reports/heldout.csv)

RICO 是一个可以直接挑战的坦克对练 Bot。它用墙面反射求射角，预测走位，遇到来弹时再比较各条退路。打开网页就能看两个 Bot 实时交手，也可以用鼠标接管蓝车。独立 Node 模块支持接入自己的对手。

![RICO 对练场。绿色实线为绕墙行进路线，青色虚线为瞄准方向，蓝方沿路线行驶时可以转动炮塔。](docs/assets/mouse-route.png)

## 这次更新了什么

以前需要用键盘控制车身，再用鼠标瞄准。现在可以先给车下达移动指令，再把准星移向对手，边绕墙边开火。新增的是玩家输入和路线规划，Bot 权重、射速、移速、碰撞和反弹规则保持一致。

| 想做的事 | 鼠标操作 |
| --- | --- |
| 接管蓝车 | 点「挑战 RICO」，或在观战时直接右键点地 |
| 绕过墙角 | 右键点目的地，拖动右键可以连续改点。松开后沿绿色路线前进 |
| 移动中瞄准 | 把指针移到目标上。青色虚线随炮塔转动，和行进方向相互独立 |
| 射击 | 按住左键，炮塔对准后连续开火。炮弹反弹后也可能击中自己 |
| 停车 | 右键点自己的车，按中键，或者点击场地下方的「停车」 |
| 下一局 | 结算后左键点场地。想回看命中过程，点「回看」 |

右键的路径规划采用 A*，在墙面外留出车身空间。设置目的地后遇到玩家临时占位，蓝车会停下。WASD、方向键、空格和触屏双摇杆仍可使用。键盘方向输入会取消已有鼠标路线。

## Bot 有多强

在训练和选拔以外的 600 张地图上，双方轮流从两侧出发。对初始规则版，RICO 拿到 **755 胜、245 平、200 负**。对保留近战判断的加强规则版，RICO 拿到 **618 胜、311 平、271 负**。这些结果来自本项目的模拟对局，不能推算真人胜率。下文列出全部对手与训练方法。

右上角「训练战报」可以本机重跑 40 局随机换边赛。打开战术视图可以观察来弹线路和移动方向。所有对局都在本机运行，未连接第三方游戏服务。

## 运行

- 浏览器直接打开 `dist/RICO-坦克对练.html`。名字下方的四格表示还能容纳的在场炮弹。每次开火后需要 25 帧重新装填，约 0.42 秒。
- 单文件模块是 `dist/rico.cjs`，使用 Node.js 24.22.1 测试，无第三方运行依赖。下面的命令在项目根目录运行。
- `dist/rico-policy.json` 只含决策参数，须配合这一版内置的走位预测网络使用。网页版通过「训练战报」导入蓝方策略。导入不会改写默认橙方。

```sh
node dist/rico.cjs --vs neutral --maps 20 --seed 531
node dist/rico.cjs --vs ./example-bot.cjs --maps 50 --seed 701
node dist/rico.cjs --as base --vs rico --maps 16 --seed 12
```

## 编程接口

```js
const R = require('./dist/rico.cjs')
const other = require('./example-bot.cjs')
const agent = R.createBot('rico')
const result = R.run(531, agent, other, true)
console.log(result.winner, result.ticks, result.bank)
const stats = R.compete('rico', other, {seed: 4000, maps: 25})
console.log(stats)
```

- `createBot(profile)` 返回有状态对象。调用 `agent.act(view)` 得到当前的移动、瞄准和开火动作。每个参赛方使用自己的实例。地图、队伍改变或时钟归零后重置记忆。
- `R.run(seed, left, right, record=false)` 跑一局。返回 `winner`（0 左侧出生、1 右侧出生、2 平局）、`ticks`、`shots`、`moved`、`bank`（致胜弹已反弹次数，超时为 -1）、`self`。record 开启时还返回每 5 帧一组的双方命令。浏览器和标准接口共享同一物理引擎。
- `R.compete(a, b, {seed, maps, onPair})` 从 seed 起依次取 maps 张图，双方各从左、右打一次，统计从 a 的角度计算。胜率是胜场数除以全部场数。得分率为（胜场数 + 0.5 × 平局数）除以全部场数。
- 参数可传策略名、合法的参数对象、`{act}` 实例或工厂函数。对方独立代码按示例导出工厂函数，每局创建新实例。回调接收的是公开状态的副本。只运行可信本地代码，Node 进程没有沙箱或对手超时隔离。
- 可用策略名为 `rico`、`neutral`、`base`、`evolved`、`direct`、`chaser`、`plain`、`predict`。浏览器页面中的「RICO 镜像」使用同一组主力参数。

### 观测与控制

工厂接收 `{seed,side,rules}`。每个决策步用 `act(view)` 返回 `{dx,dy,aim,fire}`，如根目录的 `example-bot.cjs`。决策必须同步返回。dx 与 dy 是 [-1,1] 中的速度分量，合向量限制到单位圆。aim 为绝对弧度，0 向右、π/2 向下。留空则保持炮塔角。fire 为布尔值。开火前炮塔要先对齐，移动方向与炮塔独立。

| 观测字段 | 内容 |
| --- | --- |
| seed, kind, tick, side | 地图编号、地形类型、帧号、己方侧别 |
| rules | 尺寸、移动上限、旋转上限、装填时间、同时在场弹数等 |
| walls | 固定墙矩形，含 x0、y0、x1、y1 |
| units | 左右两方的 x、y、vx、vy、angle、body、cooldown、shots、side、alive |
| bullets | id、owner、x、y、vx、vy、age、bounces 及可从发射事件确定的起点与角度 |

单位为场地像素、秒和弧度，tick 与 cooldown 使用模拟帧。场地 960 × 640，12 × 8 网格。地图种子是无符号 32 位整数。两方根据相同帧开始时的公开观测决策，物理每秒 60 次，Bot 每 5 帧决策一次。速度 146 像素/秒，炮塔转速 6.7 弧度/秒，炮弹速度 386 像素/秒。坦克碰墙按两个轴分别滑动，炮弹对墙用扩张矩形和射线求交，对移动坦克做相对运动的连续碰撞检测。第一程不伤自己，反弹后可以自伤。碰墙第六次或飞满 3.2 秒时销毁炮弹。炮弹之间互不抵消。

### 训练与选择

1. 规则底座用迷宫最短路、直射提前量、墙面镜像、双反弹可达性和时间对齐的来弹轨迹进行决策。运动候选包含刹车、侧移和最多 16 个固定方向。
2. `training/learn.js` 每代产生 32 组参数，按同场换边的多阶段淘汰赛筛选，用额外地图挑战父代和历史对手。第一轮 36 代、122,400 局。初始版依次被第 2、5、11、29 代替换。
3. `training/examples.js` 使用第 11 代及其他规则与对弈版本生成 3,200 张训练地图、400 张验证地图。52 维观测预测未来 5 帧相对位移。网络为 52 → 64 → 32 → 2，共 5,538 个参数。训练 120,881 个样本，验证 14,891 个样本。验证平面平均误差约 7.03 像素，沿用当前速度的对照为 8.81 像素。
4. 加入近战还击风险与预测瞄准，比较不同策略组合。第二轮微调 18 代、64,152 局，降低平局奖励。没有新候选达到晋级阈值，保留第一轮权重和优选战术参数。两轮训练和晋级共 186,552 局，不含采样、战术试验、消融选型和最终测试。
5. 选型赛中，开启走位预测的一方直接对抗同参数的关闭版，194 胜、321 平、125 负。最终选择启用走位预测。选定后用独立地图评测，详见 `reports/heldout.csv`。程序不会从玩家输入中读取意图，也不会自动把败局回传。

## 独立评测

地图编号 1,362,000,000 至 1,362,000,599，三种拓扑各 200 张。每个对手同图交换起点，一共 7,200 局。打开时的演示场地 531 是选出的反弹案例，未计入战报。数字均从 RICO 视角统计。

| 对手 | 胜 | 平 | 负 | 胜率 | 得分率 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 加强规则版 neutral | 618 | 311 | 271 | 51.5% | 64.5% |
| 初始规则版 base | 755 | 245 | 200 | 62.9% | 73.1% |
| 第 29 代 evolved | 462 | 550 | 188 | 38.5% | 61.4% |
| 直射闪避 direct | 756 | 95 | 349 | 63.0% | 67.0% |
| 预判追击 chaser | 1199 | 0 | 1 | 99.9% | 99.9% |
| 同参数关闭预测器 plain | 349 | 614 | 237 | 29.1% | 54.7% |

加强规则版保留相同的近战与反击判断，但将 20 个进化参数置于初始值，停用预测器。第 29 代只使用进化后的底层策略。直射闪避只瞄准当前目标，预判追击会计算提前量但不规划躲弹。不同对手的强弱不一定呈线性。对同参数关闭预测器版，超过一半对局打平。结果仅刻画本地规则下的 Bot 对战，未测试真人胜率或第三方平台。网页与命令行读数可能因 JS 引擎浮点实现有微小差异。

## 复跑

预训练结果已随包提供。普通对战无需安装任何依赖。Node 部分使用内置模块，重新拟合网络还需要 Python 3.12 和 NumPy（本机 2.5.5）。全量复跑会占用多核 CPU，请先保留已交付的模型。

```sh
node qa/mouse-path.js && node qa/invariants.js
node qa/parity.js
node qa/verify.js
node build.js
```

要从零开始，在只含 engine、ui、training 源文件、build.js 与 example-bot.cjs 的新目录中，使用下列顺序。不要把随包的 reports 或 training/samples 复制进该空目录。

```sh
node training/learn.js --gens 36 --pop 32 --workers 7 --run league
node training/examples.js 3200 11
python training/fit.py
node training/shootout.js 6
node training/finetune.js 7 18
node training/choose.js 7
node training/benchmark.js 7
node build.js
```

每阶段会保存机器可读数据。晋级赛与地图按固定种子生成，网络训练使用固定初始化和乱序种子。浮点计算库差异可能改变非常接近的判定。`training/variants.js` 是早期探索脚本，不参与最终选型。日志和权重文件可单独对照。

- `reports/league/checkpoint.json` 包含每代入围者、权重、晋级对照及历史对手。微调记录见 `reports/fine.json`。
- `reports/movement-fit.json` 保存位置误差，`reports/selection.json` 保存独立于最终评测的选型赛。
- `reports/heldout.json` 给出三类地图拆分、双方换边得分率和按地图配对估计的区间。CSV 的 side 为 RICO 出生侧，result 为 1、0 或 -1，依次表示胜、平、负。selfHit 表示致命弹是否由受击方自己发射。
- 浏览器界面测试脚本放在 qa 目录，需要带 Playwright 的 Python 和 Edge 或 Chromium。手机按键用触控模拟测试，未在实体手机上运行。
