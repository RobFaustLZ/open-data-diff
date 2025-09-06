import { Database } from 'lucide-react';

export function Header() {
  return (
    <header className="border-b bg-card">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center space-x-3">
          <Database className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Open Data Diff</h1>
            <p className="text-sm text-muted-foreground">Database comparison tool</p>
          </div>
        </div>
      </div>
    </header>
  );
}
