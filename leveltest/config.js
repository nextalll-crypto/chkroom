/* =========================================================
   아이비어학원 영어 레벨테스트 - 설정 파일
   선생님이 숫자만 바꿔서 기준을 조정할 수 있는 곳입니다.
   ========================================================= */
var IVY = window.IVY = window.IVY || {};

IVY.config = {
  academyName: '아이비어학원',
  testName: '영어 레벨테스트',

  /* 문제 수와 순서 (V=단어, G=문법, R=읽기)  단어6 · 문법8 · 읽기6 = 20문제 */
  sequence: ['V','G','V','G','R','V','G','R','G','V','R','G','V','R','G','R','G','V','R','G'],

  /* 시험 형태 (기획서 v2.1): 영역 순서 어휘 → 듣기 → 문법 → 독해 */
  domains: [
    { id: 'VOC', name: '어휘', en: 'Vocabulary', icon: 'vocab', color: '#0ea5e9' },
    { id: 'LSN', name: '듣기', en: 'Listening',  icon: 'listen', color: '#f43f5e' },
    { id: 'GRM', name: '문법', en: 'Grammar',    icon: 'grammar', color: '#8b5cf6' },
    { id: 'RDG', name: '독해', en: 'Reading',    icon: 'reading', color: '#f59e0b' }
  ],
  forms: {
    full:  { name: '기본형', minutes: '30~40분', counts: { VOC: 10, LSN: 8, GRM: 10, RDG: 12 } },
    short: { name: '단축형', minutes: '약 20분', counts: { VOC: 6,  LSN: 6, GRM: 4,  RDG: 8 } }
  },

  /* 학년을 고르면 이 읽기 수준(L)에서 시작합니다. */
  grades: [
    { id: 'e1', form: 'short', label: '초등 1학년', start: 0 },
    { id: 'e2', form: 'short', label: '초등 2학년', start: 120 },
    { id: 'e3', form: 'full', label: '초등 3학년', start: 250 },
    { id: 'e4', form: 'full', label: '초등 4학년', start: 350 },
    { id: 'e5', form: 'full', label: '초등 5학년', start: 450 },
    { id: 'e6', form: 'full', label: '초등 6학년', start: 550 },
    { id: 'm1', form: 'full', label: '중학교 1학년', start: 650 }
  ],

  /* 반 배정 기준: 예상 읽기 수준(L)이 min 이상이면 그 반입니다. (위에서부터 검사) */
  classes: [
    { name: '고급반', en: 'Advanced',     min: 650, color: '#7c3aed', desc: '긴 글의 주제와 숨은 뜻까지 읽어 내는 단계예요. 영어 소설과 논픽션으로 생각하는 힘을 키워요.' },
    { name: '중급반', en: 'Intermediate', min: 450, color: '#2563eb', desc: '문장 구조가 잡혀 있고 한 쪽 분량의 글을 이해해요. 문법을 넓히고 챕터북 읽기로 나아가요.' },
    { name: '초급반', en: 'Elementary',   min: 250, color: '#059669', desc: '기본 문장을 읽고 쓸 수 있어요. 시제와 문장 만들기를 다지고 쉬운 리더스북을 꾸준히 읽어요.' },
    { name: '기초반', en: 'Beginner',     min: 100, color: '#f59e0b', desc: '영어와 친해지는 단계예요. 기초 단어와 짧은 문장 읽기를 익히고, 파닉스를 완성해요.' },
    { name: '입문반', en: 'Starter',      min: -9999, color: '#ec4899', desc: '영어를 처음 만나는 단계예요. 알파벳과 소리(파닉스), 그림 단어부터 노래와 놀이로 재미있게 시작해요.' }
  ],

  /* 계산에 쓰는 값 (보통은 바꾸지 않아도 됩니다) */
  engine: {
    priorSD: 250,   // 처음 시작할 때 얼마나 넓게 볼지
    scale: 120,     // 수준 차이 120L 이면 맞힐 확률이 크게 달라짐
    guess: 0.25,    // 4지선다라 찍어서 맞힐 확률
    minL: -200, maxL: 1400, step: 10
  }
};
