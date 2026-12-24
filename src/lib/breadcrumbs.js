/**
 * Normalize breadcrumb items from either shape used on this site:
 * hybrid {label, href} or SEO {name, url} (generateBreadcrumbs / MetaTags,
 * absolute site URLs included). Returns [{label, href}] with site-absolute
 * URLs made root-relative so they route via <Link>, label-less items dropped.
 */
export const normalizeBreadcrumbItems = (items) =>
  (Array.isArray(items) ? items : [])
    .map((item) => {
      if (!item) return null;
      const label = item.label ?? item.name ?? item.title;
      if (!label) return null;
      let href = item.href ?? item.url ?? item.to;
      if (typeof href === 'string') {
        href = href.replace(/^https:\/\/dataengineerhub\.blog(?=\/|$)/, '') || '/';
      }
      return { label, href };
    })
    .filter(Boolean);

