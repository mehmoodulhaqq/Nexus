
import "server-only";

import { z } from "zod";
import { calculateInvoiceTotals } from "@/lib/calculations";
import {
  clientSchema,
  projectSchema,
  proposalSchema,
  invoiceSchema,
} from "@/lib/validation";
import type { AIActionName } from "@/lib/ai/tools";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Preserve the individual Zod schema's output type.
function requireValid<S extends z.ZodType>(
  schema: S,
  input: unknown,
): z.output<S> {
  const result = schema.safeParse(input);

  if (result.success) return result.data;

  const missing = result.error.issues
    .map(
      (issue) =>
        `${issue.path.join(".") || "field"}: ${issue.message}`,
    )
    .join("; ");

  throw new Error(
    `More information is needed before this can be prepared: ${missing}`,
  );
}

async function getClient(
  supabase: Supabase,
  userId: string,
  id: unknown,
) {
  if (typeof id !== "string" || !id) {
    throw new Error("Choose a client first.");
  }

  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    throw new Error(
      "That client was not found in your workspace.",
    );
  }

  return data;
}

async function getSettings(
  supabase: Supabase,
  userId: string,
) {
  const { data, error } = await supabase
    .from("business_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Could not load your business settings.");
  }

  return data;
}

async function nextNumber(
  supabase: Supabase,
  table: "proposals" | "invoices",
  prefix: string,
) {
  const year = new Date().getFullYear();
  const pattern = `${prefix}-${year}-%`;

  let serials: number[];

  if (table === "proposals") {
    const { data, error } = await supabase
      .from("proposals")
      .select("proposal_number")
      .like("proposal_number", pattern)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      throw new Error("Could not prepare a document number.");
    }

    serials = (data ?? [])
      .map((row) =>
        Number(row.proposal_number?.split("-").at(-1)),
      )
      .filter(Number.isFinite);
  } else {
    const { data, error } = await supabase
      .from("invoices")
      .select("invoice_number")
      .like("invoice_number", pattern)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      throw new Error("Could not prepare a document number.");
    }

    serials = (data ?? [])
      .map((row) =>
        Number(row.invoice_number?.split("-").at(-1)),
      )
      .filter(Number.isFinite);
  }

  return `${prefix}-${year}-${String(
    Math.max(0, ...serials) + 1,
  ).padStart(4, "0")}`;
}

