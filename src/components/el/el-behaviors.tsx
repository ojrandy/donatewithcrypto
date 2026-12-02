"use client";

// Live's inline scripts for the Elementor pages (T-035, D-19), ported to effects that attach to the
// server-rendered live markup. Same validation, messages and status classes as live; the forms submit
// to our server actions (F-03, F-04) instead of WordPress admin-ajax.
import { useEffect } from "react";
import { submitApplication, submitContact } from "@/app/actions";

const SUPPORT = "info@donatewithcrypto.co";
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

/** /faq/: accordion (each item toggles on its own) + search that opens matches. */
export function FaqBehavior() {
  useEffect(() => {
    const setOpen = (item: Element, open: boolean) => {
      item.classList.toggle("dcq-open", open);
      item.querySelector(".dcq-q")?.setAttribute("aria-expanded", open ? "true" : "false");
    };
    const onClick = (e: MouseEvent) => {
      const q = (e.target as Element | null)?.closest?.(".dcq-q");
      const item = q?.closest(".dcq-item");
      if (item) setOpen(item, !item.classList.contains("dcq-open"));
    };
    document.addEventListener("click", onClick);
    const search = byId<HTMLInputElement>("dcqSearch");
    const empty = byId("dcqEmpty");
    const status = byId("dcqSearchStatus");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onInput = () => {
      const term = (search?.value ?? "").trim().toLowerCase();
      let visible = 0;
      document.querySelectorAll<HTMLElement>(".dcq-cat").forEach((cat) => {
        let catVisible = 0;
        cat.querySelectorAll(".dcq-item").forEach((item) => {
          const match = term === "" || (item.textContent ?? "").toLowerCase().includes(term);
          item.classList.toggle("dcq-hidden", !match);
          if (match) {
            catVisible++;
            visible++;
          }
          if (term !== "" && match) setOpen(item, true);
          if (term === "") setOpen(item, false);
        });
        cat.style.display = catVisible === 0 ? "none" : "";
      });
      if (empty) empty.style.display = visible === 0 ? "block" : "none";
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (status)
          status.textContent =
            term === "" ? "" : visible === 0 ? "No questions match." : `${visible} ${visible === 1 ? "question matches." : "questions match."}`;
      }, 400);
    };
    search?.addEventListener("input", onInput);
    return () => {
      document.removeEventListener("click", onClick);
      search?.removeEventListener("input", onInput);
      clearTimeout(timer);
    };
  }, []);
  return null;
}

function statusOf(el: HTMLElement | null, prefix: string) {
  return (msg: string, ok: boolean) => {
    if (!el) return;
    el.className = `${prefix}-status ${ok ? `${prefix}-ok` : `${prefix}-err`}`;
    el.setAttribute("role", ok ? "status" : "alert");
    el.textContent = msg;
  };
}

