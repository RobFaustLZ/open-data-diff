import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Minus, Edit } from 'lucide-react';
import { ComparisonResult, SchemaDifference, DataDifference } from '@/types/database';
import { cn } from '@/utils/cn';

interface ComparisonViewProps {
  result: ComparisonResult;
}

export function ComparisonView({ result }: ComparisonViewProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['schema', 'data']));

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const getDifferenceIcon = (type: string) => {
    switch (type) {
      case 'added':
        return <Plus className="h-4 w-4 text-green-600" />;
      case 'removed':
        return <Minus className="h-4 w-4 text-red-600" />;
      case 'modified':
        return <Edit className="h-4 w-4 text-yellow-600" />;
      default:
        return null;
    }
  };

  const getDifferenceColor = (type: string) => {
    switch (type) {
      case 'added':
        return 'bg-green-50 border-green-200';
      case 'removed':
        return 'bg-red-50 border-red-200';
      case 'modified':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const groupDifferencesByType = (differences: SchemaDifference[]) => {
    return differences.reduce((acc, diff) => {
      if (!acc[diff.object_type]) {
        acc[diff.object_type] = [];
      }
      acc[diff.object_type].push(diff);
      return acc;
    }, {} as Record<string, SchemaDifference[]>);
  };

  const schemaDifferencesByType = groupDifferencesByType(result.schema_differences);

  return (
    <div className="space-y-6">
      <div className="bg-card border rounded-lg">
        <div 
          className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50"
          onClick={() => toggleSection('schema')}
        >
          <div className="flex items-center space-x-2">
            {expandedSections.has('schema') ? (
              <ChevronDown className="h-5 w-5" />
            ) : (
              <ChevronRight className="h-5 w-5" />
            )}
            <h3 className="text-lg font-semibold">Schema Differences</h3>
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-sm">
              {result.schema_differences.length}
            </span>
          </div>
        </div>

        {expandedSections.has('schema') && (
          <div className="px-4 pb-4">
            {result.schema_differences.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No schema differences found
              </p>
            ) : (
              <div className="space-y-4">
                {Object.entries(schemaDifferencesByType).map(([objectType, differences]) => (
                  <div key={objectType} className="space-y-2">
                    <h4 className="font-medium text-sm uppercase tracking-wide text-muted-foreground">
                      {objectType}s ({differences.length})
                    </h4>
                    <div className="space-y-2">
                      {differences.map((diff, index) => (
                        <div
                          key={index}
                          className={cn(
                            'p-3 rounded-md border',
                            getDifferenceColor(diff.difference_type)
                          )}
                        >
                          <div className="flex items-start space-x-3">
                            {getDifferenceIcon(diff.difference_type)}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-sm">
                                  {diff.object_name}
                                </span>
                                <span className={cn(
                                  'px-2 py-1 rounded-full text-xs font-medium',
                                  diff.difference_type === 'added' && 'bg-green-100 text-green-800',
                                  diff.difference_type === 'removed' && 'bg-red-100 text-red-800',
                                  diff.difference_type === 'modified' && 'bg-yellow-100 text-yellow-800'
                                )}>
                                  {diff.difference_type}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">
                                {diff.details}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-card border rounded-lg">
        <div 
          className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50"
          onClick={() => toggleSection('data')}
        >
          <div className="flex items-center space-x-2">
            {expandedSections.has('data') ? (
              <ChevronDown className="h-5 w-5" />
            ) : (
              <ChevronRight className="h-5 w-5" />
            )}
            <h3 className="text-lg font-semibold">Data Differences</h3>
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-sm">
              {result.data_differences.length}
            </span>
          </div>
        </div>

        {expandedSections.has('data') && (
          <div className="px-4 pb-4">
            {result.data_differences.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No data differences found
              </p>
            ) : (
              <div className="space-y-2">
                {result.data_differences.map((diff, index) => (
                  <div
                    key={index}
                    className="p-3 rounded-md border bg-blue-50 border-blue-200"
                  >
                    <div className="flex items-start space-x-3">
                      <Edit className="h-4 w-4 text-blue-600 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-sm">
                            {diff.table_name}
                          </span>
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {diff.difference_type}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {diff.details}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
