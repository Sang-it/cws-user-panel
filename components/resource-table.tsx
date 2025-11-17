"use client"

import { useFetch } from "@/hooks/use-fetch"
import { useMemo, useState, useEffect } from "react"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ResourceRowSkeleton } from "@/components/ui/skeleton-rows"
import { ErrorMessages } from "@/lib/error-messages"


interface Resource {
  id: string
  name: string
  type: "application" | "mongodb" | "postgresql" | "redis" | "mariadb" | "mysql" | "service"
  status: string
  rawData?: any
}

interface ResourceTableProps {
  projectId: string
  onSelectResource: (resource: any) => void
  refetchTrigger?: number
}

interface BaseResource {
  id: number | string
  name: string
  status: string
  destination?: {
    server?: {
      name: string
    }
  }
}

interface ProjectResourcesResponse {
  applications?: BaseResource[]
  mongodbs?: BaseResource[]
  postgresqls?: BaseResource[]
  redis?: BaseResource[]
  mariadbs?: BaseResource[]
  mysqls?: BaseResource[]
  services?: BaseResource[]
}

const RESOURCE_ICONS = {
  application: "🚀",
  mongodb: "🍃",
  postgresql: "🐘",
  redis: "⚡",
  mariadb: "🐬",
  mysql: "🗄️",
  service: "⚙️",
} as const

function getStatusColor(status: string): string {
  const lowerStatus = status.toLowerCase()
  if (lowerStatus.includes("running")) return "bg-green-500/20 text-green-700"
  if (lowerStatus.includes("exited")) return "bg-red-500/20 text-red-700"
  if (lowerStatus.includes("unhealthy")) return "bg-yellow-500/20 text-yellow-700"
  if (lowerStatus.includes("stopped")) return "bg-gray-500/20 text-gray-700"
  return "bg-muted text-muted-foreground"
}

function parseProjectResources(data: ProjectResourcesResponse | null): Resource[] {
  if (!data) return []
  
  const resources: Resource[] = []

  // Parse applications
  if (data.applications?.length ?? 0 > 0) {
    data.applications?.forEach((app) => {
      resources.push({
        id: String(app.id),
        name: (app as BaseResource & { git_repository?: string }).git_repository || app.name || `App ${app.id}`,
        type: "application",
        status: app.status || "unknown",
        rawData: app
      })
    })
  }

  // Parse different database types
  const dbTypes = [
    { key: "mongodbs" as const, type: "mongodb" as const, label: "MongoDB" },
    { key: "postgresqls" as const, type: "postgresql" as const, label: "PostgreSQL" },
    { key: "redis" as const, type: "redis" as const, label: "Redis" },
    { key: "mariadbs" as const, type: "mariadb" as const, label: "MariaDB" },
    { key: "mysqls" as const, type: "mysql" as const, label: "MySQL" },
  ]

  dbTypes.forEach(({ key, type, label }) => {
    const items = data[key]
    if (items?.length ?? 0 > 0) {
      items?.forEach((db) => {
        resources.push({
          id: String(db.id),
          name: db.name || `${label} ${db.id}`,
          type,
          status: db.status || "unknown",
          rawData: db
        })
      })
    }
  })

  // Parse services
  if (data.services?.length ?? 0 > 0) {
    data.services?.forEach((service) => {
      resources.push({
        id: String(service.id),
        name: service.name || `Service ${service.id}`,
        type: "service",
        status: service.status || "unknown",
        rawData: service
      })
    })
  }

  return resources
}

export default function ResourceTable({ projectId, onSelectResource, refetchTrigger }: ResourceTableProps) {
  const { data, isLoading, error, refetch } = useFetch<ProjectResourcesResponse>(`/api/projects/${projectId}/resources`)

  // Trigger refetch when refetchTrigger changes
  useEffect(() => {
    if (refetchTrigger && refetchTrigger > 0) {
      refetch()
    }
  }, [refetchTrigger, refetch])
  
  const resources = useMemo(() => 
    parseProjectResources(data),
    [data]
  )

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-background">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted-foreground">
            Project Resources
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {isLoading ? "Loading..." : `${resources.length} item${resources.length !== 1 ? "s" : ""}`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading}
              className="h-8 w-8 p-0"
              title="Refresh resources"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="sticky top-0 bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">
                Name
              </th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">
                Type
              </th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <>
                <ResourceRowSkeleton />
                <ResourceRowSkeleton />
                <ResourceRowSkeleton />
              </>
            ) : error ? (
              <tr>
                <td colSpan={3} className="px-6 py-12 text-center">
                  <div className="text-red-500 text-sm">{ErrorMessages.RESOURCES_FAILED}</div>
                  <div className="text-muted-foreground text-xs mt-1">{error.message}</div>
                </td>
              </tr>
            ) : resources.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-6 py-12 text-sm text-muted-foreground text-center">
                  No resources found in this project
                </td>
              </tr>
            ) : (
              resources.map((resource) => (
                <tr
                  key={`${resource.type}-${resource.id}`}
                  className="border-b border-border hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => onSelectResource(resource.rawData)}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">
                        {RESOURCE_ICONS[resource.type] || "📦"}
                      </span>
                      <span className="text-sm font-medium">
                        {resource.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {resource.type}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-xs px-2 py-1 rounded font-medium ${getStatusColor(resource.status)}`}>
                      {resource.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>


    </div>
  )
}
