# EKS RDS App - Generic Deployment Template

A production-ready, configurable application template for deploying Node.js applications on AWS EKS with RDS PostgreSQL integration.

## 🎯 Overview

This is a **generic, reusable template** that can be deployed in any AWS environment. All project-specific values are externalized into configuration files.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     Internet / Users                                    │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                                 ▼
                    ┌────────────────────────┐
                    │   Route53 DNS Record   │
                    │   {your-app}.{domain}  │
                    │    (External DNS)      │
                    └───────────┬────────────┘
                                │
                                ▼
                    ┌────────────────────────┐
                    │  Application Load      │
                    │  Balancer (ALB)        │
                    │  (AWS LB Controller)   │
                    └───────────┬────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                         EKS Cluster ({your-cluster})                      │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │                    Namespace: {your-namespace}                      │  │
│  │                                                                     │  │
│  │  ┌──────────────────┐         ┌──────────────────────────────┐    │  │
│  │  │  ServiceAccount  │────────▶│  External Secrets Operator   │    │  │
│  │  │  {app-name}-sa   │  IRSA   │                              │    │  │
│  │  │                  │         │  Syncs from:                 │    │  │
│  │  │ IRSA Role:       │         │  - Secrets Manager           │    │  │
│  │  │ {role-name}      │         │    {secrets-path}            │    │  │
│  │  └──────────────────┘         └──────────┬───────────────────┘    │  │
│  │           │                               │                        │  │
│  │           │                               ▼                        │  │
│  │           │                    ┌──────────────────┐                │  │
│  │           │                    │  K8s Secret      │                │  │
│  │           │                    │  rds-credentials │                │  │
│  │           │                    └──────────┬───────┘                │  │
│  │           │                               │                        │  │
│  │           ▼                               ▼                        │  │
│  │  ┌─────────────────────────────────────────────────────────────┐  │  │
│  │  │         Deployment: {app-name} ({replicas} replicas)        │  │  │
│  │  │                                                              │  │  │
│  │  │  - Node.js Express App                                      │  │  │
│  │  │  - Connects to RDS PostgreSQL                               │  │  │
│  │  │  - Reads SSM parameters at runtime                          │  │  │
│  │  │  - Swagger API documentation                                │  │  │
│  │  │                                                              │  │  │
│  │  │  Environment:                                                │  │  │
│  │  │  - DB credentials from K8s Secret (External Secrets)        │  │  │
│  │  │  - AWS SDK uses IRSA for SSM/Secrets Manager access        │  │  │
│  │  └─────────────────────────────────────────────────────────────┘  │  │
│  │           │                                                        │  │
│  │           ▼                                                        │  │
│  │  ┌─────────────────┐                                              │  │
│  │  │    Service      │                                              │  │
│  │  │  ClusterIP:80   │                                              │  │
│  │  └─────────────────┘                                              │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
                    ┌────────────────────────┐
                    │   RDS PostgreSQL       │
                    │  {database-name}       │
                    │  (Private Subnets)     │
                    └────────────────────────┘

External AWS Services:
┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐
│  Secrets Manager     │  │  SSM Parameter Store │  │  Route53 Hosted Zone │
│  {secrets-path}      │  │  {ssm-path}          │  │  {your-domain}       │
│  (RDS credentials)   │  │  (Runtime config)    │  │                      │
└──────────────────────┘  └──────────────────────┘  └──────────────────────┘

CI/CD:
┌──────────────────────┐  ┌──────────────────────┐
│  GitHub Actions      │  │  Container Registry  │
│  - build-ghcr.yml    │─▶│  - GHCR (ghcr.io)    │
│  - build-ecr.yml     │  │  - ECR (AWS)         │
└──────────────────────┘  └──────────────────────┘
```

**Key Components:**
- **External DNS** - Automatic Route53 DNS record creation
- **AWS Load Balancer Controller** - Provisions ALB from Ingress
- **External Secrets Operator** - Syncs secrets from AWS to Kubernetes
- **IRSA** - IAM Roles for Service Accounts (pod-level AWS permissions)
- **RDS PostgreSQL** - Managed database in private subnets
- **Secrets Manager** - Secure credential storage
- **SSM Parameter Store** - Runtime configuration

### Key Features

- ✅ **Fully Configurable** - No hardcoded values
- ✅ **Multi-Environment** - Dev, staging, prod ready
- ✅ **Secure by Default** - IRSA, External Secrets, OIDC
- ✅ **CI/CD Ready** - GitHub Actions for GHCR and ECR
- ✅ **Production Patterns** - Health checks, auto-scaling, monitoring

## 🚀 Quick Start

### 1. Configure

```bash
# Copy example configuration
cp config.local.yaml.example config.local.yaml

