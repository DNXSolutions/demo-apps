const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
const port = process.env.PORT || 3000;

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'EKS RDS Demo API',
      version: '1.0.0',
      description: `
        # EKS RDS Demo with External Secrets Operator
        
        This API demonstrates secure connectivity between Amazon EKS and RDS PostgreSQL using External Secrets Operator to manage database credentials from AWS Secrets Manager.
        
        ## Architecture
        - **EKS Cluster**: dev-orgname-eks (Private subnets)
        - **RDS PostgreSQL**: dev-orgname-test-db (Secure subnets)  
        - **External Secrets**: Retrieving credentials from AWS Secrets Manager
        - **Network**: Internet → ALB → EKS → RDS
        
        ## Security Features
        - ✅ No hardcoded credentials
        - ✅ IRSA (IAM Roles for Service Accounts)
        - ✅ External Secrets Operator integration
        - ✅ Network isolation (private/secure subnets)
        - ✅ Encrypted RDS storage
        
        ## CRUD Operations
        Test all database operations through this interactive API documentation.
      `,
      contact: {
        name: 'EKS RDS Demo',
        url: 'https://aws.amazon.com/eks/'
      }
    },
    servers: [
      {
        url: 'http://k8s-default-eksrdsde-f5abaae1cc-1360522387.ap-southeast-2.elb.amazonaws.com',
        description: 'Production ALB'
      }
    ],
    tags: [
      {
        name: 'Health',
        description: 'Application health and status endpoints'
      },
      {
        name: 'Logs',
        description: 'CRUD operations for log entries'
      },
      {
        name: 'Database',
        description: 'Database connectivity and status'
      },
      {
        name: 'Security',
        description: 'External Secrets and security information'
      },
      {
        name: 'Network',
        description: 'Network connectivity and NAT Gateway testing'
      }
    ]
  },
  apis: ['./server-swagger.js'], // Path to the API docs
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for Swagger UI
}));
app.use(cors());
app.use(express.json());

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'EKS RDS Demo API',
  swaggerOptions: {
    persistAuthorization: true,
  }
}));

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

/**
 * @swagger
 * components:
 *   schemas:
 *     LogEntry:
 *       type: object
 *       required:
 *         - message
 *       properties:
 *         id:
 *           type: integer
 *           description: Auto-generated unique identifier
 *           example: 1
 *         message:
 *           type: string
 *           description: Log message content
 *           example: "User logged in successfully"
 *         source:
 *           type: string
 *           description: Source of the log entry
 *           example: "authentication"
 *         timestamp:
 *           type: string
 *           format: date-time
 *           description: When the log entry was created
 *           example: "2025-07-04T03:30:00.000Z"
 *     
 *     CreateLogRequest:
 *       type: object
 *       required:
 *         - message
 *       properties:
 *         message:
 *           type: string
 *           description: Log message content
 *           example: "New log entry from API"
 *         source:
 *           type: string
 *           description: Source of the log entry
 *           example: "api"
 *     
 *     UpdateLogRequest:
 *       type: object
 *       required:
 *         - message
 *       properties:
 *         message:
 *           type: string
 *           description: Updated log message content
 *           example: "Updated log message"
 *         source:
 *           type: string
 *           description: Updated source of the log entry
 *           example: "updated"
 *     
 *     HealthResponse:
 *       type: object
 *       properties:
 *         status:
 *           type: string
 *           example: "healthy"
 *         timestamp:
 *           type: string
 *           format: date-time
 *         database:
 *           type: object
 *           properties:
 *             connected:
 *               type: boolean
 *             timestamp:
 *               type: string
 *               format: date-time
 *             host:
 *               type: string
 *         kubernetes:
 *           type: object
 *           properties:
 *             namespace:
 *               type: string
 *             pod:
 *               type: string
 *             service_account:
 *               type: string
 *         secrets:
 *           type: object
 *           properties:
 *             source:
 *               type: string
 *             store:
 *               type: string
 *             secret_name:
 *               type: string
 */

/**
 * @swagger
 * /:
 *   get:
 *     summary: Get application information
 *     description: Returns basic information about the EKS RDS demo application and its architecture
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 architecture:
 *                   type: object
 *                 security:
 *                   type: object
 *                 endpoints:
 *                   type: object
 */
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
      api_docs: '/api-docs',
      health: '/health',
      logs: '/api/logs',
      database: '/api/db-status',
      secrets: '/api/secrets-info'
    }
  });
});

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the application, database connection, and External Secrets integration
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 *       503:
 *         description: Application is unhealthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "unhealthy"
 *                 error:
 *                   type: string
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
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

