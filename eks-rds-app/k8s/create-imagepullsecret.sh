#!/bin/bash
#
# Create ImagePullSecret for GitHub Container Registry
#
# This script creates a Kubernetes secret to pull private images from ghcr.io
#
# Prerequisites:
#   - kubectl configured for the cluster
#   - GitHub Personal Access Token with read:packages scope
#
# Usage:
#   ./create-imagepullsecret.sh <GITHUB_USERNAME> <GITHUB_PAT>
#

set -euo pipefail

if [ $# -ne 2 ]; then
    echo "Usage: $0 <GITHUB_USERNAME> <GITHUB_PAT>"
    echo ""
    echo "Example:"
    echo "  $0 thiago4dnx ghp_xxxxxxxxxxxx"
    echo ""
    echo "To create a GitHub PAT:"
    echo "  1. Go to https://github.com/settings/tokens"
    echo "  2. Generate new token (classic)"
    echo "  3. Select scope: read:packages"
    exit 1
fi

GITHUB_USERNAME="$1"
GITHUB_PAT="$2"
NAMESPACE="default"
SECRET_NAME="ghcr-secret"

echo "=============================================="
echo "Creating ImagePullSecret for GHCR"
echo "=============================================="
echo "Username: ${GITHUB_USERNAME}"
echo "Namespace: ${NAMESPACE}"
echo "Secret Name: ${SECRET_NAME}"
echo "=============================================="

# Create the secret
kubectl create secret docker-registry "${SECRET_NAME}" \
  --docker-server=ghcr.io \
  --docker-username="${GITHUB_USERNAME}" \
  --docker-password="${GITHUB_PAT}" \
  --docker-email="${GITHUB_USERNAME}@users.noreply.github.com" \
  --namespace="${NAMESPACE}" \
  --dry-run=client -o yaml | kubectl apply -f -

echo ""
echo "✅ ImagePullSecret created successfully!"
echo ""
echo "The secret is now available for pods in the ${NAMESPACE} namespace."
echo "Pods using serviceAccount 'eks-rds-demo-sa' will automatically use this secret."
