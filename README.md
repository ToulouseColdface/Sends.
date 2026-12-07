# SENDS · 校园活动聚合与时间轴系统

> 桑梓实验室 2026 纳新考核全栈项目作品  
> **在线演示地址**：`http://<你的 Debian 服务器 IP>`（部署上线后请替换为实际访问地址，例如 `http://123.45.67.89`）

---

## 一、项目目标与设计理念

校园中学院发布的学科竞赛与讲座、学生组织举办的招新与社团活动、同学个人分享的交流会与机会，往往零散分布在公众号、QQ 群和微信群里，容易错过报名截止日期或忘记举办时间。

**SENDS** 以「大道至简」的 Google Chrome 极简白底风格打造了一个统一入口，将**活动聚合检索、多维筛选、七彩跨天月历时间轴、注意事项交流与一键发布**整合为一个带真实后端与 SQLite 数据库的全栈 Web 应用，并配套 Docker 一键部署方案。

---

## 二、原创品牌 Logo 与设计思路

- 品牌 Logo 源文件：[public/assets/sends-logo.svg](./public/assets/sends-logo.svg)
- 浏览器标签页 Favicon：[public/favicon.svg](./public/favicon.svg)
- 首页居中、顶栏返回键、侧边栏顶部以及「设置与关于」页面均采用统一黑白极简 SVG Logo。

**设计思路**：  
图形以极简黑白线条将「泉州地标西街钟楼」与「表盘指针」合二为一，象征校园活动的发生场域与精准的时间节点；底部贯穿的三节点「横向时间轴」将分散在各处的活动串联成清晰有序的日程脉络，呼应 SENDS 大道至简的产品理念。

---

## 三、核心功能一览

1. **极简首页与实时搜索筛选**
   - 纯白底色 + 黑白原创 SENDS SVG Logo + 个性化昵称问候语 + 居中圆润搜索框。
   - 输入关键词时平滑展开搜索结果（不丢焦点、完美兼容中文输入法）；搜索框右侧设有独立「筛选」按钮，点击可展开/收起「活动类型」与「面向对象/学院」筛选胶囊面板，兼顾首页美观与高效检索。
   - 首页默认推送全校真实浏览量最高的 Top 4 热门活动卡片。
2. **三类发布者视觉区分与信息卡片**
   - 卡片描边严格区分身份：**学院官方（浅红描边 `#fca5a5` + 教学楼图标）**、**学生组织（浅蓝描边 `#93c5fd` + 三人重叠图标）**、**学生个人（浅灰描边 `#d1d5db` + 单人图标）**。
   - 卡片首行展示粗体标题、活动类型胶囊与自动计算状态徽章（`报名中` / `进行中` / `待开展` / `已结束`）；底部左侧显示灰色火苗与真实累计浏览人数，右侧用清晰黑字展示报名截止日期与活动起止日期。
3. **时间轴（七彩跨天月历视图）**
   - 收藏的活动以 **红、橙、黄、绿、青、蓝、紫 7 种柔和色系**自动分配，在月历中以**横跨多个日期格的实心连续色条**直观呈现多天活动跨度，下方附完整颜色图例。
   - **报名截止日**在对应日期格内使用**带虚线边框的「截止报名」醒目标签**单独标出，与活动举办期清晰区分。
   - 点击任意日期格查看当天进行中或截止报名的收藏活动；点击「查询当日全校活动」按钮即可查看当天全校所有相关活动；手机窄屏下附带左右滑动提示。
4. **侧边栏导航与个人中心**
   - 左上角「三点三横线」菜单按钮滑出 Google 风格侧边栏：首页探索、我收藏的活动（带提醒标识）、我浏览的活动、最新发布、活动热度榜（Top 20）、关注、时间轴（月历）及底部「设置与关于」。
   - 右上角用户头像默认显示「访客同学」，支持编辑昵称、头像主题色与所属学院，实时联动首页问候语与评论默认昵称；个人资料、收藏、关注与浏览记录保存在各浏览器 `localStorage` 本地缓存中，多台设备同时访问互不串号。
5. **活动详情、经验交流评论、发布与安全删除闭环**
   - 点开活动卡片真实累加浏览量并写入浏览记录；展示完整介绍、面向对象、可点击链接的参与方式、收藏（开启提醒）与关注发布者按钮。
   - 评论区支持自定义昵称与注意事项留言，前后端双重拦截空内容，提交后实时显示时间。
   - 发布表单包含任务书全部字段并按当天动态生成默认日期，具备完整前端 + 后端校验（必填项非空、结束日期不早于开始日期、报名截止日期不晚于活动结束日期）。
   - 支持精细化权限清理：本机发布的活动凭本地签发的 `publishToken` 可直接删除；他人发布的活动以及「重置演示数据」操作均需校验管理员口令（由环境变量 `ADMIN_PASSCODE` 配置）。

