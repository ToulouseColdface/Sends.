const DEFAULT_PROFILE = {
  user_key: 'default',
  nickname: '访客同学',
  avatar_color: '#202124',
  college: '计算机科学与技术学院',
  grade: '2025 级',
  bio: '大道至简，把零散的校园活动收进一条清晰的时间轴。',
  reminder_enabled: 1
};

const DEFAULT_EVENTS = [
  {
    id: 'evt-1',
    title: '2026 华侨大学「挑战杯」大学生创业计划竞赛院级选拔',
    category: '学科竞赛',
    publisher_type: 'official',
    publisher_name: '计算机科学与技术学院',
    audience: '计算机科学与技术学院',
    needs_registration: 1,
    reg_start: '2026-11-20',
    reg_end: '2026-12-08',
    start_date: '2026-12-14',
    end_date: '2026-12-17',
    location: '厦门校区综合教学楼 C4-202 / 线上提交计划书 https://example.edu.cn/tiaozhanbei',
    description: '面向学院全体本科生与研究生征集创新创业项目，涵盖人工智能应用、智慧校园、数字文创等赛道。优胜团队将直推校赛并获得指导老师一对一打磨，可跨学院组队（第一负责人须为本院同学）。（示例数据）',
    views: 2568,
    is_sample: 1,
    created_at: '2026-11-19T09:30:00+08:00',
    comments: [
      {
        id: 'cmt-1',
        nickname: '阿澈',
        content: '提醒大家：项目计划书 PDF 需要附带团队成员学号和指导老师签字扫描件，别等到 12 月 8 号晚上再压哨提交！',
        created_at: '2026-11-28 14:22'
      },
      {
        id: 'cmt-2',
        nickname: '林知夏',
        content: '跨学院组队完全可以，我们队里就拉了建筑学院和经金学院的同学一起做产品视觉和商业分析。',
        created_at: '2026-12-02 19:05'
      }
    ]
  },
  {
    id: 'evt-2',
    title: '桑梓实验室 2026 秋季纳新项目答辩与技术开放日',
    category: '社团活动',
    publisher_type: 'org',
    publisher_name: '桑梓实验室',
    audience: '全校',
    needs_registration: 1,
    reg_start: '2026-11-20',
    reg_end: '2026-12-07',
    start_date: '2026-12-11',
    end_date: '2026-12-13',
    location: '厦门校区王源兴国际会议中心 103 室 / 提交邮箱 2472291736@qq.com',
    description: '桑梓实验室 2026 年度纳新终极答辩与成果展示，现场可体验往届学长学姐打造的开源校园产品，并与研发、设计、策划、新媒体各方向负责人面对面交流。（示例数据）',
    views: 2145,
    is_sample: 1,
    created_at: '2026-11-20T18:00:00+08:00',
    comments: [
      {
        id: 'cmt-3',
        nickname: '小桑',
        content: '项目提交截止是 12 月 7 日 23:59，记得把 README、数据库表结构说明和至少 3 个测试场景写清楚哦~',
        created_at: '2026-12-01 11:10'
      }
    ]
  },
  {
    id: 'evt-3',
    title: '建筑与空间之美：闽南传统民居测绘成果微展览',
    category: '文体演出',
    publisher_type: 'official',
    publisher_name: '建筑学院',
    audience: '建筑学院',
    needs_registration: 0,
    reg_start: '',
    reg_end: '',
    start_date: '2026-12-03',
    end_date: '2026-12-09',
    location: '建筑学院一楼展厅（全天 09:00-20:00 免费开放，无需报名）',
    description: '集中展出 2026 年暑期泉州古城与闽南传统民居测绘手稿、1:20 实木榫卯模型与光影摄影作品，展期内每日下午设有学生策展人义务讲解，欢迎各学院同学观展打卡。（示例数据）',
    views: 1890,
    is_sample: 1,
    created_at: '2026-11-28T11:20:00+08:00',
    comments: [
      {
        id: 'cmt-4',
        nickname: '南音',
        content: '下午四点阳光斜照进展厅的时候拍照超级出片，门口可以免费领一枚纪念书签。',
        created_at: '2026-12-04 17:18'
      }
    ]
  },
  {
    id: 'evt-4',
    title: '极简摄影工作坊：用手机拍出校园初冬电影感',
    category: '社团活动',
    publisher_type: 'org',
    publisher_name: '华大光影摄影协会',
    audience: '全校',
    needs_registration: 1,
    reg_start: '2026-11-25',
    reg_end: '2026-12-05',
    start_date: '2026-12-06',
    end_date: '2026-12-07',
    location: '白鹭湖畔草坪集合（雨天改至学生活动中心 204）',
    description: '无需专业单反！社团学长两天分批次带你实拍构图、逆光人像与手机 Lightroom 调色，结营评选 3 幅最佳作品赠送胶片冲扫券。（示例数据）',
    views: 1684,
    is_sample: 1,
    created_at: '2026-11-24T10:15:00+08:00',
    comments: [
      {
        id: 'cmt-5',
        nickname: '陈一凡',
        content: '建议提前清理手机相册留出 2GB 以上空间，开启 RAW 格式拍摄后期宽容度高很多。',
        created_at: '2026-12-03 09:40'
      }
    ]
  },
  {
    id: 'evt-5',
    title: '全栈开发零基础周末实操交流会（Node + SQLite）',
    category: '交流分享',
    publisher_type: 'student',
    publisher_name: '林屿 · 24级软件工程',
    audience: '全校',
    needs_registration: 0,
    reg_start: '',
    reg_end: '',
    start_date: '2026-12-12',
    end_date: '2026-12-12',
    location: '图书馆三楼研讨间 308（无需报名，自带笔记本电脑即可）',
    description: '面向第一次动手写前后端项目的同学，一起拆解 RESTful API 设计、SQLite 持久化、Docker 打包上线全流程，现场答疑、互相 Code Review，氛围轻松友好。（示例数据）',
    views: 1432,
    is_sample: 1,
    created_at: '2026-12-01T20:00:00+08:00',
    comments: [
      {
        id: 'cmt-6',
        nickname: '陈思远',
        content: '太及时了！刚好把 SENDS 升级成了带 SQLite 和 Docker 的全栈版本，周末带电脑去跟大家交流部署经验。',
        created_at: '2026-12-05 21:12'
      }
    ]
  },
  {
    id: 'evt-6',
    title: '人工智能前沿讲座：多模态大模型的产品设计直觉',
    category: '学术讲座',
    publisher_type: 'official',
    publisher_name: '教务处与创新创业学院',
    audience: '全校',
    needs_registration: 1,
    reg_start: '2026-11-10',
    reg_end: '2026-11-18',
    start_date: '2026-11-20',
    end_date: '2026-11-20',
    location: '泛华科技大楼报告厅（全程签到可计 0.5 创新学分）',
    description: '邀请一线 AI 产品架构师分享从极简交互出发打造高留存校园与效率工具的实战案例，深入拆解 Prompt 工程与人机协作体验。（示例数据）',
    views: 1320,
    is_sample: 1,
    created_at: '2026-11-09T15:00:00+08:00',
    comments: []
  },
  {
    id: 'evt-7',
    title: '校园民谣不插电草坪音乐节',
    category: '文体演出',
    publisher_type: 'org',
    publisher_name: '华大吉他协会',
    audience: '全校',
    needs_registration: 0,
    reg_start: '',
    reg_end: '',
    start_date: '2026-11-27',
    end_date: '2026-11-29',
    location: '西区操场看台前草坪 19:00-21:00',
    description: '连续三晚主题专场（民谣之夜、港乐怀旧夜、原创弹唱夜），带上野餐垫和朋友，在秋末微风里听一场纯原声校园弹唱，现场开放自由点歌。（示例数据）',
    views: 1265,
    is_sample: 1,
    created_at: '2026-11-18T08:30:00+08:00',
    comments: []
  },
  {
    id: 'evt-8',
    title: '保研与实习经验茶话会：时间线规划与简历避坑',
    category: '交流分享',
    publisher_type: 'student',
    publisher_name: '周予安 · 23级金融学',
    audience: '经济与金融学院',
    needs_registration: 1,
    reg_start: '2026-12-01',
    reg_end: '2026-12-10',
    start_date: '2026-12-15',
    end_date: '2026-12-16',
    location: '经管大楼 405 教室（两场分别聚焦保研夏令营与寒假实习投递）',
    description: '三位刚拿到名校夏令营与头部券商实习 Offer 的学长学姐面对面拆解大二大三时间轴、科研套磁邮件写法和单页简历修改技巧。（示例数据）',
    views: 985,
    is_sample: 1,
    created_at: '2026-12-01T14:10:00+08:00',
    comments: []
  },
  {
    id: 'evt-9',
    title: '智能车与嵌入式系统冬季创新挑战营',
    category: '学科竞赛',
    publisher_type: 'official',
    publisher_name: '机电及自动化学院',
    audience: '机电及自动化学院',
    needs_registration: 1,
    reg_start: '2026-12-02',
    reg_end: '2026-12-12',
    start_date: '2026-12-18',
    end_date: '2026-12-22',
    location: '机电实验楼 B201 创客空间（学院统一提供基础开发板与赛道）',
    description: '为期五天的沉浸式硬件实战营，包含 STM32 循迹调参、视觉避障与联调排错，最后一天进行全赛道竞速评测并颁发院级竞赛获奖证书。（示例数据）',
    views: 1150,
    is_sample: 1,
    created_at: '2026-12-02T09:00:00+08:00',
    comments: []
  },
  {
    id: 'evt-10',
    title: '校园独立播客共创计划：从选题到剪辑 72 小时',
    category: '社团活动',
    publisher_type: 'student',
    publisher_name: '陈沐风 · 24级新闻传播',
    audience: '新闻与传播学院',
    needs_registration: 1,
    reg_start: '2026-11-14',
    reg_end: '2026-11-22',
    start_date: '2026-11-25',
    end_date: '2026-11-28',
    location: '新传学院录音棚 206 / 小宇宙线上发布',
    description: '四人一组在四天内完成一期 15 分钟校园主题播客的选题采访、录音降噪与封面制作，优秀单集将推荐至校园融媒体平台展播。（示例数据）',
    views: 876,
    is_sample: 1,
    created_at: '2026-11-14T16:45:00+08:00',
    comments: []
  }
];

const DEFAULT_FAVORITES = ['evt-1', 'evt-2', 'evt-3', 'evt-4', 'evt-9', 'evt-7', 'evt-10'];
const DEFAULT_FOLLOWS = ['桑梓实验室', '计算机科学与技术学院', '华大光影摄影协会'];

module.exports = {
  DEFAULT_PROFILE,
  DEFAULT_EVENTS,
  DEFAULT_FAVORITES,
  DEFAULT_FOLLOWS
};
