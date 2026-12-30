export type ShareTarget = { post: string } | { teaching: string };

/** Apenas a origem do frontend e o identificador público; nunca a URL da sessão. */
export function shareUrl(target: ShareTarget): string {
  const url = new URL("/share", window.location.origin);
  if ("post" in target) url.searchParams.set("post", target.post);
  else url.searchParams.set("teaching", target.teaching);
  return url.href;
}

export function shareDestinations(url: string) {
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}`,
  };
}
