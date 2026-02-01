# Demo Apps

Production-ready demo applications and deployment templates for AWS.

## Why Demo Apps?

### The Problem

When working with clients or building proofs of concept, teams often face:

- **Time-consuming setup** - Spending days configuring EKS, RDS, secrets management, and CI/CD for each new project
- **Security gaps** - Missing best practices like IRSA, proper secrets management, or least-privilege IAM
- **Inconsistent patterns** - Each project implements things differently, making maintenance harder
- **Knowledge barriers** - New team members struggle to understand complex AWS integrations
- **Repetitive work** - Rebuilding the same infrastructure patterns for every client engagement

### The Solution

Pre-built, production-ready applications that demonstrate AWS best practices and can be deployed in minutes, not days.

### When to Use

**Client Engagements:**
- Quickly demonstrate AWS capabilities during sales calls
- Provide working examples for architecture discussions
- Accelerate POC delivery from weeks to hours
- Show security best practices in action

**Internal Projects:**
- Bootstrap new microservices with proven patterns
- Onboard new team members with working examples
- Test new AWS services or features
- Create training materials and workshops

**Architecture Validation:**
- Prove concepts before committing to full implementation
- Test integration patterns (EKS + RDS, Lambda + DynamoDB, etc.)
- Validate security controls and compliance requirements
- Benchmark performance and costs

### What It Saves

**Time:**
- **Setup:** 2-3 days → 30 minutes
- **Security configuration:** 1-2 days → Pre-configured
- **CI/CD setup:** 1 day → Included
- **Documentation:** 1-2 days → Complete guides provided

**Cost:**
- Avoid billable hours spent on repetitive setup
- Reduce cloud costs from trial-and-error deployments
- Faster time-to-value for client engagements

**Risk:**
- Production-tested patterns reduce deployment failures
- Security best practices built-in from day one
- Consistent architecture across projects

### Real-World Impact

**Before:** "We need 2 weeks to set up a demo environment for the client presentation"  
**After:** "The demo is running, here's the URL"

**Before:** "How do we implement IRSA with External Secrets again?"  
**After:** "Check the eks-rds-app, it's already configured"

**Before:** "We need to document our EKS deployment process"  
**After:** "Use the demo-apps documentation as a template"

---

## Available Apps

### [eks-rds-app](./eks-rds-app)

Generic, configurable Node.js application template for AWS EKS with RDS PostgreSQL integration.

**Features:**
- Fully configurable (no hardcoded values)
- Multi-environment support (dev, staging, prod)
- Secure by default (IRSA, External Secrets, OIDC)
- CI/CD ready (GitHub Actions for GHCR and ECR)
- Production patterns (health checks, auto-scaling, monitoring)

**Quick Start:**
```bash
cd eks-rds-app
cp config.local.yaml.example config.local.yaml
# Edit config.local.yaml with your values
./iam/create-iam-role.sh
./deploy.sh
```

See [eks-rds-app/README.md](./eks-rds-app/README.md) for full documentation.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT

