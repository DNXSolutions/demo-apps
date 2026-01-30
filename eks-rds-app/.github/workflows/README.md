# GitHub Actions Configuration

This workflow supports both GitHub Container Registry (GHCR) and Amazon ECR.

## Repository Variables

Configure these in your GitHub repository settings (Settings → Secrets and variables → Actions → Variables):

### Required Variables

- `IMAGE_NAME` - Container image name/repository (e.g., `my-org/my-app`)
- `AWS_REGION` - AWS region for ECR (default: `ap-southeast-2`)
- `ECR_REGISTRY` - ECR registry URL (e.g., `123456789.dkr.ecr.us-east-1.amazonaws.com`)

### Required Secrets (for ECR only)

- `AWS_ACCESS_KEY_ID` - AWS access key for ECR authentication
- `AWS_SECRET_ACCESS_KEY` - AWS secret key for ECR authentication

## Usage

### Automatic Trigger

The workflow runs automatically on push to `main` or `master` branches when files in `app/` or the workflow file change.

### Manual Trigger

Run manually with custom settings:

```bash
gh workflow run eks-rds-app.yml \
  -f registry=ghcr \
  -f image_name=my-custom-app
```

Or via GitHub UI: Actions → Build and Push EKS RDS App → Run workflow

## Registry Options

### GitHub Container Registry (Default)

- No additional configuration needed
- Uses `GITHUB_TOKEN` automatically
- Images: `ghcr.io/IMAGE_NAME:tag`

### Amazon ECR

Set workflow input `registry=ecr` and configure:
- Repository variables: `ECR_REGISTRY`, `AWS_REGION`
- Repository secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

## Image Tags

The workflow creates multiple tags:
- `latest` - Latest build from default branch
- `main` or `master` - Branch name
- `main-abc1234` - Branch with commit SHA
