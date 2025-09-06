import { DatabaseDriver } from '../database/types.js';
import { logger } from '../utils/logger.js';
import { promises as fs } from 'fs';
import path from 'path';

export interface PluginInfo {
  name: string;
  version: string;
  description: string;
  driver: string;
  author: string;
  path: string;
}

export interface Plugin {
  info: PluginInfo;
  driver: DatabaseDriver;
}

export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private pluginDirectory: string;

  constructor(pluginDirectory?: string) {
    this.pluginDirectory = pluginDirectory || path.join(process.cwd(), 'plugins');
  }

  async getAvailablePlugins(): Promise<PluginInfo[]> {
    const plugins: PluginInfo[] = [];

    try {
      // Check if plugin directory exists
      await fs.access(this.pluginDirectory);
      
      const entries = await fs.readdir(this.pluginDirectory, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isDirectory()) {
          try {
            const pluginPath = path.join(this.pluginDirectory, entry.name);
            const packageJsonPath = path.join(pluginPath, 'package.json');
            
            // Check if package.json exists
            await fs.access(packageJsonPath);
            
            const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
            
            // Validate plugin structure
            if (this.isValidPlugin(packageJson)) {
              plugins.push({
                name: packageJson.name,
                version: packageJson.version,
                description: packageJson.description || '',
                driver: packageJson.databaseDriver || 'unknown',
                author: packageJson.author || 'unknown',
                path: pluginPath,
              });
            }
          } catch (error) {
            logger.warn(`Failed to read plugin info for ${entry.name}:`, error);
          }
        }
      }
    } catch (error) {
      logger.info('Plugin directory not found or inaccessible:', this.pluginDirectory);
    }

    return plugins;
  }

  private isValidPlugin(packageJson: any): boolean {
    return (
      packageJson.name &&
      packageJson.version &&
      packageJson.main &&
      packageJson.databaseDriver
    );
  }

  async loadPlugin(pluginPath: string): Promise<void> {
    try {
      const packageJsonPath = path.join(pluginPath, 'package.json');
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
      
      if (!this.isValidPlugin(packageJson)) {
        throw new Error('Invalid plugin structure');
      }

      // Dynamic import of the plugin
      const mainFile = path.join(pluginPath, packageJson.main);
      const pluginModule = await import(mainFile);
      
      if (!pluginModule.default || typeof pluginModule.default !== 'function') {
        throw new Error('Plugin must export a default function that returns a DatabaseDriver');
      }

      const driver: DatabaseDriver = pluginModule.default();
      
      if (!this.isValidDriver(driver)) {
        throw new Error('Plugin must return a valid DatabaseDriver implementation');
      }

      const plugin: Plugin = {
        info: {
          name: packageJson.name,
          version: packageJson.version,
          description: packageJson.description || '',
          driver: packageJson.databaseDriver,
          author: packageJson.author || 'unknown',
          path: pluginPath,
        },
        driver,
      };

      this.plugins.set(packageJson.databaseDriver, plugin);
      logger.info(`Loaded plugin: ${packageJson.name} v${packageJson.version}`);
    } catch (error) {
      logger.error(`Failed to load plugin from ${pluginPath}:`, error);
      throw error;
    }
  }

  private isValidDriver(driver: any): driver is DatabaseDriver {
    return (
      driver &&
      typeof driver.name === 'string' &&
      typeof driver.testConnection === 'function' &&
      typeof driver.getSchema === 'function' &&
      typeof driver.executeQuery === 'function' &&
      typeof driver.disconnect === 'function'
    );
  }

  getPlugin(driverName: string): Plugin | undefined {
    return this.plugins.get(driverName);
  }

  getLoadedPlugins(): Plugin[] {
    return Array.from(this.plugins.values());
  }

  unloadPlugin(driverName: string): boolean {
    return this.plugins.delete(driverName);
  }

  async unloadAllPlugins(): Promise<void> {
    for (const plugin of this.plugins.values()) {
      try {
        await plugin.driver.disconnect();
      } catch (error) {
        logger.warn(`Failed to disconnect plugin ${plugin.info.name}:`, error);
      }
    }
    this.plugins.clear();
    logger.info('All plugins unloaded');
  }
}
