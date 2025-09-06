import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TauriService } from '@/services/tauri';
import { DatabaseConnection, ComparisonResult } from '@/types/database';
import { ConnectionForm } from '@/components/ConnectionForm';
import { ComparisonView } from '@/components/ComparisonView';
import { StatusBar } from '@/components/StatusBar';
import { Header } from '@/components/Header';

function App() {
  const [sourceConnection, setSourceConnection] = useState<DatabaseConnection | null>(null);
  const [targetConnection, setTargetConnection] = useState<DatabaseConnection | null>(null);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Query sidecar status
  const { data: sidecarStatus } = useQuery({
    queryKey: ['sidecar-status'],
    queryFn: TauriService.getSidecarStatus,
    refetchInterval: 2000,
  });

  const handleCompare = async () => {
    if (!sourceConnection || !targetConnection) {
      return;
    }

    setIsComparing(true);
    try {
      const result = await TauriService.compareDatabases(sourceConnection, targetConnection);
      setComparisonResult(result);
    } catch (error) {
      console.error('Comparison failed:', error);
      // TODO: Show error toast
    } finally {
      setIsComparing(false);
    }
  };

  const canCompare = sourceConnection && targetConnection && !isComparing;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Source Database</h2>
            <ConnectionForm
              connection={sourceConnection}
              onChange={setSourceConnection}
              label="Source"
            />
          </div>
          
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Target Database</h2>
            <ConnectionForm
              connection={targetConnection}
              onChange={setTargetConnection}
              label="Target"
            />
          </div>
        </div>

        <div className="flex justify-center mb-6">
          <button
            onClick={handleCompare}
            disabled={!canCompare}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors"
          >
            {isComparing ? 'Comparing...' : 'Compare Databases'}
          </button>
        </div>

        {comparisonResult && (
          <ComparisonView result={comparisonResult} />
        )}
      </main>

      <StatusBar sidecarStatus={sidecarStatus} />
    </div>
  );
}

export default App;