---

## 四、系统架构

```text
+-------------------------------------------------------------------+
|                      浏览器端 (Desktop / Mobile)                   |
|  index.html + styles.css + icons.js + api.js + timeline.js + app  |
|  (零外部 CDN 依赖 · 原生极简前端 · Fetch REST API 通信)             |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON (RESTful API)
                                  v
+-------------------------------------------------------------------+
|                    Node.js + Express 后端服务                      |
|  server/index.js  --> 静态资源托管 + 全局错误处理                   |
|  server/routes/api.js --> 业务校验 + REST 接口路由                  |
|  server/db.js & seed.js --> 自动建表 + 10条示例数据自动初始化       |
+---------------------------------+---------------------------------+
                                  | SQL 读写 & 原子落盘
                                  v
+-------------------------------------------------------------------+
|                  SQLite 单文件数据库 (data/sends.db)               |
|  events (活动表) | comments (评论表) | user_interactions (互动表)  |
|  user_profiles (个人资料与偏好表)  <-- Docker Volume 持久化挂载    |
+-------------------------------------------------------------------+
```

---

## 五、SQLite 数据表结构说明

系统启动时由 `server/db.js` 自动在 `data/sends.db` 初始化以下 4 张数据表（若 `events` 表为空，自动写入 10 条覆盖 2026 年 11 月和 12 月的大学校园示例数据）：

### 1. `events`（活动表）

| 字段名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | 活动唯一标识（如 `evt-1`） |
| `title` | TEXT | NOT NULL | 活动名称（≤80 字） |
| `category` | TEXT | NOT NULL | 活动类型（学科竞赛/学术讲座/社团活动/交流分享/文体演出） |
| `publisher_type` | TEXT | NOT NULL | 发布者类型：`official`（学院官方）/ `org`（学生组织）/ `student`（学生个人） |
| `publisher_name` | TEXT | NOT NULL | 发布机构或个人名称 |
| `audience` | TEXT | NOT NULL | 面向对象（全校 / 具体学院） |
| `needs_registration` | INTEGER | DEFAULT 1 | 是否需要提前报名（`1` 需要 / `0` 无需） |
| `reg_start` | TEXT | DEFAULT '' | 报名开始日期（`YYYY-MM-DD`） |
| `reg_end` | TEXT | DEFAULT '' | 报名截止日期（`YYYY-MM-DD`） |
| `start_date` | TEXT | NOT NULL | 活动开始日期（`YYYY-MM-DD`） |
| `end_date` | TEXT | NOT NULL | 活动结束日期（`YYYY-MM-DD`） |
| `location` | TEXT | DEFAULT '' | 地点 / 参与方式 / 报名链接 |
| `description` | TEXT | NOT NULL | 活动详细介绍 |
| `views` | INTEGER | DEFAULT 0 | 真实累计浏览人数 |
| `publish_token` | TEXT | DEFAULT '' | 发布者本机删除凭证 |
| `is_sample` | INTEGER | DEFAULT 0 | 是否为内置示例数据 |
| `created_at` | TEXT | NOT NULL | 发布时间戳（ISO 8601） |

### 2. `comments`（评论与注意事项表）

| 字段名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | 评论唯一标识 |
| `event_id` | TEXT | NOT NULL, FK | 关联活动 ID（级联删除） |
| `nickname` | TEXT | NOT NULL | 留言者昵称 |
| `content` | TEXT | NOT NULL | 注意事项或经验内容 |
| `created_at` | TEXT | NOT NULL | 发表时间（`YYYY-MM-DD HH:mm`） |

### 3. `user_interactions`（互动统计表：收藏 / 关注 / 浏览历史）

| 字段名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | 自增主键 |
| `user_key` | TEXT | NOT NULL, DEFAULT `'default'` | 用户工作空间标识 |
| `interaction_type` | TEXT | NOT NULL | 互动类型：`favorite` / `follow` / `history` |
| `target_id` | TEXT | NOT NULL | 目标活动 ID 或被关注发布者名称 |
| `reminder_enabled` | INTEGER | DEFAULT 1 | 是否开启提醒标识 |
| `created_at` | TEXT | NOT NULL | 最近操作时间 |

### 4. `user_profiles`（用户个人资料与偏好表）

