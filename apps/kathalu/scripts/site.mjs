// @ts-check
// Settings the owner fills in once. Each is public by nature (it ends up in
// every page or the feed), so it is fine in this public repo; leave one empty
// and the build leaves out what needs it.

export const SITE = {
  // Cloudflare Web Analytics: the token from the dashboard's JS snippet
  // (Analytics & Logs > Web Analytics > kathalu.krishnabuilds.dev). Empty: no
  // visit counts, and the pages load nothing from other sites.
  analytics: "",
  // The WhatsApp Channel's invite link, https://whatsapp.com/channel/…
  whatsapp: "",
  // How to get in touch, shown on the About page: an email address or an
  // https:// link. Empty: the About page says nothing about it.
  contact: "",
};

/** Every problem with the settings, as sentences; empty if none. @param {typeof SITE} site */
export function siteProblems(site) {
  const out = [];
  if (site.analytics && !/^[0-9a-f]{32}$/.test(site.analytics)) out.push("analytics is the 32-letter token from Cloudflare's snippet, not the whole snippet");
  if (site.whatsapp && !/^https:\/\/(www\.)?whatsapp\.com\/channel\/\w+$/.test(site.whatsapp)) out.push("whatsapp is a https://whatsapp.com/channel/… link");
  if (site.contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.contact) && !/^https:\/\/\S+$/.test(site.contact)) out.push("contact is an email address or a https:// link");
  return out;
}
