import { Image } from "antd"
import dayjs from "dayjs"
import { FiAlertTriangle, FiCalendar, FiClock } from "react-icons/fi"
import type { ProgressReport } from "../../pages/tasks/types"

interface ProgressReportCardProps {
  report: ProgressReport
}

const formatReportDate = (date: string) =>
  date && dayjs(date).isValid() ? dayjs(date).format("MMM D, YYYY") : "No date"

/** Read-only card for a supervisor's daily progress report. */
export const ProgressReportCard = ({ report }: ProgressReportCardProps) => (
  <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
    {/* Header: date + hours worked */}
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50">
          <FiCalendar size={15} className="text-violet-600" />
        </div>
        <span className="text-sm font-semibold text-gray-900">{formatReportDate(report.date)}</span>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
        <FiClock size={12} />
        {report.hoursWorked} hrs
      </span>
    </div>

    {/* Work description */}
    {report.description && (
      <p className="mt-3 text-sm leading-relaxed text-gray-600">{report.description}</p>
    )}

    {/* Issues callout */}
    {report.issues && (
      <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5">
        <FiAlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" />
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold uppercase tracking-wide text-amber-700">Issues Reported</p>
          <p className="m-0 mt-0.5 text-sm text-amber-800">{report.issues}</p>
        </div>
      </div>
    )}

    {/* Site photos — click opens lightbox with zoom */}
    {report.images.length > 0 && (
      <div className="mt-3 flex flex-wrap gap-2">
        <Image.PreviewGroup>
          {report.images.map((url, index) => (
            <Image
              key={`${report.id}-${index}`}
              src={url}
              alt={`Site photo ${index + 1}`}
              width={72}
              height={72}
              className="rounded-lg border border-gray-200 object-cover"
              style={{ objectFit: "cover", borderRadius: 8 }}
            />
          ))}
        </Image.PreviewGroup>
      </div>
    )}
  </article>
)
