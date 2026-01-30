# EKS RDS Demo - Deployment Status

## ✅ Completed

### Application
- ✅ Copied full-featured upstream app with Swagger docs
- ✅ Updated Dockerfile for AMD64 (t3.medium nodes)
- ✅ Built and tested locally
- ✅ GitHub Actions workflow configured for ghcr.io
- ✅ Added SSM Parameter Store integration

### Kubernetes Manifests
- ✅ Updated deployment.yaml for AMD64 + ghcr.io
- ✅ Updated externalsecret.yaml with `/cotillion/demo/rds` path
- ✅ Updated serviceaccount.yaml with dev account IRSA role
- ✅ Updated ingress.yaml with External DNS annotation
- ✅ ImagePullSecret template ready for ghcr.io

### Configuration
- ✅ Image: `ghcr.io/indyrct/aws-foundation/eks-rds-demo:latest`
- ✅ Account: 855521167861 (dev)
- ✅ Secret path: `/cotillion/demo/rds`
- ✅ IRSA role: `cotillion-dev-eks-rds-demo-irsa`
- ✅ DNS: `eks-rds-demo.dev.infra.indyrct.com` (via External DNS)
- ✅ RDS config: Updated to PostgreSQL 16.8, db.t3.micro, demodb, demoadmin
- ✅ SSM parameter: `/cotillion/demo/ui/background-color` defined
- ✅ DNS: `eks-rds-demo.dev.infra.indyrct.com` (via External DNS)

## ❌ Pending (Before Deployment)

### 1. Create IRSA IAM Role

Role doesn't exist yet. Need to create:
- Role: `cotillion-dev-eks-rds-demo-irsa`
- Policy: Allow access to `/cotillion/demo/*` in Secrets Manager and SSM
- Trust policy: EKS OIDC provider for service account `default:eks-rds-demo-sa`

**Run:**
```bash
cd demo-apps/eks-rds-demo/iam
./create-irsa-role.sh
```

### 2. Deploy Infrastructure

```bash
# Deploy RDS database
cd _workspaces/dev/ap-southeast-2/platform-data
terragrunt apply

# Deploy SSM parameter
cd ../platform
terragrunt apply

# Configure security groups for EKS→RDS connectivity
```

### 3. Build and Push Container

```bash
# Commit code to trigger GitHub Actions
git add .
git commit -m "Add EKS RDS demo app with SSM and External DNS"
git push

# Or build/push manually (requires org admin to grant package permissions)
```

### 4. Create GitHub Container Registry Secret

If ghcr.io repo is private:
```bash
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=<GITHUB_USERNAME> \
  --docker-password=<GITHUB_PAT> \
  --docker-email=<EMAIL>
```

## 📋 Next Steps

1. **Decide on RDS config** - Keep current or update?
2. **Create IRSA role** - Follow reference docs Phase 4
3. **Deploy/verify RDS** - Ensure database is running
4. **Configure security groups** - Allow EKS→RDS on port 5432
5. **Push code** - Trigger GitHub Actions build
6. **Deploy to K8s** - Apply manifests in order
7. **Test** - Verify all endpoints work

## 🔗 References

- Reference docs: `/Users/thiagosinjishimadaramos/dnx/projects/indyrct/references/eks/`
- Upstream app: `/Users/thiagosinjishimadaramos/dnx/projects/upstream/eks-rds-demo/`
- Current location: `aws-foundation/demo-apps/eks-rds-demo/`

## 📝 Application Features

The upstream app includes:
- ✅ Swagger API docs at `/api-docs`
- ✅ Health check at `/health`
- ✅ Database status at `/api/db-status`
- ✅ Network info at `/api/my-ip`
- ✅ **SSM Parameter Store demo** at `/api/ssm-config` (retrieves UI background color)
- ✅ **External DNS** - Automatic DNS record creation at `eks-rds-demo.dev.infra.indyrct.com`
- ✅ CRUD operations for testing
- ✅ Comprehensive error handling
- ✅ Security middleware (helmet, cors)

## 🌐 External DNS Integration

External DNS automatically creates a Route53 DNS record when the ingress is deployed:

**DNS Name:** `eks-rds-demo.dev.infra.indyrct.com`  
**Points to:** ALB created by AWS Load Balancer Controller  
**Hosted Zone:** `dev.infra.indyrct.com` (Z0001162B5L255M0V1XW)

**How it works:**
1. Ingress created with `external-dns.alpha.kubernetes.io/hostname` annotation
2. External DNS controller watches for ingress changes
3. Automatically creates/updates Route53 A record (ALIAS to ALB)
4. DNS propagates in ~60 seconds
5. Access app via friendly name instead of long ALB URL

**Access the app:**
```bash
# Instead of: http://k8s-default-eksrdsde-abc123.ap-southeast-2.elb.amazonaws.com
# Use: http://eks-rds-demo.dev.infra.indyrct.com

curl http://eks-rds-demo.dev.infra.indyrct.com/health
```

## 🎨 SSM Parameter Store Demo

This demo now showcases **both** AWS services:
- **Secrets Manager**: RDS database credentials (sensitive data)
- **SSM Parameter Store**: UI configuration like background color (non-sensitive config)

**SSM Parameter:**
- Path: `/cotillion/demo/ui/background-color`
- Default value: `#1a73e8` (blue)
- Retrieved at runtime via `/api/ssm-config` endpoint

**To change the color:**
```bash
aws ssm put-parameter \
  --name /cotillion/demo/ui/background-color \
  --value "#ff5722" \
  --type String \
  --overwrite \
  --region ap-southeast-2
```

Then refresh the `/api/ssm-config` endpoint to see the new value.
