import { Suspense, useEffect, useState } from "react"
import { estimateApi } from "../../api/estimateApi"
import type { Project } from "../../types/estimate"
import { ProjectsListView } from "./ProjectsListView"
import { EstimateEditorView } from "../../widgets/EstimateEditor/ui/EstimateEditorView"

const ACTIVE_PROJECT_KEY = "crm_estimate_active_project_id"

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

  const handleSelectProject = async (projectId: string) => {
    setLoadingDetails(true)
    setError(null)
    try {
      const data = await estimateApi.getProjectById(projectId)
      setSelectedProject(data)
      localStorage.setItem(ACTIVE_PROJECT_KEY, projectId)
    } catch (err: any) {
      localStorage.removeItem(ACTIVE_PROJECT_KEY)
      setError(err.message)
    } finally {
      setLoadingDetails(false)
    }
  }

  useEffect(() => {
    fetchProjects()
    const savedProjectId = localStorage.getItem(ACTIVE_PROJECT_KEY)
    if (savedProjectId) {
      handleSelectProject(savedProjectId)
    }
  }, [])

  const handleBackToList = () => {
    localStorage.removeItem(ACTIVE_PROJECT_KEY)
    setSelectedProject(null)
    fetchProjects()
  }

  if (selectedProject) {
    return (
      <Suspense fallback={<div style={{ padding: 20 }}>Загрузка редактора сметы...</div>}>
        <EstimateEditorView
          project={selectedProject}
          onProjectChange={setSelectedProject}
          onBack={handleBackToList}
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
      onDeleteLocal={(id) => {
        if (localStorage.getItem(ACTIVE_PROJECT_KEY) === id) {
          localStorage.removeItem(ACTIVE_PROJECT_KEY)
        }
        setProjects((prev) => prev.filter((p) => p.id !== id))
      }}
      onSelectProject={handleSelectProject}
    />
  )
}
