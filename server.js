require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { loadConfig } = require('./src/config');
const { securityHeaders, createCorsOptions } = require('./src/security');
const { requestLogger } = require('./src/requestLogger');

const config = loadConfig();
const db = require('./src/database');
const { checkDatabaseReady } = require('./src/readiness');

const authRoutes = require('./src/routes/auth');
const appRoutes = require('./src/routes/app');
const app = express();

app.disable('x-powered-by');
app.use(requestLogger());
app.use(securityHeaders);
app.use(cors(createCorsOptions(config.allowedOrigins)));
app.use(express.json({ limit: config.jsonLimit }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/ready', (req, res) => {
  const result = checkDatabaseReady(db);
  return res.status(result.ready ? 200 : 503).json({ status: result.ready ? 'ready' : 'unavailable', requestId: req.requestId });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'HelpDesk Pro API',
    environment: config.environment,
    requestId: req.requestId
  });
});

app.use('/api/auth', authRoutes);
app.use('/api', appRoutes);
app.use('/api', require('./src/routes/notificationPreferences'));
app.use('/api', require('./src/routes/knowledgeFeedback'));
app.use('/api', require('./src/routes/ticketWatchers'));
app.use('/api', require('./src/routes/savedTicketFilters'));
app.use('/api', require('./src/routes/ticketRatings'));
app.use('/api', require('./src/routes/ticketTags'));
app.use('/api', require('./src/routes/agentWorkload'));
app.use('/api', require('./src/routes/internalNotes'));
app.use('/api', require('./src/routes/personalExport'));
app.use('/api', require('./src/routes/notificationBulk'));
app.use('/api', require('./src/routes/reopenRequests'));
app.use('/api', require('./src/routes/knowledgeAnalytics'));
app.use('/api', require('./src/routes/ticketSlaDetails'));
app.use('/api', require('./src/routes/auditFilters'));
app.use('/api', require('./src/routes/serviceMetrics'));
app.use('/api', require('./src/routes/relatedTickets'));
app.use('/api', require('./src/routes/contactPreferences'));
app.use('/api', require('./src/routes/ticketEscalations'));
app.use('/api', require('./src/routes/slaPauseResume'));
app.use('/api', require('./src/routes/supportQueue'));
app.use('/api', require('./src/routes/serviceAnnouncements'));
app.use('/api', require('./src/routes/customerDashboard'));
app.use('/api', require('./src/routes/supportTimeReport'));
app.use('/api', require('./src/routes/ticketChecklists'));
app.use('/api', require('./src/routes/shiftHandoff'));
app.use('/api', require('./src/routes/knowledgeSearchInsights'));
app.use('/api', require('./src/routes/knowledgeBookmarks'));
app.use('/api', require('./src/routes/ticketTimeEntries'));
app.use('/api', require('./src/routes/agentAvailability'));
app.use('/api', require('./src/routes/ticketTemplates'));
app.use('/api', require('./src/routes/agentSkills'));
app.use('/api', require('./src/routes/serviceCatalog'));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('[http] Unhandled request error', {
    requestId: req.requestId,
    message: err.message
  });
  res.status(err.status || 500).json({
    error: err.status && err.status < 500 ? err.message : 'Unexpected server error.',
    requestId: req.requestId
  });
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`HelpDesk Pro running at http://localhost:${config.port}`);
  });
}

module.exports = app;
