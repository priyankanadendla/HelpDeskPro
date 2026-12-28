const RESPONSES = Object.freeze([
  { id: 'need-details', title: 'Request more details', category: 'General', body: 'Thanks for contacting the service desk. Please share the exact error message, the steps that led to it, and a screenshot if available.' },
  { id: 'being-investigated', title: 'Under investigation', category: 'Status', body: 'We are investigating this issue and will add an update as soon as we have more information.' },
  { id: 'workaround', title: 'Workaround available', category: 'Status', body: 'A temporary workaround is available. Please try the suggested steps and let us know whether the issue is resolved.' },
  { id: 'resolved-confirm', title: 'Confirm resolution', category: 'Resolution', body: 'The reported issue appears to be resolved. Please confirm that everything is working as expected so we can close the ticket.' },
  { id: 'access-approved', title: 'Access granted', category: 'Access', body: 'The requested access has been granted. Please sign out and sign in again before retrying.' },
  { id: 'maintenance-window', title: 'Maintenance notice', category: 'Maintenance', body: 'The service is undergoing planned maintenance. Please retry after the maintenance window and share any remaining errors.' }
]);
function listCannedResponses(category) {
  return category ? RESPONSES.filter((item) => item.category.toLowerCase() === String(category).toLowerCase()) : [...RESPONSES];
}
module.exports = { RESPONSES, listCannedResponses };
