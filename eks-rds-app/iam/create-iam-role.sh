#!/bin/bash
set -e

# IAM Role Creation Script for EKS RDS App
# Creates IRSA role with secrets access policy

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../config.yaml"
TEMPLATES_DIR="${SCRIPT_DIR}/templates"
OUTPUT_DIR="${SCRIPT_DIR}/generated"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo "🔐 IAM Role Creation Script"
echo "============================"

# Check dependencies
if ! command -v yq &> /dev/null; then
    echo -e "${RED}❌ Error: yq is not installed${NC}"
    exit 1
fi

if ! command -v aws &> /dev/null; then
    echo -e "${RED}❌ Error: aws CLI is not installed${NC}"
    exit 1
fi

# Check config file
if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${RED}❌ Error: config.yaml not found${NC}"
    exit 1
fi

# Parse config
echo "📄 Reading configuration..."
export AWS_ACCOUNT_ID=$(yq '.aws.account_id' "$CONFIG_FILE")
export AWS_REGION=$(yq '.aws.region' "$CONFIG_FILE")
AWS_PROFILE=$(yq '.aws.profile' "$CONFIG_FILE")
export CLUSTER_NAME=$(yq '.cluster.name' "$CONFIG_FILE")
export NAMESPACE=$(yq '.cluster.namespace' "$CONFIG_FILE")
export SECRETS_BASE_PATH=$(yq '.secrets.base_path' "$CONFIG_FILE")
export SSM_BASE_PATH=$(yq '.ssm.base_path' "$CONFIG_FILE")
export IRSA_ROLE_NAME=$(yq '.iam.role_name' "$CONFIG_FILE")
POLICY_NAME=$(yq '.iam.policy_name' "$CONFIG_FILE")
export SERVICE_ACCOUNT_NAME=$(yq '.iam.service_account' "$CONFIG_FILE")

# Get OIDC provider
echo "🔍 Getting OIDC provider for cluster $CLUSTER_NAME..."
export OIDC_PROVIDER=$(aws eks describe-cluster \
  --name "$CLUSTER_NAME" \
  --region "$AWS_REGION" \
  --profile "$AWS_PROFILE" \
  --query "cluster.identity.oidc.issuer" \
  --output text | sed 's|https://||')

if [ -z "$OIDC_PROVIDER" ]; then
    echo -e "${RED}❌ Error: Could not get OIDC provider${NC}"
    exit 1
fi

echo "  OIDC Provider: $OIDC_PROVIDER"

# Create output directory
mkdir -p "$OUTPUT_DIR"

# Generate policies
echo "📝 Generating IAM policies..."
envsubst < "$TEMPLATES_DIR/secrets-policy.json" > "$OUTPUT_DIR/secrets-policy.json"
envsubst < "$TEMPLATES_DIR/trust-policy.json" > "$OUTPUT_DIR/trust-policy.json"

echo -e "${GREEN}✅ Policies generated${NC}"
echo ""
echo "Configuration Summary:"
echo "  AWS Account: $AWS_ACCOUNT_ID"
echo "  Region: $AWS_REGION"
echo "  Cluster: $CLUSTER_NAME"
echo "  Role Name: $IRSA_ROLE_NAME"
echo "  Policy Name: $POLICY_NAME"
echo "  Service Account: $SERVICE_ACCOUNT_NAME"
echo "  Namespace: $NAMESPACE"
echo ""

# Create IAM policy
echo "🔧 Creating IAM policy..."
POLICY_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:policy/${POLICY_NAME}"

if aws iam get-policy --policy-arn "$POLICY_ARN" --profile "$AWS_PROFILE" &>/dev/null; then
    echo -e "${YELLOW}⚠️  Policy already exists, updating...${NC}"
    # Get current version
    CURRENT_VERSION=$(aws iam get-policy --policy-arn "$POLICY_ARN" --profile "$AWS_PROFILE" --query 'Policy.DefaultVersionId' --output text)
    # Create new version
    aws iam create-policy-version \
      --policy-arn "$POLICY_ARN" \
      --policy-document "file://$OUTPUT_DIR/secrets-policy.json" \
      --set-as-default \
      --profile "$AWS_PROFILE"
    echo -e "${GREEN}✅ Policy updated${NC}"
else
    aws iam create-policy \
      --policy-name "$POLICY_NAME" \
      --policy-document "file://$OUTPUT_DIR/secrets-policy.json" \
      --profile "$AWS_PROFILE"
    echo -e "${GREEN}✅ Policy created${NC}"
fi

# Create IAM role
echo "🔧 Creating IAM role..."
if aws iam get-role --role-name "$IRSA_ROLE_NAME" --profile "$AWS_PROFILE" &>/dev/null; then
    echo -e "${YELLOW}⚠️  Role already exists, updating trust policy...${NC}"
    aws iam update-assume-role-policy \
      --role-name "$IRSA_ROLE_NAME" \
      --policy-document "file://$OUTPUT_DIR/trust-policy.json" \
      --profile "$AWS_PROFILE"
    echo -e "${GREEN}✅ Trust policy updated${NC}"
else
    aws iam create-role \
      --role-name "$IRSA_ROLE_NAME" \
      --assume-role-policy-document "file://$OUTPUT_DIR/trust-policy.json" \
      --profile "$AWS_PROFILE"
    echo -e "${GREEN}✅ Role created${NC}"
fi

# Attach policy to role
echo "🔗 Attaching policy to role..."
aws iam attach-role-policy \
  --role-name "$IRSA_ROLE_NAME" \
  --policy-arn "$POLICY_ARN" \
  --profile "$AWS_PROFILE" 2>/dev/null || echo "  Policy already attached"

echo ""
echo -e "${GREEN}✅ IAM setup complete!${NC}"
echo ""
echo "Role ARN: arn:aws:iam::${AWS_ACCOUNT_ID}:role/${IRSA_ROLE_NAME}"
echo "Policy ARN: ${POLICY_ARN}"
echo ""
echo "Generated files in: $OUTPUT_DIR"
