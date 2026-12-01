import { useEffect } from 'react'
import { useData } from '../data/DataProvider'
import { fifthWeekChanges } from '../data/fifthWeek'
import { nowIso } from '../data/id'
import { useTodayTick } from '../hooks/useTodayTick'
import { today } from '../utils/date'

/**
 * '5주차 휴강도 보강'을 켠 학원의 5주차 휴강 기록과 보강을 만들어 둡니다. 화면에는 아무것도 그리지 않습니다.
 * 데이터가 바뀌거나 날짜가 바뀌면(새 달) 다시 맞춥니다. 할 일이 없으면 저장하지 않습니다.
 */
export default function FifthWeekSync() {
  const { data, update } = useData()
  useTodayTick()
  const todayStr = today()

  useEffect(() => {
    if (fifthWeekChanges(data, todayStr, nowIso()).length === 0) return
    update((latest) => fifthWeekChanges(latest, todayStr, nowIso())).catch((error: unknown) =>
      console.error('[5주차 휴강]', error),
    )
  }, [data, todayStr, update])

  return null
}
