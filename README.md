# Open Data Diff

An open-source database comparison tool built with Tauri, React, TypeScript, and Node.js. Compare database schemas and data across different database systems with an intuitive desktop interface.

## Features

- 🔍 **Schema Comparison**: Compare tables, columns, indexes, foreign keys, views, procedures, and functions
- 📊 **Data Comparison**: Compare row counts and detect data mismatches
- 🔌 **Plugin System**: Extensible architecture for adding new database drivers
- 🖥️ **Desktop App**: Cross-platform desktop application built with Tauri
- 🛡️ **Windows Authentication**: Built-in support for MS SQL Server with Windows authentication
- ⚡ **Fast Performance**: Rust backend with Node.js sidecar for database operations

## Supported Databases

### Built-in Support
- ✅ **Microsoft SQL Server** (with Windows Authentication)

### Coming Soon (Plugin System)
- 🔄 MySQL
- 🔄 PostgreSQL
- 🔄 SQLite
- 🔄 MongoDB

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Tauri (Rust) + Node.js sidecar
- **Database Drivers**: Plugin-based architecture
- **Communication**: Tauri commands + REST API

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later)
- [Rust](https://rustup.rs/) (latest stable)
- [Tauri CLI](https://tauri.app/v1/guides/getting-started/prerequisites)

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/open-data-diff.git
   cd open-data-diff
   ```

2. **Install dependencies**
   ```bash
   # Install main project dependencies
   npm install

   # Install sidecar dependencies
   cd sidecar
   npm install
   cd ..
   ```

3. **Build the sidecar**
   ```bash
   npm run sidecar:build
   ```

4. **Run in development mode**
   ```bash
   npm run tauri:dev
   ```

## Building for Production

```bash
# Build the sidecar first
npm run sidecar:build

# Build the Tauri application
npm run tauri:build
```

## Usage

1. **Launch the application**
2. **Configure source database connection**
   - Enter connection details (host, port, database name)
   - Choose authentication method (Windows Auth or SQL Auth)
   - Test the connection
3. **Configure target database connection**
4. **Click "Compare Databases"**
5. **Review the comparison results**
   - Schema differences (tables, columns, indexes, etc.)
   - Data differences (row counts, data mismatches)

## Plugin Development

Create custom database drivers by implementing the `DatabaseDriver` interface:

```typescript
interface DatabaseDriver {
  name: string;
  testConnection(connection: any): Promise<boolean>;
  getSchema(connection: any): Promise<DatabaseSchema>;
  executeQuery(connection: any, query: string): Promise<any[]>;
  disconnect(): Promise<void>;
}
```

See the [Plugin Development Guide](docs/plugin-development.md) for detailed instructions.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is dual-licensed:

- **Open Source**: Available under the [Apache 2.0 License](LICENSE) for non-commercial and community use.
- **Commercial**: If you want to use this project in proprietary applications, with warranties, support, or additional rights, please contact robert.faust@rjftech.com for commercial licensing.
