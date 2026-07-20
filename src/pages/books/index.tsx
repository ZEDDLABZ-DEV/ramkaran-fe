/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Input, Skeleton, Button } from "antd"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { ErrorState } from "../../components/books-components"
import { FiSearch, FiRefreshCw, FiMapPin, FiChevronRight } from "react-icons/fi"
import { TbBook } from "react-icons/tb"

const projectInitials = (name?: string) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase() || "?"

const Books = () => {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")

  const getProjects = async () => {
    setLoading(true)
    setError(false)
    try {
      const res: any = await Request.get("/v1/api/projects/all")
      setProjects(res.data || [])
    } catch (err) {
      console.log(err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    getProjects()
  }, [])

  const filteredProjects = projects.filter(
    (project) =>
      !searchTerm || project.name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <ParentLayout title="Books">
      <div className="flex flex-col gap-6">
        {/* Page Header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
                <TbBook className="text-indigo-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Books</h1>
                <p className="text-sm text-gray-500">
                  Select a project to view its finance dashboard
                </p>
              </div>
            </div>
            <Button icon={<FiRefreshCw />} onClick={getProjects} loading={loading}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="relative max-w-md">
            <FiSearch className="absolute left-3 top-1/2 z-10 -translate-y-1/2 text-gray-400" size={18} />
            <Input
              placeholder="Search projects by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 rounded-lg border-gray-200 pl-10"
              allowClear
            />
          </div>
        </div>

        {/* Project Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-4">
                  <Skeleton.Avatar active size={48} shape="square" />
                  <div className="flex-1 space-y-2">
                    <Skeleton.Input active size="small" className="w-40!" />
                    <Skeleton.Input active size="small" className="w-full!" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message="Failed to load projects" onRetry={getProjects} />
        ) : filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
            <FiSearch className="mb-4 text-gray-300" size={48} />
            <h3 className="text-lg font-semibold text-gray-900">
              {searchTerm ? "No projects found" : "No projects yet"}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm
                ? "Try a different search term."
                : "Projects will appear here once they are created."}
            </p>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="mt-4 text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                onClick={() => navigate(`/books/${project.id}`)}
                className="group flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition-all hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg font-bold text-indigo-600">
                  {projectInitials(project.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-gray-900">
                    {project.name}
                  </h3>
                  {project.code && (
                    <p className="mt-0.5 text-xs font-medium text-gray-500">{project.code}</p>
                  )}
                  {project.location && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-gray-400">
                      <FiMapPin size={12} className="shrink-0" />
                      {project.location}
                    </p>
                  )}
                </div>
                <FiChevronRight
                  size={18}
                  className="shrink-0 text-gray-300 transition-colors group-hover:text-indigo-500"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </ParentLayout>
  )
}

export { Books }
