import { DatabaseConnection } from '../utils/validation.js';
import { DatabaseSchema, DatabaseDriver } from './types.js';
import { MSSQLDriver } from './drivers/mssql.js';
import { logger } from '../utils/logger.js';

export class DatabaseManager {
  private drivers: Map<string, DatabaseDriver> = new Map();

  constructor() {
    // Register built-in drivers
    this.registerDriver('mssql', new MSSQLDriver());
    
    // TODO: Add other drivers
    // this.registerDriver('mysql', new MySQLDriver());
    // this.registerDriver('postgresql', new PostgreSQLDriver());
    // this.registerDriver('sqlite', new SQLiteDriver());
    // this.registerDriver('mongodb', new MongoDBDriver());
  }

  registerDriver(name: string, driver: DatabaseDriver): void {
    this.drivers.set(name, driver);
    logger.info(`Registered database driver: ${name}`);
  }

  getDriver(name: string): DatabaseDriver {
    const driver = this.drivers.get(name);
    if (!driver) {
      throw new Error(`Database driver not found: ${name}`);
    }
    return driver;
  }

  getAvailableDrivers(): string[] {
    return Array.from(this.drivers.keys());
  }

  async testConnection(connection: DatabaseConnection): Promise<boolean> {
    try {
      const driver = this.getDriver(connection.driver);
      return await driver.testConnection(connection);
    } catch (error) {
      logger.error(`Connection test failed for ${connection.driver}:`, error);
      return false;
    }
  }

  async getSchema(connection: DatabaseConnection): Promise<DatabaseSchema> {
    try {
      const driver = this.getDriver(connection.driver);
      return await driver.getSchema(connection);
    } catch (error) {
      logger.error(`Schema retrieval failed for ${connection.driver}:`, error);
      throw error;
    }
  }

  async executeQuery(connection: DatabaseConnection, query: string): Promise<any[]> {
    try {
      const driver = this.getDriver(connection.driver);
      return await driver.executeQuery(connection, query);
    } catch (error) {
      logger.error(`Query execution failed for ${connection.driver}:`, error);
      throw error;
    }
  }

  async disconnect(driverName: string): Promise<void> {
    try {
      const driver = this.getDriver(driverName);
      await driver.disconnect();
    } catch (error) {
      logger.error(`Disconnect failed for ${driverName}:`, error);
      throw error;
    }
  }
}