export async function createAIRecord(
  supabase: Supabase,
  userId: string,
  name: AIActionName,
  rawArgs: Record<string, unknown>,
) {
  if (name === "create_client") {
    const values = requireValid(
      clientSchema.extend({
        website: z
          .union([z.string().trim().url(), z.literal("")])
          .optional(),
      }),
      rawArgs,
    );

    const { data, error } = await supabase
      .from("clients")
      .insert({
        user_id: userId,
        ...values,
        website:
          typeof rawArgs.website === "string"
            ? rawArgs.website
            : null,
      })
      .select("id, name, company, email")
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || "Could not create the client.",
      );
    }

    return {
      message: `Client ${data.name} created.`,
      url: `/clients/${data.id}`,
      record: data,
    };
  }

  if (name === "create_project") {
    const values = requireValid(projectSchema, {
      ...rawArgs,
      client_id: rawArgs.client_id || null,
      status: rawArgs.status ?? "active",
      progress: rawArgs.progress ?? 0,
      budget: rawArgs.budget ?? 0,
      currency:
        rawArgs.currency ??
        (await getSettings(supabase, userId))?.default_currency ??
        "USD",
      start_date: rawArgs.start_date || null,
      deadline: rawArgs.deadline || null,
    });

    if (values.client_id) {
      await getClient(supabase, userId, values.client_id);
    }

    const { data, error } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        ...values,
      })
      .select("id, title")
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || "Could not create the project.",
      );
    }

    return {
      message: `Project ${data.title} created.`,
      url: `/projects/${data.id}`,
      record: data,
    };
  }

  if (name === "create_proposal") {
    const settings = await getSettings(supabase, userId);
    const client = await getClient(
      supabase,
      userId,
      rawArgs.client_id,
    );

    const values = requireValid(proposalSchema, {
      ...rawArgs,
      status: "draft",
      project_id: rawArgs.project_id || null,
      requirements: rawArgs.requirements ?? "",
      timeline: rawArgs.timeline ?? "",
      pricing: rawArgs.pricing ?? null,
      currency:
        rawArgs.currency ??
        settings?.default_currency ??
        "USD",
      terms: rawArgs.terms ?? "",
      valid_until: rawArgs.valid_until || null,
      deliverables: rawArgs.deliverables ?? [],
    });

    if (values.project_id) {
      const { data: project } = await supabase
        .from("projects")
        .select("id")
        .eq("id", values.project_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (!project) {
        throw new Error(
          "That project was not found in your workspace.",
        );
      }
    }

    const proposal_number = await nextNumber(
      supabase,
      "proposals",
      settings?.proposal_prefix || "PROP",
    );

    const business_snapshot = { ...(settings ?? {}) };

    const { data, error } = await supabase
      .from("proposals")
      .insert({
        user_id: userId,
        client_id: client.id,
        project_id: values.project_id,
        proposal_number,
        status: "draft",
        title: values.title,
        overview: values.overview,
        requirements: values.requirements || null,
        scope: values.scope,
        deliverables: values.deliverables,
        timeline: values.timeline || null,
        pricing: values.pricing,
        currency: values.currency,
        valid_until: values.valid_until,
        terms: values.terms || null,
        business_snapshot,
        client_snapshot: { ...client },
      })
      .select("id, title, proposal_number")
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || "Could not create the proposal.",
      );
    }

    return {
      message: `Proposal ${data.proposal_number} created as a draft.`,
      url: `/proposals/${data.id}`,
      record: data,
    };
  }

  if (name === "create_invoice") {
    const settings = await getSettings(supabase, userId);
    const client = await getClient(
      supabase,
      userId,
      rawArgs.client_id,
    );

    const issue_date = new Date()
      .toISOString()
      .slice(0, 10);

    const invoice_number = await nextNumber(
      supabase,
      "invoices",
      settings?.invoice_prefix || "INV",
    );

    const values = requireValid(invoiceSchema, {
      ...rawArgs,
      invoice_number,
      status: "draft",
      issue_date,
      project_id: rawArgs.project_id || null,
      currency:
        rawArgs.currency ??
        settings?.default_currency ??
        "USD",
      payment_terms: rawArgs.payment_terms ?? "",
      notes: rawArgs.notes ?? "",
      discount_type: null,
      discount_value: 0,
      tax_rate: 0,
    });

    if (values.project_id) {
      const { data: project } = await supabase
        .from("projects")
        .select("id")
        .eq("id", values.project_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (!project) {
        throw new Error(
          "That project was not found in your workspace.",
        );
      }
    }

    const totals = calculateInvoiceTotals({
      items: values.items.map((item) => ({
        quantity: item.quantity,
        unit_price: item.rate,
      })),
    });

    const { data, error } = await supabase
      .from("invoices")
      .insert({
        user_id: userId,
        client_id: client.id,
        project_id: values.project_id,
        invoice_number,
        status: "draft",
        issue_date,
        due_date: values.due_date,
        currency: values.currency,
        subtotal: totals.subtotal,
        discount_type: null,
        discount_value: 0,
        discount_amount: 0,
        tax_rate: 0,
        tax_amount: 0,
        total: totals.total_amount,
        amount_paid: 0,
        notes: values.notes || null,
        payment_terms: values.payment_terms || null,
        business_snapshot: { ...(settings ?? {}) },
        client_snapshot: { ...client },
      })
      .select("id, invoice_number, total")
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || "Could not create the invoice.",
      );
    }

    const { error: itemsError } = await supabase
      .from("invoice_items")
      .insert(
        values.items.map((item, position) => ({
          user_id: userId,
          invoice_id: data.id,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          amount:
            Math.round(
              item.quantity * item.rate * 100,
            ) / 100,
          position,
        })),
      );

    if (itemsError) {
      await supabase
        .from("invoices")
        .delete()
        .eq("id", data.id)
        .eq("user_id", userId);

      throw new Error("Invoice items could not be saved.");
    }

    return {
      message: `Invoice ${data.invoice_number} created as a draft.`,
      url: `/invoices/${data.id}`,
      record: data,
    };
  }

  // Update existing records.
  const entity = name.slice("update_".length);

  if (
    entity !== "client" &&
    entity !== "project" &&
    entity !== "proposal" &&
    entity !== "invoice"
  ) {
    throw new Error("Unsupported AI action.");
  }

  if (typeof rawArgs.id !== "string" || !rawArgs.id) {
    throw new Error("Choose the record to update.");
  }

  if (
    !rawArgs.changes ||
    typeof rawArgs.changes !== "object" ||
    Array.isArray(rawArgs.changes)
  ) {
    throw new Error("Provide the changes to make.");
  }

  const changes = rawArgs.changes as Record<string, unknown>;
  const updated_at = new Date().toISOString();

  if (Object.keys(changes).length === 0) {
    throw new Error("Add at least one change to review.");
  }

  let updatedId: string | null = null;
  let updateError: { message: string } | null = null;

  if (entity === "client") {
    const values = requireValid(
      clientSchema
        .extend({
          website: z
            .union([z.string().trim().url(), z.literal("")])
            .optional(),
        })
        .partial(),
      changes,
    );

    const result = await supabase
      .from("clients")
      .update({ ...values, updated_at })
      .eq("id", rawArgs.id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    updatedId = result.data?.id ?? null;
    updateError = result.error;
  } else if (entity === "project") {
    const values = requireValid(
      projectSchema.partial(),
      changes,
    );

    if (values.client_id) {
      await getClient(supabase, userId, values.client_id);
    }

    const result = await supabase
      .from("projects")
      .update({ ...values, updated_at })
      .eq("id", rawArgs.id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    updatedId = result.data?.id ?? null;
    updateError = result.error;
  } else if (entity === "proposal") {
    const values = requireValid(
      proposalSchema
        .omit({ client_id: true })
        .partial(),
      changes,
    );

    if (values.project_id) {
      const { data: project } = await supabase
        .from("projects")
        .select("id")
        .eq("id", values.project_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (!project) {
        throw new Error(
          "That project was not found in your workspace.",
        );
      }
    }

    const result = await supabase
      .from("proposals")
      .update({ ...values, updated_at })
      .eq("id", rawArgs.id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    updatedId = result.data?.id ?? null;
    updateError = result.error;
  } else {
    const values = requireValid(
      invoiceSchema
        .pick({
          project_id: true,
          status: true,
          due_date: true,
          currency: true,
          payment_terms: true,
          notes: true,
        })
        .partial(),
      changes,
    );

    if (
      values.status === "paid" ||
      values.status === "partially_paid"
    ) {
      throw new Error(
        "Record invoice payments through the invoice payment controls so payment history and balances stay accurate.",
      );
    }

    if (values.project_id) {
      const { data: project } = await supabase
        .from("projects")
        .select("id")
        .eq("id", values.project_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (!project) {
        throw new Error(
          "That project was not found in your workspace.",
        );
      }
    }

    const result = await supabase
      .from("invoices")
      .update({ ...values, updated_at })
      .eq("id", rawArgs.id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    updatedId = result.data?.id ?? null;
    updateError = result.error;
  }

  if (updateError || !updatedId) {
    throw new Error(
      updateError?.message ||
        "That record was not found in your workspace.",
    );
  }

  const url =
    entity === "client"
      ? `/clients/${updatedId}`
      : `/${entity}s/${updatedId}`;

  return {
    message: `${entity[0].toUpperCase()}${entity.slice(1)} updated.`,
    url,
    record: { id: updatedId },
  };
}