# Edit with your values
vim config.local.yaml
```

See [CONFIGURATION.md](CONFIGURATION.md) for detailed configuration options.

### 2. Create IAM Role

```bash
./iam/create-iam-role.sh
```

### 3. Deploy

```bash
./deploy.sh
```

That's it! The script will:
- Validate configuration
- Generate Kubernetes manifests
- Apply to your cluster
- Wait for deployment to complete

## 📋 Prerequisites

### Required Tools

- **kubectl** (1.28+)
- **yq** (4.x) - `brew install yq`
- **AWS CLI** (2.x)
- **envsubst** (usually pre-installed)

### AWS Infrastructure

- EKS cluster with OIDC provider
- RDS PostgreSQL database
- Secrets Manager secrets for:
  - RDS credentials
  - Container registry credentials (if using GHCR)
- Route53 hosted zone (for DNS)

### Kubernetes Add-ons

- External Secrets Operator
- AWS Load Balancer Controller
- External DNS

## 📁 Project Structure

```
eks-rds-app/
├── config.yaml                    # Default configuration
├── config.local.yaml.example      # Configuration template
├── deploy.sh                      # Deployment script
├── CONFIGURATION.md               # Configuration guide
├── DEPENDENCIES.md                # Dependencies documentation
├── app/
│   ├── server.js                  # Application code
│   ├── package.json
│   └── Dockerfile
├── k8s/
│   ├── templates/                 # Templated manifests
│   │   ├── serviceaccount.yaml
│   │   ├── secretstore.yaml
│   │   ├── externalsecret.yaml
│   │   ├── deployment.yaml
│   │   ├── service.yaml
│   │   └── ingress.yaml
│   └── generated/                 # Generated manifests (git-ignored)
├── iam/
│   ├── templates/                 # Templated IAM policies
│   │   ├── secrets-policy.json
│   │   └── trust-policy.json
│   ├── create-iam-role.sh         # IAM setup script
│   └── generated/                 # Generated policies (git-ignored)
└── .github/
    └── workflows/
        ├── build-ghcr.yml         # GitHub Container Registry
        └── build-ecr.yml          # Amazon ECR (OIDC)
```

## ⚙️ Configuration

All configuration is in `config.yaml` (or `config.local.yaml` for local overrides).

### Minimal Configuration

```yaml
aws:
  account_id: "123456789012"
  region: "us-east-1"
  profile: "default"

cluster:
  name: "my-eks-cluster"
  namespace: "default"

app:
  name: "my-app"

database:
  name: "mydb"

secrets:
  rds_path: "/myproject/rds"
  base_path: "/myproject"

iam:
  role_name: "my-cluster-my-app-irsa"
  policy_name: "my-cluster-my-app-secrets-policy"
  service_account: "my-app-sa"

registry:
  type: "ghcr"
  ghcr:
    repository: "my-org/my-app"

ingress:
  hostname: "my-app.example.com"
```

See [CONFIGURATION.md](CONFIGURATION.md) for all options and examples.

## 🔐 Security Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Security Layers                         │
├─────────────────────────────────────────────────────────────┤
│ 1. Network Isolation                                        │
│    - Private EKS cluster endpoint                           │
│    - RDS in private subnets                                 │
│    - Security groups restrict traffic                       │
├─────────────────────────────────────────────────────────────┤
│ 2. Identity & Access                                        │
│    - IRSA for pod AWS access (no static credentials)        │
│    - Least privilege IAM policies                           │
│    - OIDC for GitHub Actions (no AWS keys)                  │
├─────────────────────────────────────────────────────────────┤
│ 3. Secrets Management                                       │
│    - AWS Secrets Manager for sensitive data                 │
│    - External Secrets Operator for K8s sync                 │
│    - Encrypted at rest (KMS)                                │
│    - Encrypted in transit (TLS)                             │
├─────────────────────────────────────────────────────────────┤
│ 4. Application Security                                     │
│    - Read-only root filesystem                              │
│    - Non-root user (node:node)                              │
│    - Resource limits (CPU, memory)                          │
│    - Health checks (liveness, readiness)                    │
└─────────────────────────────────────────────────────────────┘
```

