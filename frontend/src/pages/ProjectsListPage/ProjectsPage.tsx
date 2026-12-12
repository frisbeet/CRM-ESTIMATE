import { Suspense, useEffect, useState } from "react"
import { estimateApi } from "../../api/estimateApi"
import type { Project } from "../../types/estimate"
import { ProjectsListView } from "./ProjectsListView"
import { EstimateEditorView } from "../../widgets/EstimateEditor/ui/EstimateEditorView"


import "ag-grid-community/styles/ag-grid.css"
import "ag-grid-community/styles/ag-theme-alpine.css"

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchProjects = async () => {
    try {
      const data = await estimateApi.getProjects()
      setProjects(data)
    } catch (err: any) {
      setError(err.message)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [])

  const handleSelectProject = async (projectId: string) => {
    setLoadingDetails(true)
    setError(null)
    try {
      const data = await estimateApi.getProjectById(projectId)
      setSelectedProject(data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoadingDetails(false)
    }
  }

  if (selectedProject) {
    return (
      <Suspense fallback={<div style={{ padding: 20 }}>Загрузка редактора сметы...</div>}>
        <EstimateEditorView
          project={selectedProject}
          onProjectChange={setSelectedProject}
          onBack={() => setSelectedProject(null)}
        />
      </Suspense>
    )
  }

  return (
    <ProjectsListView
      projects={projects}
      loadingDetails={loadingDetails}
      error={error}
      onError={setError}
      onProjectsUpdated={fetchProjects}
      onDeleteLocal={(id) => setProjects((prev) => prev.filter((p) => p.id !== id))}
      onSelectProject={handleSelectProject}
    />
  )
}
