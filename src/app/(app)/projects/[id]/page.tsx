"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams} from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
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

const supabase = createClient();
const MAX_FILE_SIZE = 10 * 1024 * 1024;

type Project = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: "active" | "completed" | "on_hold" | "cancelled";
  progress: number;
  budget: number;
  currency: string;
  start_date: string | null;
  deadline: string | null;
  completed_at: string | null;
  client_id: string | null;
};

type Client = {
  id: string;
  name: string;
};

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "pending" | "in_progress" | "completed";
  due_date: string | null;
  position: number;
};

type Attachment = {
  id: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  signedUrl?: string;
};

export default function ProjectDetailsPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const [project, setProject] = useState<Project | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProject = useCallback(async () => {
    

    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !projectData) {
      setError(projectError?.message || "Project not found.");
      setLoading(false);
      return;
    }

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
      .select("id, title, description, status, due_date, position")
      .eq("project_id", projectId)
      .order("position", { ascending: true });

    if (taskError) setError(taskError.message);
    else setTasks((taskData ?? []) as Task[]);

    const { data: attachmentData, error: attachmentError } = await supabase
      .from("project_attachments")
      .select("id, file_name, file_path, file_type, file_size")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (attachmentError) {
      setError(attachmentError.message);
      setAttachments([]);
    } else {
      const rows = (attachmentData ?? []) as Attachment[];

      const withUrls = await Promise.all(
        rows.map(async (file) => {
          const { data } = await supabase.storage
            .from("nexus-files")
            .createSignedUrl(file.file_path, 60 * 60);

          return { ...file, signedUrl: data?.signedUrl };
        }),
      );

      setAttachments(withUrls);
    }

    setLoading(false);
  }, [projectId]);

 useEffect(() => {
  const timeoutId = window.setTimeout(() => {
    void loadProject();
  }, 0);

  return () => window.clearTimeout(timeoutId);
}, [loadProject]);

  async function updateProject(
    updates: Partial<Pick<Project, "status" | "description" | "deadline">>,
  ) {
    if (!project) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      ...updates,
      ...(updates.status
        ? {
            completed_at:
              updates.status === "completed"
                ? new Date().toISOString()
                : null,
          }
        : {}),
    };

    const { data, error } = await supabase
      .from("projects")
      .update(payload)
      .eq("id", projectId)
      .select("*")
      .single();

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setProject(data as Project);
    setNotice("Project updated.");
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!taskTitle.trim()) return;

    setError("");
    setNotice("");

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    const nextPosition =
      tasks.length > 0
        ? Math.max(...tasks.map((task) => task.position)) + 1
        : 0;

    const { error } = await supabase.from("project_tasks").insert({
      user_id: user.id,
      project_id: projectId,
      title: taskTitle.trim(),
      due_date: taskDueDate || null,
      position: nextPosition,
    });

    if (error) {
      setError(error.message);
      return;
    }

    setTaskTitle("");
    setTaskDueDate("");
    await loadProject();
    setNotice("Task added.");
  }

  async function updateTaskStatus(task: Task) {
    const nextStatus =
      task.status === "completed" ? "pending" : "completed";

    const { error } = await supabase
      .from("project_tasks")
      .update({
        status: nextStatus,
        completed_at:
          nextStatus === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", task.id);

    if (error) {
      setError(error.message);
      return;
    }

    const updatedTasks: Task[] = tasks.map((item): Task =>
  item.id === task.id
    ? { ...item, status: nextStatus }
    : item,
);
    setTasks(updatedTasks);

    const completedCount = updatedTasks.filter(
      (item) => item.status === "completed",
    ).length;

    const progress =
      updatedTasks.length === 0
        ? 0
        : Math.round((completedCount / updatedTasks.length) * 100);

    const { error: progressError } = await supabase
      .from("projects")
      .update({ progress })
      .eq("id", projectId);

    if (progressError) {
      setError(progressError.message);
      return;
    }

    setProject((current) => current ? { ...current, progress } : current);
  }

  async function deleteTask(taskId: string) {
    const confirmed = window.confirm("Delete this task?");
    if (!confirmed) return;

    const { error } = await supabase
      .from("project_tasks")
      .delete()
      .eq("id", taskId);

    if (error) {
      setError(error.message);
      return;
    }

    const updatedTasks = tasks.filter((task) => task.id !== taskId);
    setTasks(updatedTasks);

    const completedCount = updatedTasks.filter(
      (task) => task.status === "completed",
    ).length;

    const progress =
      updatedTasks.length === 0
        ? 0
        : Math.round((completedCount / updatedTasks.length) * 100);

    const { error: progressError } = await supabase
      .from("projects")
      .update({ progress })
      .eq("id", projectId);

    if (progressError) setError(progressError.message);
    else setProject((current) => current ? { ...current, progress } : current);
  }

  async function uploadAttachment(file: File) {
    if (file.size > MAX_FILE_SIZE) {
      setError("Files must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Your session has expired. Please sign in again.");
      setUploading(false);
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${projectId}/${crypto.randomUUID()}-${safeName}`;

    const { error: storageError } = await supabase.storage
      .from("nexus-files")
      .upload(filePath, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (storageError) {
      setError(storageError.message);
      setUploading(false);
      return;
    }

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
      setError(recordError.message);
      setUploading(false);
      return;
    }

    setUploading(false);
    setNotice("File uploaded.");
    await loadProject();
  }

  async function deleteAttachment(file: Attachment) {
    const confirmed = window.confirm(`Delete "${file.file_name}"?`);
    if (!confirmed) return;

    setError("");
    const { error: storageError } = await supabase.storage
      .from("nexus-files")
      .remove([file.file_path]);

    if (storageError) {
      setError(storageError.message);
      return;
    }

    const { error: recordError } = await supabase
      .from("project_attachments")
      .delete()
      .eq("id", file.id);

    if (recordError) {
      setError(recordError.message);
      return;
    }

    setAttachments((current) =>
      current.filter((item) => item.id !== file.id),
    );
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

  if (loading) {
    return <p className="p-10 text-center text-sm text-text-secondary">Loading project...</p>;
  }

  if (!project) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-danger">{error || "Project not found."}</p>
        <Link href="/projects" className="text-sm text-primary hover:underline">Back to projects</Link>
      </div>
    );
  }

  const completedTasks = tasks.filter((task) => task.status === "completed").length;

  return (
    <div className="space-y-7">
      <div>
        <Link href="/projects" className="mb-3 inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary">
          <ArrowLeft size={16} /> Back to projects
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-heading text-2xl font-bold text-text-main">{project.title}</h1>
            <p className="mt-1 text-sm text-text-secondary">
              {client?.name ?? "No client assigned"}
              {project.category ? ` · ${project.category}` : ""}
            </p>
          </div>

          <select
            value={project.status}
            disabled={saving}
            onChange={(event) => updateProject({ status: event.target.value as Project["status"] })}
            className="rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="active">Active</option>
            <option value="on_hold">On hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-success">{notice}</p>}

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
          <p className="mt-2 text-xl font-bold text-text-main">{project.progress}%</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEAF8]">
            <div className="h-full rounded-full bg-primary" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="space-y-5 rounded-xl border border-border bg-white p-6">
          <div>
            <h2 className="font-semibold text-text-main">Project overview</h2>
            <p className="mt-1 text-xs text-text-secondary">Description, schedule, and project details</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-text-secondary">Start date</p>
              <p className="text-sm text-text-main">{project.start_date || "Not set"}</p>
            </div>
            <div>
              <p className="mb-1 text-xs text-text-secondary">Deadline</p>
              <p className="text-sm text-text-main">{project.deadline || "Not set"}</p>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Description</label>
            <textarea
              rows={6}
              value={project.description ?? ""}
              onChange={(event) => setProject({ ...project, description: event.target.value })}
              className={inputClass}
              placeholder="Describe the project scope and requirements..."
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Deadline</label>
            <input
              type="date"
              value={project.deadline ?? ""}
              onChange={(event) => setProject({ ...project, deadline: event.target.value || null })}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <button
              onClick={() => updateProject({
                description: project.description ?? "",
                deadline: project.deadline,
              })}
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
            <p className="mt-1 text-xs text-text-secondary">Track the work that needs to be completed</p>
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
              <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover">
                <Plus size={16} /> Add
              </button>
            </div>
          </form>

          {tasks.length === 0 ? (
            <p className="rounded-lg bg-[#FAF9FD] p-5 text-center text-sm text-text-secondary">
              No tasks yet. Add your first task above.
            </p>
          ) : (
            <div className="space-y-2">
              {tasks.map((task) => (
                <div key={task.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <button
                    onClick={() => updateTaskStatus(task)}
                    aria-label={task.status === "completed" ? "Mark task incomplete" : "Complete task"}
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${
                      task.status === "completed"
                        ? "border-primary bg-primary text-white"
                        : "border-border text-transparent"
                    }`}
                  >
                    <Check size={13} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${task.status === "completed" ? "text-text-secondary line-through" : "text-text-main"}`}>
                      {task.title}
                    </p>
                    {task.due_date && (
                      <p className="mt-1 text-xs text-text-secondary">Due {task.due_date}</p>
                    )}
                  </div>
                  <button onClick={() => deleteTask(task.id)} aria-label="Delete task" className="text-text-secondary hover:text-danger">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="space-y-5 rounded-xl border border-border bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-text-main">Files and attachments</h2>
            <p className="mt-1 text-xs text-text-secondary">Private project files stored in Supabase Storage</p>
          </div>

          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-[#FAF9FD]">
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

        <p className="text-xs text-text-secondary">Maximum file size: 10 MB per upload.</p>

        {attachments.length === 0 ? (
          <div className="rounded-lg bg-[#FAF9FD] p-8 text-center">
            <Paperclip size={24} className="mx-auto text-text-secondary" />
            <p className="mt-2 text-sm text-text-secondary">No attachments uploaded yet.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {attachments.map((file) => (
              <div key={file.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <div className="rounded-lg bg-[#F0EDFF] p-2 text-primary">
                  <FileText size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  {file.signedUrl ? (
                    <a href={file.signedUrl} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-text-main hover:text-primary">
                      {file.file_name}
                    </a>
                  ) : (
                    <p className="truncate text-sm font-medium text-text-main">{file.file_name}</p>
                  )}
                  <p className="text-xs text-text-secondary">
                    {file.file_size
                      ? `${(file.file_size / 1024 / 1024).toFixed(2)} MB`
                      : "File"}
                  </p>
                </div>
                <button onClick={() => deleteAttachment(file)} aria-label={`Delete ${file.file_name}`} className="text-text-secondary hover:text-danger">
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