## 🔄 CI/CD

### GitHub Container Registry (GHCR)

Uses `build-ghcr.yml` workflow:
- Automatic builds on push to `main`
- Uses `GITHUB_TOKEN` (no setup needed)
- Configure repository variable: `IMAGE_NAME`

### Amazon ECR

Uses `build-ecr.yml` workflow:
- OIDC authentication (no AWS keys!)
- Configure repository variables:
  - `AWS_ROLE_ARN` - OIDC role ARN
  - `AWS_REGION` - AWS region
  - `ECR_REPOSITORY` - Repository name

## 📊 API Endpoints

| Endpoint | Description |
|----------|-------------|
| `/` | Application info |
| `/health` | Health check |
| `/api-docs` | Swagger UI |
| `/api/db-status` | Database status |
| `/api/ssm-config` | SSM Parameter demo |
| `/api/logs` | CRUD operations |
| `/api/my-ip` | Network info |

## 🛠️ Common Tasks

### Update Configuration

```bash
# Edit config
vim config.local.yaml

# Redeploy
./deploy.sh
```

### Update Application Code

```bash
# Make changes to app/server.js
# Commit and push (triggers CI/CD)
git add app/
git commit -m "feat: update application"
git push

# Or build manually
cd app
docker build -t my-image .
docker push my-image

# Restart deployment
kubectl rollout restart deployment/my-app
```

### Update IAM Permissions

```bash
# Edit iam/templates/secrets-policy.json
# Regenerate and apply
./iam/create-iam-role.sh
```

### Scale Application

```bash
# Edit config.yaml
app:
  replicas: 5

# Redeploy
./deploy.sh

# Or scale directly
kubectl scale deployment/my-app --replicas=5
```

### View Logs

```bash
# All pods
kubectl logs -l app=my-app -f

# Specific pod
kubectl logs my-app-xxxxx-xxxxx -f
```

### Check Status

```bash
# Pods
kubectl get pods -l app=my-app

# Deployment
kubectl get deployment my-app

# Ingress
kubectl get ingress my-app-ingress

# External Secrets
kubectl get externalsecret
```

## 🐛 Troubleshooting

### Pods Not Starting

```bash
# Check pod events
kubectl describe pod my-app-xxxxx

# Check logs
kubectl logs my-app-xxxxx

# Common issues:
# - Image pull errors: Check registry credentials
# - Secret sync errors: Check External Secrets status
# - Database connection: Check RDS security groups
```

### Secrets Not Syncing

```bash
# Check ExternalSecret status
kubectl get externalsecret
kubectl describe externalsecret rds-external-secret

# Check External Secrets Operator logs
kubectl logs -n external-secrets -l app.kubernetes.io/name=external-secrets

# Verify secret exists in AWS
aws secretsmanager describe-secret --secret-id /your/path
```

### Ingress No Address

```bash
# Check ingress status
kubectl describe ingress my-app-ingress

# Check ALB Controller logs
kubectl logs -n kube-system -l app.kubernetes.io/name=aws-load-balancer-controller

# Verify subnet tags for ALB
```

See [CONFIGURATION.md](CONFIGURATION.md) for more troubleshooting tips.

## 📚 Documentation

- [CONFIGURATION.md](CONFIGURATION.md) - Complete configuration guide
- [DEPENDENCIES.md](DEPENDENCIES.md) - Dependencies and requirements
- [Swagger UI](http://<your-app-url>/api-docs) - API documentation

## 🎯 Use Cases

This template is ideal for:

- **Microservices** - Deploy multiple instances with different configs
- **Multi-tenant** - Separate namespaces per tenant
- **Multi-environment** - Dev, staging, prod with same codebase
- **Proof of Concepts** - Quick AWS EKS + RDS setup
- **Learning** - Best practices for EKS deployments

## 🔄 Migration Guide

Migrating from hardcoded version? See [CONFIGURATION.md - Migration](CONFIGURATION.md#migration-from-hardcoded-values)

## 📝 License

MIT

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Update configuration examples
4. Test in your environment
5. Submit a pull request
