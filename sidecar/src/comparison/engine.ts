import { DatabaseManager } from '../database/manager.js';
import { DatabaseConnection } from '../utils/validation.js';
import { DatabaseSchema, TableSchema, ColumnSchema } from '../database/types.js';
import { logger } from '../utils/logger.js';

export interface ComparisonResult {
  schema_differences: SchemaDifference[];
  data_differences: DataDifference[];
}

export interface SchemaDifference {
  object_type: string;
  object_name: string;
  difference_type: 'added' | 'removed' | 'modified';
  details: string;
}

export interface DataDifference {
  table_name: string;
  difference_type: 'row_count' | 'data_mismatch';
  details: string;
}

export class ComparisonEngine {
  constructor(private databaseManager: DatabaseManager) {}

  async compare(source: DatabaseConnection, target: DatabaseConnection): Promise<ComparisonResult> {
    try {
      logger.info(`Starting comparison between ${source.name} and ${target.name}`);

      // Get schemas from both databases
      const [sourceSchema, targetSchema] = await Promise.all([
        this.databaseManager.getSchema(source),
        this.databaseManager.getSchema(target),
      ]);

      // Compare schemas
      const schemaDifferences = this.compareSchemas(sourceSchema, targetSchema);

      // Compare data (basic row counts for now)
      const dataDifferences = await this.compareData(source, target, sourceSchema, targetSchema);

      return {
        schema_differences: schemaDifferences,
        data_differences: dataDifferences,
      };
    } catch (error) {
      logger.error('Database comparison failed:', error);
      throw error;
    }
  }

  private compareSchemas(source: DatabaseSchema, target: DatabaseSchema): SchemaDifference[] {
    const differences: SchemaDifference[] = [];

    // Compare tables
    differences.push(...this.compareTables(source.tables, target.tables));

    // Compare views
    differences.push(...this.compareViews(source.views, target.views));

    // Compare procedures
    differences.push(...this.compareProcedures(source.procedures, target.procedures));

    // Compare functions
    differences.push(...this.compareFunctions(source.functions, target.functions));

    return differences;
  }

  private compareTables(sourceTables: TableSchema[], targetTables: TableSchema[]): SchemaDifference[] {
    const differences: SchemaDifference[] = [];
    const sourceTableMap = new Map(sourceTables.map(t => [`${t.schema}.${t.name}`, t]));
    const targetTableMap = new Map(targetTables.map(t => [`${t.schema}.${t.name}`, t]));

    // Find tables only in source
    for (const [tableName, table] of sourceTableMap) {
      if (!targetTableMap.has(tableName)) {
        differences.push({
          object_type: 'table',
          object_name: tableName,
          difference_type: 'removed',
          details: `Table exists in source but not in target`,
        });
      }
    }

    // Find tables only in target
    for (const [tableName, table] of targetTableMap) {
      if (!sourceTableMap.has(tableName)) {
        differences.push({
          object_type: 'table',
          object_name: tableName,
          difference_type: 'added',
          details: `Table exists in target but not in source`,
        });
      }
    }

    // Compare common tables
    for (const [tableName, sourceTable] of sourceTableMap) {
      const targetTable = targetTableMap.get(tableName);
      if (targetTable) {
        differences.push(...this.compareTableStructure(sourceTable, targetTable));
      }
    }

    return differences;
  }

  private compareTableStructure(source: TableSchema, target: TableSchema): SchemaDifference[] {
    const differences: SchemaDifference[] = [];
    const tableName = `${source.schema}.${source.name}`;

    // Compare columns
    const sourceColumnMap = new Map(source.columns.map(c => [c.name, c]));
    const targetColumnMap = new Map(target.columns.map(c => [c.name, c]));

    // Find columns only in source
    for (const [columnName, column] of sourceColumnMap) {
      if (!targetColumnMap.has(columnName)) {
        differences.push({
          object_type: 'column',
          object_name: `${tableName}.${columnName}`,
          difference_type: 'removed',
          details: `Column exists in source but not in target`,
        });
      }
    }

    // Find columns only in target
    for (const [columnName, column] of targetColumnMap) {
      if (!sourceColumnMap.has(columnName)) {
        differences.push({
          object_type: 'column',
          object_name: `${tableName}.${columnName}`,
          difference_type: 'added',
          details: `Column exists in target but not in source`,
        });
      }
    }

    // Compare common columns
    for (const [columnName, sourceColumn] of sourceColumnMap) {
      const targetColumn = targetColumnMap.get(columnName);
      if (targetColumn) {
        const columnDiffs = this.compareColumns(sourceColumn, targetColumn);
        if (columnDiffs.length > 0) {
          differences.push({
            object_type: 'column',
            object_name: `${tableName}.${columnName}`,
            difference_type: 'modified',
            details: columnDiffs.join('; '),
          });
        }
      }
    }

    return differences;
  }

