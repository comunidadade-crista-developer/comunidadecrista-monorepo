import { createFileRoute } from "@tanstack/react-router";
import { SharedContentPage } from "@/components/share/SharedContentPage";
import { CardSlug, PostIdParams } from "@comunidade/shared";

export const Route = createFileRoute("/share")({
  validateSearch: (search: Record<string, unknown>) => ({
    post: typeof search.post === "string" ? search.post : undefined,
    teaching: typeof search.teaching === "string" ? search.teaching : undefined,
    invalid:
      (search.post !== undefined && typeof search.post !== "string") ||
      (search.teaching !== undefined && typeof search.teaching !== "string"),
  }),
  component: SharePage,
});

function SharePage() {
  const { post, teaching, invalid } = Route.useSearch();
  const target =
    !invalid &&
    post !== undefined &&
    teaching === undefined &&
    PostIdParams.safeParse({ id: post }).success
      ? { post: post.toLowerCase() }
      : !invalid &&
          teaching !== undefined &&
          post === undefined &&
          CardSlug.safeParse(teaching).success
        ? { teaching }
        : null;
  return <SharedContentPage target={target} />;
}
