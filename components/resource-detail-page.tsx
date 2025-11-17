"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { X, Loader2 } from "lucide-react"
import { useState, useEffect } from "react"
import { toast } from "sonner"
import { apiRequest, API_ENDPOINTS } from "@/lib/api-config"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

interface ResourceDetailPageProps {
    resource: any
    onBack: () => void
}

const RESOURCE_ICONS: Record<string, string> = {
    application: "🚀",
    mongodb: "🍃",
    postgresql: "🐘",
    redis: "⚡",
    mariadb: "🐬",
    mysql: "🗄️",
    service: "⚙️",
}

function formatKey(key: string): string {
    return key
        .replace(/_/g, " ")
        .replace(/([A-Z])/g, " $1")
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
}

function isDetailField(key: string, value: any): boolean {
    if (
        key.startsWith("_") ||
        typeof value === "object" ||
        value === null ||
        value === undefined
    ) {
        return false
    }
    if (typeof value === "string" && value.length > 500) {
        return false
    }
    return true
}

function getResourceType(resource: any): string {
    if (resource.database_type) {
        return resource.database_type
            .replace("standalone-", "")
            .replace("-", " ")
            .toUpperCase()
    }
    if (resource.type) {
        return resource.type.toUpperCase()
    }
    return "RESOURCE"
}

function getStatusColor(status: string): string {
    const lowerStatus = status.toLowerCase()
    if (lowerStatus.includes("running")) return "text-green-500"
    if (lowerStatus.includes("exited") || lowerStatus.includes("stopped"))
        return "text-red-500"
    if (lowerStatus.includes("unhealthy")) return "text-yellow-500"
    return "text-gray-500"
}

