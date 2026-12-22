/**
 * Removes this site's cookies whose names start with any of the given prefixes.
 *
 * A browser only removes a cookie when told the domain it was set on, and does not reveal which that
 * was. Google Analytics and the Meta pixel set theirs for the whole of manasourcegame.com rather than
 * for the exact host, so each cookie is removed from this host and from every domain above it.
 */
export const clearCookies = (prefixes) => {
  const hostParts = window.location.hostname.split('.');
  const domains = hostParts.map((_, i) => hostParts.slice(i).join('.'));

  document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => prefixes.some((prefix) => name.startsWith(prefix)))
    .forEach((name) => {
      const removal = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
      document.cookie = removal;
      domains.forEach((domain) => {
        document.cookie = `${removal}; domain=${domain}`;
      });
    });
};
