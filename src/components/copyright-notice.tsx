"use client";

import { useEffect, useState } from "react";

export function CopyrightNotice() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setYear(new Date().getFullYear());
    });
  }, []);

  return <p className="text-[10px] text-[#A19EAE]">{year ? `© ${year} Nexus` : "© Nexus"}</p>;
}