/**
 * @swagger
 * /api/secrets-info:
 *   get:
 *     summary: Get External Secrets configuration
 *     description: Returns information about the External Secrets Operator configuration and security features
 *     tags: [Security]
 *     responses:
 *       200:
 *         description: External Secrets configuration information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 secrets_configuration:
 *                   type: object
 *                 security_features:
 *                   type: array
 *                   items:
 *                     type: string
 *                 environment_variables:
 *                   type: object
 */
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

/**
 * @swagger
 * /api/logs:
 *   get:
 *     summary: Get all log entries
 *     description: Retrieve all log entries from the PostgreSQL database (limited to 50 most recent)
 *     tags: [Logs]
 *     responses:
 *       200:
 *         description: List of log entries
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 logs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/LogEntry'
 *                 count:
 *                   type: integer
 *                 database_info:
 *                   type: object
 *       503:
 *         description: Database connection not available
 */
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

/**
 * @swagger
 * /api/logs:
 *   post:
 *     summary: Create a new log entry
 *     description: Create a new log entry in the PostgreSQL database
 *     tags: [Logs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateLogRequest'
 *     responses:
 *       201:
 *         description: Log entry created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 log:
 *                   $ref: '#/components/schemas/LogEntry'
 *       400:
 *         description: Bad request - message is required
 *       503:
 *         description: Database connection not available
 */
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

/**
 * @swagger
 * /api/logs/{id}:
 *   put:
 *     summary: Update a log entry
 *     description: Update an existing log entry in the PostgreSQL database
 *     tags: [Logs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: The log entry ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateLogRequest'
 *     responses:
 *       200:
 *         description: Log entry updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 log:
 *                   $ref: '#/components/schemas/LogEntry'
 *       400:
 *         description: Bad request - message is required
 *       404:
 *         description: Log entry not found
 *       503:
 *         description: Database connection not available
 */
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

/**
 * @swagger
 * /api/logs/{id}:
 *   delete:
 *     summary: Delete a log entry
 *     description: Delete a specific log entry from the PostgreSQL database
 *     tags: [Logs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: The log entry ID to delete
 *     responses:
 *       200:
 *         description: Log entry deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 deleted:
 *                   $ref: '#/components/schemas/LogEntry'
 *       404:
 *         description: Log entry not found
 *       503:
 *         description: Database connection not available
 */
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

/**
 * @swagger
 * /api/logs/clear:
 *   delete:
 *     summary: Clear all log entries
 *     description: Delete all log entries from the PostgreSQL database
 *     tags: [Logs]
 *     responses:
 *       200:
 *         description: All log entries cleared successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       503:
 *         description: Database connection not available
 */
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

/**
 * @swagger
 * /api/my-ip:
 *   get:
 *     summary: Get external IP address
 *     description: Shows the external IP address that the EKS pod uses when making outbound requests (NAT Gateway IP)
 *     tags: [Network]
 *     responses:
 *       200:
 *         description: External IP information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 external_ip:
 *                   type: string
 *                   description: The external IP address (NAT Gateway IP)
 *                   example: "3.104.123.45"
 *                 source:
 *                   type: string
 *                   description: Service used to determine IP
 *                   example: "ipify.org"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 network_info:
 *                   type: object
 *                   properties:
 *                     pod_ip:
 *                       type: string
 *                       description: Internal pod IP address
 *                     node_name:
 *                       type: string
 *                       description: EKS node name
 *                     namespace:
 *                       type: string
 *                       description: Kubernetes namespace
 *                 architecture_note:
 *                   type: string
 *                   description: Explanation of the network flow
 *       500:
 *         description: Failed to retrieve external IP
 */
