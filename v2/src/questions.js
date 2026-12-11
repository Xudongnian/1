/**
 * Single source of truth for all 22 questions.
 *
 * Field names (`id`) are the data contract and deliberately match v1.
 * Keep them stable: existing analysis scripts depend on them.
 */

const choice = (value, label) => ({ value, label });
const options = (pairs) => pairs.map(([value, label]) => choice(value, label));

export const SECTIONS = [
  {
    id: 'info',
    part: 'PART 01',
    title: '先认识一下你',
    short: '基础信息',
    intro: '这 5 个问题只用于分组分析，不会用于识别个人。',
    questions: [
      {
        id: 'grade',
        label: '你的年级',
        type: 'choice',
        options: options([
          ['初中', '初中'],
          ['高一', '高一'],
          ['高二', '高二'],
          ['高三', '高三'],
        ]),
      },
      {
        id: 'floor',
        label: '你所在的楼层',
        type: 'choice',
        options: options([
          ['1', '1 楼'],
          ['2', '2 楼'],
          ['3', '3 楼'],
          ['4', '4 楼'],
          ['5', '5 楼'],
          ['6', '6 楼'],
        ]),
      },
      {
        id: 'seat',
        label: '你的座位位置',
        type: 'choice',
        options: options([
          ['靠窗', '靠窗'],
          ['靠走廊', '靠走廊'],
        ]),
      },
      {
        id: 'gender',
        label: '你的性别',
        type: 'choice',
        options: options([
          ['男', '男'],
          ['女', '女'],
        ]),
      },
      {
        id: 'ageRange',
        label: '你的年龄段',
        type: 'choice',
        options: options([
          ['6-12', '6–12 岁'],
          ['12-15', '12–15 岁'],
          ['15-18', '15–18 岁'],
          ['18-25', '18–25 岁'],
          ['25-35', '25–35 岁'],
          ['35-45', '35–45 岁'],
          ['45-55', '45–55 岁'],
          ['55-65', '55–65 岁'],
          ['65+', '65 岁以上'],
        ]),
      },
    ],
  },
  {
    id: 'stress',
    part: 'PART 02',
    title: '最近的学业压力',
    short: '学业压力',
    intro: '回想最近十天，选择最接近你当前状态的一项。',
    questions: [
      {
        id: 'examFuture',
        label: '未来 10 天内，是否有重要考试或竞赛？',
        type: 'choice',
        options: options([
          ['有', '有'],
          ['无', '无'],
          ['不确定', '不确定'],
        ]),
      },
      {
        id: 'examPast',
        label: '过去 10 天内，是否刚结束重要考试或竞赛？',
        type: 'choice',
        options: options([
          ['是', '是'],
          ['否', '否'],
        ]),
      },
      {
        id: 'stress',
        label: '当下，你的学业压力大概在什么位置？',
        hint: '1 代表很放松，10 代表极度焦虑。',
        type: 'scale',
        min: 1,
        max: 10,
        lowLabel: '1 · 很放松',
        highLabel: '10 · 极度焦虑',
      },
      {
        id: 'state',
        label: '你当前的整体状态',
        type: 'choice',
        options: options([
          ['备考冲刺', '备考冲刺'],
          ['日常上课', '日常上课'],
          ['考后放松', '考后放松'],
          ['其他', '其他'],
        ]),
      },
    ],
  },
  {
    id: 'environment',
    part: 'PART 03',
    title: '你所在的环境',
    short: '环境与体感',
    intro: '包括温度、通风和身体感受，按此刻的真实感觉选择。',
    questions: [
      {
        id: 'tempNow',
        label: '你所在区域当前大致气温',
        type: 'choice',
        options: options([
          ['0-10', '0–10 ℃'],
          ['10-20', '10–20 ℃'],
          ['20-30', '20–30 ℃'],
          ['30plus', '30 ℃ 以上'],
        ]),
      },
      {
        id: 'tempTrend',
        label: '近期本地气温变化趋势',
        type: 'choice',
        options: options([
          ['stable', '基本不变'],
          ['decrease', '逐渐降低'],
          ['increase', '逐渐升高'],
        ]),
      },
      {
        id: 'stayTime',
        label: '你在这个环境里停留了多久？',
        type: 'choice',
        options: options([
          ['<30', '少于 30 分钟'],
          ['30-90', '30–90 分钟'],
          ['>90', '超过 90 分钟'],
        ]),
      },
      {
        id: 'window',
        label: '门窗状态',
        type: 'choice',
        options: options([
          ['全关', '全关'],
          ['半开', '半开'],
          ['全开', '全开'],
        ]),
      },
      {
        id: 'envFeel',
        label: '你对环境的主观感受',
        type: 'choice',
        options: options([
          ['闷热缺氧', '闷热缺氧'],
          ['微闷', '微闷'],
          ['舒适通风', '舒适通风'],
          ['太冷', '太冷'],
        ]),
      },
      {
        id: 'dizzy',
        label: '是否犯困或头晕？',
        type: 'choice',
        options: options([
          ['无', '无'],
          ['轻微', '轻微'],
          ['明显', '明显'],
        ]),
      },
      {
        id: 'sport',
        label: '过去两小时，是否进行过剧烈运动？',
        type: 'choice',
        options: options([
          ['是', '是'],
          ['否', '否'],
        ]),
      },
    ],
  },
  {
    id: 'body',
    part: 'PART 04',
    title: '此刻的身体状态',
    short: '即时状态',
    intro: '关于睡眠、饮食和测试前的活动，只用于分析干扰因素。',
    questions: [
      {
        id: 'drink',
        label: '测试前一小时，是否喝过咖啡、茶或功能饮料？',
        type: 'choice',
        options: options([
          ['是', '是'],
          ['否', '否'],
        ]),
      },
      {
        id: 'sleep',
        label: '昨晚的睡眠时长',
        type: 'choice',
        options: options([
          ['<5', '少于 5 小时'],
          ['5-7', '5–7 小时'],
          ['>7', '超过 7 小时'],
        ]),
      },
      {
        id: 'preAct',
        label: '测试前，你主要在做什么？',
        type: 'choice',
        options: options([
          ['玩手机/高强度用脑', '玩手机 / 高强度用脑'],
          ['还好吧', '还好吧'],
          ['正在休息', '正在休息'],
        ]),
      },
      {
        id: 'vision',
        label: '你当前的视力与注意力状态',
        type: 'choice',
        options: options([
          ['正常', '正常'],
          ['疲劳', '疲劳'],
          ['未佩戴矫正', '未佩戴矫正'],
        ]),
      },
    ],
  },
];

