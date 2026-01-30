const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // Allow inline scripts for demo
      styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

let pool = null;

// Function to initialize database connection
async function initializeDatabaseConnection() {
  try {
    // Database configuration using External Secrets injected environment variables
    const dbConfig = {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: {
        rejectUnauthorized: false
      },
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    };

    console.log('🔐 Using database credentials from External Secrets Operator');
    console.log(`📡 Connecting to: ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);

    // Create connection pool
    pool = new Pool(dbConfig);
    
    // Test connection
    const client = await pool.connect();
    console.log('✅ Database connection established successfully');
    client.release();
    
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

// Initialize database table
async function initializeDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS demo_logs (
        id SERIAL PRIMARY KEY,
        message TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        source VARCHAR(50) DEFAULT 'eks-demo'
      )
    `);
    
    // Insert sample data if table is empty
    const result = await pool.query('SELECT COUNT(*) FROM demo_logs');
    if (parseInt(result.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO demo_logs (message, source) VALUES 
        ('Application started successfully', 'system'),
        ('Database connection via External Secrets', 'database'),
        ('EKS cluster is healthy', 'kubernetes'),
        ('Load balancer routing traffic', 'networking'),
        ('External Secrets Operator integration active', 'security')
      `);
      console.log('✅ Sample data inserted');
    }
  } catch (error) {
    console.error('❌ Database initialization error:', error);
  }
}

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'EKS RDS Demo Application with External Secrets Operator',
    architecture: {
      cluster: 'dev-orgname-eks',
      database: 'dev-orgname-test-db',
      region: 'ap-southeast-2',
      vpc: '10.10.0.0/16',
      secrets_manager: process.env.AWS_SECRET_NAME || '/rds/dev-orgname-test-db'
    },
    security: {
      secrets_source: 'External Secrets Operator',
      secrets_store: 'AWS Secrets Manager',
      encryption: 'RDS encrypted at rest',
      network: 'Private subnets with security groups',
      iam: 'IRSA (IAM Roles for Service Accounts)'
    },
    endpoints: {
      health: '/health',
      logs: '/api/logs',
      metrics: '/api/metrics',
      database: '/api/db-status',
      secrets: '/api/secrets-info'
    }
  });
});

app.get('/health', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({
        status: 'unhealthy',
        error: 'Database connection not initialized',
        timestamp: new Date().toISOString()
      });
    }

    // Test database connection
    const dbResult = await pool.query('SELECT NOW()');
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        timestamp: dbResult.rows[0].now,
        host: process.env.DB_HOST?.replace(/\..*/, '...') // Mask hostname for security
      },
      kubernetes: {
        namespace: process.env.KUBERNETES_NAMESPACE || 'default',
        pod: process.env.HOSTNAME || 'unknown',
        service_account: process.env.KUBERNETES_SERVICE_ACCOUNT
      },
      secrets: {
        source: 'External Secrets Operator',
        store: 'AWS Secrets Manager',
        secret_name: process.env.AWS_SECRET_NAME
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/api/secrets-info', (req, res) => {
  res.json({
    secrets_configuration: {
      operator: 'External Secrets Operator',
      aws_region: process.env.AWS_REGION || 'ap-southeast-2',
      secret_name: process.env.AWS_SECRET_NAME || '/rds/dev-orgname-test-db',
      method: 'Kubernetes Secret injection via External Secrets',
      refresh_interval: '1 hour (configurable)'
    },
    security_features: [
      'External Secrets Operator integration',
      'Automatic secret rotation support',
      'No hardcoded credentials',
      'IAM role-based access (IRSA)',
      'Encrypted secret storage in AWS',
      'Kubernetes native secret management'
    ],
    environment_variables: {
      db_host: process.env.DB_HOST ? '✅ Set' : '❌ Missing',
      db_port: process.env.DB_PORT ? '✅ Set' : '❌ Missing',
      db_name: process.env.DB_NAME ? '✅ Set' : '❌ Missing',
      db_user: process.env.DB_USER ? '✅ Set' : '❌ Missing',
      db_password: process.env.DB_PASSWORD ? '✅ Set' : '❌ Missing'
    }
  });
});

app.get('/api/logs', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: 'Database connection not available' });
    }

    const result = await pool.query(
      'SELECT * FROM demo_logs ORDER BY timestamp DESC LIMIT 50'
    );
    
    res.json({
      logs: result.rows,
      count: result.rows.length,
      database_info: {
        host: process.env.DB_HOST?.replace(/\..*/, '...'), // Mask for security
        connected: true,
        secrets_source: 'External Secrets Operator'
      }
    });
  } catch (error) {
    res.status(500).json({
      error: 'Database query failed',
      details: error.message
    });
  }
});

app.post('/api/logs', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: 'Database connection not available' });
    }

    const { message, source } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    const result = await pool.query(
      'INSERT INTO demo_logs (message, source) VALUES ($1, $2) RETURNING *',
      [message, source || 'api']
    );
    
    res.status(201).json({
      success: true,
      log: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to create log entry',
      details: error.message
    });
  }
});

app.put('/api/logs/:id', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: 'Database connection not available' });
    }

    const { id } = req.params;
    const { message, source } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    const result = await pool.query(
      'UPDATE demo_logs SET message = $1, source = $2, timestamp = CURRENT_TIMESTAMP WHERE id = $3 RETURNING *',
      [message, source || 'api', id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Log entry not found' });
    }
    
    res.json({
      success: true,
      log: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to update log entry',
      details: error.message
    });
  }
});

app.delete('/api/logs/:id', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: 'Database connection not available' });
    }

    const { id } = req.params;
    
    const result = await pool.query(
      'DELETE FROM demo_logs WHERE id = $1 RETURNING *',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Log entry not found' });
    }
    
    res.json({
      success: true,
      deleted: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to delete log entry',
      details: error.message
    });
  }
});

app.delete('/api/logs/clear', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: 'Database connection not available' });
    }
    
    const result = await pool.query('DELETE FROM demo_logs');
    
    res.json({
      success: true,
      message: `Deleted ${result.rowCount} log entries`
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to clear logs',
      details: error.message
    });
  }
});

app.get('/api/db-status', async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ 
        database_status: 'disconnected',
        error: 'Database connection not initialized'
      });
    }

    const queries = [
      { name: 'current_time', query: 'SELECT NOW() as current_time' },
      { name: 'database_version', query: 'SELECT version()' },
      { name: 'log_count', query: 'SELECT COUNT(*) as count FROM demo_logs' },
      { name: 'connection_info', query: 'SELECT inet_server_addr() as server_ip, inet_server_port() as server_port' }
    ];
    
    const results = {};
    
    for (const { name, query } of queries) {
      try {
        const result = await pool.query(query);
        results[name] = result.rows[0];
      } catch (error) {
        results[name] = { error: error.message };
      }
    }
    
    res.json({
      database_status: 'connected',
      connection_pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount
      },
      connection_config: {
        host: process.env.DB_HOST?.replace(/\..*/, '...'), // Mask for security
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        ssl_enabled: true
      },
      queries: results
    });
  } catch (error) {
    res.status(500).json({
      database_status: 'error',
      error: error.message
    });
  }
});

app.get('/api/metrics', (req, res) => {
  const memUsage = process.memoryUsage();
  
  res.json({
    application: {
      uptime: process.uptime(),
      memory: {
        rss: Math.round(memUsage.rss / 1024 / 1024) + ' MB',
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + ' MB',
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + ' MB'
      },
      node_version: process.version
    },
    environment: {
      node_env: process.env.NODE_ENV || 'development',
      kubernetes_namespace: process.env.KUBERNETES_NAMESPACE,
      pod_name: process.env.HOSTNAME,
      service_account: process.env.KUBERNETES_SERVICE_ACCOUNT,
      aws_region: process.env.AWS_REGION
    },
    database: {
      connection_status: pool ? 'initialized' : 'not_initialized',
      secrets_method: 'External Secrets Operator'
    }
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(port, '0.0.0.0', async () => {
  console.log(`🚀 EKS RDS Demo App running on port ${port}`);
  console.log(`📊 Health check: http://localhost:${port}/health`);
  console.log(`📝 API docs: http://localhost:${port}/`);
  console.log(`🔐 Secrets info: http://localhost:${port}/api/secrets-info`);
  
  // Initialize database connection
  const connected = await initializeDatabaseConnection();
  if (connected) {
    await initializeDatabase();
  } else {
    console.error('❌ Failed to initialize database connection');
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  if (pool) {
    pool.end(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  if (pool) {
    pool.end(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});
