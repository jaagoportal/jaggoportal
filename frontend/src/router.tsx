import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// No React Query: no page uses it, and dropping the provider keeps it out of
// the JavaScript every page downloads. Data is fetched with services/api.js.
export const getRouter = () => {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
