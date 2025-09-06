import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { DatabaseConnection } from '@/types/database';
import { TauriService } from '@/services/tauri';
import { cn } from '@/utils/cn';

interface ConnectionFormProps {
  connection: DatabaseConnection | null;
  onChange: (connection: DatabaseConnection | null) => void;
  label: string;
}

export function ConnectionForm({ connection, onChange, label }: ConnectionFormProps) {
  const [formData, setFormData] = useState<Partial<DatabaseConnection>>(
    connection || {
      id: '',
      name: '',
      driver: 'mssql',
      host: '',
      port: 1433,
      database: '',
      username: '',
      password: '',
      use_windows_auth: true,
    }
  );

  const testConnectionMutation = useMutation({
    mutationFn: (conn: DatabaseConnection) => TauriService.testDatabaseConnection(conn),
  });

  const handleInputChange = (field: keyof DatabaseConnection, value: any) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);
    
    // Update parent if all required fields are filled
    if (updated.id && updated.name && updated.host && updated.database) {
      onChange(updated as DatabaseConnection);
    } else {
      onChange(null);
    }
  };

  const handleTestConnection = async () => {
    if (!connection) return;
    
    try {
      await testConnectionMutation.mutateAsync(connection);
    } catch (error) {
      console.error('Connection test failed:', error);
    }
  };

  const getTestConnectionStatus = () => {
    if (testConnectionMutation.isPending) {
      return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
    }
    
    if (testConnectionMutation.isSuccess) {
      return testConnectionMutation.data ? (
        <CheckCircle className="h-4 w-4 text-green-500" />
      ) : (
        <XCircle className="h-4 w-4 text-red-500" />
      );
    }
    
    if (testConnectionMutation.isError) {
      return <XCircle className="h-4 w-4 text-red-500" />;
    }
    
    return null;
  };

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-card">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Connection Name</label>
          <input
            type="text"
            value={formData.name || ''}
            onChange={(e) => handleInputChange('name', e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background"
            placeholder="My Database"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Driver</label>
          <select
            value={formData.driver || 'mssql'}
            onChange={(e) => handleInputChange('driver', e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background"
          >
            <option value="mssql">MS SQL Server</option>
            <option value="mysql" disabled>MySQL (Coming Soon)</option>
            <option value="postgresql" disabled>PostgreSQL (Coming Soon)</option>
            <option value="sqlite" disabled>SQLite (Coming Soon)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium mb-1">Host</label>
          <input
            type="text"
            value={formData.host || ''}
            onChange={(e) => handleInputChange('host', e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background"
            placeholder="localhost"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Port</label>
          <input
            type="number"
            value={formData.port || 1433}
            onChange={(e) => handleInputChange('port', parseInt(e.target.value) || 1433)}
            className="w-full px-3 py-2 border rounded-md bg-background"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Database</label>
        <input
          type="text"
          value={formData.database || ''}
          onChange={(e) => handleInputChange('database', e.target.value)}
          className="w-full px-3 py-2 border rounded-md bg-background"
          placeholder="MyDatabase"
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id={`windows-auth-${label}`}
          checked={formData.use_windows_auth || false}
          onChange={(e) => handleInputChange('use_windows_auth', e.target.checked)}
          className="rounded"
        />
        <label htmlFor={`windows-auth-${label}`} className="text-sm font-medium">
          Use Windows Authentication
        </label>
      </div>

      {!formData.use_windows_auth && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input
              type="text"
              value={formData.username || ''}
              onChange={(e) => handleInputChange('username', e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              value={formData.password || ''}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={handleTestConnection}
          disabled={!connection || testConnectionMutation.isPending}
          className={cn(
            "px-4 py-2 rounded-md text-sm font-medium transition-colors",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "bg-secondary text-secondary-foreground hover:bg-secondary/80"
          )}
        >
          Test Connection
        </button>
        
        <div className="flex items-center space-x-2">
          {getTestConnectionStatus()}
          {testConnectionMutation.isSuccess && (
            <span className={cn(
              "text-sm",
              testConnectionMutation.data ? "text-green-600" : "text-red-600"
            )}>
              {testConnectionMutation.data ? "Connected" : "Failed"}
            </span>
          )}
          {testConnectionMutation.isError && (
            <span className="text-sm text-red-600">Error</span>
          )}
        </div>
      </div>
    </div>
  );
}
