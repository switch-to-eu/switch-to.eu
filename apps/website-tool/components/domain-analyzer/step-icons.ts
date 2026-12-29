import { Blocks, Cloud, Globe, Mail, Server } from "lucide-react";

import type { AnalysisStep } from "@/lib/types";

export const STEP_ICONS: Record<AnalysisStep["type"], typeof Globe> = {
  mx_records: Mail,
  domain_registrar: Globe,
  hosting: Server,
  services: Blocks,
  cdn: Cloud,
};
