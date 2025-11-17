"use client"

import { useFetch } from "@/hooks/use-fetch"
import { ProjectRowSkeleton } from "@/components/ui/skeleton-rows"
import { ErrorMessages } from "@/lib/error-messages"
import { CreateProjectDialog } from "@/components/create-project-dialog"
import { DeleteProjectDialog } from "@/components/delete-project-dialog"

interface Project {
    id: string
    name: string
    apps_count?: number
    dbs_count?: number
}

interface ProjectsPageProps {
    onSelectProject: (id: string) => void
}

export default function ProjectsPage({ onSelectProject }: ProjectsPageProps) {
    const { data, isLoading, error, refetch } = useFetch<Project[]>("/api/projects")
    const projects = data ?? []

    return (
        <main className="min-h-screen bg-background">
            <div className="flex flex-col h-screen">
                {/* Header Section */}
                <div className="flex-shrink-0 px-8 py-8">
                    <div className="flex items-center justify-between mb-2">
                        <h1 className="text-3xl font-bold text-foreground">Projects</h1>
                        <CreateProjectDialog onProjectCreated={refetch} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Manage and access your projects
                    </p>
                </div>

                {/* Content Section */}
                <div className="flex-1 overflow-auto px-8 pb-8">
                    {isLoading ? (
                        <div className="space-y-3">
                            <ProjectRowSkeleton />
                            <ProjectRowSkeleton />
                            <ProjectRowSkeleton />
                        </div>
                    ) : error ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="text-center">
                                <div className="text-red-500 font-semibold">{ErrorMessages.PROJECTS_FAILED}</div>
                                <div className="text-muted-foreground text-sm mt-1">{error.message}</div>
                            </div>
                        </div>
                    ) : projects.length === 0 ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="text-center">
                                <div className="text-muted-foreground text-sm">No projects found</div>
                                <div className="text-muted-foreground text-xs mt-1">Create your first project to get started</div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {projects.map((project) => (
                                <div
                                    key={project.id}
                                    className="p-4 rounded-lg border border-border bg-card hover:bg-muted/50 hover:border-border/80 transition-all duration-200 group"
                                >
                                    <div className="flex items-center justify-between">
                                        <div
                                            className="flex-1 min-w-0 cursor-pointer"
                                            onClick={() => onSelectProject(project.id)}
                                        >
                                            <h3 className="text-base font-medium text-foreground group-hover:text-foreground/90 transition-colors truncate">
                                                {project.name}
                                            </h3>
                                        </div>
                                        <div className="flex-shrink-0 ml-4 flex items-center gap-1">
                                            <DeleteProjectDialog
                                                projectId={project.id}
                                                projectName={project.name}
                                                onProjectDeleted={refetch}
                                            />
                                            <div className="text-muted-foreground group-hover:text-muted-foreground/80 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                </svg>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    )
}