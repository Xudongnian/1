# 注意力与状态研究 · v2

v2 是问卷的重新设计版：**静态、无构建、无框架**，只依赖浏览器的 ES modules。
它保留了 v1 的 22 道题、5 轮反应测试、字段名和 web3forms 提交地址，重做了信息架构、
视觉、表单控件、草稿、计时与提交流程。

当前 v2 放在 `v2/` 下，旧的 `attention.html` 和 `ctb/attention.html` 都没有改动。

## 本地预览

ES modules 不能通过 `file://` 直接双击打开，需要一个静态服务器：

```powershell
# 在仓库根目录
python -m http.server 8765
```

然后打开：

```text
http://127.0.0.1:8765/v2/
```

## 目录

```text
v2/
  index.html            页面外壳
  assets/styles.css     全部样式（设计 token、响应式、reduced motion）
  src/
    config.js           端点、key、轮次、超时、本地调试开关
    questions.js        22 道题的单一数据源（题目、选项、数据字段名）
    validation.js       必答校验、缺失题、答案展示
    stats.js            平均数、中位数、总体标准差、异常值标记
    storage.js          localStorage 草稿（带版本与过期时间）
    payload.js          提交/复制用的数据契约
    submit.js           web3forms 传输（可注入 fetch，便于测试）
    survey.js           问卷渲染与逐题错误提示
    reaction.js         反应测试状态机（计时、抢跑、超时、作废）
    main.js             导航、草稿恢复、结果页、提交、完成页
    ui.js               DOM/Toast/复制/下载/进度环等工具
  tests/                node:test（纯逻辑 + DOM 契约）
  package.json          只为测试提供 type=module，没有依赖
  .gitignore            忽略本地验收截图
```

## 流程

1. 知情同意（必须勾选）
2. 四部分问卷：基础信息 5 题、学业压力 4 题、环境与体感 7 题、即时状态 4 题
3. 检查答案（可回去修改）
4. 准备页（呼吸提示 + 练习轮）
5. 反应测试：1 轮练习 + 5 轮正式，抢跑/超时/主动作废都不计入
6. 结果页：平均、中位数、最快、最慢、标准差、5 轮柱状图 + 最后 2 题
7. 提交 / 完成页

## 数据契约

`payload.js` 会严格按 `questions.js` 输出 22 个字段，字段名与 v1 保持一致：

`grade, floor, seat, gender, ageRange, examFuture, examPast, stress, state,
tempNow, tempTrend, stayTime, window, envFeel, dizzy, sport, drink, sleep,
preAct, vision, interfere, perform`

在 v1 的基础上新增：

- `schemaVersion`, `pageVersion`, `sessionId`
- `startedAt`, `finishedAt`, `durationMs`
- `consent`, `consentAt`
- `reactionList`, `reactionAvg`, `reactionMedian`, `reactionSD`
- `reactionBest`, `reactionWorst`, `outlierFlags`, `reactionTimestamps`
- `falseStarts`, `timeouts`, `cancelledRounds`, `practiceMs`

注意：

- `stress` 以数字发送（1–10），其余选择题保持字符串。
- `access_key` 只在真正 POST 时加入，**复制结果 / 下载 JSON 不包含 key**。
- `sessionId` 用于人工识别重复提交，但 web3forms 本身没有服务端去重。

## 本地调试与真实提交

v2 在 **localhost、127.0.0.1、私有网段（10/8、192.168/16、172.16/12）和 `*.local`**
上默认进入调试模式：可以完整走完流程、看到 payload，但不会真正发请求。页面顶部会显示
黄色提示。

- `?debug=1`：强制调试模式
- `?live=1`：强制真实提交（即使在本地；谨慎使用）
- `?fast=1`：缩短反应测试的随机延迟，便于人工验收
- `?reset=1`：加载时清空本机草稿

正式部署到 GitHub Pages 或公网域名时不会自动进入调试模式。

## 配置

改 `src/config.js`：

- `web3forms.endpoint` / `web3forms.accessKey`
- `contact`：填了之后会显示在「研究说明与数据用途」里
- `rounds`：正式测试轮数（默认 5）
- `reaction.minDelay/maxDelay/timeout/minValid/maxValid`
- `submitTimeout`

仓库是 public 的，web3forms access key 在页面里天然可见。建议在 web3forms 后台启用
域名限制，并注意免费额度；不要把这个 key 当成秘密。

## 测试

```powershell
cd v2
node --test --test-isolation=none tests
```

覆盖：题目 schema 与字段名、必答校验、统计口径、草稿版本/过期、payload 契约、
web3forms 成功/失败/超时、HTML 的 id 与模块路径契约。

## 部署

v2 是纯静态文件。把 `v2/` 目录内容放到任意静态服务器即可；确保 `index.html` 是入口。
如果之后要把 v2 提升到根目录，建议先保留 `attention.html` 并行跑一轮，确认数据无误后再切。

注意：

- 必须用 HTTPS（或 localhost）打开，否则 `navigator.clipboard` 不可用；页面有手动复制兜底。
- `localStorage` 在隐私模式或存储已满时可能失败，页面会提示「无法保存」。
- 没有后端，因此没有服务端校验/去重；需要的话可以在收集后按 `sessionId` 去重。

## 与 v1 的关系

- `attention.html` 仍是 v1，未改动；`ctb/attention.html` 是更早的副本，也未改动。
- v2 的字段名兼容 v1，已有分析脚本可以直接读新数据（新增字段忽略即可）。
- 题目文案默认保持 v1 原样；如果之后要改题目，改 `questions.js` 即可，计数与校验会自动跟随。
- `v2/.preview/` 是本地视觉验收截图和临时 CDP 脚本，已被 gitignore。
