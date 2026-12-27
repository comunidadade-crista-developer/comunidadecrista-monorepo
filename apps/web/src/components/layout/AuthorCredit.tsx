import { APP_AUTHOR } from "@/lib/constants";

function authorUrl(): string | undefined {
  try {
    const url = new URL(import.meta.env.VITE_GEKKO_DREAMERS_URL ?? "");
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    // Configuração opcional: conservar o texto quando não existe URL válida.
  }
  return undefined;
}

export function AuthorCredit() {
  const href = authorUrl();
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-inherit cursor-pointer hover:underline focus-visible:underline"
      aria-label={`Por ${APP_AUTHOR} (abre numa nova aba)`}
    >
      Por {APP_AUTHOR}
    </a>
  ) : (
    <>Por {APP_AUTHOR}</>
  );
}
