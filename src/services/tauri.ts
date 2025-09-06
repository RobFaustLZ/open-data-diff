import { invoke } from '@tauri-apps/api/tauri';
import { 
  DatabaseConnection, 
  DatabaseSchema, 
  ComparisonResult, 
  SidecarStatus 
} from '@/types/database';

export class TauriService {
  static async startSidecar(): Promise<void> {
    return invoke('start_sidecar');
  }

  static async stopSidecar(): Promise<void> {
    return invoke('stop_sidecar');
  }

  static async getSidecarStatus(): Promise<SidecarStatus> {
    return invoke('get_sidecar_status');
  }

  static async testDatabaseConnection(connection: DatabaseConnection): Promise<boolean> {
    return invoke('test_database_connection', { connection });
  }

  static async getDatabaseSchema(connection: DatabaseConnection): Promise<DatabaseSchema> {
    return invoke('get_database_schema', { connection });
  }

  static async compareDatabases(
    source: DatabaseConnection, 
    target: DatabaseConnection
  ): Promise<ComparisonResult> {
    return invoke('compare_databases', { source, target });
  }
}
