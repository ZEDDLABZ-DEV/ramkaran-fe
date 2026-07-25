/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Select, Spin } from "antd"
import type { SelectProps } from "antd"
import { fetchActiveUnits } from "../../hooks/useUnits"

interface UnitSelectProps {
  value?: string
  onChange?: (value: string | undefined) => void
  placeholder?: string
  size?: SelectProps["size"]
  className?: string
  disabled?: boolean
}

/**
 * Searchable, creatable dropdown of active Units of Measurement (managed at
 * /settings/units). Used wherever a "Unit" field exists on Material Request /
 * Purchase Order item rows, so users pick from the admin-curated list instead
 * of typing free text.
 *
 * The backend still stores "unit" as a plain string on those items (no FK), so
 * an unlisted/custom value typed here is not rejected server-side — selecting
 * the "Use "<text>"" option below simply passes that raw text through onChange.
 */
export const UnitSelect = ({
  value,
  onChange,
  placeholder = "Unit",
  size,
  className,
  disabled,
}: UnitSelectProps) => {
  const [options, setOptions] = useState<{ label: string; value: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState("")

  useEffect(() => {
    let active = true
    fetchActiveUnits()
      .then((units) => {
        if (active) setOptions(units.map((u) => ({ label: u.name, value: u.name })))
      })
      .catch((err) => console.log(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const trimmedSearch = searchText.trim()
  const hasExactMatch = options.some((o) => o.value.toLowerCase() === trimmedSearch.toLowerCase())
  const selectOptions =
    trimmedSearch && !hasExactMatch
      ? [...options, { label: `Use "${trimmedSearch}"`, value: trimmedSearch }]
      : options

  return (
    <Select
      showSearch
      allowClear
      placeholder={placeholder}
      value={value || undefined}
      onChange={(val) => {
        onChange?.(val as string | undefined)
        setSearchText("")
      }}
      onSearch={setSearchText}
      onBlur={() => setSearchText("")}
      loading={loading}
      notFoundContent={loading ? <Spin size="small" /> : null}
      options={selectOptions}
      filterOption={(input, option) =>
        (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
      }
      size={size}
      className={className}
      disabled={disabled}
    />
  )
}
