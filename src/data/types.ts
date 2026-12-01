import type { DateStr, TimeStr, Weekday } from '../utils/date'

/** 모든 기록에 공통으로 들어가는 항목입니다. updatedAt은 백업을 합칠 때 더 최근 기록을 고르는 데 씁니다. */
export interface BaseRecord {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Child extends BaseRecord {
  name: string
  color: string
  /** 화면에 보이는 순서 (작을수록 앞) */
  order: number
}

// ===== 학원 =====

/** 요일과 시간. 예: 월 17:00~18:30 */
export interface TimeSlot {
  weekday: Weekday
  start: TimeStr
  end: TimeStr
}

/**
 * 기간별 설정. 학기 중에 수업 요일이나 수강료가 바뀌면 새 기간을 추가합니다.
 * 첫 기간은 수강 시작일부터, 다음 기간은 startsOn부터 적용됩니다. 지난 기록은 그대로 남습니다.
 */
export interface Period<T> {
  id: string
  /** 이 설정을 적용하는 첫날. 첫 기간은 수강 시작일과 같습니다. */
  startsOn: DateStr
  value: T
}

/** 회차 단위 학원에서 결석을 회차로 셀지 */
export type AbsenceCounting = 'never' | 'always' | 'ifNoMakeup'

/** 수강료 방식 */
export type FeePlan =
  | {
      type: 'monthly'
      amount: number
      /** 매월 납부일 (1~31, 그 달에 없는 날이면 말일) */
      dueDay: number
      /**
       * 몇 달 앞서 내는지. 0(기본)이면 그 달에, 1이면 **전달에 미리** 냅니다.
       * 예: 1이고 납부일이 25일이면 11월분을 10월 25일에 냅니다.
       */
      dueAheadMonths?: number
    }
  | {
      type: 'sessions'
      amount: number
      /** 몇 회마다 내는지. 예: 8 */
      sessionCount: number
      absenceCounting: AbsenceCounting
      /** 앱에 기록을 시작할 때 지금 묶음에서 이미 들은 회차 */
      usedAtStart: number
    }
  | {
      type: 'period'
      amount: number
      /** 몇 달마다 내는지. 예: 3 */
      months: number
      /** 첫 납부일. 이후 months달마다 같은 날에 냅니다. */
      firstDueOn: DateStr
    }

export type FeePlanType = FeePlan['type']

/** 보강 가능 기간 */
export type MakeupWindow =
  | { type: 'days'; days: number }
  | { type: 'sameMonth' }
  | { type: 'nextMonthEnd' }
  | { type: 'none' }

export interface MakeupRule {
  /** 결석하면 보강 */
  forAbsence: boolean
  /** 휴강하면 보강 */
  forCancellation: boolean
  window: MakeupWindow
  /** 보강 가능 요일과 시간. 비어 있으면 제한 없음 */
  slots: TimeSlot[]
  /** 한 달 최대 보강 횟수. null이면 제한 없음 */
  monthlyLimit: number | null
}

export interface Academy extends BaseRecord {
  childId: string
  name: string
  color: string
  /** 과목. 예: 수학, 피아노 */
  subject?: string
  /** 선생님. 예: 김OO 원장님 */
  teacher?: string
  /** 연락처 (누르면 전화) */
  phone?: string
  address?: string
  memo: string
  /** 화면에 보이는 순서 (작을수록 앞) */
  order: number
  /** 수강 시작일. 이날부터 수업일과 납부 항목을 만듭니다. */
  startedOn: DateStr
  /** 그만둔 날. 있으면 이날 뒤로는 수업일과 납부 항목을 만들지 않습니다. */
  endedOn?: DateStr
  /** 수업 일정 (기간별, startsOn 순서) */
  schedules: Period<TimeSlot[]>[]
  /** 수강료 (기간별, startsOn 순서) */
  fees: Period<FeePlan>[]
  /** 수강료 자동납부 (자동이체·카드 자동결제). 납부일이 되면 자동으로 낸 것으로 표시하고 미납 알림을 보내지 않습니다. */
  autoPayment?: boolean
  makeupRule: MakeupRule
  /** 5주차 휴강. 없으면 꺼짐(5주차도 수업) */
  fifthWeekOff?: FifthWeekOff
}

/**
 * 5주차 휴강: 그 달에 같은 요일이 5번 있으면 5번째 수업(29~31일, 주말 포함)을 자동으로 휴강으로 봅니다.
 * 실제로 수업했으면 그날 출석으로 기록하면 됩니다.
 */
export interface FifthWeekOff {
  /** 적용 시작일 (옵션을 켠 달의 1일). 이전 달은 그대로 수업입니다. */
  since: DateStr
  /** 5주차 휴강도 보강 (보강 기한과 횟수는 학원 보강 규칙을 따름) */
  makeup: boolean
  /** 선생님과 합의해 휴강하지 않기로 한 날. 이날은 평소처럼 수업(예정)입니다. */
  exceptions?: DateStr[]
}

// ===== 수업 기록 =====

/** 출석, 결석, 휴강, 보강 출석 */
export type LessonStatus = 'attended' | 'absent' | 'cancelled' | 'makeup'

/**
 * 수업 기록. 수업일은 학원 일정에서 계산하고, 기록은 출석/결석/휴강을 직접 남긴 날만 저장합니다.
 * 일정에 있는 수업은 학원과 날짜로 찾습니다. (한 학원은 하루에 수업이 하나)
 */
export interface Lesson extends BaseRecord {
  academyId: string
  date: DateStr
  start?: TimeStr
  end?: TimeStr
  status: LessonStatus
  memo: string
  /** 보강 출석이면 어떤 보강을 한 것인지 */
  makeupId?: string
}

// ===== 보강 =====

/** 저장하는 보강 상태. 미정/예정/기한 만료는 날짜로 계산합니다. (makeupRules.ts) */
export type MakeupStatus = 'open' | 'done' | 'skipped'

/** 결석이나 휴강으로 생긴 보강 하나 */
export interface Makeup extends BaseRecord {
  academyId: string
  /** 보강하게 된 수업 기록 (결석/휴강) */
  lessonId: string
  /** 원래 수업 날짜 */
  missedOn: DateStr
  reason: 'absent' | 'cancelled'
  /** 보강 기한. 없으면 기한 없음 */
  deadline?: DateStr
  /** 예정일(완료하면 실제로 간 날)과 시각 */
  scheduledOn?: DateStr
  start?: TimeStr
  end?: TimeStr
  status: MakeupStatus
  /** 완료하면 만든 보강 출석 기록 */
  doneLessonId?: string
  memo: string
}

// ===== 납부 =====

/** 수강료, 교재비, 특강비, 기타 */
export type PaymentKind = 'tuition' | 'textbook' | 'special' | 'other'

/** 카드, 이체, 현금, 기타 */
export type PaymentMethod = 'card' | 'transfer' | 'cash' | 'other'

/**
 * 납부 기록. 수강료 납부 항목은 학원의 수강료 방식에서 계산하고(paymentPlan.ts),
 * 냈다고 기록한 것과 추가 납부(교재비 등)만 저장합니다.
 */
export interface Payment extends BaseRecord {
  academyId: string
  kind: PaymentKind
  /** 계산한 수강료 항목과 맞추는 열쇠. 추가 납부는 없음 */
  dueKey?: string
  /** 이름. 예: '11월분', '1학기 교재' */
  title: string
  /** 낼 날 */
  dueOn: DateStr
  amount: number
  /** 실제로 낸 날. 없으면 아직 안 냄 */
  paidOn?: DateStr
  method?: PaymentMethod
  memo: string
}

// ===== 알림 =====

/**
 * 알림 종류
 * - paymentOverdue: 납부일이 지났는데 납부 완료를 체크하지 않음 (다음날부터 매일, 체크할 때까지)
 * - paymentDue: 납부일이 다가옴
 * - makeupScheduled: 날짜를 잡은 보강이 다가옴
 * - makeupDeadline: 날짜를 안 잡은 보강의 기한이 다가옴
 * - lesson: 수업 시작 전 (등원). 기본은 꺼짐
 */
export type NotificationKind = 'paymentOverdue' | 'paymentDue' | 'makeupScheduled' | 'makeupDeadline' | 'cancellation' | 'lesson'

export interface NotificationTiming {
  id: string
  /** 며칠 전 (수업 알림은 몇 분 전, 미납 알림은 납부일 며칠 뒤부터) */
  before: number
  /** 알림 시각 'HH:MM' (수업 알림은 쓰지 않음) */
  time: TimeStr
}

/** 알림 종류마다 하나. id는 종류 이름과 같습니다. */
export interface NotificationRule extends BaseRecord {
  kind: NotificationKind
  enabled: boolean
  timings: NotificationTiming[]
}

/** 저장하는 데이터 종류입니다. 새 종류는 여기에 추가합니다. */
// ===== 학습 체크 (예전 '학습체크' 앱에서 합침) =====

/** 과목 (자녀별). 학습 보드의 묶음 이름입니다. 예: 수학, 영어, 독서 */
export interface Subject extends BaseRecord {
  childId: string
  name: string
  color: string
  order: number
  /**
   * 과목 자체의 계획 요일. **학습 내용을 하나도 넣지 않았을 때만** 씁니다.
   * (예: '독서'처럼 세부 내용 없이 과목만 요일별로 체크하는 경우)
   * 학습 내용이 하나라도 있으면 각 내용의 요일을 쓰고 이 값은 쓰지 않습니다.
   * 없으면(예전 기록) 평일로 봅니다.
   */
  weekdays?: Weekday[]
}

/** 학습 내용. 과목 아래 한 줄입니다. 예: 문제집 2쪽, 영어 단어 20개 */
export interface StudyTask extends BaseRecord {
  subjectId: string
  name: string
  /** 계획한 요일. 계획하지 않은 요일에도 체크할 수는 있습니다. */
  weekdays: Weekday[]
  order: number
}

/**
 * 한 자녀의 한 주(월~일) 학습 체크 묶음. id는 `${childId}:${weekStart}`
 * 체크 한 칸을 기록 하나로 두면 가족 공유(Firestore)에서 읽기 횟수가 금방 커져서 주 단위로 묶습니다.
 */
export interface StudyWeek extends BaseRecord {
  childId: string
  /** 그 주의 월요일 */
  weekStart: DateStr
  /** 한 칸들. 각각 `${taskId}:${date}` */
  done: string[]
}

export interface Collections {
  children: Child
  academies: Academy
  lessons: Lesson
  makeups: Makeup
  payments: Payment
  notificationRules: NotificationRule
  subjects: Subject
  studyTasks: StudyTask
  studyWeeks: StudyWeek
}

export type CollectionName = keyof Collections

export type Database = { [K in CollectionName]: Collections[K][] }

/** 저장소에 보내는 변경 하나. 여러 개를 묶어 한 번에 저장합니다. */
export type Change =
  | { [K in CollectionName]: { type: 'put'; collection: K; item: Collections[K] } }[CollectionName]
  | { type: 'remove'; collection: CollectionName; id: string }