export const POST_SECTION = {
  id: 'post',
  part: 'POST-TEST',
  title: '最后两个小问题',
  short: '测试反馈',
  intro: '帮助研究者理解这次测试的情境。',
  questions: [
    {
      id: 'interfere',
      label: '测试时，是否受到外界干扰？',
      type: 'choice',
      options: options([
        ['是', '是'],
        ['否', '否'],
      ]),
    },
    {
      id: 'perform',
      label: '你认为自己这次发挥得怎么样？',
      type: 'choice',
      options: options([
        ['正常', '正常'],
        ['比平时快', '比平时快'],
        ['比平时慢', '比平时慢'],
      ]),
    },
  ],
};

export const ALL_QUESTIONS = [
  ...SECTIONS.flatMap((section) => section.questions),
  ...POST_SECTION.questions,
];

export const QUESTION_COUNT = ALL_QUESTIONS.length;
export const SURVEY_QUESTION_COUNT = SECTIONS.reduce(
  (sum, section) => sum + section.questions.length,
  0,
);

// Stable global numbering: Q1 … Q22.
let counter = 0;
for (const section of SECTIONS) {
  for (const question of section.questions) question.number = ++counter;
}
for (const question of POST_SECTION.questions) question.number = ++counter;

export const QUESTION_MAP = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id) {
  return QUESTION_MAP.get(id);
}