app.get('/api/my-ip', async (req, res) => {
  try {
    const https = require('https');
    const http = require('http');
    
    // Function to get external IP from multiple services
    const getExternalIP = (url, isHttps = true) => {
      return new Promise((resolve, reject) => {
        const client = isHttps ? https : http;
        const request = client.get(url, (response) => {
          let data = '';
          response.on('data', (chunk) => data += chunk);
          response.on('end', () => {
            try {
              // Try to parse as JSON first, then as plain text
              const parsed = JSON.parse(data);
              resolve(parsed.ip || data.trim());
            } catch {
              resolve(data.trim());
            }
          });
        });
        
        request.on('error', reject);
        request.setTimeout(5000, () => {
          request.destroy();
          reject(new Error('Request timeout'));
        });
      });
    };
    
    // Try multiple IP services for reliability
    const ipServices = [
      { url: 'https://api.ipify.org?format=json', name: 'ipify.org', https: true },
      { url: 'https://httpbin.org/ip', name: 'httpbin.org', https: true },
      { url: 'https://api.myip.com', name: 'myip.com', https: true },
      { url: 'http://checkip.amazonaws.com', name: 'amazonaws.com', https: false }
    ];
    
    let externalIP = null;
    let usedService = null;
    
    // Try services in order until one works
    for (const service of ipServices) {
      try {
        externalIP = await getExternalIP(service.url, service.https);
        usedService = service.name;
        break;
      } catch (error) {
        console.log(`Failed to get IP from ${service.name}:`, error.message);
        continue;
      }
    }
    
    if (!externalIP) {
      throw new Error('All IP services failed');
    }
    
    // Get internal network information
    const networkInfo = {
      pod_ip: req.ip || req.connection.remoteAddress,
      node_name: process.env.HOSTNAME || 'unknown',
      namespace: process.env.KUBERNETES_NAMESPACE || 'default',
      service_account: process.env.KUBERNETES_SERVICE_ACCOUNT || 'unknown'
    };
    
    res.json({
      external_ip: externalIP,
      source: usedService,
      timestamp: new Date().toISOString(),
      network_info: networkInfo,
      architecture_note: `This IP (${externalIP}) is your NAT Gateway's public IP. Traffic flows: Pod (${networkInfo.pod_ip}) → Private Subnet → NAT Gateway (${externalIP}) → Internet`,
      network_flow: {
        step1: `EKS Pod IP: ${networkInfo.pod_ip} (Private subnet)`,
        step2: `NAT Gateway: ${externalIP} (Public subnet)`,
        step3: `Internet: External services see ${externalIP}`,
        explanation: "EKS pods in private subnets use NAT Gateway for outbound internet access"
      }
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve external IP',
      details: error.message,
      timestamp: new Date().toISOString(),
      note: 'This could indicate network connectivity issues or all IP services are down'
    });
  }
});

/**
 * @swagger
 * /api/network-test:
 *   get:
 *     summary: Test network connectivity
 *     description: Tests connectivity to various external services to verify NAT Gateway functionality
 *     tags: [Network]
 *     responses:
 *       200:
 *         description: Network connectivity test results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 tests:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       service:
 *                         type: string
 *                       status:
 *                         type: string
 *                       response_time:
 *                         type: number
 *                       error:
 *                         type: string
 *                 summary:
 *                   type: object
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/api/network-test', async (req, res) => {
  try {
    const https = require('https');
    const http = require('http');
    
    const testConnectivity = (url, isHttps = true) => {
      return new Promise((resolve) => {
        const startTime = Date.now();
        const client = isHttps ? https : http;
        
        const request = client.get(url, (response) => {
          const responseTime = Date.now() - startTime;
          resolve({
            status: 'success',
            response_time: responseTime,
            status_code: response.statusCode
          });
        });
        
        request.on('error', (error) => {
          const responseTime = Date.now() - startTime;
          resolve({
            status: 'failed',
            response_time: responseTime,
            error: error.message
          });
        });
        
        request.setTimeout(5000, () => {
          request.destroy();
          const responseTime = Date.now() - startTime;
          resolve({
            status: 'timeout',
            response_time: responseTime,
            error: 'Request timeout (5s)'
          });
        });
      });
    };
    
    // Test various external services
    const testServices = [
      { name: 'AWS Check IP', url: 'http://checkip.amazonaws.com', https: false },
      { name: 'Google DNS', url: 'https://dns.google', https: true },
      { name: 'Cloudflare', url: 'https://1.1.1.1', https: true },
      { name: 'GitHub API', url: 'https://api.github.com', https: true },
      { name: 'IPify API', url: 'https://api.ipify.org', https: true }
    ];
    
    const results = [];
    
    for (const service of testServices) {
      const result = await testConnectivity(service.url, service.https);
      results.push({
        service: service.name,
        url: service.url,
        ...result
      });
    }
    
    const successful = results.filter(r => r.status === 'success').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const timeouts = results.filter(r => r.status === 'timeout').length;
    
    res.json({
      tests: results,
      summary: {
        total_tests: results.length,
        successful: successful,
        failed: failed,
        timeouts: timeouts,
        success_rate: `${Math.round((successful / results.length) * 100)}%`,
        nat_gateway_status: successful > 0 ? 'Working' : 'Issues detected'
      },
      timestamp: new Date().toISOString(),
      note: 'All successful connections prove NAT Gateway is routing traffic correctly from private subnets'
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Network test failed',
      details: error.message,
      timestamp: new Date().toISOString()
    });
  }
});
 *   get:
 *     summary: Get database status and connection information
 *     description: Returns detailed information about the database connection, pool status, and executes test queries
 *     tags: [Database]
 *     responses:
 *       200:
 *         description: Database status information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 database_status:
 *                   type: string
 *                 connection_pool:
 *                   type: object
 *                 connection_config:
 *                   type: object
 *                 queries:
 *                   type: object
 *       503:
 *         description: Database connection not available
 */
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
  console.log(`📚 API Documentation: http://localhost:${port}/api-docs`);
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
