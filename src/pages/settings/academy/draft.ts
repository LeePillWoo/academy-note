import type { AcademyInput } from '../../../data/academies'
import { defaultMakeupRule } from '../../../data/academyRules'
import { newId } from '../../../data/id'
import type { AbsenceCounting, Academy, FeePlan, FeePlanType, MakeupRule, Period, TimeSlot } from '../../../data/types'
import { dateParts, isValidTime, startOfMonth, today, type DateStr } from '../../../utils/date'
import { formatNumber, parseAmount } from '../../../utils/money'

/**
 * 입력 중인 수강료. 방식을 바꿔도 다른 방식의 입력값이 남도록 모든 칸을 함께 둡니다.
 * 금액은 입력한 글자 그대로 두고 저장할 때 숫자로 바꿉니다.
 */
export interface FeeDraft {
  type: FeePlanType
  amountText: string
  dueDay: number
  /** 0이면 그 달에, 1이면 전달에 미리 냅니다. */
  dueAheadMonths: number
  sessionCount: number
  absenceCounting: AbsenceCounting
  usedAtStart: number
  months: number
  firstDueOn: DateStr
}

/** 입력 중인 학원 */
export interface AcademyDraft {
  id?: string
  childId: string
  name: string
  color: string
  /** 학원 정보 (선택). 비워두면 저장하지 않습니다. */
  info: AcademyInfo
  memo: string
  startedOn: DateStr
  endedOn?: DateStr
  schedules: Period<TimeSlot[]>[]
  fees: Period<FeeDraft>[]
  /** 자동납부 (자동이체·자동결제). 납부일이 되면 자동으로 낸 것으로 표시 */
  autoPayment: boolean
  makeupRule: MakeupRule
  /** 5주차 휴강 */
  fifthWeekOff: boolean
  /** 5주차 휴강도 보강 */
  fifthWeekMakeup: boolean
  /** 이미 켜 둔 학원의 적용 시작일. 새로 켜면 저장할 때 이번 달 1일로 정합니다. */
  fifthWeekSince?: DateStr
  /** 수업 기록 창에서 5주차 휴강을 풀어 둔 날 (설정 화면에서는 고치지 않고 그대로 둠) */
  fifthWeekExceptions?: DateStr[]
}

export interface AcademyInfo {
  subject: string
  teacher: string
  phone: string
  address: string
}

const emptyInfo = (): AcademyInfo => ({ subject: '', teacher: '', phone: '', address: '' })

/** 비어 있는 정보는 빼고 저장합니다. */
function cleanInfo(info: AcademyInfo): Partial<AcademyInfo> {
  return Object.fromEntries(
    Object.entries(info)
      .map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value),
  )
}

export type DraftErrors = Partial<Record<'name' | 'ended' | 'schedules' | 'fees' | 'makeup', string>>

export function defaultFeeDraft(startedOn: DateStr): FeeDraft {
  return {
    type: 'monthly',
    amountText: '',
    dueDay: Math.min(dateParts(startedOn).day, 31),
    dueAheadMonths: 0,
    sessionCount: 8,
    absenceCounting: 'never',
    usedAtStart: 0,
    months: 3,
    firstDueOn: startedOn,
  }
}

export function newAcademyDraft(childId: string, color: string): AcademyDraft {
  const startedOn = today()
  return {
    childId,
    name: '',
    color,
    info: emptyInfo(),
    memo: '',
    startedOn,
    schedules: [{ id: newId(), startsOn: startedOn, value: [] }],
    fees: [{ id: newId(), startsOn: startedOn, value: defaultFeeDraft(startedOn) }],
    autoPayment: false,
    makeupRule: defaultMakeupRule(),
    fifthWeekOff: false,
    fifthWeekMakeup: false,
  }
}

function feeDraftFromPlan(plan: FeePlan, startedOn: DateStr): FeeDraft {
  const base = { ...defaultFeeDraft(startedOn), type: plan.type, amountText: plan.amount ? formatNumber(plan.amount) : '' }
  switch (plan.type) {
    case 'monthly':
      return { ...base, dueDay: plan.dueDay, dueAheadMonths: plan.dueAheadMonths ?? 0 }
    case 'sessions':
      return { ...base, sessionCount: plan.sessionCount, absenceCounting: plan.absenceCounting, usedAtStart: plan.usedAtStart }
    case 'period':
      return { ...base, months: plan.months, firstDueOn: plan.firstDueOn }
  }
}

