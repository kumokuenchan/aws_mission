export function GeneratingOverlay() {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-gray-600 text-lg">Generating your mission...</p>
      <p className="text-gray-400 text-sm">This takes 10-30 seconds</p>
    </div>
  );
}
