const express = require('express');
const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');

const app = express();
const port = process.env.PORT || 3000;

const ssmClient = new SSMClient({ region: process.env.AWS_REGION || 'ap-southeast-2' });

// Serve a simple HTML page with dynamic background color
app.get('/', async (req, res) => {
  try {
    const command = new GetParameterCommand({
      Name: '/cotillion/demo/ui/background-color'
    });
    const response = await ssmClient.send(command);
    const bgColor = response.Parameter.Value;

    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>EKS RDS Demo - SSM Parameter</title>
        <style>
          body {
            background-color: ${bgColor};
            color: white;
            font-family: Arial, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
          }
          .container {
            text-align: center;
            background: rgba(0,0,0,0.3);
            padding: 40px;
            border-radius: 10px;
          }
          h1 { margin: 0 0 20px 0; }
          .info { margin: 10px 0; }
          code { background: rgba(255,255,255,0.2); padding: 5px 10px; border-radius: 3px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>🎨 SSM Parameter Demo</h1>
          <div class="info">Background color from SSM Parameter Store</div>
          <div class="info"><code>/cotillion/demo/ui/background-color</code></div>
          <div class="info">Current value: <code>${bgColor}</code></div>
          <div style="margin-top: 30px;">
            <a href="/api/ssm-config" style="color: white;">View API Response</a>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    res.status(500).send(`Error: ${error.message}`);
  }
});

// API endpoint to get SSM parameter
app.get('/api/ssm-config', async (req, res) => {
  try {
    const command = new GetParameterCommand({
      Name: '/cotillion/demo/ui/background-color'
    });
    const response = await ssmClient.send(command);
    
    res.json({
      parameter: response.Parameter.Name,
      value: response.Parameter.Value,
      type: response.Parameter.Type,
      lastModified: response.Parameter.LastModifiedDate,
      version: response.Parameter.Version
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`SSM demo running on port ${port}`);
});
