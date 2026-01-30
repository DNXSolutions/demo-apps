# Demo Apps

Production-ready demo applications and deployment templates for AWS.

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

