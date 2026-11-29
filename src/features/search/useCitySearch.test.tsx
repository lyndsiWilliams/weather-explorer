import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { server } from "../../test/server";
import { useCitySearch } from "./useCitySearch";

function createWrapper() {
  // Isolate the query cache; the hook's explicit retry policy still applies.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: 0,
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

async function advanceTimersBy(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe("useCitySearch", () => {
  describe("happy paths", () => {
    it("waits 300 ms before requesting results", async () => {
      //arrange
      vi.useFakeTimers();
      let requestCount = 0;
      let requestedName: string | null = null;

      server.use(
        http.get(
          "https://geocoding-api.open-meteo.com/v1/search",
          ({ request }) => {
            requestCount += 1;
            requestedName = new URL(request.url).searchParams.get("name");

            return HttpResponse.json({
              results: [
                {
                  id: 1,
                  name: "Boston",
                  latitude: 42.36,
                  longitude: -71.06,
                },
              ],
            });
          },
        ),
      );

      //act
      const { result } = renderHook(() => useCitySearch("Boston"), {
        wrapper: createWrapper(),
      });

      await advanceTimersBy(299);
      const requestCountBeforeDebounce = requestCount;
      const isDebouncingBeforeDelay = result.current.isDebouncing;
      await advanceTimersBy(1);
      const isDebouncingAfterDelay = result.current.isDebouncing;

      //assert
      expect(requestCountBeforeDebounce).toBe(0);
      expect(isDebouncingBeforeDelay).toBe(true);
      expect(requestCount).toBe(1);
      expect(requestedName).toBe("Boston");
      expect(isDebouncingAfterDelay).toBe(false);
    });
    it("returns matching cities after the search completes", async () => {
      //arrange
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({
            results: [
              {
                id: 1,
                name: "Boston",
                latitude: 42.36,
                longitude: -71.06,
              },
            ],
          }),
        ),
      );

      //act
      const { result } = renderHook(() => useCitySearch("Boston"), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.results).toHaveLength(1));
      //assert
      expect(result.current.results[0]?.name).toBe("Boston");
    });
  });

  describe("edge cases", () => {
    it("returns an empty result list when the API omits results", async () => {
      //arrange
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({}),
        ),
      );

      //act
      const { result } = renderHook(() => useCitySearch("Nowhere"), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isDebouncing).toBe(false));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      //assert
      expect(result.current.results).toEqual([]);
    });
    it("does not request results for a term shorter than two characters", async () => {
      //arrange
      let requestCount = 0;

      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () => {
          requestCount += 1;
          return HttpResponse.json({});
        }),
      );

      //act
      const { result } = renderHook(() => useCitySearch("B"), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isDebouncing).toBe(false));

      //assert
      expect(requestCount).toBe(0);
    });
    it("cancels the request when the debounced term becomes too short", async () => {
      //arrange
      let requestSignal: AbortSignal | undefined;

      server.use(
        http.get(
          "https://geocoding-api.open-meteo.com/v1/search",
          ({ request }) => {
            requestSignal = request.signal;
            // Keep the request pending so the test can observe its cancellation.
            return new Promise<Response>(() => {});
          },
        ),
      );

      //act
      const { result, rerender } = renderHook(
        ({ term }: { term: string }) => useCitySearch(term),
        {
          initialProps: { term: "Boston" },
          wrapper: createWrapper(),
        },
      );

      await waitFor(() => expect(requestSignal).toBeDefined());

      rerender({ term: "B" });
      await waitFor(() => expect(result.current.isDebouncing).toBe(false));
      const requestAborted = requestSignal?.aborted;

      //assert
      expect(requestAborted).toBe(true);
    });
  });

  describe("error paths", () => {
    it("does not retry a client error", async () => {
      //arrange
      let requestCount = 0;

      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () => {
          requestCount += 1;
          return HttpResponse.json(
            { error: true, reason: "Invalid request" },
            { status: 400 },
          );
        }),
      );

      //act
      const { result } = renderHook(() => useCitySearch("Boston"), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isError).toBe(true));

      //assert
      expect(requestCount).toBe(1);
    });
    it("retries a server error twice", async () => {
      //arrange
      let requestCount = 0;

      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () => {
          requestCount += 1;
          return HttpResponse.json(
            { error: true, reason: "Server error" },
            { status: 500 },
          );
        }),
      );

      //act
      const { result } = renderHook(() => useCitySearch("Boston"), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isError).toBe(true), {
        timeout: 5000,
      });

      //assert
      expect(requestCount).toBe(3);
    });
  });
});