| 字段名 | 类型 | 约束 | 说明 |
| :--- | :--- | :--- | :--- |
| `user_key` | TEXT | PRIMARY KEY | 默认 `'default'` |
| `nickname` | TEXT | NOT NULL | 用户昵称（联动首页问候语与评论默认昵称） |
| `avatar_color` | TEXT | NOT NULL | 头像主题色 HEX 值 |
| `college` | TEXT | NOT NULL | 所属学院 |
| `grade` | TEXT | DEFAULT '' | 年级 |
| `bio` | TEXT | DEFAULT '' | 个性签名 |
| `reminder_enabled` | INTEGER | DEFAULT 1 | 全局日程提醒开关 |
| `updated_at` | TEXT | NOT NULL | 更新时间 |

---

## 六、RESTful API 接口列表

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/api/health` | 服务健康检查与数据库状态 |
| `GET` | `/api/bootstrap` | 一次性获取个人资料、活动列表、收藏、关注与浏览记录 |
| `GET` | `/api/events` | 搜索与筛选活动（支持 `q`、`category`、`audience`、`publisherType`、`date`、`sort`、`limit`） |
| `GET` | `/api/events/:id` | 获取活动详情及评论列表（传 `?view=1` 时自动真实累加浏览量并记入浏览历史） |
| `POST` | `/api/events` | 发布新活动（含完整服务端字段与日期边界校验，返回 `publishToken`） |
| `DELETE` | `/api/events/:id` | 删除活动（校验本机 `x-publish-token` 或管理口令 `passcode`） |
| `POST` | `/api/events/:id/view` | 单独累加浏览量并写入浏览历史 |
| `GET` | `/api/events/:id/comments` | 查询某活动的评论列表 |
| `POST` | `/api/events/:id/comments` | 发表新评论（拦截空昵称与空内容） |
| `POST` | `/api/favorites/:eventId/toggle` | 收藏 / 取消收藏活动（实时同步至七彩时间轴） |
| `POST` | `/api/follows/toggle` | 关注 / 取消关注发布者 |
| `DELETE` | `/api/history` | 清空浏览记录 |
| `GET` | `/api/profile` | 获取个人资料与提醒偏好 |
| `PUT` | `/api/profile` | 更新昵称、头像颜色、学院与提醒偏好 |
| `POST` | `/api/reset` | 重置为 10 条初始演示数据（需校验管理员口令） |

---

## 七、本地启动与 Debian 服务器一键部署

### 方式 A：本地一键启动（无需安装任何外部数据库）

环境要求：Node.js 18+

```bash
# 1. 安装依赖
npm install

# 2. 启动服务（自动初始化 data/sends.db 并写入 10 条示例数据）
npm start
```

浏览器打开：`http://localhost:3000`

### 方式 B：Debian 服务器 Docker 一键部署（默认 80 端口直接访问）

```bash
# 1. 进入项目目录并后台构建启动容器
docker compose up -d --build

# 2. 查看运行状态与日志
docker compose ps
docker compose logs -f
```

部署完成后，浏览器直接输入 `http://<你的服务器IP>`（无需加端口号）即可访问；SQLite 数据库自动持久化保存在宿主机 `./data/sends.db`，重启或重新构建容器数据不丢失。

---

## 八、已知问题与后续优化方向

1. **轻量化无登录架构**：按照任务书要求未接入校园统一身份认证（CAS），采用「全站公共活动/浏览量/评论存后端 SQLite + 个人资料/收藏/关注/浏览历史存各浏览器 `localStorage`」的混合持久化策略，既保证多设备访问不串号，又保持零注册门槛；后续如需跨设备同步个人收藏，可扩展账号登录体系。
2. **日程提醒为界面内标识**：当前提醒功能以侧边栏/卡片铃铛和月历虚线截止标签呈现，未接入邮件或微信推送服务，后续可增加 `.ics` 日历导出功能。

---

## 九、AI 工具与开源资料使用说明

- **开源依赖**：使用 MIT 协议的 `express` 构建后端 RESTful API 服务，使用纯 JS/WASM 版标准 SQLite 引擎 `sql.js` 实现零编译单文件数据库持久化。
- **AI 辅助说明**：本项目在个人完成需求拆解、界面原型定义与核心交互规划后，借助 AI 编程助手完成了前后端代码模块化重构、SQLite 数据表与接口实现、七彩跨天月历布局算法、Docker 自动化部署脚本以及文档整理；所有代码结构、接口逻辑与测试用例均已在本地完整运行验证，本人充分理解核心实现原理并可进行现场讲解与答辩演示。
