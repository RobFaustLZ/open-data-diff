import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import { logger } from './utils/logger.js';
import { DatabaseManager } from './database/manager.js';
import { ComparisonEngine } from './comparison/engine.js';
import { PluginManager } from './plugins/manager.js';
import { validateConnection } from './utils/validation.js';

// Load environment variables
config();

const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize managers
const databaseManager = new DatabaseManager();
const comparisonEngine = new ComparisonEngine(databaseManager);
const pluginManager = new PluginManager();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Test database connection
app.post('/test_connection', async (req, res) => {
  try {
    const connection = validateConnection(req.body);
    const isConnected = await databaseManager.testConnection(connection);
    res.json({ success: isConnected });
  } catch (error) {
    logger.error('Connection test failed:', error);
    res.status(400).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Get database schema
app.post('/get_schema', async (req, res) => {
  try {
    const connection = validateConnection(req.body);
    const schema = await databaseManager.getSchema(connection);
    res.json(schema);
  } catch (error) {
    logger.error('Schema retrieval failed:', error);
    res.status(400).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Compare databases
app.post('/compare_databases', async (req, res) => {
  try {
    const { source, target } = req.body;
    
    if (!source || !target) {
      return res.status(400).json({ error: 'Source and target connections are required' });
    }

    const sourceConnection = validateConnection(source);
    const targetConnection = validateConnection(target);
    
    const comparison = await comparisonEngine.compare(sourceConnection, targetConnection);
    res.json(comparison);
  } catch (error) {
    logger.error('Database comparison failed:', error);
    res.status(400).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Get available plugins
app.get('/plugins', async (req, res) => {
  try {
    const plugins = await pluginManager.getAvailablePlugins();
    res.json(plugins);
  } catch (error) {
    logger.error('Failed to get plugins:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Load plugin
app.post('/plugins/load', async (req, res) => {
  try {
    const { pluginPath } = req.body;
    if (!pluginPath) {
      return res.status(400).json({ error: 'Plugin path is required' });
    }
    
    await pluginManager.loadPlugin(pluginPath);
    res.json({ success: true });
  } catch (error) {
    logger.error('Failed to load plugin:', error);
    res.status(400).json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Error handling middleware
app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(port, () => {
  logger.info(`Server started on port ${port}`);
  console.log(`Server listening on port ${port}`); // This line is important for Tauri to detect startup
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});