/** /contact/: live's form script; submits to submitContact. */
export function ContactBehavior() {
  useEffect(() => {
    const form = byId<HTMLFormElement>("dcyContactForm");
    const btn = byId<HTMLButtonElement>("dcySubmitBtn");
    const statusEl = byId("dcyStatus");
    if (!form || !btn) return;
    const show = statusOf(statusEl, "dcy");
    const category = byId<HTMLSelectElement>("dcyCategory");
    const hint = byId("dcyApplyHint");
    const onChange = () => {
      if (hint && category) hint.style.display = category.value === "Apply as a cause" ? "block" : "none";
    };
    category?.addEventListener("change", onChange);
    const GENERIC = `Something went wrong sending that. Please email us directly at ${SUPPORT}.`;
    const onSubmit = async (e: SubmitEvent) => {
      e.preventDefault();
      const nameEl = byId<HTMLInputElement>("dcyName")!;
      const emailEl = byId<HTMLInputElement>("dcyEmail")!;
      const messageEl = byId<HTMLTextAreaElement>("dcyMessage")!;
      const [name, email, message] = [nameEl.value.trim(), emailEl.value.trim(), messageEl.value.trim()];
      [nameEl, emailEl, messageEl].forEach((el) => el.removeAttribute("aria-invalid"));
      if (!name || !email || !message) {
        for (const [el, v] of [[nameEl, name], [emailEl, email], [messageEl, message]] as const) if (!v) el.setAttribute("aria-invalid", "true");
        show("Please fill in your name, email, and a message.", false);
        (!name ? nameEl : !email ? emailEl : messageEl).focus();
        return;
      }
      if (!emailEl.checkValidity()) {
        emailEl.setAttribute("aria-invalid", "true");
        show("Please enter a valid email address.", false);
        emailEl.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = "Sending…";
      if (statusEl) {
        statusEl.className = "dcy-status";
        statusEl.textContent = "";
      }
      const fd = new FormData();
      fd.append("name", name);
      fd.append("email", email);
      fd.append("topic", category?.value ?? "General question");
      fd.append("message", message);
      fd.append("website", byId<HTMLInputElement>("dcyHp")?.value ?? ""); // honeypot
      try {
        const res = await submitContact(null, fd);
        if (res.ok) {
          show("Thanks — we've got your message and will reply within 1–2 business days.", true);
          form.reset();
          if (hint) hint.style.display = "none";
        } else show(res.error || GENERIC, false);
      } catch {
        show(GENERIC, false);
      } finally {
        btn.disabled = false;
        btn.textContent = "Send message";
      }
    };
    form.addEventListener("submit", onSubmit);
    return () => {
      form.removeEventListener("submit", onSubmit);
      category?.removeEventListener("change", onChange);
    };
  }, []);
  return null;
}

/** /for-nonprofits/: live's application script; submits to submitApplication. */
export function ApplyBehavior() {
  useEffect(() => {
    const form = byId<HTMLFormElement>("dcnApplyForm");
    const btn = byId<HTMLButtonElement>("dcnSubmitBtn");
    const statusEl = byId("dcnStatus");
    if (!form || !btn) return;
    const show = statusOf(statusEl, "dcn");
    const GENERIC = `Something went wrong submitting that. Please email us directly at ${SUPPORT}.`;
    const val = (id: string) => byId<HTMLInputElement>(id)?.value.trim() ?? "";
    const onSubmit = async (e: SubmitEvent) => {
      e.preventDefault();
      let firstMissing: HTMLElement | null = null;
      for (const id of ["dcnOrgName", "dcnCountry", "dcnContactName", "dcnContactEmail", "dcnDescription"]) {
        const el = byId<HTMLInputElement>(id)!;
        if (!el.value.trim()) {
          el.setAttribute("aria-invalid", "true");
          firstMissing ??= el;
        } else el.removeAttribute("aria-invalid");
      }
      if (firstMissing) {
        show("Please fill in all required fields.", false);
        firstMissing.focus();
        return;
      }
      const emailEl = byId<HTMLInputElement>("dcnContactEmail")!;
      if (!emailEl.checkValidity()) {
        emailEl.setAttribute("aria-invalid", "true");
        show("Please enter a valid email address.", false);
        emailEl.focus();
        return;
      }
      const websiteEl = byId<HTMLInputElement>("dcnWebsite")!;
      if (websiteEl.value.trim() && !websiteEl.checkValidity()) {
        websiteEl.setAttribute("aria-invalid", "true");
        show("Please enter the website as a full address, starting with https://", false);
        websiteEl.focus();
        return;
      }
      websiteEl.removeAttribute("aria-invalid");
      btn.disabled = true;
      btn.textContent = "Submitting…";
      if (statusEl) {
        statusEl.className = "dcn-status";
        statusEl.textContent = "";
      }
      const fd = new FormData();
      fd.append("orgName", val("dcnOrgName"));
      fd.append("country", val("dcnCountry"));
      fd.append("registration", val("dcnRegNumber"));
      fd.append("website", val("dcnWebsite"));
      fd.append("category", byId<HTMLSelectElement>("dcnCategory")?.value ?? "");
      fd.append("contactName", val("dcnContactName"));
      fd.append("email", val("dcnContactEmail"));
      fd.append("description", val("dcnDescription"));
      fd.append("company", byId<HTMLInputElement>("dcnHp")?.value ?? ""); // honeypot
      try {
        const res = await submitApplication(null, fd);
        if (res.ok) {
          show("Thanks — we've received your application and will follow up within two to three weeks.", true);
          form.reset();
        } else show(res.error || GENERIC, false);
      } catch {
        show(GENERIC, false);
      } finally {
        btn.disabled = false;
        btn.textContent = "Submit application";
      }
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, []);
  return null;
}