  private compareColumns(source: ColumnSchema, target: ColumnSchema): string[] {
    const differences: string[] = [];

    if (source.data_type !== target.data_type) {
      differences.push(`Data type changed from ${source.data_type} to ${target.data_type}`);
    }

    if (source.is_nullable !== target.is_nullable) {
      differences.push(`Nullable changed from ${source.is_nullable} to ${target.is_nullable}`);
    }

    if (source.is_primary_key !== target.is_primary_key) {
      differences.push(`Primary key changed from ${source.is_primary_key} to ${target.is_primary_key}`);
    }

    if (source.max_length !== target.max_length) {
      differences.push(`Max length changed from ${source.max_length} to ${target.max_length}`);
    }

    if (source.default_value !== target.default_value) {
      differences.push(`Default value changed from ${source.default_value} to ${target.default_value}`);
    }

    return differences;
  }

  private compareViews(sourceViews: any[], targetViews: any[]): SchemaDifference[] {
    const differences: SchemaDifference[] = [];
    const sourceViewMap = new Map(sourceViews.map(v => [`${v.schema}.${v.name}`, v]));
    const targetViewMap = new Map(targetViews.map(v => [`${v.schema}.${v.name}`, v]));

    // Find views only in source
    for (const [viewName] of sourceViewMap) {
      if (!targetViewMap.has(viewName)) {
        differences.push({
          object_type: 'view',
          object_name: viewName,
          difference_type: 'removed',
          details: `View exists in source but not in target`,
        });
      }
    }

    // Find views only in target
    for (const [viewName] of targetViewMap) {
      if (!sourceViewMap.has(viewName)) {
        differences.push({
          object_type: 'view',
          object_name: viewName,
          difference_type: 'added',
          details: `View exists in target but not in source`,
        });
      }
    }

    // Compare common views (basic definition comparison)
    for (const [viewName, sourceView] of sourceViewMap) {
      const targetView = targetViewMap.get(viewName);
      if (targetView && sourceView.definition !== targetView.definition) {
        differences.push({
          object_type: 'view',
          object_name: viewName,
          difference_type: 'modified',
          details: `View definition has changed`,
        });
      }
    }

    return differences;
  }

  private compareProcedures(sourceProcedures: any[], targetProcedures: any[]): SchemaDifference[] {
    const differences: SchemaDifference[] = [];
    const sourceProcMap = new Map(sourceProcedures.map(p => [`${p.schema}.${p.name}`, p]));
    const targetProcMap = new Map(targetProcedures.map(p => [`${p.schema}.${p.name}`, p]));

    // Find procedures only in source
    for (const [procName] of sourceProcMap) {
      if (!targetProcMap.has(procName)) {
        differences.push({
          object_type: 'procedure',
          object_name: procName,
          difference_type: 'removed',
          details: `Procedure exists in source but not in target`,
        });
      }
    }

    // Find procedures only in target
    for (const [procName] of targetProcMap) {
      if (!sourceProcMap.has(procName)) {
        differences.push({
          object_type: 'procedure',
          object_name: procName,
          difference_type: 'added',
          details: `Procedure exists in target but not in source`,
        });
      }
    }

    return differences;
  }

  private compareFunctions(sourceFunctions: any[], targetFunctions: any[]): SchemaDifference[] {
    const differences: SchemaDifference[] = [];
    const sourceFuncMap = new Map(sourceFunctions.map(f => [`${f.schema}.${f.name}`, f]));
    const targetFuncMap = new Map(targetFunctions.map(f => [`${f.schema}.${f.name}`, f]));

    // Find functions only in source
    for (const [funcName] of sourceFuncMap) {
      if (!targetFuncMap.has(funcName)) {
        differences.push({
          object_type: 'function',
          object_name: funcName,
          difference_type: 'removed',
          details: `Function exists in source but not in target`,
        });
      }
    }

    // Find functions only in target
    for (const [funcName] of targetFuncMap) {
      if (!sourceFuncMap.has(funcName)) {
        differences.push({
          object_type: 'function',
          object_name: funcName,
          difference_type: 'added',
          details: `Function exists in target but not in source`,
        });
      }
    }

    return differences;
  }

  private async compareData(
    source: DatabaseConnection,
    target: DatabaseConnection,
    sourceSchema: DatabaseSchema,
    targetSchema: DatabaseSchema
  ): Promise<DataDifference[]> {
    const differences: DataDifference[] = [];

    // Get common tables
    const sourceTableNames = new Set(sourceSchema.tables.map(t => `${t.schema}.${t.name}`));
    const targetTableNames = new Set(targetSchema.tables.map(t => `${t.schema}.${t.name}`));
    const commonTables = [...sourceTableNames].filter(name => targetTableNames.has(name));

    // Compare row counts for common tables
    for (const tableName of commonTables) {
      try {
        const [sourceCount, targetCount] = await Promise.all([
          this.getRowCount(source, tableName),
          this.getRowCount(target, tableName),
        ]);

        if (sourceCount !== targetCount) {
          differences.push({
            table_name: tableName,
            difference_type: 'row_count',
            details: `Row count differs: source=${sourceCount}, target=${targetCount}`,
          });
        }
      } catch (error) {
        logger.warn(`Failed to compare row counts for table ${tableName}:`, error);
      }
    }

    return differences;
  }

  private async getRowCount(connection: DatabaseConnection, tableName: string): Promise<number> {
    const query = `SELECT COUNT(*) as count FROM ${tableName}`;
    const result = await this.databaseManager.executeQuery(connection, query);
    return result[0]?.count || 0;
  }
}
