export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse py-2">
      <div
        className="h-8 w-48 rounded-xl"
        style={{ backgroundColor: 'var(--surface-secondary)' }}
      />
      <div
        className="h-32 w-full rounded-2xl"
        style={{ backgroundColor: 'var(--surface-secondary)' }}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          className="h-28 rounded-2xl"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
        <div
          className="h-28 rounded-2xl"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
      </div>
    </div>
  );
}