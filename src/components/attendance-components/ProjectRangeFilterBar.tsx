import { DatePicker, Select } from "antd"
import { FiChevronDown } from "react-icons/fi"
import dayjs, { type Dayjs } from "dayjs"
import type { ProjectOption } from "../../pages/attendance/types"

const { RangePicker } = DatePicker

export type DateRange = [Dayjs, Dayjs]

const RANGE_PRESETS: Array<{ label: string; value: DateRange }> = [
  { label: "This week", value: [dayjs().startOf("week"), dayjs()] },
  {
    label: "Last week",
    value: [
      dayjs().subtract(1, "week").startOf("week"),
      dayjs().subtract(1, "week").endOf("week"),
    ],
  },
  { label: "This month", value: [dayjs().startOf("month"), dayjs()] },
  {
    label: "Last month",
    value: [
      dayjs().subtract(1, "month").startOf("month"),
      dayjs().subtract(1, "month").endOf("month"),
    ],
  },
]

const disableFutureDates = (date: Dayjs) => date.isAfter(dayjs(), "day")

interface ProjectRangeFilterBarProps {
  projects: ProjectOption[]
  projectsLoading?: boolean
  projectId?: string
  onProjectChange: (projectId?: string) => void
  range: DateRange | null
  onRangeChange: (range: DateRange | null) => void
}

/**
 * Project + inclusive date-range selector shared by the attendance report and
 * salary screens. Future dates are disallowed; presets cover common ranges.
 */
export const ProjectRangeFilterBar = ({
  projects,
  projectsLoading,
  projectId,
  onProjectChange,
  range,
  onRangeChange,
}: ProjectRangeFilterBarProps) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <Select
        showSearch
        allowClear
        placeholder="Select project"
        value={projectId}
        onChange={onProjectChange}
        loading={projectsLoading}
        options={projects.map((p) => ({ label: p.name, value: p.id }))}
        filterOption={(input, option) =>
          String(option?.label ?? "").toLowerCase().includes(input.toLowerCase())
        }
        className="w-full sm:w-64"
        suffixIcon={<FiChevronDown className="text-gray-400" />}
      />
      <RangePicker
        value={range}
        onChange={(value) =>
          onRangeChange(value?.[0] && value?.[1] ? [value[0], value[1]] : null)
        }
        presets={RANGE_PRESETS}
        disabledDate={disableFutureDates}
        allowClear={false}
        format="DD MMM YYYY"
        className="w-full sm:w-auto"
      />
    </div>
  </div>
)
