import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { Card } from "../Card";
import { ErrorState } from "../ErrorState";
import { Skeleton } from "../Skeleton";
import { PostCard } from "../sections/PostCard";
import { LegalLayout } from "../layout/LegalLayout";
import { useAuthStore } from "@/lib/stores/authStore";
import { useOnline } from "@/lib/hooks/useOnline";
import { fetchPublicPost } from "@/lib/api/posts";
import { fetchCard } from "@/lib/api/cards";
import { ApiError } from "@/lib/api/client";
import { formatLikeCount } from "@/lib/utils/formatLikeCount";
import type { ShareTarget } from "@/lib/utils/shareLinks";

export function SharedContentPage({ target }: { target: ShareTarget | null }) {
  return (
    <LegalLayout
      title="Comunidade Cristã"
      subtitle="Estudo e comunhão entre irmãos"
    >
      {!target ? (
        <ErrorState
          title="Ligação inválida"
          description="Esta ligação não identifica uma partilha ou um ensinamento."
        />
      ) : "post" in target ? (
        <SharedPost key={target.post} id={target.post} />
      ) : (
        <SharedTeaching key={target.teaching} slug={target.teaching} />
      )}
      <CommunityLink />
    </LegalLayout>
  );
}

function CommunityLink() {
  const authenticated = useAuthStore((s) => s.status === "authenticated");
  return authenticated ? (
    <Link to="/explore" className="underline">
      Ir à comunhão
    </Link>
  ) : (
    <div className="flex flex-col gap-2">
      <p>Inicia sessão para participar na comunhão dos irmãos.</p>
      <Link to="/login" className="underline">
        Iniciar sessão
      </Link>
      <Link to="/register" className="underline">
        Criar conta
      </Link>
    </div>
  );
}

function Unavailable({ error, retry }: { error: unknown; retry: () => void }) {
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <ErrorState
      title={missing ? "Conteúdo indisponível" : "Não foi possível carregar"}
      description={
        missing
          ? "A publicação ou o ensinamento não está disponível."
          : "É necessária uma ligação para verificar a disponibilidade do conteúdo."
      }
      onRetry={retry}
    />
  );
}

function SharedPost({ id }: { id: string }) {
  const online = useOnline();
  const authenticated = useAuthStore((s) => s.status === "authenticated");
  const query = useQuery({
    queryKey: ["shared-public-post", id],
    queryFn: ({ signal }) => fetchPublicPost(id, signal),
    enabled: online,
    networkMode: "always",
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
  if (!online)
    return (
      <Unavailable
        error={null}
        retry={() => {
          if (navigator.onLine) void query.refetch();
        }}
      />
    );
  if (query.isFetching || query.isPending)
    return <Skeleton className="h-40 w-full" />;
  if (query.isError || !query.data)
    return (
      <Unavailable error={query.error} retry={() => void query.refetch()} />
    );
  const post = query.data;
  return (
    <div className="flex flex-col gap-3">
      <PostCard post={post} readOnly />
      <div className="flex items-center gap-2 text-[length:var(--fs-sm)]">
        <Heart size={16} aria-hidden /> {formatLikeCount(post.likesCount)} Améns
      </div>
      {authenticated && post.gospelCardSlug && (
        <Link
          to="/gospel/$slug"
          params={{ slug: post.gospelCardSlug }}
          className="underline"
        >
          Estudar o ensinamento relacionado
        </Link>
      )}
    </div>
  );
}

function SharedTeaching({ slug }: { slug: string }) {
  const online = useOnline();
  const authenticated = useAuthStore((s) => s.status === "authenticated");
  const query = useQuery({
    queryKey: ["shared-public-teaching", slug],
    queryFn: ({ signal }) => fetchCard(slug, signal),
    enabled: online,
    networkMode: "always",
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  if (!online)
    return (
      <Unavailable
        error={null}
        retry={() => {
          if (navigator.onLine) void query.refetch();
        }}
      />
    );
  if (query.isFetching || query.isPending)
    return <Skeleton className="h-40 w-full" />;
  if (query.isError || !query.data)
    return (
      <Unavailable error={query.error} retry={() => void query.refetch()} />
    );
  const card = query.data;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-serif text-[length:var(--fs-2xl)]">{card.title}</h2>
      <p className="font-medium">{card.gospelReference}</p>
      <p>{card.summary}</p>
      <h3 className="font-semibold">Leia os versículos</h3>
      {card.otReferences.length > 0 && (
        <p>Antigo Testamento: {card.otReferences.join("; ")}</p>
      )}
      {card.ntReferences.length > 0 && (
        <p>Novo Testamento: {card.ntReferences.join("; ")}</p>
      )}
      {authenticated && (
        <Link to="/gospel/$slug" params={{ slug }} className="underline">
          Estudar este ensinamento
        </Link>
      )}
    </Card>
  );
}