export function draftFromAcademy(academy: Academy): AcademyDraft {
  return {
    id: academy.id,
    childId: academy.childId,
    name: academy.name,
    color: academy.color,
    info: {
      subject: academy.subject ?? '',
      teacher: academy.teacher ?? '',
      phone: academy.phone ?? '',
      address: academy.address ?? '',
    },
    memo: academy.memo,
    startedOn: academy.startedOn,
    endedOn: academy.endedOn,
    schedules: academy.schedules,
    fees: academy.fees.map((period) => ({ ...period, value: feeDraftFromPlan(period.value, academy.startedOn) })),
    autoPayment: academy.autoPayment ?? false,
    makeupRule: academy.makeupRule,
    fifthWeekOff: !!academy.fifthWeekOff,
    fifthWeekMakeup: academy.fifthWeekOff?.makeup ?? false,
    fifthWeekSince: academy.fifthWeekOff?.since,
    fifthWeekExceptions: academy.fifthWeekOff?.exceptions,
  }
}

function feePlanFromDraft(draft: FeeDraft, amount: number): FeePlan {
  switch (draft.type) {
    case 'monthly':
      // 0(그 달에 냄)은 기본값이라 저장하지 않습니다.
      return {
        type: 'monthly',
        amount,
        dueDay: draft.dueDay,
        ...(draft.dueAheadMonths > 0 ? { dueAheadMonths: draft.dueAheadMonths } : {}),
      }
    case 'sessions':
      return {
        type: 'sessions',
        amount,
        sessionCount: draft.sessionCount,
        absenceCounting: draft.absenceCounting,
        // 이 수강료가 시작할 때 지금 묶음에서 이미 들은 회차. 첫 기간은 앱 기록 시작, 뒤 기간은 수강료가 바뀌는 날 기준
        usedAtStart: Math.min(draft.usedAtStart, draft.sessionCount - 1),
      }
    case 'period':
      return { type: 'period', amount, months: draft.months, firstDueOn: draft.firstDueOn }
  }
}

/** 시간대 목록 검사. 문제가 없으면 null */
function slotsError(slots: TimeSlot[]): string | null {
  for (const slot of slots) {
    if (!isValidTime(slot.start) || !isValidTime(slot.end)) return '시각을 모두 넣으세요.'
    if (slot.end <= slot.start) return '끝 시각은 시작 시각보다 늦어야 합니다.'
  }
  return null
}

/** 변경 기간의 시작일 검사. 수강 시작일보다 뒤이고 서로 달라야 합니다. */
function periodStartsError(periods: Period<unknown>[], startedOn: DateStr): string | null {
  const later = periods.slice(1).map((period) => period.startsOn)
  if (later.some((date) => date <= startedOn)) return '변경 적용 시작일은 수강 시작일보다 뒤여야 합니다.'
  if (new Set(later).size !== later.length) return '변경 적용 시작일이 겹칩니다.'
  return null
}

/** 입력을 검사하고, 문제가 없으면 저장할 내용을 만듭니다. */
export function validateDraft(draft: AcademyDraft): { errors: DraftErrors; input?: AcademyInput } {
  const errors: DraftErrors = {}

  const name = draft.name.trim()
  if (!name) errors.name = '학원 이름을 입력하세요.'
  if (draft.endedOn !== undefined && draft.endedOn < draft.startedOn) errors.ended = '그만둔 날은 수강 시작일보다 뒤여야 합니다.'

  const scheduleProblem =
    periodStartsError(draft.schedules, draft.startedOn) ??
    (draft.schedules.some((period) => period.value.length === 0) ? '수업 요일을 하나 이상 고르세요.' : null) ??
    draft.schedules.map((period) => slotsError(period.value)).find(Boolean) ??
    null
  if (scheduleProblem) errors.schedules = scheduleProblem

  // 금액을 비워두면 0(금액 미정)으로 저장합니다. 납부일은 그대로 계산하고, 낼 때 금액을 넣습니다.
  const amounts = draft.fees.map((period) => parseAmount(period.value.amountText) ?? 0)
  const feeProblem = periodStartsError(draft.fees, draft.startedOn)
  if (feeProblem) errors.fees = feeProblem

  const makeupProblem = slotsError(draft.makeupRule.slots)
  if (makeupProblem) errors.makeup = `보강 가능 시간: ${makeupProblem}`

  if (Object.keys(errors).length > 0) return { errors }

  return {
    errors,
    input: {
      id: draft.id,
      childId: draft.childId,
      name,
      color: draft.color,
      ...cleanInfo(draft.info),
      memo: draft.memo.trim(),
      startedOn: draft.startedOn,
      endedOn: draft.endedOn,
      schedules: draft.schedules,
      fees: draft.fees.map((period, index) => ({
        ...period,
        value: feePlanFromDraft(period.value, amounts[index]),
      })),
      autoPayment: draft.autoPayment,
      makeupRule: draft.makeupRule,
      // 켠 달부터 적용합니다. 이미 켜 둔 학원은 처음 켠 달을 그대로 둡니다.
      fifthWeekOff: draft.fifthWeekOff
        ? {
            since: draft.fifthWeekSince ?? startOfMonth(today()),
            makeup: draft.fifthWeekMakeup,
            ...(draft.fifthWeekExceptions?.length ? { exceptions: draft.fifthWeekExceptions } : {}),
          }
        : undefined,
    },
  }
}