export function ResourceDetailPage({
    resource,
    onBack,
}: ResourceDetailPageProps) {
  const [isLoading, setIsLoading] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
    const [envVars, setEnvVars] = useState<any[]>([])
    const [envLoading, setEnvLoading] = useState(false)
    const [editDialogOpen, setEditDialogOpen] = useState(false)
    const [editingEnv, setEditingEnv] = useState<{ key: string, value: string } | null>(null)
    const [envValue, setEnvValue] = useState("")
    const [updatingEnv, setUpdatingEnv] = useState(false)
    const [addEnvDialogOpen, setAddEnvDialogOpen] = useState(false)
    const [envText, setEnvText] = useState("")
    const [creatingEnvs, setCreatingEnvs] = useState(false)

    // Helper function to refresh data and go back
    const refreshAndGoBack = () => {
        // For now, just go back to the project view to show updated data
        onBack()
    }

    const resourceType = getResourceType(resource)
    const icon = RESOURCE_ICONS[resource.type || resource.database_type?.split("-")[1]] || "📦"
    // Determine resource type based on available fields
    const isApplication = !!(resource.git_repository || resource.git_branch || resource.ports_exposes)

    // Fetch environment variables for applications
    useEffect(() => {
        if (isApplication && resource.uuid) {
            const fetchEnvVars = async () => {
                setEnvLoading(true)
                try {
                    const data = await apiRequest(`/list-env/${resource.uuid}`) as any[]
                    // Extract only the keys from the response, remove duplicates, and exclude NIXPACKS_NODE_VERSION
                    const uniqueEnvs = data
                        .filter((env, index, self) =>
                            index === self.findIndex(e => e.key === env.key)
                        )
                        .filter(env => env.key !== 'NIXPACKS_NODE_VERSION')
                    setEnvVars(uniqueEnvs)
                } catch (error) {
                    // console.error('Failed to fetch environment variables:', error)
                    // Show error toast for environment variable fetch failures
                    toast.error('Failed to load environment variables')
                } finally {
                    setEnvLoading(false)
                }
            }
            fetchEnvVars()
        }
    }, [isApplication, resource.uuid])

    const handleAction = async (action: 'start' | 'stop' | 'delete') => {
        const resourceId = resource.uuid || resource.id
        const resourceType = isApplication ? 'application' : 'database'

        if (action === 'delete') {
            // Show confirmation toast for delete actions
            toast(`Delete ${resourceType} "${resource.name}"?`, {
                action: {
                    label: "Delete",
                    onClick: () => performAction(action, resourceId, resourceType),
                },
                cancel: {
                    label: "Cancel",
                    onClick: () => { },
                },
            })
            return
        }

        // For non-delete actions, proceed immediately
        performAction(action, resourceId, resourceType)
    }

    const performAction = async (action: 'start' | 'stop' | 'delete', resourceId: string, resourceType: string) => {
        setIsLoading(action)

        try {
            // Determine HTTP method based on action and resource type
            let method: 'GET' | 'POST' | 'DELETE' = 'POST'
            if (action === 'delete') {
                method = 'DELETE'
            }

            let endpoint: string
            if (resourceType === 'application') {
                endpoint = API_ENDPOINTS.applications[action](resourceId)
            } else {
                endpoint = API_ENDPOINTS.databases[action](resourceId)
            }

            await apiRequest(endpoint, {
                method,
            })

            if (action === 'start') {
                toast.success(`${resourceType} start queued successfully`)
                refreshAndGoBack()
            } else if (action === 'stop') {
                toast.success(`${resourceType} stop queued successfully`)
                refreshAndGoBack()
            } else if (action === 'delete') {
                // For delete operations, disable button for 5 seconds
                setIsDeleting(true)
                setTimeout(() => {
                    setIsDeleting(false)
                    refreshAndGoBack()
                }, 5000)
            } else {
                // For all other actions, refresh immediately
                refreshAndGoBack()
            }
        } catch (error) {
            // console.error(`Error ${action}ing ${resourceType}:`, error)
            toast.error(`Failed to ${action} ${resourceType}: ${error instanceof Error ? error.message : 'Unknown error'}`)
        } finally {
            setIsLoading(null)
        }
    }

    const handleEditEnv = (key: string) => {
        setEditingEnv({ key, value: "" })
        setEnvValue("")
        setEditDialogOpen(true)
    }

    const handleUpdateEnv = async () => {
        if (!editingEnv) return

        setUpdatingEnv(true)
        try {
            await apiRequest(`/update-env/${resource.uuid}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    key: editingEnv.key,
                    value: envValue
                })
            })

            toast.success(`Environment variable "${editingEnv.key}" updated successfully`)
            setEditDialogOpen(false)
            setEditingEnv(null)
            setEnvValue("")

            // Refresh environment variables
            const data = await apiRequest(`/list-env/${resource.uuid}`) as any[]
            const uniqueEnvs = data
                .filter((env, index, self) =>
                    index === self.findIndex(e => e.key === env.key)
                )
                .filter(env => env.key !== 'NIXPACKS_NODE_VERSION')
            setEnvVars(uniqueEnvs)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to update environment variable")
        } finally {
            setUpdatingEnv(false)
        }
    }

    const parseEnvText = (text: string) => {
        const envs: { key: string, value: string }[] = []
        const lines = text.split('\n').filter(line => line.trim())

        for (const line of lines) {
            const trimmedLine = line.trim()
            if (!trimmedLine || trimmedLine.startsWith('#')) continue

            const equalsIndex = trimmedLine.indexOf('=')
            if (equalsIndex === -1) continue

            const key = trimmedLine.substring(0, equalsIndex).trim()
            const value = trimmedLine.substring(equalsIndex + 1).trim()

            if (key && value) {
                envs.push({ key, value })
            }
        }

        return envs
    }

    const handleCreateEnvs = async () => {
        const parsedEnvs = parseEnvText(envText)
        if (parsedEnvs.length === 0) {
            toast.error("No valid environment variables found")
            return
        }

        setCreatingEnvs(true)
        try {
            await apiRequest(`/create-env-bulk/${resource.uuid}`, {
                method: 'POST',
                body: JSON.stringify(parsedEnvs)
            })

            toast.success(`Successfully created ${parsedEnvs.length} environment variable(s)`)
            setAddEnvDialogOpen(false)
            setEnvText("")

            // Refresh environment variables
            const data = await apiRequest(`/list-env/${resource.uuid}`) as any[]
            const uniqueEnvs = data
                .filter((env, index, self) =>
                    index === self.findIndex(e => e.key === env.key)
                )
                .filter(env => env.key !== 'NIXPACKS_NODE_VERSION')
            setEnvVars(uniqueEnvs)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to create environment variables")
        } finally {
            setCreatingEnvs(false)
        }
    }

    const handleDeleteEnv = async (envUuid: string, envKey: string) => {
        toast(`Delete environment variable "${envKey}"?`, {
            action: {
                label: "Delete",
                onClick: async () => {
                    try {
                        await apiRequest(`/delete-env/${resource.uuid}/${envUuid}`, {
                            method: 'DELETE'
                        })

                        toast.success(`Environment variable "${envKey}" deleted successfully`)

                        // Refresh environment variables
                        const data = await apiRequest(`/list-env/${resource.uuid}`) as any[]
                        const uniqueEnvs = data.filter((env, index, self) =>
                            index === self.findIndex(e => e.key === env.key)
                        ).filter(env => env.key !== 'NIXPACKS_NODE_VERSION')
                        setEnvVars(uniqueEnvs)
                    } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Failed to delete environment variable")
                    }
                },
            },
            cancel: {
                label: "Cancel",
                onClick: () => { },
            },
        })
    }

    const importantFields = [
        "name",
        "status",
        "image",
        "docker_registry_image_name",
        "git_repository",
        "git_branch",
        "ports_exposes",
        "limits_memory",
        "limits_cpus",
        "postgres_db",
        "postgres_user",
        "mongo_initdb_database",
        "mongo_initdb_root_username",
        "redis_conf",
        "internal_db_url",
        "external_db_url",
        "fqdn",
        "health_check_path",
        "created_at",
        "updated_at",
    ]

    return (
        <div className="min-h-screen bg-background text-foreground">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border bg-background">
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        onClick={onBack}
                        className="text-sm text-muted-foreground hover:text-foreground"
                    >
                        ← Back
                    </Button>
                    <span className="text-3xl">{icon}</span>
                    <div>
                        <h1 className="text-2xl font-bold">{resource.name}</h1>
                        <p className="text-sm text-muted-foreground">{resourceType}</p>
                    </div>
                </div>
                {resource && (
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleAction('start')}
                                disabled={isLoading !== null || (resource.status && resource.status.toLowerCase().includes('running'))}
                            >
                                {isLoading === 'start' ? 'Starting...' : 'Start'}
                            </Button>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction('stop')}
                            disabled={isLoading !== null || (resource.status && resource.status.toLowerCase().includes('exited'))}
                        >
                            {isLoading === 'stop' ? 'Stopping...' : 'Stop'}
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleAction('delete')}
                            disabled={isLoading !== null}
                        >
                            {isLoading === 'delete' || isDeleting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Deleting...
                                </>
                            ) : (
                                'Delete'
                            )}
                        </Button>
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto px-8 py-8">
                <div className="max-w-4xl space-y-8">
                    {/* Status Badge */}
                    {resource.status && (
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-muted-foreground">Status:</span>
                            <span className={`text-sm font-semibold ${getStatusColor(resource.status)}`}>
                                {resource.status}
                            </span>
                        </div>
                    )}

                    {/* Details Grid */}
                    <div>
                        <h2 className="text-lg font-semibold mb-4">Configuration</h2>
                        <div className="grid grid-cols-2 gap-6">
                            {importantFields.map((field) => {
                                const value = resource[field]
                                if (!isDetailField(field, value)) return null

                                return (
                                    <div key={field}>
                                        <p className="text-xs font-medium text-muted-foreground uppercase">
                                            {formatKey(field)}
                                        </p>
                                        <p className="text-sm text-foreground break-words mt-2">
                                            {typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}
                                        </p>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Connection URLs */}
                    {(resource.internal_db_url || resource.external_db_url || resource.fqdn) && (
                        <div className="border-t pt-8">
                            <h2 className="text-lg font-semibold mb-4">Connection Details</h2>
                            <div className="space-y-4">
                                {resource.internal_db_url && (
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground uppercase">
                                            Internal URL
                                        </p>
                                        <p className="text-xs text-foreground break-all font-mono bg-muted p-3 rounded mt-2">
                                            {resource.internal_db_url}
                                        </p>
                                    </div>
                                )}
                                {resource.external_db_url && (
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground uppercase">
                                            External URL
                                        </p>
                                        <p className="text-xs text-foreground break-all font-mono bg-muted p-3 rounded mt-2">
                                            {resource.external_db_url}
                                        </p>
                                    </div>
                                )}
                                {resource.fqdn && (
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground uppercase">FQDN</p>
                                        <a
                                            href={`${resource.fqdn}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-blue-600 hover:text-blue-800 underline break-all font-mono bg-muted p-3 rounded mt-2 block"
                                        >
                                            {resource.fqdn}
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Credentials */}
                    {(resource.mongo_initdb_root_username ||
                        resource.mongo_initdb_root_password ||
                        resource.postgres_user ||
                        resource.postgres_password ||
                        resource.redis_conf) && (
                            <div className="border-t pt-8">
                                <h2 className="text-lg font-semibold mb-4">Credentials</h2>
                                <div className="space-y-4">
                                    {resource.mongo_initdb_root_username && (
                                        <div>
                                            <p className="text-xs font-medium text-muted-foreground uppercase">
                                                MongoDB Username
                                            </p>
                                            <p className="text-xs text-foreground font-mono bg-muted p-3 rounded mt-2">
                                                {resource.mongo_initdb_root_username}
                                            </p>
                                        </div>
                                    )}
                                    {resource.mongo_initdb_root_password && (
                                        <div>
                                            <p className="text-xs font-medium text-muted-foreground uppercase">
                                                MongoDB Password
                                            </p>
                                            <p className="text-xs text-foreground font-mono bg-muted p-3 rounded mt-2">
                                                {resource.mongo_initdb_root_password}
                                            </p>
                                        </div>
                                    )}
                                    {resource.postgres_user && (
                                        <div>
                                            <p className="text-xs font-medium text-muted-foreground uppercase">
                                                PostgreSQL Username
                                            </p>
                                            <p className="text-xs text-foreground font-mono bg-muted p-3 rounded mt-2">
                                                {resource.postgres_user}
                                            </p>
                                        </div>
                                    )}
                                    {resource.postgres_password && (
                                        <div>
                                            <p className="text-xs font-medium text-muted-foreground uppercase">
                                                PostgreSQL Password
                                            </p>
                                            <p className="text-xs text-foreground font-mono bg-muted p-3 rounded mt-2">
                                                {resource.postgres_password}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                    {/* Environment Variables - Only for applications */}
                    {isApplication && (
                        <div className="border-t pt-8">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-semibold">Environment Variables</h2>
                                <Button
                                    size="sm"
                                    onClick={() => setAddEnvDialogOpen(true)}
                                >
                                    Add Variables
                                </Button>
                            </div>
                            {envLoading ? (
                                <p className="text-sm text-muted-foreground">Loading environment variables...</p>
                            ) : envVars.length > 0 ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                    {envVars.map((env, index) => (
                                        <div
                                            key={env.uuid || index}
                                            className="bg-muted p-3 rounded group relative"
                                        >
                                            <div
                                                className="cursor-pointer"
                                                onClick={() => handleEditEnv(env.key)}
                                            >
                                                <p className="text-xs font-mono text-foreground">
                                                    {env.key}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="absolute -top-2 -right-2 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity bg-destructive hover:bg-destructive/80"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    handleDeleteEnv(env.uuid, env.key)
                                                }}
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">No environment variables found.</p>
                            )}
                        </div>
                    )}

                    {/* Edit Environment Variable Dialog */}
                    <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Edit Environment Variable</DialogTitle>
                                <DialogDescription>
                                    Update the value for environment variable "{editingEnv?.key}"
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="env-key">Key</Label>
                                    <Input
                                        id="env-key"
                                        value={editingEnv?.key || ""}
                                        disabled
                                        className="bg-muted"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="env-value">Value</Label>
                                    <Input
                                        id="env-value"
                                        placeholder="Enter new value"
                                        value={envValue}
                                        onChange={(e) => setEnvValue(e.target.value)}
                                        disabled={updatingEnv}
                                    />
                                </div>
                                <div className="flex justify-end gap-2 pt-4">
                                    <Button
                                        variant="outline"
                                        onClick={() => setEditDialogOpen(false)}
                                        disabled={updatingEnv}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleUpdateEnv}
                                        disabled={updatingEnv}
                                    >
                                        {updatingEnv ? "Updating..." : "Update"}
                                    </Button>
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>

                    {/* Add Environment Variables Dialog */}
                    <Dialog open={addEnvDialogOpen} onOpenChange={setAddEnvDialogOpen}>
                        <DialogContent className="max-w-lg">
                            <DialogHeader>
                                <DialogTitle>Add Environment Variables</DialogTitle>
                                <DialogDescription>
                                    Enter environment variables in KEY=VALUE format, one per line.
                                    Lines starting with # will be ignored.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="env-text">Environment Variables</Label>
                                    <Textarea
                                        id="env-text"
                                        placeholder={`MONGO_URI=mongodb://localhost:27017/myapp
PORT=3000
NODE_ENV=development`}
                                        value={envText}
                                        onChange={(e) => setEnvText(e.target.value)}
                                        disabled={creatingEnvs}
                                        rows={8}
                                        className="font-mono text-sm"
                                    />
                                </div>
                                <div className="text-sm text-muted-foreground">
                                    Example format: KEY=value
                                </div>
                                <div className="flex justify-end gap-2 pt-4">
                                    <Button
                                        variant="outline"
                                        onClick={() => setAddEnvDialogOpen(false)}
                                        disabled={creatingEnvs}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleCreateEnvs}
                                        disabled={creatingEnvs || !envText.trim()}
                                    >
                                        {creatingEnvs ? "Creating..." : "Create Variables"}
                                    </Button>
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>
        </div>
    )
}
