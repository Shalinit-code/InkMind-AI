const LEGACY_DATABASE_NAME = 'inkmind-history';

export function clearLegacyRecognitionDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(LEGACY_DATABASE_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other InkMind AI tabs before clearing old scans.'));
  });
}