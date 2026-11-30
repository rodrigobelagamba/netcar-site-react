import { QueryClientProviderWrapper } from "./providers/query-client";
import { ThemeProvider } from "./providers/theme-provider";
import { RouterProvider } from "./providers/router-provider";
import { SearchProvider } from "@/contexts/SearchContext";
import { NatalProvider } from "@/features/natal-2026";
import "@/features/natal-2026/natal.css";

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProviderWrapper>
        <NatalProvider>
          <SearchProvider>
            <RouterProvider />
          </SearchProvider>
        </NatalProvider>
      </QueryClientProviderWrapper>
    </ThemeProvider>
  );
}
