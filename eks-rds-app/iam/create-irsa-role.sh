#!/bin/bash
#
# Create IRSA Role for EKS RDS Demo Application
#
# This script creates the IAM policy, role, and attaches the policy for the
# eks-rds-demo application to access AWS Secrets Manager via IRSA.
#
# Prerequisites:
#   - AWS CLI configured with appropriate credentials
#   - Access to the EKS cluster cotillion-dev
#
# Usage:
#   ./create-irsa-role.sh
#

set -euo pipefail

# Configuration
export AWS_PROFILE=indyrct-dev
AWS_ACCOUNT_ID="855521167861"
AWS_REGION="ap-southeast-2"
EKS_CLUSTER="cotillion-dev"
ROLE_NAME="cotillion-dev-eks-rds-demo-irsa"
POLICY_NAME="cotillion-dev-eks-rds-demo-secrets-policy"

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=============================================="
echo "Creating IRSA Role for EKS RDS Demo"
echo "=============================================="
echo "AWS Account ID: ${AWS_ACCOUNT_ID}"
echo "AWS Region: ${AWS_REGION}"
echo "EKS Cluster: ${EKS_CLUSTER}"
echo "Role Name: ${ROLE_NAME}"
echo "Policy Name: ${POLICY_NAME}"
echo "=============================================="

# Step 1: Discover OIDC Provider URL from EKS cluster
echo ""
echo "Step 1: Discovering OIDC provider from EKS cluster..."
OIDC_PROVIDER_URL=$(aws eks describe-cluster \
    --name "${EKS_CLUSTER}" \
    --region "${AWS_REGION}" \
    --query "cluster.identity.oidc.issuer" \
    --output text)

if [[ -z "${OIDC_PROVIDER_URL}" || "${OIDC_PROVIDER_URL}" == "None" ]]; then
    echo "ERROR: Could not retrieve OIDC provider URL from EKS cluster ${EKS_CLUSTER}"
    exit 1
fi

# Extract just the provider portion (remove https://)
OIDC_PROVIDER="${OIDC_PROVIDER_URL#https://}"
echo "OIDC Provider: ${OIDC_PROVIDER}"

# Step 2: Create temporary trust policy file with OIDC_PROVIDER replaced
echo ""
echo "Step 2: Creating trust policy with OIDC provider..."
TEMP_TRUST_POLICY=$(mktemp)
trap "rm -f ${TEMP_TRUST_POLICY}" EXIT

sed "s|\${OIDC_PROVIDER}|${OIDC_PROVIDER}|g" "${SCRIPT_DIR}/trust-policy.json" > "${TEMP_TRUST_POLICY}"
echo "Trust policy created at: ${TEMP_TRUST_POLICY}"

# Step 3: Create IAM policy
echo ""
echo "Step 3: Creating IAM policy ${POLICY_NAME}..."
POLICY_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:policy/${POLICY_NAME}"

if aws iam get-policy --policy-arn "${POLICY_ARN}" >/dev/null 2>&1; then
    echo "Policy ${POLICY_NAME} already exists, skipping creation."
else
    aws iam create-policy \
        --policy-name "${POLICY_NAME}" \
        --policy-document "file://${SCRIPT_DIR}/secrets-policy.json" \
        --description "Policy for eks-rds-demo to access Secrets Manager"
    echo "Policy ${POLICY_NAME} created successfully."
fi

# Step 4: Create IAM role with trust policy
echo ""
echo "Step 4: Creating IAM role ${ROLE_NAME}..."
if aws iam get-role --role-name "${ROLE_NAME}" >/dev/null 2>&1; then
    echo "Role ${ROLE_NAME} already exists, updating trust policy..."
    aws iam update-assume-role-policy \
        --role-name "${ROLE_NAME}" \
        --policy-document "file://${TEMP_TRUST_POLICY}"
    echo "Trust policy updated for role ${ROLE_NAME}."
else
    aws iam create-role \
        --role-name "${ROLE_NAME}" \
        --assume-role-policy-document "file://${TEMP_TRUST_POLICY}" \
        --description "IRSA role for eks-rds-demo application"
    echo "Role ${ROLE_NAME} created successfully."
fi

# Step 5: Attach policy to role
echo ""
echo "Step 5: Attaching policy to role..."
if aws iam list-attached-role-policies --role-name "${ROLE_NAME}" | grep -q "${POLICY_ARN}"; then
    echo "Policy ${POLICY_NAME} is already attached to role ${ROLE_NAME}."
else
    aws iam attach-role-policy \
        --role-name "${ROLE_NAME}" \
        --policy-arn "${POLICY_ARN}"
    echo "Policy ${POLICY_NAME} attached to role ${ROLE_NAME} successfully."
fi

# Step 6: Display summary
echo ""
echo "=============================================="
echo "IRSA Role Setup Complete!"
echo "=============================================="
echo "Role ARN: arn:aws:iam::${AWS_ACCOUNT_ID}:role/${ROLE_NAME}"
echo "Policy ARN: ${POLICY_ARN}"
echo ""
echo "Use this annotation in your Kubernetes ServiceAccount:"
echo "  eks.amazonaws.com/role-arn: arn:aws:iam::${AWS_ACCOUNT_ID}:role/${ROLE_NAME}"
echo "=============================================="
