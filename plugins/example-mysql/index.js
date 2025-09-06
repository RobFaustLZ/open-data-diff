const mysql = require('mysql2/promise');

class MySQLDriver {
  constructor() {
    this.name = 'mysql';
    this.pools = new Map();
  }

  async testConnection(connection) {
    try {
      const pool = await this.getPool(connection);
      const [rows] = await pool.execute('SELECT 1 as test');
      return rows.length > 0;
    } catch (error) {
      console.error('MySQL connection test failed:', error);
      return false;
    }
  }

  async getSchema(connection) {
    try {
      const pool = await this.getPool(connection);
      
      const tables = await this.getTables(pool, connection.database);
      const views = await this.getViews(pool, connection.database);
      
      return {
        tables,
        views,
        procedures: [], // TODO: Implement procedures
        functions: []   // TODO: Implement functions
      };
    } catch (error) {
      console.error('MySQL schema retrieval failed:', error);
      throw error;
    }
  }

  async getTables(pool, database) {
    const [tables] = await pool.execute(`
      SELECT TABLE_NAME as table_name, TABLE_SCHEMA as schema_name
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'
      ORDER BY TABLE_NAME
    `, [database]);

    const result = [];
    for (const table of tables) {
      const columns = await this.getTableColumns(pool, database, table.table_name);
      const indexes = await this.getTableIndexes(pool, database, table.table_name);
      const foreignKeys = await this.getTableForeignKeys(pool, database, table.table_name);

      result.push({
        name: table.table_name,
        schema: table.schema_name,
        columns,
        indexes,
        foreign_keys: foreignKeys
      });
    }

    return result;
  }

  async getTableColumns(pool, database, tableName) {
    const [columns] = await pool.execute(`
      SELECT 
        COLUMN_NAME as column_name,
        DATA_TYPE as data_type,
        IS_NULLABLE as is_nullable,
        COLUMN_DEFAULT as default_value,
        CHARACTER_MAXIMUM_LENGTH as max_length,
        NUMERIC_PRECISION as precision,
        NUMERIC_SCALE as scale,
        COLUMN_KEY as column_key,
        EXTRA as extra
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY ORDINAL_POSITION
    `, [database, tableName]);

    return columns.map(col => ({
      name: col.column_name,
      data_type: col.data_type,
      is_nullable: col.is_nullable === 'YES',
      default_value: col.default_value,
      is_primary_key: col.column_key === 'PRI',
      is_identity: col.extra.includes('auto_increment'),
      max_length: col.max_length,
      precision: col.precision,
      scale: col.scale
    }));
  }

  async getTableIndexes(pool, database, tableName) {
    const [indexes] = await pool.execute(`
      SELECT 
        INDEX_NAME as index_name,
        NON_UNIQUE as non_unique,
        COLUMN_NAME as column_name
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY INDEX_NAME, SEQ_IN_INDEX
    `, [database, tableName]);

    const indexMap = new Map();
    for (const idx of indexes) {
      if (!indexMap.has(idx.index_name)) {
        indexMap.set(idx.index_name, {
          name: idx.index_name,
          is_unique: idx.non_unique === 0,
          is_primary: idx.index_name === 'PRIMARY',
          columns: []
        });
      }
      indexMap.get(idx.index_name).columns.push(idx.column_name);
    }

    return Array.from(indexMap.values());
  }

  async getTableForeignKeys(pool, database, tableName) {
    const [fks] = await pool.execute(`
      SELECT 
        CONSTRAINT_NAME as fk_name,
        COLUMN_NAME as column_name,
        REFERENCED_TABLE_NAME as referenced_table,
        REFERENCED_COLUMN_NAME as referenced_column
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL
    `, [database, tableName]);

    return fks.map(fk => ({
      name: fk.fk_name,
      column: fk.column_name,
      referenced_table: fk.referenced_table,
      referenced_column: fk.referenced_column
    }));
  }

  async getViews(pool, database) {
    const [views] = await pool.execute(`
      SELECT 
        TABLE_NAME as view_name,
        TABLE_SCHEMA as schema_name,
        VIEW_DEFINITION as definition
      FROM INFORMATION_SCHEMA.VIEWS
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME
    `, [database]);

    return views.map(view => ({
      name: view.view_name,
      schema: view.schema_name,
      definition: view.definition
    }));
  }

  async executeQuery(connection, query) {
    try {
      const pool = await this.getPool(connection);
      const [rows] = await pool.execute(query);
      return rows;
    } catch (error) {
      console.error('MySQL query execution failed:', error);
      throw error;
    }
  }

  async disconnect() {
    for (const [key, pool] of this.pools) {
      try {
        await pool.end();
        this.pools.delete(key);
      } catch (error) {
        console.error(`Failed to close MySQL pool ${key}:`, error);
      }
    }
  }

  async getPool(connection) {
    const key = `${connection.host}:${connection.port || 3306}:${connection.database}`;
    
    if (!this.pools.has(key)) {
      const pool = mysql.createPool({
        host: connection.host,
        port: connection.port || 3306,
        user: connection.username,
        password: connection.password,
        database: connection.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
      
      this.pools.set(key, pool);
    }
    
    return this.pools.get(key);
  }
}

module.exports = function() {
  return new MySQLDriver();
};
