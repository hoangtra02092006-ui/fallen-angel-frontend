import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import "@fa/ui/styles.css";
import "./app/app.css";
import { ApiError } from "./api";
import { router } from "./app/router";
import { SESSION_KEY } from "./app/session";

// Hết phiên (401) ở bất kỳ request nào → xóa phiên, khung sẽ đưa về N00.
const onError = (e: unknown) => {
  if (e instanceof ApiError && e.code === "UNAUTHENTICATED") queryClient.setQueryData(SESSION_KEY, null);
};
const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 10_000 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
