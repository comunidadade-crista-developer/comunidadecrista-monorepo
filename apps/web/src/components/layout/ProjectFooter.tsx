import { Link } from "@tanstack/react-router";
import { Facebook, Github, Youtube } from "lucide-react";
import { FACEBOOK_URL, GITHUB_URL, YOUTUBE_URL } from "@/lib/constants";
import { AuthorCredit } from "./AuthorCredit";

const socialLinks = [
  { name: "GitHub", href: GITHUB_URL, Icon: Github },
  { name: "Facebook", href: FACEBOOK_URL, Icon: Facebook },
  { name: "YouTube", href: YOUTUBE_URL, Icon: Youtube },
];

export function ProjectFooter({
  contribution = false,
}: {
  contribution?: boolean;
}) {
  return (
    <footer className="flex flex-col gap-3 border-t border-[color:var(--color-border)] py-4 text-[length:var(--fs-sm)]">
      <nav
        aria-label="Informações do projecto"
        className="flex flex-wrap gap-x-4"
      >
        <Link className="inline-flex min-h-11 items-center" to="/terms">
          Termos
        </Link>
        <Link className="inline-flex min-h-11 items-center" to="/privacy">
          Privacidade
        </Link>
        <Link className="inline-flex min-h-11 items-center" to="/about">
          Sobre
        </Link>
        {contribution && (
          <Link className="inline-flex min-h-11 items-center" to="/support">
            Suporte
          </Link>
        )}
      </nav>
      {contribution && (
        <div className="flex flex-col gap-1">
          <nav
            aria-label="Redes sociais do projecto"
            className="flex flex-wrap gap-x-5 gap-y-1"
          >
            {socialLinks.map(
              ({ name, href, Icon }) =>
                href && (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${name} (abre num novo separador)`}
                    className="inline-flex min-h-11 items-center gap-2 underline"
                  >
                    <Icon size={20} aria-hidden /> {name}
                  </a>
                ),
            )}
          </nav>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            Estas ligações abrem num novo separador e requerem Internet.
          </p>
        </div>
      )}
      <p className="text-center text-[color:var(--color-text-muted)]">
        <AuthorCredit />
      </p>
    </footer>
  );
}
