export interface DatabaseSchema {
  tables: TableSchema[];
  views: ViewSchema[];
  procedures: ProcedureSchema[];
  functions: FunctionSchema[];
}

export interface TableSchema {
  name: string;
  schema: string;
  columns: ColumnSchema[];
  indexes: IndexSchema[];
  foreign_keys: ForeignKeySchema[];
}

export interface ColumnSchema {
  name: string;
  data_type: string;
  is_nullable: boolean;
  default_value?: string;
  is_primary_key: boolean;
  is_identity: boolean;
  max_length?: number;
  precision?: number;
  scale?: number;
}

export interface IndexSchema {
  name: string;
  is_unique: boolean;
  is_primary: boolean;
  columns: string[];
}

export interface ForeignKeySchema {
  name: string;
  column: string;
  referenced_table: string;
  referenced_column: string;
}

export interface ViewSchema {
  name: string;
  schema: string;
  definition: string;
}

export interface ProcedureSchema {
  name: string;
  schema: string;
  definition: string;
}

export interface FunctionSchema {
  name: string;
  schema: string;
  definition: string;
}

export interface DatabaseDriver {
  name: string;
  testConnection(connection: any): Promise<boolean>;
  getSchema(connection: any): Promise<DatabaseSchema>;
  executeQuery(connection: any, query: string): Promise<any[]>;
  disconnect(): Promise<void>;
}
