const ARTICLES = Object.freeze([
  { id: 'reset-password', title: 'Reset your account password', category: 'Account', summary: 'Steps to recover access to your HelpDesk Pro account.', content: 'Use the sign-in page to request assistance from your administrator. Never share your current password or one-time codes with support staff.' },
  { id: 'vpn-troubleshooting', title: 'Troubleshoot VPN connectivity', category: 'Network', summary: 'Collect basic diagnostics when a VPN connection fails.', content: 'Confirm your internet connection, reconnect to the approved VPN profile, and note the exact error and time. Do not disable endpoint security controls.' },
  { id: 'software-installation', title: 'Request approved software', category: 'Software', summary: 'How to request software installation.', content: 'Create a ticket with the software name, business purpose, device identifier, and required-by date. Install only software approved by your organization.' },
  { id: 'device-slow', title: 'Improve a slow workstation', category: 'Hardware', summary: 'Basic checks for a slow or unresponsive workstation.', content: 'Restart the workstation, close unused applications, and note whether the slowdown affects a specific application. Contact support before deleting business data.' },
  { id: 'access-request', title: 'Request access to a system', category: 'Access', summary: 'Information to include in an access request.', content: 'Specify the system, requested role, business justification, manager approval reference, and duration if access is temporary.' }
]);
function searchArticles({ q = '', category = '' } = {}) {
  const term = String(q).trim().toLowerCase();
  const group = String(category).trim().toLowerCase();
  return ARTICLES.filter((article) => {
    const matchesCategory = !group || article.category.toLowerCase() === group;
    const haystack = `${article.title} ${article.summary} ${article.content}`.toLowerCase();
    return matchesCategory && (!term || haystack.includes(term));
  });
}
module.exports = { ARTICLES, searchArticles };
