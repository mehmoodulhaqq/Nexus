"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { Plus, Search, FolderKanban } from "lucide-react";

const supabase = createClient();

type Project = {
  id: string;
  title: string;
  status: "active" | "completed" | "on_hold" | "cancelled";
  progress: number;
  budget: number;
  currency: string;
  deadline: string | null;
  client_id: string | null;
  clients?: { name: string } | null;
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProjects() {
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, status, progress, budget, currency, deadline, client_id, clients(name)")
        .order("created_at", { ascending: false });

      if (error) setError(error.message);
      else setProjects((data ?? []) as unknown as Project[]);

      setLoading(false);
    }

    void loadProjects();
  }, []);

  const filteredProjects = useMemo(() => {
    const term = search.toLowerCase().trim();

    return projects.filter((project) => {
      const matchesSearch =
        !term ||
        project.title.toLowerCase().includes(term) ||
        (project.clients?.name ?? "").toLowerCase().includes(term);

      const matchesStatus = status === "all" || project.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, status]);

  const statusLabel = (value: string) =>
    value.replace("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-main">Projects</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Track your work, deadlines, tasks, and deliverables.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <Plus size={17} />
          New project
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total projects", value: projects.length },
          { label: "Active", value: projects.filter((p) => p.status === "active").length },
          { label: "Completed", value: projects.filter((p) => p.status === "completed").length },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border bg-white p-5">
            <p className="text-sm text-text-secondary">{item.label}</p>
            <p className="mt-3 text-2xl font-bold text-text-main">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-white">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects or clients..."
              className="w-full rounded-lg border border-border py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On hold</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {error && <p role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}

        {loading ? (
          <p className="p-10 text-center text-sm text-text-secondary">Loading projects...</p>
        ) : filteredProjects.length === 0 ? (
          <div className="p-12 text-center">
            <FolderKanban size={30} className="mx-auto text-text-secondary" />
            <h2 className="mt-4 font-semibold text-text-main">No projects found</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Create a project or adjust your search filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredProjects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="block p-5 transition hover:bg-[#FAF9FD]"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-text-main">{project.title}</h2>
                    <p className="mt-1 text-sm text-text-secondary">
                      {project.clients?.name ?? "No client assigned"}
                      {project.deadline
                        ? ` · Due ${new Date(`${project.deadline}T00:00:00`).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="min-w-28 flex-1 sm:w-36">
                      <div className="mb-1 flex justify-between text-xs text-text-secondary">
                        <span>Progress</span>
                        <span>{project.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#EEEAF8]">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>

                    <span className="whitespace-nowrap rounded-full bg-[#F0EDFF] px-3 py-1 text-xs font-medium capitalize text-primary">
                      {statusLabel(project.status)}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-sm font-semibold text-text-main">
                  {project.currency} {Number(project.budget).toLocaleString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}