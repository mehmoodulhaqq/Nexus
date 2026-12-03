
import type { Metadata } from "next";
import { Sparkles, ShieldCheck } from "lucide-react";

import AIChat from "@/components/ai-chat";

export const metadata: Metadata = {
  title: "AI Assistant",
  description: "Your AI workspace for freelance business tasks.",
};

export default function AIPage() {
  return (
    <div className="page-container flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles size={21} className="text-primary" />
            <h1 className="font-heading text-2xl font-bold text-text-main">
              AI Assistant
            </h1>
          </div>

          <p className="mt-1 text-sm text-text-secondary">
            Get help with proposals, invoices, client communication, and project planning.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <ShieldCheck size={16} className="text-success" />
          Your conversations stay private
        </div>
      </div>

      <p className="text-xs text-text-secondary">
        Guest conversations are stored in this browser. When you sign in,
        your conversations are stored with your account.
      </p>

      <AIChat />
    </div>
  );
}
