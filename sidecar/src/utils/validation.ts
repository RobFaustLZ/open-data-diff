import Joi from 'joi';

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

const connectionSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  driver: Joi.string().valid('mssql', 'mysql', 'postgresql', 'sqlite', 'mongodb').required(),
  host: Joi.string().required(),
  port: Joi.number().integer().min(1).max(65535).optional(),
  database: Joi.string().required(),
  username: Joi.string().optional(),
  password: Joi.string().optional(),
  use_windows_auth: Joi.boolean().default(false),
  connection_string: Joi.string().optional()
});

export function validateConnection(data: any): DatabaseConnection {
  const { error, value } = connectionSchema.validate(data);
  
  if (error) {
    throw new Error(`Invalid connection data: ${error.details[0].message}`);
  }
  
  return value as DatabaseConnection;
}
