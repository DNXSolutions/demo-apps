# EKS RDS Demo - Dependencies

## Application Dependencies

### Node.js Runtime
- **Node.js**: 18.x (Alpine Linux base image)
- **Package Manager**: npm

### Core Dependencies

#### Web Framework
- **express** (^4.18.2) - Web application framework
- **cors** - Cross-Origin Resource Sharing middleware
- **helmet** - Security headers middleware

#### Database
- **pg** (^8.11.3) - PostgreSQL client for Node.js
  - Connection pooling support
  - SSL/TLS connections
  - Prepared statements

#### AWS SDK
- **@aws-sdk/client-ssm** (^3.x) - AWS Systems Manager Parameter Store client
  - Runtime configuration retrieval
  - IRSA authentication support

#### API Documentation
- **swagger-jsdoc** (^6.2.8) - Generate OpenAPI/Swagger specs from JSDoc comments
- **swagger-ui-express** (^5.0.0) - Serve Swagger UI for interactive API docs

### Development Dependencies
- None (production-ready container)

---

## Infrastructure Dependencies

### AWS Services

#### Compute
- **Amazon EKS** (1.34+)
  - Kubernetes cluster
  - Private endpoint access
  - OIDC provider for IRSA

#### Database
- **Amazon RDS PostgreSQL** (15.4+)
  - Instance: db.t4g.small or larger
  - Storage: 20GB minimum (encrypted)
  - Backup retention: 7 days recommended
  - Network: Private/secure subnets

#### Secrets Management
- **AWS Secrets Manager**
  - RDS credentials storage
  - GHCR credentials storage
  - KMS encryption

#### Configuration
- **AWS Systems Manager Parameter Store**
  - Runtime configuration parameters
  - Example: `/cotillion/demo/ui/background-color`

#### Networking
- **Application Load Balancer (ALB)**
  - Internet-facing
  - Health checks
  - Target group management

- **Route53**
  - DNS record management
  - Hosted zone required

- **VPC**
  - Public subnets (ALB, NAT Gateway)
  - Private subnets (EKS nodes)
  - Secure subnets (RDS)
  - NAT Gateway for outbound traffic

#### Identity & Access
- **IAM**
  - IRSA role for service account
  - Policies for Secrets Manager and SSM access
  - OIDC provider trust relationship

### Kubernetes Add-ons

#### Required
- **External Secrets Operator** (0.9.0+)
  - Syncs secrets from AWS Secrets Manager
  - Creates Kubernetes secrets automatically
  - Refresh interval: 1 hour (configurable)

- **AWS Load Balancer Controller** (2.6.0+)
  - Provisions ALB from Ingress resources
  - Manages target groups
  - Health check configuration

- **External DNS** (0.13.0+)
  - Automatic Route53 DNS record creation
  - Syncs from Ingress annotations
  - Hosted zone integration

#### Optional
- **Cert Manager** (1.13.0+)
  - TLS certificate management
  - Let's Encrypt integration
  - Certificate renewal automation

---

## Container Registry

### GitHub Container Registry (GHCR)
- **Registry**: ghcr.io
- **Repository**: indyrct/aws-foundation/eks-rds-demo
- **Authentication**: GitHub Personal Access Token (PAT)
  - Scope: `read:packages`
  - Bot account recommended for production

### Alternative: Amazon ECR
- **Registry**: 855521167861.dkr.ecr.ap-southeast-2.amazonaws.com
- **Repository**: eks-rds-demo
- **Authentication**: AWS IAM (via IRSA)

---

## Development Tools

### Required for Deployment
- **kubectl** (1.28+) - Kubernetes CLI
- **AWS CLI** (2.x) - AWS resource management
- **Docker** (20.x+) - Container builds (optional, CI/CD handles this)
- **git** - Version control

### Optional
- **Terragrunt** (0.50+) - Infrastructure provisioning
- **GitHub CLI (gh)** - Workflow management
- **jq** - JSON processing

---

## Network Requirements

### Inbound
- **Port 80** (HTTP) - ALB to EKS pods
- **Port 443** (HTTPS) - Optional, for TLS termination

### Outbound
- **Port 443** (HTTPS)
  - AWS API endpoints (Secrets Manager, SSM, ECR)
  - GitHub Container Registry (ghcr.io)
  - External IP services (ipify.org, etc.)

- **Port 5432** (PostgreSQL)
  - EKS pods to RDS database

### Security Groups
- **ALB Security Group**
  - Inbound: 0.0.0.0/0:80, 0.0.0.0/0:443
  - Outbound: EKS node security group

- **EKS Node Security Group**
  - Inbound: ALB security group
  - Outbound: RDS security group, NAT Gateway

- **RDS Security Group**
  - Inbound: EKS node security group:5432
  - Outbound: None required

---

## Environment Variables

### Required (Injected by External Secrets)
```bash
DB_HOST          # RDS endpoint
DB_PORT          # Database port (5432)
DB_NAME          # Database name
DB_USER          # Database username
DB_PASSWORD      # Database password
```

### Optional (Kubernetes)
```bash
PORT                        # Application port (default: 3000)
AWS_REGION                  # AWS region (default: ap-southeast-2)
KUBERNETES_NAMESPACE        # Pod namespace
KUBERNETES_SERVICE_ACCOUNT  # Service account name
HOSTNAME                    # Pod name
```

---

## Minimum Resource Requirements

### Application Pod
- **CPU**: 100m (request), 500m (limit)
- **Memory**: 128Mi (request), 512Mi (limit)
- **Replicas**: 3 (for high availability)

### RDS Instance
- **Instance Type**: db.t4g.small minimum
- **Storage**: 20GB minimum
- **IOPS**: 3000 (gp3)

### EKS Cluster
- **Node Type**: t3.medium or larger
- **Nodes**: 2 minimum (for HA)
- **Kubernetes Version**: 1.28+

---

## Version Compatibility Matrix

| Component | Minimum Version | Tested Version | Notes |
|-----------|----------------|----------------|-------|
| Node.js | 18.0 | 18.19 | Alpine Linux base |
| PostgreSQL | 15.0 | 15.4 | RDS managed |
| Kubernetes | 1.28 | 1.34 | EKS managed |
| External Secrets | 0.9.0 | 0.9.11 | Helm chart |
| AWS LB Controller | 2.6.0 | 2.6.2 | Helm chart |
| External DNS | 0.13.0 | 0.14.0 | Helm chart |

---

## Installation Order

1. **AWS Infrastructure** (Terragrunt)
   - VPC, subnets, security groups
   - EKS cluster
   - RDS database
   - Secrets Manager secrets
   - IAM roles and policies

2. **Kubernetes Add-ons**
   - External Secrets Operator
   - AWS Load Balancer Controller
   - External DNS
   - Cert Manager (optional)

3. **Application Deployment**
   - IRSA service account
   - External Secrets configuration
   - Application deployment
   - Service and Ingress

---

## Health Check Dependencies

The application performs health checks on:
- PostgreSQL database connection
- AWS Secrets Manager access (via External Secrets)
- AWS SSM Parameter Store access (via IRSA)
- Network connectivity (NAT Gateway)

All dependencies must be healthy for the application to report healthy status.
