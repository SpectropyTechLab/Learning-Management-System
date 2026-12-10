const errorMessage = (reason) => (
  reason instanceof Error ? reason.message : 'Unknown error'
);

export const checkHealthDependencies = async ({ database, storage }) => {
  const [databaseResult, storageResult] = await Promise.allSettled([
    database(),
    storage(),
  ]);
  const databaseOk = databaseResult.status === 'fulfilled';
  const storageOk = storageResult.status === 'fulfilled';
  const errors = [];

  if (!databaseOk) errors.push(`Database: ${errorMessage(databaseResult.reason)}`);
  if (!storageOk) errors.push(`Supabase: ${errorMessage(storageResult.reason)}`);

  return {
    healthy: databaseOk && storageOk,
    database: databaseOk ? 'ok' : 'down',
    supabase: storageOk ? 'ok' : 'down',
    error: errors.join('; '),
  };
};
