import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { OrderError } from "../core/context.ts";

export type ActionState = { error?: string; ok?: string } | null;

/**
 * Runs a server action body and turns the refusals a person can fix (OrderError, bad input) into a message
 * for the form. Anything else, including Next's redirect signal, is rethrown on purpose.
 */
export async function run(fn: () => Promise<string | void> | string | void): Promise<ActionState> {
  try {
    const ok = await fn();
    revalidatePath("/", "layout"); // pages read the database per request; this makes the open page show the new state
    return ok ? { ok } : { ok: "Done." };
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    if (err instanceof ZodError) return { error: err.issues[0]?.message ?? "Check the form and try again." };
    throw err;
  }
}

export const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");
