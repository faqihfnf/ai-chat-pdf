import { createAuthClient } from "better-auth/react";
import { magicLinkClient } from "better-auth/client/plugins";

// Same-origin client: requests go to /api/auth on the current host.
export const authClient = createAuthClient({
  plugins: [magicLinkClient()],
});
