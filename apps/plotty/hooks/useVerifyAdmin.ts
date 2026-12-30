import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { orpc } from "@/lib/rpc-client";
import { getErrorCode } from "@switch-to-eu/rpc/client";

/**
 * Whether the server accepts this admin token. Only a clear refusal counts as
 * no: with a short network problem the page still works, and the server checks
 * the token again on every change.
 */
export function useVerifyAdmin(pollId: string, adminToken: string) {
  const { mutate } = useMutation(orpc.poll.verifyAdmin.mutationOptions());
  const [refusedToken, setRefusedToken] = useState<string | null>(null);
  const [checkedToken, setCheckedToken] = useState<string | null>(null);

  useEffect(() => {
    if (!adminToken) return;
    mutate(
      { id: pollId, adminToken },
      {
        onError: (error) => {
          if (getErrorCode(error) === "NOT_FOUND") setRefusedToken(adminToken);
        },
        onSettled: () => setCheckedToken(adminToken),
      },
    );
  }, [pollId, adminToken, mutate]);

  return {
    isChecking: Boolean(adminToken) && checkedToken !== adminToken,
    isRefused: !adminToken || refusedToken === adminToken,
  };
}
