const CHANNELS = Object.freeze(['email', 'inApp', 'sms']);
function resolveNotificationChannels(preferences = {}, eventType) {
  const event = preferences.events && preferences.events[eventType] || {};
  const defaults = preferences.defaults || {};
  return CHANNELS.filter((channel) => {
    const enabled = event[channel] !== undefined ? event[channel] : defaults[channel];
    return enabled === true;
  });
}
function canNotify(preferences, eventType, channel) {
  if (!CHANNELS.includes(channel)) return false;
  return resolveNotificationChannels(preferences, eventType).includes(channel);
}
module.exports = { CHANNELS, resolveNotificationChannels, canNotify };