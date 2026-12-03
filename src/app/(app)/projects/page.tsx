
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { getGuestRecords } from "@/lib/guest/database";
import type { Tables } from "@/types/database";
import { Plus, Search, FolderKanban } from "lucide-react";

type Project = Pick<
  Tables<"projects">,
  | "id"
  | "title"
  | "status"
  | "progress"
  | "budget"
  | "currency"
  | "deadline"
  | "client_id"
  | "created_at"
>;

type Client = Pick<Tables<"clients">, "id" | "name">;

type ProjectWithClient = Project & {
  clients?: { name: string } | null;
};

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectWithClient[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        if (hasSupabaseConfig()) {
          const supabase = createClient();
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError && !isMissingAuthSession(authError)) throw authError;

          if (user) {
            const { data, error: queryError } = await supabase
              .from("projects")
              .select(
                "id, title, status, progress, budget, currency, deadline, client_id, created_at, clients(name)",
              )
              .order("created_at", { ascending: false });

            if (queryError) throw queryError;

            if (active) {
              setProjects((data ?? []) as unknown as ProjectWithClient[]);
            }

            return;
          }
        }

        const guestProjects = getGuestRecords("projects");
        const guestClients = getGuestRecords("clients");

        const clientsById = new Map<string, Client>(
          guestClients.map((client) => [
            client.id,
            { id: client.id, name: client.name },
          ]),
        );

        const result: ProjectWithClient[] = guestProjects
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          )
          .map((project) => ({
            ...project,
            clients: project.client_id
              ? clientsById.get(project.client_id) ?? null
              : null,
          }));

        if (active) setProjects(result);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load projects.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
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
    <div className="min-w-0 space-y-5 sm:space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold text-text-main">
            Projects
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Track your work, deadlines, tasks, and deliverables.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover sm:w-auto"
        >
          <Plus size={17} />
          New project
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {[
          { label: "Total projects", value: projects.length },
          {
            label: "Active",
            value: projects.filter((p) => p.status === "active").length,
          },
          {
            label: "Completed",
            value: projects.filter((p) => p.status === "completed").length,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="min-w-0 rounded-xl border border-border bg-white p-3 sm:p-5"
          >
            <p className="text-xs text-text-secondary sm:text-sm">
              {item.label}
            </p>
            <p className="mt-2 text-xl font-bold text-text-main sm:mt-3 sm:text-2xl">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="min-w-0 rounded-xl border border-border bg-white">
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:p-4">
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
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
            className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary sm:w-auto"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On hold</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {error && (
          <p
            role="alert"
            className="m-4 rounded-lg bg-red-50 p-3 text-sm text-danger"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="p-10 text-center text-sm text-text-secondary">
            Loading projects...
          </p>
        ) : filteredProjects.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <FolderKanban
              size={30}
              className="mx-auto text-text-secondary"
            />
            <h2 className="mt-4 font-semibold text-text-main">
              No projects found
            </h2>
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
                className="block min-w-0 p-3 transition hover:bg-[#FAF8FF] sm:p-5"
              >
                <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-text-main">
                      {project.title}
                    </h2>
                    <p className="mt-1 break-words text-xs text-text-secondary sm:text-sm">
                      {project.clients?.name ?? "No client assigned"}
                      {project.deadline
                        ? ` · Due ${new Date(
                            `${project.deadline}T00:00:00`,
                          ).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-3 sm:gap-5">
                    <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                      <div className="mb-1 flex justify-between text-xs text-text-secondary">
                        <span>Progress</span>
                        <span>{project.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#EEEAF8]">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, project.progress),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F0ECFF] px-3 py-1 text-xs font-medium capitalize text-primary">
                      {statusLabel(project.status)}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-sm font-semibold text-text-main">
                  {project.currency}{" "}
                  {Number(project.budget).toLocaleString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
