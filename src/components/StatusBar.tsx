import { Circle } from 'lucide-react';
import { SidecarStatus } from '@/types/database';
import { cn } from '@/utils/cn';

interface StatusBarProps {
  sidecarStatus?: SidecarStatus;
}

export function StatusBar({ sidecarStatus }: StatusBarProps) {
  const getStatusInfo = (status?: SidecarStatus) => {
    if (!status) {
      return { text: 'Unknown', color: 'text-gray-500', bgColor: 'bg-gray-500' };
    }

    if (status === 'Running') {
      return { text: 'Running', color: 'text-green-600', bgColor: 'bg-green-500' };
    }

    if (status === 'Starting') {
      return { text: 'Starting', color: 'text-yellow-600', bgColor: 'bg-yellow-500' };
    }

    if (status === 'Stopped') {
      return { text: 'Stopped', color: 'text-red-600', bgColor: 'bg-red-500' };
    }

    if (typeof status === 'object' && 'Error' in status) {
      return { text: `Error: ${status.Error}`, color: 'text-red-600', bgColor: 'bg-red-500' };
    }

    return { text: 'Unknown', color: 'text-gray-500', bgColor: 'bg-gray-500' };
  };

  const statusInfo = getStatusInfo(sidecarStatus);

  return (
    <footer className="border-t bg-card px-4 py-2">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Circle className={cn('h-3 w-3 fill-current', statusInfo.bgColor)} />
          <span className={cn('text-sm font-medium', statusInfo.color)}>
            Sidecar: {statusInfo.text}
          </span>
        </div>
        
        <div className="text-xs text-muted-foreground">
          Open Data Diff v0.1.0
        </div>
      </div>
    </footer>
  );
}
