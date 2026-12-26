import { QueryClientProviderWrapper } from "./providers/query-client";
import { ThemeProvider } from "./providers/theme-provider";
import { RouterProvider } from "./providers/router-provider";
import { SearchProvider } from "@/contexts/SearchContext";
import { NewYearProvider } from "@/features/ano-novo-2027";
import "@/features/ano-novo-2027/new-year.css";

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProviderWrapper>
        <NewYearProvider>
          <SearchProvider>
            <RouterProvider />
          </SearchProvider>
        </NewYearProvider>
      </QueryClientProviderWrapper>
    </ThemeProvider>
  );
}
