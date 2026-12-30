import { z } from "zod";

// Zod tries `new Function` to compile its schemas. The content security policy
// blocks that and reports it. Next runs this file before the code of the page.
z.config({ jitless: true });
