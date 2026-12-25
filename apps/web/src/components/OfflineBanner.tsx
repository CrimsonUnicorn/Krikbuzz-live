export function OfflineBanner({
  reconnecting,
  hasScorecard,
  savedAt,
}: {
  reconnecting: boolean;
  hasScorecard: boolean;
  savedAt?: number;
}) {
  const lastUpdate = savedAt === undefined ? undefined : new Date(savedAt);
  return (
    <div className="panel offline-banner" role="status">
      <strong>{reconnecting ? "Reconnecting" : "You’re offline"}</strong>{" "}
      {hasScorecard ? (
        <>
          Showing the last known scorecard.
          {lastUpdate && (
            <>
              {" "}
              Updated{" "}
              <time dateTime={lastUpdate.toISOString()}>{lastUpdate.toLocaleTimeString()}</time>.
            </>
          )}
        </>
      ) : (
        "Open this match online to save its scorecard."
      )}
    </div>
  );
}
