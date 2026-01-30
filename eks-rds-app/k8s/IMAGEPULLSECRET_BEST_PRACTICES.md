# ImagePullSecret Best Practices

## Production Approach

For production deployments, use a dedicated service account instead of personal credentials.

### Option 1: GitHub Bot Account (Recommended)

1. **Create a bot account:**
   - Create GitHub user: `indyrct-deploy-bot`
   - Add to `indyrct` organization with read-only access
   - Grant access to the `aws-foundation` repository

2. **Generate PAT for bot account:**
   ```bash
   # Login as bot account
   # Go to: https://github.com/settings/tokens
   # Create token with scope: read:packages
   # Save token securely (e.g., AWS Secrets Manager)
   ```

3. **Create Kubernetes secret:**
   ```bash
   kubectl create secret docker-registry ghcr-secret \
     --docker-server=ghcr.io \
     --docker-username=indyrct-deploy-bot \
     --docker-password=<BOT_PAT> \
     --docker-email=deploy-bot@indyrct.com \
     --namespace=default
   ```

### Option 2: Store PAT in AWS Secrets Manager

Store the GitHub PAT in AWS Secrets Manager and use External Secrets Operator to sync it:

```yaml
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: ghcr-credentials
  namespace: default
spec:
  refreshInterval: 24h
  secretStoreRef:
    name: aws-secrets-manager
    kind: SecretStore
  target:
    name: ghcr-secret
    creationPolicy: Owner
    template:
      type: kubernetes.io/dockerconfigjson
      data:
        .dockerconfigjson: |
          {
            "auths": {
              "ghcr.io": {
                "username": "{{ .username }}",
                "password": "{{ .password }}",
                "email": "{{ .email }}",
                "auth": "{{ printf "%s:%s" .username .password | b64enc }}"
              }
            }
          }
  data:
  - secretKey: username
    remoteRef:
      key: /deploy/github/ghcr
      property: username
  - secretKey: password
    remoteRef:
      key: /deploy/github/ghcr
      property: password
  - secretKey: email
    remoteRef:
      key: /deploy/github/ghcr
      property: email
```

Then store in AWS Secrets Manager:
```bash
aws secretsmanager create-secret \
  --name /deploy/github/ghcr \
  --secret-string '{
    "username": "indyrct-deploy-bot",
    "password": "ghp_xxxxxxxxxxxx",
    "email": "deploy-bot@indyrct.com"
  }' \
  --region ap-southeast-2
```

### Option 3: GitHub App (Most Secure)

1. Create GitHub App at: https://github.com/organizations/indyrct/settings/apps
2. Grant permissions: `Contents: Read`, `Packages: Read`
3. Install app on `aws-foundation` repository
4. Generate installation token programmatically
5. Use token in imagePullSecret

**Note:** GitHub App tokens expire after 1 hour, so you'd need a sidecar to refresh them.

## Current Setup (Development)

For development/testing, using personal credentials is acceptable:

```bash
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=thiago4dnx \
  --docker-password=$(gh auth token) \
  --docker-email=thiago4dnx@users.noreply.github.com \
  --namespace=default
```

## Recommendation

**For Indyrct production:**
1. Create `indyrct-deploy-bot` GitHub account
2. Store PAT in AWS Secrets Manager at `/deploy/github/ghcr`
3. Use External Secrets Operator to sync to Kubernetes
4. Rotate PAT every 90 days

This approach:
- ✅ Not tied to individuals
- ✅ Centralized secret management
- ✅ Automatic rotation support
- ✅ Audit trail in AWS CloudTrail
- ✅ Follows AWS best practices
