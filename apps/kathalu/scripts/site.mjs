// @ts-check
// Settings the owner fills in once. Each is public by nature (it ends up in
// a page or the feed), so it is fine in this public repo; leave one empty
// and the build leaves out what needs it.

export const SITE = {
  // The WhatsApp Channel's invite link, https://whatsapp.com/channel/…
  whatsapp: "",
  // How to get in touch, shown on the About page: an email address or an
  // https:// link. Empty: the About page says a way to send a story idea is
  // coming soon. Parked on the plan's backlog.
  contact: "",
};

/** Every problem with the settings, as sentences; empty if none. @param {typeof SITE} site */
export function siteProblems(site) {
  const out = [];
  if (site.whatsapp && !/^https:\/\/(www\.)?whatsapp\.com\/channel\/\w+$/.test(site.whatsapp)) out.push("whatsapp is a https://whatsapp.com/channel/… link");
  if (site.contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.contact) && !/^https:\/\/\S+$/.test(site.contact)) out.push("contact is an email address or a https:// link");
  return out;
}
