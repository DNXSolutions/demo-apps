# Configuration Guide

This guide explains how to configure the EKS RDS App for deployment in any AWS environment.

## Quick Start

1. Copy the example configuration:
   ```bash
   cp config.local.yaml.example config.local.yaml
   ```

2. Edit `config.local.yaml` with your values

3. Create IAM role:
   ```bash
   ./iam/create-iam-role.sh
   ```

4. Deploy application:
   ```bash
   ./deploy.sh
   ```

---

## Configuration File

The app uses `config.yaml` for configuration. For local/custom deployments, create `config.local.yaml` (git-ignored).

### AWS Configuration

```yaml
aws:
  account_id: "123456789012"  # Your AWS account ID
  region: "us-east-1"         # AWS region
  profile: "default"          # AWS CLI profile name
```

**Required:** All fields  
**How to get:**
```bash
aws sts get-caller-identity --query Account --output text
```

### EKS Cluster

```yaml
cluster:
  name: "my-eks-cluster"      # EKS cluster name
  namespace: "default"        # Kubernetes namespace
```

**Required:** `name`  
**Optional:** `namespace` (default: `default`)

### Application

```yaml
app:
  name: "my-app"              # Application name (used in K8s resources)
  replicas: 3                 # Number of pod replicas
  port: 3000                  # Application port
```

**Required:** `name`  
**Optional:** `replicas` (default: 3), `port` (default: 3000)

### Database

```yaml
database:
  name: "mydb"                      # Database name
  instance_identifier: "mydb-rds"   # RDS instance identifier
```

**Required:** `name`  
**Optional:** `instance_identifier` (for reference only)

### Secrets Manager

```yaml
secrets:
  rds_path: "/myproject/rds"              # RDS credentials path
  ghcr_path: "/deploy/github/ghcr"       # GHCR credentials path
  base_path: "/myproject"                 # Base path for secrets
```

**Required:** `rds_path`, `base_path`  
**Optional:** `ghcr_path` (only if using GHCR)

**Secret Format (RDS):**
```json
{
  "username": "dbuser",
  "password": "dbpass",
  "host": "mydb.region.rds.amazonaws.com",
  "port": 5432,
  "engine": "postgres",
  "endpoint": "mydb.region.rds.amazonaws.com:5432"
}
```

**Secret Format (GHCR):**
```json
{
  "username": "github-bot",
  "password": "ghp_xxxxx",
  "email": "bot@example.com"
}
```

### SSM Parameters

```yaml
ssm:
  base_path: "/myproject"
  ui_background_color: "/myproject/ui/background-color"
```

**Required:** `base_path`  
**Optional:** `ui_background_color` (demo parameter)

**Create parameters:**
```bash
aws ssm put-parameter \
  --name "/myproject/ui/background-color" \
  --value "#1a73e8" \
  --type String
```

### IAM / IRSA

```yaml
iam:
  role_name: "my-cluster-my-app-irsa"
  policy_name: "my-cluster-my-app-secrets-policy"
  service_account: "my-app-sa"
```

**Required:** All fields  
**Naming convention:** `{cluster}-{app}-irsa` for role, `{cluster}-{app}-secrets-policy` for policy

### Container Registry

#### Option 1: GitHub Container Registry (GHCR)

```yaml
registry:
  type: "ghcr"
  ghcr:
    url: "ghcr.io"
    repository: "my-org/my-repo/my-app"
    image_pull_secret: "ghcr-secret"
```

**Required:** `repository`  
**Setup:** Store credentials in Secrets Manager at `ghcr_path`

#### Option 2: Amazon ECR

```yaml
registry:
  type: "ecr"
  ecr:
    url: "123456789012.dkr.ecr.us-east-1.amazonaws.com"
    repository: "my-app"
```

**Required:** `url`, `repository`  
**Setup:** Create ECR repository first

### Ingress / DNS

```yaml
ingress:
  enabled: true
  hostname: "my-app.example.com"
  annotations:
    alb_scheme: "internet-facing"    # or "internal"
    alb_target_type: "ip"            # or "instance"
```

**Required:** `hostname`  
**Optional:** `enabled` (default: true), annotations

**Prerequisites:**
- Route53 hosted zone for domain
- External DNS installed in cluster
- AWS Load Balancer Controller installed

### Network

```yaml
network:
  vpc_cidr: "10.0.0.0/16"
```

**Optional:** For documentation/reference only

---

## Environment-Specific Examples

### Development Environment

```yaml
aws:
  account_id: "123456789012"
  region: "us-east-1"
  profile: "dev"

cluster:
  name: "dev-eks"
  namespace: "default"

app:
  name: "myapp-dev"
  replicas: 2

database:
  name: "myapp_dev"

secrets:
  rds_path: "/dev/myapp/rds"
  base_path: "/dev/myapp"

ssm:
  base_path: "/dev/myapp"

iam:
  role_name: "dev-eks-myapp-irsa"
  policy_name: "dev-eks-myapp-secrets-policy"
  service_account: "myapp-sa"

registry:
  type: "ghcr"
  ghcr:
    repository: "my-org/myapp"

ingress:
  hostname: "myapp.dev.example.com"
```

### Production Environment

```yaml
aws:
  account_id: "987654321098"
  region: "us-east-1"
  profile: "prod"

cluster:
  name: "prod-eks"
  namespace: "production"

app:
  name: "myapp"
  replicas: 5

database:
  name: "myapp_prod"

secrets:
  rds_path: "/prod/myapp/rds"
  base_path: "/prod/myapp"

ssm:
  base_path: "/prod/myapp"

iam:
  role_name: "prod-eks-myapp-irsa"
  policy_name: "prod-eks-myapp-secrets-policy"
  service_account: "myapp-sa"

registry:
  type: "ecr"
  ecr:
    url: "987654321098.dkr.ecr.us-east-1.amazonaws.com"
    repository: "myapp"

ingress:
  hostname: "myapp.example.com"
  annotations:
    alb_scheme: "internet-facing"
```

---

## GitHub Actions Configuration

### For GHCR (build-ghcr.yml)

**Repository Variables:**
- `IMAGE_NAME` - Image repository (e.g., `my-org/my-app`)

**No secrets needed** - uses `GITHUB_TOKEN` automatically

### For ECR (build-ecr.yml)

**Repository Variables:**
- `AWS_ROLE_ARN` - OIDC role ARN (e.g., `arn:aws:iam::123456789012:role/github-actions-role`)
- `AWS_REGION` - AWS region (e.g., `us-east-1`)
- `ECR_REPOSITORY` - ECR repository name (e.g., `my-app`)

**Setup OIDC:**
1. Create GitHub OIDC provider in AWS IAM
2. Create IAM role with trust policy for GitHub Actions
3. Attach ECR push permissions to role

---

## Validation

### Check Configuration

```bash
# Validate YAML syntax
yq '.' config.yaml

# Check required fields
yq '.aws.account_id' config.yaml
yq '.cluster.name' config.yaml
yq '.app.name' config.yaml
```

### Test AWS Access

```bash
# Verify AWS credentials
aws sts get-caller-identity --profile YOUR_PROFILE

# Check EKS cluster access
aws eks describe-cluster --name YOUR_CLUSTER --region YOUR_REGION

# Verify secrets exist
aws secretsmanager describe-secret --secret-id YOUR_RDS_PATH --region YOUR_REGION
```

### Test Kubernetes Access

```bash
# Update kubeconfig
aws eks update-kubeconfig --name YOUR_CLUSTER --region YOUR_REGION

# Verify access
kubectl get nodes
kubectl get ns
```

---

## Troubleshooting

### Configuration Not Found

**Error:** `config.yaml not found`  
**Solution:** Create `config.yaml` or `config.local.yaml` in the project root

### Invalid YAML

**Error:** `yaml: unmarshal errors`  
**Solution:** Validate YAML syntax with `yq '.' config.yaml`

### Missing Required Fields

**Error:** `AWS_ACCOUNT_ID is not set`  
**Solution:** Ensure all required fields are populated in config.yaml

### OIDC Provider Not Found

**Error:** `Could not get OIDC provider`  
**Solution:** Verify EKS cluster has OIDC provider enabled:
```bash
aws eks describe-cluster --name YOUR_CLUSTER --query "cluster.identity.oidc.issuer"
```

### Secret Not Found

**Error:** `ResourceNotFoundException: Secrets Manager can't find the specified secret`  
**Solution:** Create the secret in AWS Secrets Manager:
```bash
aws secretsmanager create-secret \
  --name /your/path \
  --secret-string '{"username":"user","password":"pass",...}'
```

---

## Best Practices

1. **Never commit `config.local.yaml`** - It's git-ignored for security
2. **Use separate configs per environment** - dev, staging, prod
3. **Follow naming conventions** - `{env}-{cluster}-{app}` pattern
4. **Rotate secrets regularly** - External Secrets Operator syncs automatically
5. **Use least privilege IAM policies** - Only grant necessary permissions
6. **Test in dev first** - Validate configuration before production
7. **Document custom values** - Add comments in your config files
8. **Version control `config.yaml`** - Track default/example configurations

---

## Migration from Hardcoded Values

If migrating from the original hardcoded version:

1. **Identify current values:**
   - Cluster name, database name, AWS account
   - Secrets paths, IAM role names
   - Container registry and image names

2. **Create config.yaml** with those values

3. **Test deployment:**
   ```bash
   ./deploy.sh
   ```

4. **Verify application:**
   - Check pods are running
   - Test endpoints
   - Verify secrets are synced

5. **Update CI/CD:**
   - Configure GitHub repository variables
   - Test workflow runs
