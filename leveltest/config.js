/* =========================================================
   아이비어학원 영어 레벨테스트 - 설정 (기획서 v2.3)
   선생님이 숫자만 바꿔서 기준을 조정할 수 있는 곳입니다.
   ========================================================= */
var IVY = window.IVY = window.IVY || {};

IVY.config = {
  academyName: '아이비어학원',
  testName: '영어 내비게이션',              // 화면 이름: 아이비 영어 내비게이션 (다른 학원이 쓰면 학원 이름만 바꿈)
  tagline: '우리 아이 영어, 지금 어디쯤일까요? 딱 맞는 반과 책을 찾아 드려요.',
  scoringVersion: 'v2.3',

  /* 영역과 출제 순서: 어휘 → 듣기 → 문법 → 독해 (순서를 바꾸려면 줄 순서만 바꾸면 됨) */
  domains: [
    { id: 'VOC', name: '어휘', en: 'Vocabulary', icon: 'vocab',   color: '#0ea5e9', weight: 0.25, sec: 40,
      what: '단어 인식, 뜻, 문맥 속 의미',
      good: '단어의 뜻을 정확히 알고 문장 속에서 알맞게 골라 써요.',
      tip:  '하루 10개씩 그림·예문과 함께 단어를 익히고, 읽은 책에서 새 단어를 찾아 써 보세요.' },
    { id: 'LSN', name: '듣기', en: 'Listening',  icon: 'listen',  color: '#f43f5e', weight: 0.20, sec: 90,
      what: '단어 · 문장 · 대화 이해',
      good: '영어 문장과 대화를 듣고 핵심 내용을 잘 잡아내요.',
      tip:  '하루 10분 영어 동화나 짧은 영상을 소리 내어 따라 말하며 들어 보세요.' },
    { id: 'GRM', name: '문법', en: 'Grammar',    icon: 'grammar', color: '#8b5cf6', weight: 0.20, sec: 40,
      what: '문장 구조와 문법 활용',
      good: '문장 규칙을 이해하고 올바른 형태를 잘 골라요.',
      tip:  '배운 문법으로 나만의 문장을 하루 3개씩 써 보면 규칙이 몸에 익어요.' },
    { id: 'RDG', name: '독해', en: 'Reading',    icon: 'reading', color: '#f59e0b', weight: 0.35, sec: 90,
      what: '문장 · 문단 이해와 추론',
      good: '글의 중심 내용과 이유를 잘 찾아내요.',
      tip:  '내 수준에 맞는 책을 매일 15분 읽고, 다 읽은 뒤 한 줄로 줄거리를 말해 보세요.' }
  ],

  /* 시험 형태 */
  forms: {
    STANDARD: { name: '기본형', minutes: '30~40분', counts: { VOC: 10, LSN: 8, GRM: 10, RDG: 12 } },
    SHORT:    { name: '단축형', minutes: '약 20분', counts: { VOC: 6,  LSN: 6, GRM: 4,  RDG: 8 } },
    KIDS:     { name: '유아형', minutes: '약 10분', kidOnly: true, counts: { VOC: 6, LSN: 6, GRM: 0, RDG: 0 } }  // 듣고 그림 고르기만
  },

  /* 학년: 시험 형태와 시작 난이도 (L1~L5) */
  grades: [
    { id: 'K',  label: '유아부',       form: 'KIDS',     startLevel: 1 },
    { id: 'E1', label: '초등 1학년',   form: 'SHORT',    startLevel: 1 },
    { id: 'E2', label: '초등 2학년',   form: 'SHORT',    startLevel: 1 },
    { id: 'E3', label: '초등 3학년',   form: 'STANDARD', startLevel: 2 },
    { id: 'E4', label: '초등 4학년',   form: 'STANDARD', startLevel: 2 },
    { id: 'E5', label: '초등 5학년',   form: 'STANDARD', startLevel: 3 },
    { id: 'E6', label: '초등 6학년',   form: 'STANDARD', startLevel: 3 },
    { id: 'M1', label: '중학교 1학년', form: 'STANDARD', startLevel: 3 }
  ],

  /* 난이도가 바뀌는 규칙 (기획서 3.1) */
  rules: {
    fastStart: false,       // (끔, 2026-12-21) 켜면 첫 오답 전까지 맞힐 때마다 한 단계 위로 → 너무 빨리 어려워져서 끔
    fastStartMax: 1,        // 빠른 시작을 켤 때 올라갈 수 있는 최대 단계
    upAfter: 2,             // 2번 연속 맞히면 한 단계 위로
    downAfter: 2,           // 2번 연속 틀리면 한 단계 아래로
    nextDomainStart: 'mid', // 다음 영역은 '앞 영역 끝 난이도'와 '학년 기본값'의 중간(내림)에서 시작
    maxGapFromGrade: 2,     // 다음 영역 시작 난이도는 학년 기본값에서 2단계까지만 벗어남
    earlyExitWrongAtL1: 4,  // L1에서 4번 연속 틀리면 그 영역 일찍 끝내기
    lastN: 4                // 점수는 마지막 4문항의 난이도로 계산
  },

  /* 수준표 (기획서 3.4) : 종합 지수 min 이상이면 그 줄 (위에서부터 검사) */
  levels: [
    { min: 85, cls: '고급반', home: '영어 소설과 논픽션을 꾸준히 읽고, 읽은 내용을 영어로 짧게 요약해 보세요. 모르는 표현은 문맥으로 먼저 짐작한 뒤 확인하는 습관이 좋아요.', en: 'Advanced',     color: '#7c3aed', L: [650, 900], lLabel: '650L 이상',   ar: '4.0 이상', arR: [4.0, 6.0],  focus: '심화 독해, 실전 응용' },
    { min: 70, cls: '중급반', home: '챕터북을 하루 20분씩 읽고, 한 장이 끝날 때마다 중심 내용을 한두 문장으로 말해 보세요. 배운 문법으로 일기를 써 보는 것도 좋아요.', en: 'Intermediate', color: '#2563eb', L: [450, 649], lLabel: '450L~649L',  ar: '3.0~3.9', arR: [3.0, 3.9],  focus: '긴 글 추론, 핵심 문법' },
    { min: 50, cls: '초급반', home: '쉬운 리더스북을 소리 내어 읽고, 시제(과거·현재)에 주의하며 문장을 따라 써 보세요. 하루 단어 10개를 예문과 함께 익혀요.', en: 'Elementary',   color: '#059669', L: [250, 449], lLabel: '250L~449L',  ar: '2.0~2.9', arR: [2.0, 2.9],  focus: '기초 문단 이해, 시제' },
    { min: 30, cls: '기초반', home: '그림이 많은 짧은 책을 매일 읽고 들으며 따라 말해 보세요. 기본 동사(go, have, like 등)로 문장 만들기를 연습해요.', en: 'Basic',        color: '#f59e0b', L: [100, 249], lLabel: '100L~249L',  ar: '1.2~1.9', arR: [1.2, 1.9],  focus: '짧은 문장 읽기, 기본 동사' },
    { min: 0,  cls: '입문반', home: '알파벳 소리(파닉스) 노래와 그림 단어 카드로 영어와 친해지는 것이 먼저예요. 하루 10분, 재미있게 듣고 따라 하는 시간을 만들어 주세요.', en: 'Starter',      color: '#ec4899', L: [0, 99],    lLabel: '100L 미만',   ar: '0.5~1.1', arR: [0.5, 1.1],  focus: '파닉스, 기초 단어' }
  ],

  disclaimer: 'L 수치와 AR 범위는 공식 Lexile/AR 점수가 아닌 아이비어학원 내부 참고용 추정치입니다.',
  earlyExitNote: '해당 영역은 기초 문항 확인 단계에서 조기 종료되었습니다(집중 기초 학습 권장).',
  resumeMinutes: 30,
  retestMonths: 3,
  academy: { name: '아이비어학원', en: 'IVY English Academy', address: '창원시 양덕옵2길 132', tagline: '초·중등 프리미엄 영어학원' }
};
