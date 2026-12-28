function checkDatabaseReady(database) {
  try {
    database.prepare('SELECT 1 AS ready').get();
    return { ready: true };
  } catch {
    return { ready: false };
  }
}
module.exports = { checkDatabaseReady };
