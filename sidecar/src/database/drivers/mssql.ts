import sql from 'mssql';
import { DatabaseConnection } from '../../utils/validation.js';
import { 
  DatabaseSchema, 
  DatabaseDriver, 
  TableSchema, 
  ColumnSchema, 
  IndexSchema, 
  ForeignKeySchema,
  ViewSchema,
  ProcedureSchema,
  FunctionSchema
} from '../types.js';
import { logger } from '../../utils/logger.js';

export class MSSQLDriver implements DatabaseDriver {
  name = 'mssql';
  private pools: Map<string, sql.ConnectionPool> = new Map();

  private getConnectionConfig(connection: DatabaseConnection): sql.config {
    const config: sql.config = {
      server: connection.host,
      port: connection.port || 1433,
      database: connection.database,
      options: {
        encrypt: true, // Use encryption
        trustServerCertificate: true, // For development
        enableArithAbort: true,
      },
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000,
      },
    };

    if (connection.use_windows_auth) {
      config.authentication = {
        type: 'ntlm',
        options: {
          domain: '', // Will use current domain
          userName: connection.username || '',
          password: connection.password || '',
        },
      };
    } else if (connection.username && connection.password) {
      config.user = connection.username;
      config.password = connection.password;
    }

    return config;
  }

  private async getPool(connection: DatabaseConnection): Promise<sql.ConnectionPool> {
    const poolKey = `${connection.host}:${connection.port || 1433}:${connection.database}`;
    
    let pool = this.pools.get(poolKey);
    if (!pool) {
      const config = this.getConnectionConfig(connection);
      pool = new sql.ConnectionPool(config);
      await pool.connect();
      this.pools.set(poolKey, pool);
    }

    return pool;
  }

  async testConnection(connection: DatabaseConnection): Promise<boolean> {
    try {
      const pool = await this.getPool(connection);
      const result = await pool.request().query('SELECT 1 as test');
      return result.recordset.length > 0;
    } catch (error) {
      logger.error('MSSQL connection test failed:', error);
      return false;
    }
  }

  async getSchema(connection: DatabaseConnection): Promise<DatabaseSchema> {
    try {
      const pool = await this.getPool(connection);
      
      const [tables, views, procedures, functions] = await Promise.all([
        this.getTables(pool),
        this.getViews(pool),
        this.getProcedures(pool),
        this.getFunctions(pool),
      ]);

      return {
        tables,
        views,
        procedures,
        functions,
      };
    } catch (error) {
      logger.error('MSSQL schema retrieval failed:', error);
      throw error;
    }
  }

  private async getTables(pool: sql.ConnectionPool): Promise<TableSchema[]> {
    const tablesQuery = `
      SELECT 
        t.TABLE_SCHEMA as schema_name,
        t.TABLE_NAME as table_name
      FROM INFORMATION_SCHEMA.TABLES t
      WHERE t.TABLE_TYPE = 'BASE TABLE'
      ORDER BY t.TABLE_SCHEMA, t.TABLE_NAME
    `;

    const result = await pool.request().query(tablesQuery);
    const tables: TableSchema[] = [];

    for (const row of result.recordset) {
      const columns = await this.getTableColumns(pool, row.schema_name, row.table_name);
      const indexes = await this.getTableIndexes(pool, row.schema_name, row.table_name);
      const foreignKeys = await this.getTableForeignKeys(pool, row.schema_name, row.table_name);

      tables.push({
        name: row.table_name,
        schema: row.schema_name,
        columns,
        indexes,
        foreign_keys: foreignKeys,
      });
    }

    return tables;
  }

  private async getTableColumns(pool: sql.ConnectionPool, schemaName: string, tableName: string): Promise<ColumnSchema[]> {
    const columnsQuery = `
      SELECT 
        c.COLUMN_NAME as column_name,
        c.DATA_TYPE as data_type,
        c.IS_NULLABLE as is_nullable,
        c.COLUMN_DEFAULT as default_value,
        c.CHARACTER_MAXIMUM_LENGTH as max_length,
        c.NUMERIC_PRECISION as precision,
        c.NUMERIC_SCALE as scale,
        CASE WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END as is_primary_key,
        CASE WHEN ic.is_identity = 1 THEN 1 ELSE 0 END as is_identity
      FROM INFORMATION_SCHEMA.COLUMNS c
      LEFT JOIN (
        SELECT ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_TYPE = 'PRIMARY KEY' 
          AND tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
      ) pk ON c.TABLE_SCHEMA = pk.TABLE_SCHEMA 
        AND c.TABLE_NAME = pk.TABLE_NAME 
        AND c.COLUMN_NAME = pk.COLUMN_NAME
      LEFT JOIN sys.identity_columns ic ON ic.object_id = OBJECT_ID(c.TABLE_SCHEMA + '.' + c.TABLE_NAME)
        AND ic.name = c.COLUMN_NAME
      WHERE c.TABLE_SCHEMA = @schema AND c.TABLE_NAME = @table
      ORDER BY c.ORDINAL_POSITION
    `;

    const request = pool.request();
    request.input('schema', sql.VarChar, schemaName);
    request.input('table', sql.VarChar, tableName);
    const result = await request.query(columnsQuery);

    return result.recordset.map(row => ({
      name: row.column_name,
      data_type: row.data_type,
      is_nullable: row.is_nullable === 'YES',
      default_value: row.default_value,
      is_primary_key: row.is_primary_key === 1,
      is_identity: row.is_identity === 1,
      max_length: row.max_length,
      precision: row.precision,
      scale: row.scale,
    }));
  }

  private async getTableIndexes(pool: sql.ConnectionPool, schemaName: string, tableName: string): Promise<IndexSchema[]> {
    const indexesQuery = `
      SELECT 
        i.name as index_name,
        i.is_unique,
        i.is_primary_key,
        STRING_AGG(c.name, ', ') WITHIN GROUP (ORDER BY ic.key_ordinal) as columns
      FROM sys.indexes i
      INNER JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
      INNER JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id
      INNER JOIN sys.tables t ON i.object_id = t.object_id
      INNER JOIN sys.schemas s ON t.schema_id = s.schema_id
      WHERE s.name = @schema AND t.name = @table
      GROUP BY i.name, i.is_unique, i.is_primary_key
      ORDER BY i.name
    `;

    const request = pool.request();
    request.input('schema', sql.VarChar, schemaName);
    request.input('table', sql.VarChar, tableName);
    const result = await request.query(indexesQuery);

    return result.recordset.map(row => ({
      name: row.index_name,
      is_unique: row.is_unique,
      is_primary: row.is_primary_key,
      columns: row.columns.split(', '),
    }));
  }

  private async getTableForeignKeys(pool: sql.ConnectionPool, schemaName: string, tableName: string): Promise<ForeignKeySchema[]> {
    const fkQuery = `
      SELECT 
        fk.name as fk_name,
        c1.name as column_name,
        s2.name + '.' + t2.name as referenced_table,
        c2.name as referenced_column
      FROM sys.foreign_keys fk
      INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
      INNER JOIN sys.tables t1 ON fk.parent_object_id = t1.object_id
      INNER JOIN sys.schemas s1 ON t1.schema_id = s1.schema_id
      INNER JOIN sys.columns c1 ON fkc.parent_object_id = c1.object_id AND fkc.parent_column_id = c1.column_id
      INNER JOIN sys.tables t2 ON fkc.referenced_object_id = t2.object_id
      INNER JOIN sys.schemas s2 ON t2.schema_id = s2.schema_id
      INNER JOIN sys.columns c2 ON fkc.referenced_object_id = c2.object_id AND fkc.referenced_column_id = c2.column_id
      WHERE s1.name = @schema AND t1.name = @table
      ORDER BY fk.name
    `;

    const request = pool.request();
    request.input('schema', sql.VarChar, schemaName);
    request.input('table', sql.VarChar, tableName);
    const result = await request.query(fkQuery);

    return result.recordset.map(row => ({
      name: row.fk_name,
      column: row.column_name,
      referenced_table: row.referenced_table,
      referenced_column: row.referenced_column,
    }));
  }

  private async getViews(pool: sql.ConnectionPool): Promise<ViewSchema[]> {
    const viewsQuery = `
      SELECT 
        v.TABLE_SCHEMA as schema_name,
        v.TABLE_NAME as view_name,
        vm.definition
      FROM INFORMATION_SCHEMA.VIEWS v
      INNER JOIN sys.sql_modules vm ON vm.object_id = OBJECT_ID(v.TABLE_SCHEMA + '.' + v.TABLE_NAME)
      ORDER BY v.TABLE_SCHEMA, v.TABLE_NAME
    `;

    const result = await pool.request().query(viewsQuery);
    return result.recordset.map(row => ({
      name: row.view_name,
      schema: row.schema_name,
      definition: row.definition,
    }));
  }

  private async getProcedures(pool: sql.ConnectionPool): Promise<ProcedureSchema[]> {
    const proceduresQuery = `
      SELECT 
        s.name as schema_name,
        p.name as procedure_name,
        sm.definition
      FROM sys.procedures p
      INNER JOIN sys.schemas s ON p.schema_id = s.schema_id
      INNER JOIN sys.sql_modules sm ON p.object_id = sm.object_id
      ORDER BY s.name, p.name
    `;

    const result = await pool.request().query(proceduresQuery);
    return result.recordset.map(row => ({
      name: row.procedure_name,
      schema: row.schema_name,
      definition: row.definition,
    }));
  }

  private async getFunctions(pool: sql.ConnectionPool): Promise<FunctionSchema[]> {
    const functionsQuery = `
      SELECT 
        s.name as schema_name,
        f.name as function_name,
        sm.definition
      FROM sys.objects f
      INNER JOIN sys.schemas s ON f.schema_id = s.schema_id
      INNER JOIN sys.sql_modules sm ON f.object_id = sm.object_id
      WHERE f.type IN ('FN', 'IF', 'TF')
      ORDER BY s.name, f.name
    `;

    const result = await pool.request().query(functionsQuery);
    return result.recordset.map(row => ({
      name: row.function_name,
      schema: row.schema_name,
      definition: row.definition,
    }));
  }

  async executeQuery(connection: DatabaseConnection, query: string): Promise<any[]> {
    try {
      const pool = await this.getPool(connection);
      const result = await pool.request().query(query);
      return result.recordset;
    } catch (error) {
      logger.error('MSSQL query execution failed:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    for (const [key, pool] of this.pools) {
      try {
        await pool.close();
        this.pools.delete(key);
      } catch (error) {
        logger.error(`Failed to close MSSQL pool ${key}:`, error);
      }
    }
  }
}
