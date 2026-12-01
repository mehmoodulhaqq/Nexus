"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import {
  getGuestRecord,
  getGuestRecords,
  saveGuestRecord,
  deleteGuestRecord,
  type GuestRecord,
} from "@/lib/guest/database";
import {
  createGuestAttachmentUrl,
  deleteGuestAttachment,
  getGuestAttachments,
  saveGuestAttachment,
} from "@/lib/guest/attachments";
import { createGuestId } from "@/lib/guest/storage";
import { calculateProjectProgress } from "@/lib/calculations";
import { recordWorkspaceActivity } from "@/lib/activity";
import {
  ArrowLeft,
  Check,
  FileText,
  Paperclip,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import type { Tables } from "@/types/database";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

type Project = Pick<
  Tables<"projects">,
  | "id"
  | "title"
  | "description"
  | "category"
  | "status"
  | "progress"
  | "budget"
  | "currency"
  | "start_date"
  | "deadline"
  | "completed_at"
  | "client_id"
  | "created_at"
  | "updated_at"
>;

type Client = Pick<Tables<"clients">, "id" | "name">;

type Task = Pick<
  Tables<"project_tasks">,
  | "id"
  | "title"
  | "description"
  | "status"
  | "due_date"
  | "position"
  | "completed_at"
  | "created_at"
  | "updated_at"
>;

type Attachment = {
  id: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  signedUrl?: string;
  isGuest?: boolean;
};

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export default function ProjectDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const projectId = params.id;

  const [project, setProject] = useState<Project | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState("");
  const [editingTaskDueDate, setEditingTaskDueDate] = useState("");
  const [editingTaskDescription, setEditingTaskDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProject = useCallback(async () => {
    setError("");

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;
        if (user) {
          const { data: projectData, error: projectError } = await supabase
            .from("projects")
            .select("*")
            .eq("id", projectId)
            .single();

          if (projectError) throw projectError;
          if (!projectData) throw new Error("Project not found.");

          const currentProject = projectData as Project;
          setProject(currentProject);

          if (currentProject.client_id) {
            const { data: clientData } = await supabase
              .from("clients")
              .select("id, name")
              .eq("id", currentProject.client_id)
              .maybeSingle();

            setClient(clientData as Client | null);
          } else {
            setClient(null);
          }

          const { data: taskData, error: taskError } = await supabase
            .from("project_tasks")
            .select(
              "id, title, description, status, due_date, position, completed_at, created_at, updated_at",
            )
            .eq("project_id", projectId)
            .order("position", { ascending: true });

          if (taskError) throw taskError;
          setTasks((taskData ?? []) as Task[]);

          const { data: attachmentData, error: attachmentError } =
            await supabase
              .from("project_attachments")
              .select("id, file_name, file_path, file_type, file_size")
              .eq("project_id", projectId)
              .order("created_at", { ascending: false });

          if (attachmentError) throw attachmentError;

          const supabaseAttachments = await Promise.all(
            (attachmentData ?? []).map(async (file) => {
              const { data } = await supabase.storage
                .from("nexus-files")
                .createSignedUrl(file.file_path, 60 * 60);

              return {
                ...file,
                signedUrl: data?.signedUrl,
                isGuest: false,
              } as Attachment;
            }),
          );

          setAttachments(supabaseAttachments);
          return;
        }
      }

      // Guest workspace: records are stored in LocalStorage.
      const guestProject = getGuestRecord("projects", projectId);

      if (!guestProject) {
        throw new Error("Project not found.");
      }

      setProject(guestProject as Project);

      const guestClient = guestProject.client_id
        ? getGuestRecord("clients", guestProject.client_id)
        : null;

      setClient(
        guestClient
          ? { id: guestClient.id, name: guestClient.name }
          : null,
      );

      const guestTasks = getGuestRecords("project_tasks")
        .filter((task) => task.project_id === projectId)
        .sort((a, b) => a.position - b.position);

      setTasks(guestTasks as Task[]);

      const guestFiles = await getGuestAttachments(projectId);

      const filesWithUrls = await Promise.all(
        guestFiles.map(async (file) => ({
          id: file.id,
          file_name: file.fileName,
          file_path: file.id,
          file_type: file.fileType,
          file_size: file.fileSize,
          signedUrl: await createGuestAttachmentUrl(file.id) ?? undefined,
          isGuest: true,
        })),
      );

      setAttachments(filesWithUrls);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load the project.",
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    let active = true;

    async function load() {
      await loadProject();

      if (!active) return;
    }

    void load();

    return () => {
      active = false;
    };
  }, [loadProject]);

  async function updateProject(
    updates: Partial<Pick<Project, "status" | "description" | "deadline">>,
  ) {
    if (!project) return;

    setSaving(true);
    setError("");
    setNotice("");

    const now = new Date().toISOString();

    const payload = {
      ...updates,
      updated_at: now,
      ...(updates.status
        ? {
            completed_at:
              updates.status === "completed" ? now : null,
          }
        : {}),
    };

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { data, error: updateError } = await supabase
            .from("projects")
            .update(payload)
            .eq("id", projectId)
            .select("*")
            .single();

          if (updateError) throw updateError;

          setProject(data as Project);
          setNotice("Project updated.");
          void recordWorkspaceActivity({
            entity_type: "project",
            entity_id: projectId,
            action: "updated",
            description: `Updated project ${project.title}`,
          });
          return;
        }
      }

      const updatedProject = {
        ...project,
        ...payload,
      } as GuestRecord<"projects">;

      saveGuestRecord("projects", updatedProject);
      setProject(updatedProject as Project);
      setNotice("Project updated.");
      void recordWorkspaceActivity({
        entity_type: "project",
        entity_id: projectId,
        action: "updated",
        description: `Updated project ${project.title}`,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the project.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function persistTaskProgress(totalTasks: number, completedTasks: number) {
    const progress = calculateProjectProgress(totalTasks, completedTasks);
    const now = new Date().toISOString();
    let savedToSupabase = false;

    if (hasSupabaseConfig()) {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError && !isMissingAuthSession(authError)) throw authError;

      if (user) {
        const { error } = await supabase
          .from("projects")
          .update({ progress, updated_at: now })
          .eq("id", projectId);
        if (error) throw error;
        savedToSupabase = true;
      }
    }

    if (!savedToSupabase) {
      const current = getGuestRecord("projects", projectId);
      if (current) {
        saveGuestRecord("projects", { ...current, progress, updated_at: now });
      }
    }

    setProject((current) => current ? { ...current, progress } : current);
    void recordWorkspaceActivity({
      entity_type: "project",
      entity_id: projectId,
      action: "tasks_updated",
      description: `Updated tasks on ${project?.title ?? "a project"}`,
    });
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!taskTitle.trim() || !project) return;

    setError("");
    setNotice("");

    const now = new Date().toISOString();
    const nextPosition =
      tasks.length > 0
        ? Math.max(...tasks.map((task) => task.position)) + 1
        : 0;

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { error: insertError } = await supabase
            .from("project_tasks")
            .insert({
              user_id: user.id,
              project_id: projectId,
              title: taskTitle.trim(),
              due_date: taskDueDate || null,
              position: nextPosition,
            });

          if (insertError) throw insertError;
        } else {
          const guestTask = {
            id: createGuestId(),
            project_id: projectId,
            title: taskTitle.trim(),
            description: null,
            status: "pending",
            due_date: taskDueDate || null,
            position: nextPosition,
            completed_at: null,
            created_at: now,
            updated_at: now,
          } as GuestRecord<"project_tasks">;

          saveGuestRecord("project_tasks", guestTask);
        }
      } else {
        const guestTask = {
          id: createGuestId(),
          project_id: projectId,
          title: taskTitle.trim(),
          description: null,
          status: "pending",
          due_date: taskDueDate || null,
          position: nextPosition,
          completed_at: null,
          created_at: now,
          updated_at: now,
        } as GuestRecord<"project_tasks">;

        saveGuestRecord("project_tasks", guestTask);
      }

      setTaskTitle("");
      setTaskDueDate("");
      await persistTaskProgress(
        tasks.length + 1,
        tasks.filter((task) => task.status === "completed").length,
      );
      await loadProject();
      setNotice("Task added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the task.");
    }
  }

  async function updateTaskStatus(task: Task) {
    const nextStatus: Task["status"] =
      task.status === "completed" ? "pending" : "completed";
    const now = new Date().toISOString();

    const updatedTask = {
      ...task,
      status: nextStatus,
      completed_at: nextStatus === "completed" ? now : null,
      updated_at: now,
    };

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { error: updateError } = await supabase
            .from("project_tasks")
            .update({
              status: nextStatus,
              completed_at: updatedTask.completed_at,
              updated_at: now,
            })
            .eq("id", task.id);

          if (updateError) throw updateError;
        } else {
          saveGuestRecord(
            "project_tasks",
            updatedTask as GuestRecord<"project_tasks">,
          );
        }
      } else {
        saveGuestRecord(
          "project_tasks",
          updatedTask as GuestRecord<"project_tasks">,
        );
      }

      const updatedTasks = tasks.map((item) =>
        item.id === task.id ? updatedTask : item,
      );

      setTasks(updatedTasks);

      const completedCount = updatedTasks.filter((item) => item.status === "completed").length;
      await persistTaskProgress(updatedTasks.length, completedCount);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the task.",
      );
    }
  }

  async function saveTaskEdits(event: FormEvent<HTMLFormElement>, task: Task) {
    event.preventDefault();
    if (!editingTaskTitle.trim()) {
      setError("Task title is required.");
      return;
    }

    const updatedTask = {
      ...task,
      title: editingTaskTitle.trim(),
      description: editingTaskDescription.trim() || null,
      due_date: editingTaskDueDate || null,
      updated_at: new Date().toISOString(),
    };

    try {
      let savedToSupabase = false;
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { error: updateError } = await supabase
            .from("project_tasks")
            .update({
              title: updatedTask.title,
              description: updatedTask.description,
              due_date: updatedTask.due_date,
              updated_at: updatedTask.updated_at,
            })
            .eq("id", task.id);
          if (updateError) throw updateError;
          savedToSupabase = true;
        }
      }

      if (!savedToSupabase) {
        saveGuestRecord("project_tasks", updatedTask as GuestRecord<"project_tasks">);
      }

      setTasks((current) => current.map((item) => item.id === task.id ? updatedTask : item));
      setEditingTaskId(null);
      setNotice("Task updated.");
      setError("");
      void recordWorkspaceActivity({
        entity_type: "project",
        entity_id: projectId,
        action: "task_updated",
        description: `Updated a task on ${project?.title ?? "a project"}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this task.");
    }
  }

  async function deleteTask(taskId: string) {
    if (!window.confirm("Delete this task?")) return;

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { error: deleteError } = await supabase
            .from("project_tasks")
            .delete()
            .eq("id", taskId);

          if (deleteError) throw deleteError;
        } else {
          deleteGuestRecord("project_tasks", taskId);
        }
      } else {
        deleteGuestRecord("project_tasks", taskId);
      }

      const updatedTasks = tasks.filter((task) => task.id !== taskId);
      setTasks(updatedTasks);

      const completedCount = updatedTasks.filter((task) => task.status === "completed").length;
      await persistTaskProgress(updatedTasks.length, completedCount);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete the task.",
      );
    }
  }

  async function deleteProject() {
    if (!project || !window.confirm(`Delete project "${project.title}"? Linked invoices and proposals will remain with this project unlinked.`)) return;

    setError("");
    try {
      let deletedFromSupabase = false;
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const { data: files, error: filesError } = await supabase
            .from("project_attachments")
            .select("file_path")
            .eq("project_id", projectId);
          if (filesError) throw filesError;

          const { error: deleteError } = await supabase
            .from("projects")
            .delete()
            .eq("id", projectId);
          if (deleteError) throw deleteError;
          deletedFromSupabase = true;

          const paths = (files ?? []).map((file) => file.file_path);
          if (paths.length) {
            const { error: storageError } = await supabase.storage
              .from("nexus-files")
              .remove(paths);
            if (storageError) console.warn("Could not remove project files from storage.", storageError);
          }
        }
      }

      if (!deletedFromSupabase) {
        const guestAttachments = await getGuestAttachments(projectId);
        for (const attachment of guestAttachments) {
          await deleteGuestAttachment(attachment.id);
        }
        for (const attachment of getGuestRecords("project_attachments")) {
          if (attachment.project_id === projectId) {
            deleteGuestRecord("project_attachments", attachment.id);
          }
        }
        for (const task of getGuestRecords("project_tasks")) {
          if (task.project_id === projectId) deleteGuestRecord("project_tasks", task.id);
        }
        for (const invoice of getGuestRecords("invoices")) {
          if (invoice.project_id === projectId) {
            saveGuestRecord("invoices", { ...invoice, project_id: null, updated_at: new Date().toISOString() });
          }
        }
        for (const proposal of getGuestRecords("proposals")) {
          if (proposal.project_id === projectId) {
            saveGuestRecord("proposals", { ...proposal, project_id: null, updated_at: new Date().toISOString() });
          }
        }
        deleteGuestRecord("projects", projectId);
      }

      void recordWorkspaceActivity({
        entity_type: "project",
        entity_id: null,
        action: "deleted",
        description: `Deleted project ${project.title}`,
      });
      router.replace("/projects");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this project.");
    }
  }

  async function uploadAttachment(file: File) {
    if (file.size > MAX_FILE_SIZE) {
      setError("Files must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const filePath = `${user.id}/${projectId}/${crypto.randomUUID()}-${safeName}`;

          const { error: storageError } = await supabase.storage
            .from("nexus-files")
            .upload(filePath, file, {
              contentType: file.type || "application/octet-stream",
              upsert: false,
            });

          if (storageError) throw storageError;

          const { error: recordError } = await supabase
            .from("project_attachments")
            .insert({
              user_id: user.id,
              project_id: projectId,
              file_name: file.name,
              file_path: filePath,
              file_type: file.type || null,
              file_size: file.size,
            });

          if (recordError) {
            await supabase.storage.from("nexus-files").remove([filePath]);
            throw recordError;
          }
        } else {
          await saveGuestAttachment(file, projectId);
        }
      } else {
        await saveGuestAttachment(file, projectId);
      }

      setNotice("File uploaded.");
      await loadProject();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload the file.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function deleteAttachment(file: Attachment) {
    if (!window.confirm(`Delete "${file.file_name}"?`)) return;

    setError("");

    try {
      if (file.isGuest) {
        await deleteGuestAttachment(file.id);
      } else {
        const supabase = createClient();

        const { error: storageError } = await supabase.storage
          .from("nexus-files")
          .remove([file.file_path]);

        if (storageError) throw storageError;

        const { error: recordError } = await supabase
          .from("project_attachments")
          .delete()
          .eq("id", file.id);

        if (recordError) throw recordError;
      }

      setAttachments((current) =>
        current.filter((item) => item.id !== file.id),
      );
      setNotice("Attachment deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete the attachment.",
      );
    }
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

  if (loading) {
    return (
      <p className="py-10 text-center text-sm text-text-secondary">
        Loading project...
      </p>
    );
  }

  if (!project) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-danger">
          {error || "Project not found."}
        </p>
        <Link
          href="/projects"
          className="text-sm text-primary hover:underline"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  const completedTasks = tasks.filter(
    (task) => task.status === "completed",
  ).length;

  return (
    <div className="space-y-7">
      <div>
        <Link
          href="/projects"
          className="mb-3 inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
        >
          <ArrowLeft size={16} /> Back to projects
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-heading text-2xl font-bold text-text-main">
              {project.title}
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              {client?.name ?? "No client assigned"}
              {project.category ? ` · ${project.category}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2">
          <select
            value={project.status}
            disabled={saving}
            onChange={(event) =>
              updateProject({
                status: event.target.value as Project["status"],
              })
            }
            className="rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="active">Active</option>
            <option value="on_hold">On hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            type="button"
            onClick={() => void deleteProject()}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2.5 text-sm font-medium text-danger hover:bg-red-50"
          >
            <Trash2 size={15} /> Delete project
          </button>
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg bg-green-50 p-3 text-sm text-success"
        >
          {notice}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-text-secondary">Project budget</p>
          <p className="mt-2 text-xl font-bold text-text-main">
            {project.currency} {Number(project.budget).toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-text-secondary">Task completion</p>
          <p className="mt-2 text-xl font-bold text-text-main">
            {completedTasks}/{tasks.length}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-text-secondary">Overall progress</p>
          <p className="mt-2 text-xl font-bold text-text-main">
            {project.progress}%
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEAF8]">
            <div
              className="h-full rounded-full bg-primary"
              style={{
                width: `${Math.min(100, Math.max(0, project.progress))}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="space-y-5 rounded-xl border border-border bg-white p-6">
          <div>
            <h2 className="font-semibold text-text-main">Project overview</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Description, schedule, and project details
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-text-secondary">Start date</p>
              <p className="text-sm text-text-main">
                {project.start_date || "Not set"}
              </p>
            </div>
            <div>
              <p className="mb-1 text-xs text-text-secondary">Deadline</p>
              <p className="text-sm text-text-main">
                {project.deadline || "Not set"}
              </p>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Description
            </label>
            <textarea
              rows={6}
              value={project.description ?? ""}
              onChange={(event) =>
                setProject({
                  ...project,
                  description: event.target.value,
                })
              }
              className={inputClass}
              placeholder="Describe the project scope and requirements..."
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Deadline</label>
            <input
              type="date"
              value={project.deadline ?? ""}
              onChange={(event) =>
                setProject({
                  ...project,
                  deadline: event.target.value || null,
                })
              }
              className={inputClass}
            />
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <button
              onClick={() =>
                updateProject({
                  description: project.description,
                  deadline: project.deadline,
                })
              }
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              <Save size={16} /> {saving ? "Saving..." : "Save details"}
            </button>
          </div>
        </section>

        <section className="space-y-5 rounded-xl border border-border bg-white p-6">
          <div>
            <h2 className="font-semibold text-text-main">Project tasks</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Track the work that needs to be completed
            </p>
          </div>

          <form onSubmit={addTask} className="space-y-3">
            <input
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="Add a task..."
              className={inputClass}
              required
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={taskDueDate}
                onChange={(event) => setTaskDueDate(event.target.value)}
                className={`${inputClass} min-w-0 flex-1`}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <Plus size={16} /> Add
              </button>
            </div>
          </form>

          {tasks.length === 0 ? (
            <p className="rounded-lg bg-[#FAF8FF] p-5 text-center text-sm text-text-secondary">
              No tasks yet. Add your first task above.
            </p>
          ) : (
            <div className="space-y-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-lg border border-border p-3"
                >
                  {editingTaskId === task.id ? (
                    <form onSubmit={(event) => void saveTaskEdits(event, task)} className="grid gap-3 sm:grid-cols-2">
                      <input aria-label="Task title" required value={editingTaskTitle} onChange={(event) => setEditingTaskTitle(event.target.value)} className={inputClass} />
                      <input aria-label="Task due date" type="date" value={editingTaskDueDate} onChange={(event) => setEditingTaskDueDate(event.target.value)} className={inputClass} />
                      <textarea aria-label="Task description" rows={2} value={editingTaskDescription} onChange={(event) => setEditingTaskDescription(event.target.value)} className={`${inputClass} sm:col-span-2`} />
                      <div className="flex gap-2 sm:col-span-2">
                        <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white">Save</button>
                        <button type="button" onClick={() => setEditingTaskId(null)} className="rounded-lg border border-border px-3 py-2 text-sm">Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void updateTaskStatus(task)}
                        aria-label={task.status === "completed" ? "Mark task incomplete" : "Complete task"}
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${task.status === "completed" ? "border-primary bg-primary text-white" : "border-border text-transparent"}`}
                      >
                        <Check size={13} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${task.status === "completed" ? "text-text-secondary line-through" : "text-text-main"}`}>
                          {task.title}
                        </p>
                        {task.description && <p className="mt-1 text-xs text-text-secondary">{task.description}</p>}
                        {task.due_date && <p className="mt-1 text-xs text-text-secondary">Due {task.due_date}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTaskId(task.id);
                          setEditingTaskTitle(task.title);
                          setEditingTaskDueDate(task.due_date ?? "");
                          setEditingTaskDescription(task.description ?? "");
                        }}
                        aria-label="Edit task"
                        className="text-xs text-text-secondary hover:text-primary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteTask(task.id)}
                        aria-label="Delete task"
                        className="text-text-secondary hover:text-danger"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="space-y-5 rounded-xl border border-border bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-text-main">
              Files and attachments
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Private project files stored securely with your workspace.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-[#FAF8FF]">
            <Upload size={16} />
            {uploading ? "Uploading..." : "Upload file"}
            <input
              type="file"
              className="hidden"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadAttachment(file);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </div>

        <p className="text-xs text-text-secondary">
          Maximum file size: 10 MB per upload.
        </p>

        {attachments.length === 0 ? (
          <div className="rounded-lg bg-[#FAF8FF] p-8 text-center">
            <Paperclip size={24} className="mx-auto text-text-secondary" />
            <p className="mt-2 text-sm text-text-secondary">
              No attachments uploaded yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {attachments.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                <div className="rounded-lg bg-[#F0ECFF] p-2 text-primary">
                  <FileText size={18} />
                </div>

                <div className="min-w-0 flex-1">
                  {file.signedUrl ? (
                    <a
                      href={file.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate text-sm font-medium text-text-main hover:text-primary"
                    >
                      {file.file_name}
                    </a>
                  ) : (
                    <p className="truncate text-sm font-medium text-text-main">
                      {file.file_name}
                    </p>
                  )}
                  <p className="text-xs text-text-secondary">
                    {file.file_size
                      ? `${(file.file_size / 1024 / 1024).toFixed(2)} MB`
                      : "File"}
                    {file.isGuest ? " · Stored on this device" : ""}
                  </p>
                </div>

                <button
                  onClick={() => void deleteAttachment(file)}
                  aria-label={`Delete ${file.file_name}`}
                  className="text-text-secondary hover:text-danger"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
