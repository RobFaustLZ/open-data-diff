export interface DatabaseConnection {
  id: string;
  name: string;
  driver: string;
  host: string;
  port?: number;
  database: string;
  username?: string;
  password?: string;
  use_windows_auth: boolean;
  connection_string?: string;
}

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

export type SidecarStatus = 'Stopped' | 'Starting' | 'Running' | { Error: string };
